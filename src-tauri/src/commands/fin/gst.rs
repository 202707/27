// src-tauri/src/commands/fin/gst.rs
//
// GST return tracking commands — Phase 4, Step 10 (India only).
//
// Note: we TRACK what's due and filed — we don't submit to GSTN portal.
// Actual filing is done on the GST portal separately.
//
// Commands:
//   fin_get_gst_return_summary — period totals pulled from confirmed invoices
//   fin_list_gst_returns       — list all tracked returns
//   fin_mark_return_filed      — mark a period as filed

use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

#[derive(Debug, Serialize, Deserialize)]
pub struct GstReturnSummary {
    pub period: String,      // "MM-YYYY"
    pub return_type: String, // "GSTR-1" | "GSTR-3B"
    pub total_sales: f64,
    pub total_tax: f64,
    pub cgst_collected: f64,
    pub sgst_collected: f64,
    pub igst_collected: f64,
    pub itc_claimed: f64,
    pub net_liability: f64,
    pub status: String, // "draft" | "filed" | "late_filed"
    pub return_id: Option<String>,
    pub arn: Option<String>,
}

// ── fin_get_gst_return_summary ────────────────────────────────────────────────

#[tauri::command]
pub async fn fin_get_gst_return_summary(
    state: State<'_, Arc<AppState>>,
    period: String, // "MM-YYYY" e.g. "07-2026"
    return_type: Option<String>,
) -> Result<GstReturnSummary, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let rtype = return_type.unwrap_or_else(|| "GSTR-3B".into());

    // Parse period MM-YYYY → start/end timestamps
    let parts: Vec<&str> = period.split('-').collect();
    if parts.len() != 2 {
        return Err("Period must be MM-YYYY".into());
    }
    let month: u32 = parts[0].parse().map_err(|_| "Invalid month")?;
    let year: i32 = parts[1].parse().map_err(|_| "Invalid year")?;

    // Start of month (approximate unix ts)
    let days_before: i64 = (year as i64 - 1970) * 365
        + (year as i64 - 1969) / 4
        + [0i64, 0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][(month as usize).min(12)];
    let from_ts = days_before * 86400;
    let to_ts = from_ts + 31 * 86400; // ~1 month

    // Sum from confirmed invoices
    let stmt = conn
        .prepare(
            "SELECT
               COALESCE(SUM(grand_total - tax_amount), 0),
               COALESCE(SUM(tax_amount), 0),
               COALESCE(SUM(cgst), 0),
               COALESCE(SUM(sgst), 0),
               COALESCE(SUM(igst), 0)
             FROM shop_documents
             WHERE profile_id = ?1
               AND doc_type = 'invoice'
               AND status IN ('confirmed','paid','partial')
               AND doc_date BETWEEN ?2 AND ?3",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id.clone(), from_ts, to_ts])
        .await
        .map_err(|e| e.to_string())?;

    let (total_sales, total_tax, cgst, sgst, igst) = if let Ok(Some(row)) = rows.next().await {
        (
            row.get::<f64>(0).unwrap_or(0.0),
            row.get::<f64>(1).unwrap_or(0.0),
            row.get::<f64>(2).unwrap_or(0.0),
            row.get::<f64>(3).unwrap_or(0.0),
            row.get::<f64>(4).unwrap_or(0.0),
        )
    } else {
        (0.0, 0.0, 0.0, 0.0, 0.0)
    };

    // Check if a return record exists for this period
    let ret_stmt = conn
        .prepare(
            "SELECT id, status, arn FROM fin_tax_returns
             WHERE profile_id = ?1 AND period = ?2 AND return_type = ?3 LIMIT 1",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut ret_rows = ret_stmt
        .query(crate::turso_params![
            profile_id.clone(),
            period.clone(),
            rtype.clone()
        ])
        .await
        .map_err(|e| e.to_string())?;

    let (return_id, status, arn) = if let Ok(Some(r)) = ret_rows.next().await {
        (
            r.get::<String>(0).ok(),
            r.get::<String>(1).unwrap_or_else(|_| "draft".into()),
            r.get::<String>(2).ok(),
        )
    } else {
        (None, "draft".into(), None)
    };

    Ok(GstReturnSummary {
        period,
        return_type: rtype,
        total_sales,
        total_tax,
        cgst_collected: cgst,
        sgst_collected: sgst,
        igst_collected: igst,
        itc_claimed: 0.0, // ITC tracking is future scope
        net_liability: total_tax,
        status,
        return_id,
        arn,
    })
}

// ── fin_mark_return_filed ─────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct MarkReturnFiledArgs {
    pub period: String,
    pub return_type: String,
    pub arn: Option<String>,
    pub filed_at: Option<i64>,
}

#[tauri::command]
pub async fn fin_mark_return_filed(
    state: State<'_, Arc<AppState>>,
    args: MarkReturnFiledArgs,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();
    let filed_at = args.filed_at.unwrap_or(now);
    let id = format!(
        "gstr-{}-{}",
        args.period.replace('-', ""),
        &args.return_type.replace('-', "").to_lowercase()
    );

    conn.execute(
        "INSERT INTO fin_tax_returns (id, profile_id, regime, return_type, period, status, arn, filed_at, created_at, updated_at)
         VALUES (?1,?2,'GST',?3,?4,'filed',?5,?6,?7,?7)
         ON CONFLICT(id) DO UPDATE SET status='filed', arn=excluded.arn, filed_at=excluded.filed_at, updated_at=excluded.updated_at",
        crate::turso_params![id, profile_id, args.return_type, args.period, args.arn, filed_at, now],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

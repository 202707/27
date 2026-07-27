// src-tauri/src/commands/shop/shop_analytics.rs
//
// Pattern mirrors aggregate_analytics: ONE conn + ONE big SQL statement.
// Multiple sequential queries cause Turso HTTP to hang.
//
//   shop_get_billing_analytics      → INSERT OR IGNORE + fast SELECT (2 queries, same conn)
//   shop_aggregate_billing_analytics → ONE CTE-based UPDATE (1 query, 1 round-trip)

use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Shared response type ──────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BillingAnalytics {
    pub id:                 String,
    pub total_invoices:     i64,
    pub total_revenue:      f64,
    pub total_profit:       f64,
    pub revenue_7d:         String,
    pub revenue_30d:        String,
    pub revenue_12m:        String,
    pub profit_7d:          String,
    pub profit_30d:         String,
    pub profit_12m:         String,
    pub revenue_lifetime:   String,
    pub profit_lifetime:    String,
    pub last_aggregated_at: String,
}

// ── Command 1: fast read ──────────────────────────────────────────────────────
// Ensures row exists, then returns the cached row immediately.

#[tauri::command]
pub async fn shop_get_billing_analytics(
    state: State<'_, Arc<AppState>>,
) -> Result<BillingAnalytics, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let analytics_id = format!("ba-{}", &profile_id[..profile_id.len().min(32)]);

    // ONE connection for both queries — same as shop_list_invoices
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Ensure row exists
    conn.execute(
        "INSERT OR IGNORE INTO shop_billing_analytics (id, profile_id) VALUES (?1, ?2)",
        libsql::params![analytics_id.clone(), profile_id.clone()],
    ).await.map_err(|e| e.to_string())?;

    // Read and return
    let mut stmt = conn
        .prepare(
            "SELECT id, total_invoices, total_revenue, total_profit,
                    revenue_7d, profit_7d, revenue_30d, profit_30d,
                    revenue_12m, profit_12m, revenue_lifetime, profit_lifetime,
                    last_aggregated_at
             FROM shop_billing_analytics WHERE profile_id = ?1 LIMIT 1",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(libsql::params![profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    match rows.next().await {
        Ok(Some(row)) => Ok(BillingAnalytics {
            id:                 row.get::<String>(0).unwrap_or(analytics_id),
            total_invoices:     row.get::<i64>(1).unwrap_or(0),
            total_revenue:      row.get::<f64>(2).unwrap_or(0.0),
            total_profit:       row.get::<f64>(3).unwrap_or(0.0),
            revenue_7d:         row.get::<String>(4).unwrap_or_else(|_| "[]".into()),
            profit_7d:          row.get::<String>(5).unwrap_or_else(|_| "[]".into()),
            revenue_30d:        row.get::<String>(6).unwrap_or_else(|_| "[]".into()),
            profit_30d:         row.get::<String>(7).unwrap_or_else(|_| "[]".into()),
            revenue_12m:        row.get::<String>(8).unwrap_or_else(|_| "[]".into()),
            profit_12m:         row.get::<String>(9).unwrap_or_else(|_| "[]".into()),
            revenue_lifetime:   row.get::<String>(10).unwrap_or_else(|_| "{}".into()),
            profit_lifetime:    row.get::<String>(11).unwrap_or_else(|_| "{}".into()),
            last_aggregated_at: row.get::<String>(12).unwrap_or_default(),
        }),
        Ok(None) => Ok(BillingAnalytics {
            id: analytics_id,
            total_invoices: 0, total_revenue: 0.0, total_profit: 0.0,
            revenue_7d: "[]".into(), profit_7d: "[]".into(),
            revenue_30d: "[]".into(), profit_30d: "[]".into(),
            revenue_12m: "[]".into(), profit_12m: "[]".into(),
            revenue_lifetime: "{}".into(), profit_lifetime: "{}".into(),
            last_aggregated_at: "never".into(),
        }),
        Err(e) => Err(e.to_string()),
    }
}

// ── Command 2: full aggregation — ONE query, ONE round-trip ──────────────────
//
// Uses a CTE-based UPDATE (same pattern as aggregate_analytics which uses
// json_group_object + CTEs in a single conn.execute()).
// Turso/libSQL supports json_group_array + json_group_object (SQLite 3.38+).

#[tauri::command]
pub async fn shop_aggregate_billing_analytics(
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    eprintln!("[BA-AGG] called");
    let profile_id = state.require_profile().await?;
    eprintln!("[BA-AGG] profile_id ok");
    let db = state.require_user_db().await?;
    eprintln!("[BA-AGG] db ok");

    let now     = Utc::now().timestamp();
    let now_iso = Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();
    let ts_7d   = now - 7   * 86_400_i64;
    let ts_30d  = now - 30  * 86_400_i64;
    let ts_12m  = now - 365 * 86_400_i64;

    let conn = db.conn().map_err(|e| e.to_string())?;
    eprintln!("[BA-AGG] conn ok — sending single CTE UPDATE");

    // ONE query — computes everything in SQLite, writes in one round-trip.
    // ?1 = profile_id  ?2 = ts_7d  ?3 = ts_30d  ?4 = ts_12m  ?5 = now_iso
    let sql = r#"
WITH
  totals AS (
    SELECT
      COUNT(*)                        AS inv,
      COALESCE(SUM(grand_total), 0)   AS rev,
      COALESCE(SUM(profit), 0)        AS prf
    FROM shop_documents
    WHERE profile_id = ?1
      AND doc_type   = 'invoice'
      AND status IN ('confirmed', 'paid', 'partial')
  ),
  daily_7d AS (
    SELECT date(doc_date, 'unixepoch') AS d,
           SUM(grand_total)             AS rev,
           SUM(profit)                  AS prf,
           COUNT(*)                     AS cnt
    FROM shop_documents
    WHERE profile_id = ?1
      AND doc_type   = 'invoice'
      AND status IN ('confirmed', 'paid', 'partial')
      AND doc_date  >= ?2
    GROUP BY d ORDER BY d
  ),
  daily_30d AS (
    SELECT date(doc_date, 'unixepoch') AS d,
           SUM(grand_total)             AS rev,
           SUM(profit)                  AS prf,
           COUNT(*)                     AS cnt
    FROM shop_documents
    WHERE profile_id = ?1
      AND doc_type   = 'invoice'
      AND status IN ('confirmed', 'paid', 'partial')
      AND doc_date  >= ?3
    GROUP BY d ORDER BY d
  ),
  monthly_12m AS (
    SELECT strftime('%Y-%m', doc_date, 'unixepoch') AS m,
           SUM(grand_total)                          AS rev,
           SUM(profit)                               AS prf,
           COUNT(*)                                  AS cnt
    FROM shop_documents
    WHERE profile_id = ?1
      AND doc_type   = 'invoice'
      AND status IN ('confirmed', 'paid', 'partial')
      AND doc_date  >= ?4
    GROUP BY m ORDER BY m
  ),
  yearly AS (
    SELECT strftime('%Y', doc_date, 'unixepoch') AS y,
           SUM(grand_total)                       AS rev,
           SUM(profit)                            AS prf
    FROM shop_documents
    WHERE profile_id = ?1
      AND doc_type   = 'invoice'
      AND status IN ('confirmed', 'paid', 'partial')
    GROUP BY y
  )
UPDATE shop_billing_analytics SET
  total_invoices   = (SELECT inv FROM totals),
  total_revenue    = (SELECT rev FROM totals),
  total_profit     = (SELECT prf FROM totals),
  revenue_7d       = COALESCE(
    (SELECT json_group_array(json_object('date', d, 'revenue', rev, 'invoices', cnt)) FROM daily_7d),
    '[]'
  ),
  profit_7d        = COALESCE(
    (SELECT json_group_array(json_object('date', d, 'profit', prf, 'invoices', cnt)) FROM daily_7d),
    '[]'
  ),
  revenue_30d      = COALESCE(
    (SELECT json_group_array(json_object('date', d, 'revenue', rev, 'invoices', cnt)) FROM daily_30d),
    '[]'
  ),
  profit_30d       = COALESCE(
    (SELECT json_group_array(json_object('date', d, 'profit', prf, 'invoices', cnt)) FROM daily_30d),
    '[]'
  ),
  revenue_12m      = COALESCE(
    (SELECT json_group_array(json_object('date', m, 'revenue', rev, 'invoices', cnt)) FROM monthly_12m),
    '[]'
  ),
  profit_12m       = COALESCE(
    (SELECT json_group_array(json_object('date', m, 'profit', prf, 'invoices', cnt)) FROM monthly_12m),
    '[]'
  ),
  revenue_lifetime = COALESCE(
    (SELECT json_group_object(y, rev) FROM yearly),
    '{}'
  ),
  profit_lifetime  = COALESCE(
    (SELECT json_group_object(y, prf) FROM yearly),
    '{}'
  ),
  last_aggregated_at = ?5,
  updated_at         = ?5
WHERE profile_id = ?1
    "#;

    match tokio::time::timeout(
        std::time::Duration::from_secs(30),
        conn.execute(sql, libsql::params![profile_id, ts_7d, ts_30d, ts_12m, now_iso]),
    ).await {
        Ok(Ok(_)) => {
            eprintln!("[BA-AGG] UPDATE ok — done");
            Ok(())
        }
        Ok(Err(e)) => {
            eprintln!("[BA-AGG] UPDATE FAILED: {e}");
            Err(e.to_string())
        }
        Err(_) => {
            eprintln!("[BA-AGG] TIMEOUT — single CTE UPDATE took >30s");
            Err("Billing aggregate timed out".to_string())
        }
    }
}

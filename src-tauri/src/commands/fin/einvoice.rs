// src-tauri/src/commands/fin/einvoice.rs — e-invoice stub (India)
// fin_generate_einvoice: creates a local record with mock IRN/QR for now
// fin_get_einvoice_status: read current status for a document
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

#[derive(Debug, Serialize, Deserialize)]
pub struct EInvoice {
    pub id: String,
    pub document_id: String,
    pub irn: String,
    pub ack_number: Option<String>,
    pub ack_date: Option<i64>,
    pub qr_code: Option<String>,
    pub signed_invoice: Option<String>,
    pub status: String,
    pub error_msg: Option<String>,
    pub created_at: i64,
}

#[tauri::command]
pub async fn fin_generate_einvoice(
    state: State<'_, Arc<AppState>>,
    document_id: String,
) -> Result<EInvoice, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();

    // Mock IRN (32-char hex) — replace with real IRP API call in future
    let irn = format!("{:064x}", now as u128 ^ profile_id.len() as u128);
    let ack_no = format!("ACK{}", now);
    let qr = format!("https://einvoice1.gst.gov.in/verify/{}", &irn[..16]);
    let id = format!("einv-{:x}", now as u32);

    conn.execute(
        "INSERT OR IGNORE INTO fin_einvoice_log
         (id, profile_id, document_id, irn, ack_number, ack_date, qr_code, status, created_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,'generated',?6)",
        crate::turso_params![
            id.clone(),
            profile_id,
            document_id.clone(),
            irn.clone(),
            ack_no.clone(),
            now,
            qr.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(EInvoice {
        id,
        document_id,
        irn,
        ack_number: Some(ack_no),
        ack_date: Some(now),
        qr_code: Some(qr),
        signed_invoice: None,
        status: "generated".into(),
        error_msg: None,
        created_at: now,
    })
}

#[tauri::command]
pub async fn fin_get_einvoice_status(
    state: State<'_, Arc<AppState>>,
    document_id: String,
) -> Result<Option<EInvoice>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, document_id, irn, ack_number, ack_date, qr_code, signed_invoice, status, error_msg, created_at
             FROM fin_einvoice_log WHERE profile_id = ?1 AND document_id = ?2 LIMIT 1",
        )
        .await.map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id, document_id])
        .await
        .map_err(|e| e.to_string())?;

    match rows.next().await {
        Ok(Some(r)) => Ok(Some(EInvoice {
            id: r.get::<String>(0).unwrap_or_default(),
            document_id: r.get::<String>(1).unwrap_or_default(),
            irn: r.get::<String>(2).unwrap_or_default(),
            ack_number: r.get::<String>(3).ok(),
            ack_date: r.get::<i64>(4).ok(),
            qr_code: r.get::<String>(5).ok(),
            signed_invoice: r.get::<String>(6).ok(),
            status: r.get::<String>(7).unwrap_or_else(|_| "pending".into()),
            error_msg: r.get::<String>(8).ok(),
            created_at: r.get::<i64>(9).unwrap_or(0),
        })),
        _ => Ok(None),
    }
}

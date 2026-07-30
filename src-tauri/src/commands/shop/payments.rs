// src-tauri/src/commands/shop/payments.rs
//
// Shop payment commands — Phase 4 complete
//
// record_payment  — records cash received against an invoice, updates
//                   amount_paid and amount_due on shop_documents, flips
//                   status to 'paid' when fully settled.
//                   Phase 4: posts Debit Cash / Credit AR journal entry
//                            via post_journal_entry (soft fail if accounts
//                            haven't been seeded yet).
//
// Tables: shop_documents, shop_document_payments, fin_journal_entries

use crate::commands::fin::journal::{account_id_by_code, post_journal_entry};
use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaymentStatus {
    pub invoice_id: String,
    pub doc_number: String,
    pub grand_total: f64,
    pub amount_paid: f64,
    pub amount_due: f64,
    pub status: String,
}

#[derive(Debug, Deserialize)]
pub struct RecordPaymentData {
    pub invoice_id: String,
    pub amount: f64,
    pub payment_mode: Option<String>, // cash | card | upi | bank | cheque
    pub reference: Option<String>,
    pub notes: Option<String>,
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// Record a payment against an invoice.
/// Updates amount_paid / amount_due, flips status to 'paid' when settled.
/// Phase 4: posts a Debit Cash / Credit AR journal entry (soft-fail if
///          chart of accounts not seeded).
#[tauri::command]
pub async fn shop_record_payment(
    data: RecordPaymentData,
    state: State<'_, Arc<AppState>>,
) -> Result<PaymentStatus, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Read current document totals
    let mut rows = conn
        .query(
            "SELECT grand_total, amount_paid, amount_due, doc_number, status \
         FROM shop_documents WHERE id = ? AND profile_id = ? AND doc_type = 'invoice'",
            crate::turso_params![data.invoice_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (grand_total, prev_paid, prev_due, doc_number, _status) =
        if let Ok(Some(row)) = rows.next().await {
            let gt: f64 = row.get(0).unwrap_or(0.0);
            let pp: f64 = row.get(1).unwrap_or(0.0);
            let pd: f64 = row.get(2).unwrap_or(0.0);
            let dn: String = row.get(3).unwrap_or_default();
            let st: String = row.get(4).unwrap_or_default();
            (gt, pp, pd, dn, st)
        } else {
            return Err("Invoice not found".to_string());
        };

    if prev_due <= 0.0 {
        return Err("Invoice is already fully paid".to_string());
    }

    // 2. Clamp payment to what's actually due
    let amount = data.amount.min(prev_due);
    let new_paid = prev_paid + amount;
    let new_due = (grand_total - new_paid).max(0.0);
    let new_status = if new_due < 0.005 { "paid" } else { "partial" };

    // 3. Insert payment row
    use std::time::{SystemTime, UNIX_EPOCH};
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros();
    let payment_id = format!("pay-{}", ts);
    let mode = data
        .payment_mode
        .clone()
        .unwrap_or_else(|| "cash".to_string());

    conn.execute(
        "INSERT INTO shop_document_payments \
         (id, profile_id, document_id, amount, currency, payment_mode, reference, notes) \
         VALUES (?, ?, ?, ?, 'INR', ?, ?, ?)",
        crate::turso_params![
            payment_id,
            profile_id.clone(),
            data.invoice_id.clone(),
            amount,
            mode.clone(),
            data.reference.clone(),
            data.notes.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // 4. Update document
    conn.execute(
        "UPDATE shop_documents \
         SET amount_paid = ?, amount_due = ?, status = ?, updated_at = strftime('%s','now') \
         WHERE id = ? AND profile_id = ?",
        crate::turso_params![
            new_paid,
            new_due,
            new_status,
            data.invoice_id.clone(),
            profile_id.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // 5. Phase 4 — Journal entry: Debit Cash/Bank · Credit Accounts Receivable
    //    Account codes from fin_seed_default_accounts:
    //      1100 = Accounts Receivable
    //      1001 = Cash                 (cash / upi)
    //      1002 = Bank Account         (card / bank / cheque)
    let cash_code = match mode.as_str() {
        "card" | "bank" | "cheque" => "1002",
        _ => "1001", // cash / upi
    };

    let ar_id = account_id_by_code(&conn, &profile_id, "1100").await;
    let cash_id = account_id_by_code(&conn, &profile_id, cash_code).await;

    if let (Some(ar), Some(cash)) = (ar_id, cash_id) {
        let narration = format!("Payment received: {} — {}", doc_number, mode);
        let lines = vec![
            (cash, amount, 0.0_f64, Some(format!("Receipt via {}", mode))),
            (ar, 0.0_f64, amount, Some(format!("Settle {}", doc_number))),
        ];
        // Ignore journal errors — financial data is not corrupted if journal fails
        let _ = post_journal_entry(
            &conn,
            &profile_id,
            &narration,
            Some(&data.invoice_id),
            &lines,
        )
        .await;
    }

    Ok(PaymentStatus {
        invoice_id: data.invoice_id,
        doc_number,
        grand_total,
        amount_paid: new_paid,
        amount_due: new_due,
        status: new_status.to_string(),
    })
}

/// Get payment status (total, paid, due, status) for an invoice.
#[tauri::command]
pub async fn shop_get_payment_status(
    invoice_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<PaymentStatus, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT grand_total, amount_paid, amount_due, doc_number, status \
         FROM shop_documents WHERE id = ? AND profile_id = ?",
            crate::turso_params![invoice_id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        Ok(PaymentStatus {
            invoice_id,
            doc_number: row.get(3).unwrap_or_default(),
            grand_total: row.get(0).unwrap_or(0.0),
            amount_paid: row.get(1).unwrap_or(0.0),
            amount_due: row.get(2).unwrap_or(0.0),
            status: row.get(4).unwrap_or_default(),
        })
    } else {
        Err("Invoice not found".to_string())
    }
}

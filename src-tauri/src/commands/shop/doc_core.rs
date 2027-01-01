//! doc_core.rs — Shared Shop document foundation helpers (PO Desk Phase 1)
//! Path: src-tauri/src/commands/shop/doc_core.rs
//!
//! What lives here:
//!   - money_eq(a, b, tol) helper for REAL major-unit comparisons
//!   - next_doc_number() atomic per-(profile, doc_type) sequence generator
//!   - log_doc_event() append-only audit trail writer (shop_doc_events)
//!   - check_duplicate_vendor_invoice() shared duplicate guard
//!   - shop_get_doc_policy / shop_set_doc_policy over shop_configs ('doc_policy')
//!   - shop_get_po_desk_flags / shop_set_po_desk_flags over shop_configs ('po_desk_flags')
//!   - shop_void_document() immutable void with reversing journal + stock ledger
//!   - shop_backfill_purchase_journals() chunked idempotent backfill for old receipts/bills
//!   - shop_list_doc_events() read audit trail for a document

use crate::commands::fin::journal::{post_document_to_journal, post_reversal_journal_entry};
use crate::db::turso::{TursoConn, TursoParam};
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

pub const MONEY_TOL: f64 = 0.005;

/// Compare two REAL major-unit money values within tolerance (default `MONEY_TOL = 0.005`).
pub fn money_eq(a: f64, b: f64, tol: f64) -> bool {
    (a - b).abs() <= tol
}

fn new_id(prefix: &str) -> String {
    format!("{}_{}", prefix, &Uuid::new_v4().to_string().replace('-', "")[..12])
}

/// Default document prefix per `doc_type`.
pub fn doc_prefix(doc_type: &str) -> &'static str {
    match doc_type {
        "purchase_order" => "PO",
        "goods_receipt" => "GR",
        "vendor_bill" => "VB",
        "sales_order" => "SO",
        "estimate" => "EST",
        "proforma" => "PRO",
        "job_order" => "JOB",
        "credit_note" => "CRN",
        "debit_note" => "DBN",
        _ => "INV",
    }
}

/// Atomically allocates the next sequential document number for `(profile_id, doc_type)`.
/// Seeds `shop_doc_sequences` from the existing `MAX` numeric suffix on first use so
/// deletions or gaps never cause collisions, then increments via `UPDATE ... RETURNING`.
pub async fn next_doc_number(
    conn: &TursoConn,
    profile_id: &str,
    doc_type: &str,
) -> Result<String, String> {
    let prefix = doc_prefix(doc_type);

    // Fast path: sequence row already exists — 1 atomic round trip.
    if let Ok(mut rows) = conn
        .query(
            "UPDATE shop_doc_sequences \
             SET next_no = next_no + 1 \
             WHERE profile_id = ?1 AND doc_type = ?2 \
             RETURNING prefix, next_no - 1, padding",
            crate::turso_params![profile_id.to_string(), doc_type.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            let pfx: String = row.get(0).unwrap_or_else(|_| prefix.to_string());
            let num: i64 = row.get(1).unwrap_or(1);
            let pad: i64 = row.get(2).unwrap_or(4).max(1);
            return Ok(format!("{}-{:0width$}", pfx, num, width = pad as usize));
        }
    }

    // First use for (profile_id, doc_type): seed from existing MAX numeric suffix.
    let pattern = format!("{}-%", prefix);
    let substr_idx = (prefix.len() + 2) as i64;
    let max_existing: i64 = {
        let sql = format!(
            "SELECT COALESCE(MAX(CAST(SUBSTR(doc_number, {}) AS INTEGER)), 0) \
             FROM shop_documents \
             WHERE profile_id = ?1 AND doc_type = ?2 AND doc_number LIKE ?3",
            substr_idx
        );
        let mut max_rows = conn
            .query(
                &sql,
                crate::turso_params![profile_id.to_string(), doc_type.to_string(), pattern],
            )
            .await
            .map_err(|e| format!("seed seq query: {}", e))?;
        let n = if let Ok(Some(row)) = max_rows.next().await {
            row.get::<i64>(0).unwrap_or(0)
        } else {
            0
        };
        n
    };

    let seed_next = max_existing + 1;
    let _ = conn
        .execute(
            "INSERT OR IGNORE INTO shop_doc_sequences (profile_id, doc_type, prefix, next_no, padding) \
             VALUES (?1, ?2, ?3, ?4, 4)",
            crate::turso_params![
                profile_id.to_string(),
                doc_type.to_string(),
                prefix.to_string(),
                seed_next
            ],
        )
        .await;

    let mut rows = conn
        .query(
            "UPDATE shop_doc_sequences \
             SET next_no = next_no + 1 \
             WHERE profile_id = ?1 AND doc_type = ?2 \
             RETURNING prefix, next_no - 1, padding",
            crate::turso_params![profile_id.to_string(), doc_type.to_string()],
        )
        .await
        .map_err(|e| format!("alloc seq: {}", e))?;

    if let Ok(Some(row)) = rows.next().await {
        let pfx: String = row.get(0).unwrap_or_else(|_| prefix.to_string());
        let num: i64 = row.get(1).unwrap_or(seed_next);
        let pad: i64 = row.get(2).unwrap_or(4).max(1);
        Ok(format!("{}-{:0width$}", pfx, num, width = pad as usize))
    } else {
        Err(format!("Failed to allocate document number for {}", doc_type))
    }
}

/// Append-only audit event writer for `shop_doc_events`.
#[allow(clippy::too_many_arguments)]
pub async fn log_doc_event(
    conn: &TursoConn,
    profile_id: &str,
    document_id: &str,
    event: &str,
    actor_type: &str,
    actor_id: Option<&str>,
    before_json: Option<&str>,
    after_json: Option<&str>,
    note: Option<&str>,
) -> Result<String, String> {
    let safe_actor_type = match actor_type {
        "user" | "agent" | "automation" => actor_type,
        _ => "user",
    };
    let id = new_id("de");
    let now = Utc::now().timestamp();
    conn.execute(
        "INSERT INTO shop_doc_events \
         (id, profile_id, document_id, event, actor_type, actor_id, before_json, after_json, note, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        crate::turso_params![
            id.clone(),
            profile_id.to_string(),
            document_id.to_string(),
            event.to_string(),
            safe_actor_type.to_string(),
            actor_id.map(|s| s.to_string()),
            before_json.map(|s| s.to_string()),
            after_json.map(|s| s.to_string()),
            note.map(|s| s.to_string()),
            now
        ],
    )
    .await
    .map_err(|e| format!("log_doc_event: {}", e))?;
    Ok(id)
}

/// Shared duplicate check for `(profile_id, vendor_id, ref_number)` on
/// `goods_receipt` and `vendor_bill`, excluding `void` and `cancelled`.
/// Returns `Ok(Some((doc_id, doc_number)))` when a duplicate already exists.
pub async fn find_duplicate_vendor_invoice(
    conn: &TursoConn,
    profile_id: &str,
    vendor_id: Option<&str>,
    ref_number: Option<&str>,
    exclude_doc_id: Option<&str>,
) -> Result<Option<(String, String)>, String> {
    let vid = match vendor_id.map(str::trim).filter(|s| !s.is_empty()) {
        Some(v) => v,
        None => return Ok(None),
    };
    let rno = match ref_number.map(str::trim).filter(|s| !s.is_empty()) {
        Some(r) => r,
        None => return Ok(None),
    };

    let mut rows = conn
        .query(
            "SELECT id, doc_number FROM shop_documents \
             WHERE profile_id = ?1 \
               AND vendor_id = ?2 \
               AND LOWER(TRIM(COALESCE(ref_number, ''))) = LOWER(?3) \
               AND doc_type IN ('goods_receipt', 'vendor_bill') \
               AND status NOT IN ('void', 'cancelled') \
               AND (?4 IS NULL OR id != ?4) \
             LIMIT 1",
            crate::turso_params![
                profile_id.to_string(),
                vid.to_string(),
                rno.to_string(),
                exclude_doc_id.map(|s| s.to_string())
            ],
        )
        .await
        .map_err(|e| format!("dup vendor invoice check: {}", e))?;

    if let Ok(Some(row)) = rows.next().await {
        let id: String = row.get(0).unwrap_or_default();
        let num: String = row.get(1).unwrap_or_default();
        return Ok(Some((id, num)));
    }
    Ok(None)
}

/// Returns an `Err` if another active `goods_receipt` / `vendor_bill` already uses
/// the same `(profile_id, vendor_id, ref_number)`.
pub async fn check_duplicate_vendor_invoice(
    conn: &TursoConn,
    profile_id: &str,
    vendor_id: Option<&str>,
    ref_number: Option<&str>,
    exclude_doc_id: Option<&str>,
) -> Result<(), String> {
    if let Some((_, existing_num)) =
        find_duplicate_vendor_invoice(conn, profile_id, vendor_id, ref_number, exclude_doc_id)
            .await?
    {
        let rno = ref_number.unwrap_or("").trim();
        return Err(format!(
            "Duplicate vendor invoice number '{}' already recorded on {}",
            rno, existing_num
        ));
    }
    Ok(())
}

// ── Feature Flags & Policy Store (shop_configs) ───────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PoDeskFlags {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default)]
    pub purchase_accounting_enabled: bool,
}

impl Default for PoDeskFlags {
    fn default() -> Self {
        Self {
            enabled: false,
            purchase_accounting_enabled: false,
        }
    }
}

pub async fn get_po_desk_flags_inner(conn: &TursoConn, profile_id: &str) -> PoDeskFlags {
    if let Ok(mut rows) = conn
        .query(
            "SELECT config_val FROM shop_configs WHERE profile_id = ?1 AND config_key = 'po_desk_flags' LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(raw) = row.get::<String>(0) {
                if let Ok(parsed) = serde_json::from_str::<PoDeskFlags>(&raw) {
                    return parsed;
                }
            }
        }
    }
    PoDeskFlags::default()
}

pub async fn is_purchase_accounting_enabled(conn: &TursoConn, profile_id: &str) -> bool {
    get_po_desk_flags_inner(conn, profile_id)
        .await
        .purchase_accounting_enabled
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApprovalRule {
    pub mode: String, // "always" | "above_amount" | "never"
    #[serde(default)]
    pub amount: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApprovalPolicy {
    pub customer_po: ApprovalRule,
    pub vendor_invoice: ApprovalRule,
    pub purchase_order: ApprovalRule,
    pub approver_roles: Vec<String>,
    pub require_different_approver: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatchingPolicy {
    pub mode: String, // "none" | "two_way" | "three_way"
    pub price_tol_pct: f64,
    pub qty_tol_pct: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocPolicy {
    pub approval: ApprovalPolicy,
    pub matching: MatchingPolicy,
    pub credit_limit: String,  // "warn" | "block" | "off"
    pub unknown_items: String, // "review" | "allow"
}

impl Default for DocPolicy {
    fn default() -> Self {
        Self {
            approval: ApprovalPolicy {
                customer_po: ApprovalRule {
                    mode: "always".to_string(),
                    amount: 0.0,
                },
                vendor_invoice: ApprovalRule {
                    mode: "always".to_string(),
                    amount: 0.0,
                },
                purchase_order: ApprovalRule {
                    mode: "above_amount".to_string(),
                    amount: 0.0,
                },
                approver_roles: vec!["owner".to_string(), "manager".to_string()],
                require_different_approver: false,
            },
            matching: MatchingPolicy {
                mode: "three_way".to_string(),
                price_tol_pct: 0.0,
                qty_tol_pct: 0.0,
            },
            credit_limit: "warn".to_string(),
            unknown_items: "review".to_string(),
        }
    }
}

fn merge_json(base: &mut Value, overlay: Value) {
    match (base, overlay) {
        (Value::Object(b), Value::Object(o)) => {
            for (k, v) in o {
                merge_json(b.entry(k).or_insert(Value::Null), v);
            }
        }
        (b, o) => {
            *b = o;
        }
    }
}

pub async fn get_doc_policy_inner(conn: &TursoConn, profile_id: &str) -> Result<DocPolicy, String> {
    let mut merged = serde_json::to_value(DocPolicy::default()).map_err(|e| e.to_string())?;
    if let Ok(mut rows) = conn
        .query(
            "SELECT config_val FROM shop_configs WHERE profile_id = ?1 AND config_key = 'doc_policy' LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(raw) = row.get::<String>(0) {
                if let Ok(overlay) = serde_json::from_str::<Value>(&raw) {
                    merge_json(&mut merged, overlay);
                }
            }
        }
    }
    serde_json::from_value(merged).map_err(|e| format!("Invalid doc_policy: {}", e))
}

async fn save_shop_config(
    conn: &TursoConn,
    profile_id: &str,
    key: &str,
    val_json: &str,
) -> Result<(), String> {
    let id = format!("cfg-{}-{}", profile_id, key);
    conn.execute(
        "INSERT INTO shop_configs (id, profile_id, config_key, config_val, updated_at) \
         VALUES (?1, ?2, ?3, ?4, strftime('%s','now')) \
         ON CONFLICT (profile_id, config_key) DO UPDATE SET \
            config_val = excluded.config_val, \
            updated_at = excluded.updated_at",
        crate::turso_params![
            id,
            profile_id.to_string(),
            key.to_string(),
            val_json.to_string()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn shop_get_po_desk_flags(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PoDeskFlags, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    Ok(get_po_desk_flags_inner(&conn, &profile_id).await)
}

#[tauri::command]
pub async fn shop_set_po_desk_flags(
    flags: PoDeskFlags,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PoDeskFlags, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let val = serde_json::to_string(&flags).map_err(|e| e.to_string())?;
    save_shop_config(&conn, &profile_id, "po_desk_flags", &val).await?;
    Ok(flags)
}

#[tauri::command]
pub async fn shop_get_doc_policy(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<DocPolicy, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    get_doc_policy_inner(&conn, &profile_id).await
}

#[tauri::command]
pub async fn shop_set_doc_policy(
    policy: Value,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<DocPolicy, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut merged = serde_json::to_value(DocPolicy::default()).map_err(|e| e.to_string())?;
    merge_json(&mut merged, policy);
    let validated: DocPolicy =
        serde_json::from_value(merged).map_err(|e| format!("Invalid doc_policy: {}", e))?;

    if !matches!(validated.matching.mode.as_str(), "none" | "two_way" | "three_way") {
        return Err("matching.mode must be one of: none, two_way, three_way".into());
    }
    if validated.matching.price_tol_pct < 0.0 || validated.matching.qty_tol_pct < 0.0 {
        return Err("Tolerances cannot be negative".into());
    }
    if !matches!(validated.credit_limit.as_str(), "warn" | "block" | "off") {
        return Err("credit_limit must be one of: warn, block, off".into());
    }

    let val_str = serde_json::to_string(&validated).map_err(|e| e.to_string())?;
    save_shop_config(&conn, &profile_id, "doc_policy", &val_str).await?;
    Ok(validated)
}

// ── Immutable Void / Reverse ──────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VoidDocumentResult {
    pub document_id: String,
    pub doc_number: String,
    pub status: String,
    pub reversal_entries: usize,
    pub stock_reversals: usize,
}

/// Void a posted shop document without deleting rows:
///   1. Posts balanced reversing journal entries (debit/credit swapped)
///   2. Appends reversing `shop_stock_ledger` movements (`movement_type = 'void_reversal'`)
///   3. Marks `status = 'void'`, `voided_at`, `voided_by`, `void_reason`
///   4. Logs a `voided` event in `shop_doc_events`
pub async fn void_document_inner(
    conn: &TursoConn,
    profile_id: &str,
    doc_id: &str,
    reason: &str,
    actor_type: &str,
    actor_id: &str,
) -> Result<VoidDocumentResult, String> {
    let clean_reason = reason.trim();
    if clean_reason.is_empty() {
        return Err("A void reason is required".into());
    }

    let (doc_type, doc_number, prev_status, grand_total) = {
        let mut rows = conn
            .query(
                "SELECT doc_type, doc_number, status, grand_total \
                 FROM shop_documents WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                crate::turso_params![doc_id.to_string(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(row)) = rows.next().await {
            (
                row.get::<String>(0).unwrap_or_default(),
                row.get::<String>(1).unwrap_or_default(),
                row.get::<String>(2).unwrap_or_default(),
                row.get::<f64>(3).unwrap_or(0.0),
            )
        } else {
            return Err("Document not found".into());
        }
    };

    if matches!(prev_status.as_str(), "void" | "cancelled") {
        return Err(format!("Document {} is already {}", doc_number, prev_status));
    }
    if prev_status == "draft" {
        return Err(
            "Draft documents have not been posted; delete or cancel the draft instead of voiding"
                .into(),
        );
    }

    let now = Utc::now().timestamp();

    // 1. Reverse journal entries (append-only; original entries remain intact).
    let reversal_entries =
        post_reversal_journal_entry(conn, profile_id, doc_id, clean_reason, now).await?;

    // 2. Reverse stock ledger movements (append-only).
    let mut stock_rows = conn
        .query(
            "SELECT item_id, variant_id, batch_id, warehouse_id, qty_in, qty_out, unit_cost \
             FROM shop_stock_ledger \
             WHERE profile_id = ?1 AND document_id = ?2 AND movement_type != 'void_reversal'",
            crate::turso_params![profile_id.to_string(), doc_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    struct OrigMove {
        item_id: String,
        variant_id: Option<String>,
        batch_id: Option<String>,
        warehouse_id: String,
        qty_in: f64,
        qty_out: f64,
        unit_cost: f64,
    }
    let mut moves = Vec::new();
    while let Ok(Some(row)) = stock_rows.next().await {
        moves.push(OrigMove {
            item_id: row.get(0).unwrap_or_default(),
            variant_id: row.get(1).ok(),
            batch_id: row.get(2).ok(),
            warehouse_id: row.get(3).unwrap_or_default(),
            qty_in: row.get(4).unwrap_or(0.0),
            qty_out: row.get(5).unwrap_or(0.0),
            unit_cost: row.get(6).unwrap_or(0.0),
        });
    }

    let mut stock_reversals = 0usize;
    if !moves.is_empty() {
        // Pre-fetch current balance per (item_id, warehouse_id)
        let mut bal_cache: HashMap<(String, String), f64> = HashMap::new();
        for m in &moves {
            let key = (m.item_id.clone(), m.warehouse_id.clone());
            if !bal_cache.contains_key(&key) {
                let mut b_rows = conn
                    .query(
                        "SELECT COALESCE(SUM(qty_in) - SUM(qty_out), 0.0) \
                         FROM shop_stock_ledger \
                         WHERE profile_id = ?1 AND item_id = ?2 AND warehouse_id = ?3",
                        crate::turso_params![
                            profile_id.to_string(),
                            m.item_id.clone(),
                            m.warehouse_id.clone()
                        ],
                    )
                    .await
                    .map_err(|e| e.to_string())?;
                let bal = if let Ok(Some(r)) = b_rows.next().await {
                    r.get::<f64>(0).unwrap_or(0.0)
                } else {
                    0.0
                };
                bal_cache.insert(key, bal);
            }
        }

        let mut values = Vec::with_capacity(moves.len());
        let mut params: Vec<TursoParam> = Vec::new();
        let note = format!("Void {} — {}", doc_number, clean_reason);

        for m in &moves {
            let rev_in = m.qty_out;
            let rev_out = m.qty_in;
            if rev_in.abs() < 0.0001 && rev_out.abs() < 0.0001 {
                continue;
            }
            let key = (m.item_id.clone(), m.warehouse_id.clone());
            let cur = *bal_cache.get(&key).unwrap_or(&0.0);
            let next_bal = cur + rev_in - rev_out;
            bal_cache.insert(key, next_bal);

            values.push("(?, ?, ?, ?, ?, ?, 'void_reversal', ?, ?, ?, ?, ?, ?, ?)".to_string());
            params.push(TursoParam::from(new_id("sl")));
            params.push(TursoParam::from(profile_id.to_string()));
            params.push(TursoParam::from(m.item_id.clone()));
            params.push(TursoParam::from(m.variant_id.clone()));
            params.push(TursoParam::from(m.batch_id.clone()));
            params.push(TursoParam::from(m.warehouse_id.clone()));
            params.push(TursoParam::from(rev_in));
            params.push(TursoParam::from(rev_out));
            params.push(TursoParam::from(next_bal));
            params.push(TursoParam::from(m.unit_cost));
            params.push(TursoParam::from(doc_id.to_string()));
            params.push(TursoParam::from(note.clone()));
            params.push(TursoParam::from(now));
            stock_reversals += 1;

            if let Some(ref bid) = m.batch_id {
                let delta = rev_in - rev_out;
                let _ = conn
                    .execute(
                        "UPDATE shop_item_batches SET qty_remaining = MAX(0, qty_remaining + ?1) WHERE id = ?2 AND profile_id = ?3",
                        crate::turso_params![delta, bid.clone(), profile_id.to_string()],
                    )
                    .await;
            }
            let var_id = m.variant_id.as_deref().unwrap_or(&m.item_id);
            let delta = rev_in - rev_out;
            let _ = conn
                .execute(
                    "UPDATE shop_item_variants SET stock_qty = MAX(0, stock_qty + ?1) WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![delta, var_id.to_string(), profile_id.to_string()],
                )
                .await;
        }

        if !values.is_empty() {
            let sql = format!(
                "INSERT INTO shop_stock_ledger \
                 (id, profile_id, item_id, variant_id, batch_id, warehouse_id, movement_type, \
                  qty_in, qty_out, balance_after, unit_cost, document_id, notes, created_at) \
                 VALUES {}",
                values.join(", ")
            );
            conn.execute(&sql, params)
                .await
                .map_err(|e| format!("void stock reversal: {}", e))?;
        }
    }

    // 3. Mark document void.
    conn.execute(
        "UPDATE shop_documents \
         SET status = 'void', voided_at = ?1, voided_by = ?2, void_reason = ?3, updated_at = ?1 \
         WHERE id = ?4 AND profile_id = ?5",
        crate::turso_params![
            now,
            actor_id.to_string(),
            clean_reason.to_string(),
            doc_id.to_string(),
            profile_id.to_string()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // 4. Append audit event.
    let before = json!({
        "doc_type": doc_type,
        "doc_number": doc_number,
        "status": prev_status,
        "grand_total": grand_total,
    })
    .to_string();
    let after = json!({
        "status": "void",
        "void_reason": clean_reason,
        "reversal_entries": reversal_entries,
        "stock_reversals": stock_reversals,
    })
    .to_string();
    let _ = log_doc_event(
        conn,
        profile_id,
        doc_id,
        "voided",
        actor_type,
        Some(actor_id),
        Some(&before),
        Some(&after),
        Some(clean_reason),
    )
    .await;

    Ok(VoidDocumentResult {
        document_id: doc_id.to_string(),
        doc_number,
        status: "void".to_string(),
        reversal_entries,
        stock_reversals,
    })
}

#[tauri::command]
pub async fn shop_void_document(
    doc_id: String,
    reason: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<VoidDocumentResult, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;
    void_document_inner(&conn, &profile_id, &doc_id, &reason, "user", &actor_id).await
}

// ── Chunked Purchase Journal Backfill ─────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BackfillResult {
    pub posted: usize,
    pub failed: usize,
    pub remaining: i64,
    pub errors: Vec<String>,
}

/// Posts historical `goods_receipt` and `vendor_bill` documents that do not yet have
/// a journal entry, in chunks (default 50) so Turso stays responsive.
#[tauri::command]
pub async fn shop_backfill_purchase_journals(
    batch_size: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<BackfillResult, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let limit = batch_size.unwrap_or(50).clamp(1, 200);

    let _ = crate::commands::fin::accounts::ensure_default_accounts(&conn, &profile_id).await;
    let _ = crate::commands::fin::accounts::ensure_purchase_accounts(&conn, &profile_id).await;

    let mut rows = conn
        .query(
            "SELECT d.id, d.doc_number FROM shop_documents d \
             WHERE d.profile_id = ?1 \
               AND d.doc_type IN ('goods_receipt', 'vendor_bill') \
               AND d.status IN ('confirmed', 'partial', 'paid', 'posted', 'matched') \
               AND d.id NOT IN ( \
                 SELECT document_id FROM fin_journal_entries \
                 WHERE profile_id = ?1 AND document_id IS NOT NULL \
                   AND narration NOT LIKE 'Payment received:%' \
                   AND narration NOT LIKE 'Refund issued:%' \
                   AND narration NOT LIKE 'Reversal:%' \
               ) \
             ORDER BY COALESCE(d.vendor_bill_date, d.doc_date, d.created_at) ASC \
             LIMIT ?2",
            crate::turso_params![profile_id.clone(), limit],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut todo = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        todo.push((
            row.get::<String>(0).unwrap_or_default(),
            row.get::<String>(1).unwrap_or_default(),
        ));
    }

    let mut posted = 0usize;
    let mut failed = 0usize;
    let mut errors = Vec::new();

    for (doc_id, doc_number) in todo {
        match post_document_to_journal(&conn, &profile_id, &doc_id).await {
            Ok(_) => {
                posted += 1;
                let _ = log_doc_event(
                    &conn,
                    &profile_id,
                    &doc_id,
                    "posted",
                    "automation",
                    Some("backfill"),
                    None,
                    None,
                    Some("Backfilled purchase journal entry"),
                )
                .await;
            }
            Err(e) => {
                failed += 1;
                if errors.len() < 20 {
                    errors.push(format!("{}: {}", doc_number, e));
                }
            }
        }
    }

    let remaining: i64 = {
        let mut r = conn
            .query(
                "SELECT COUNT(*) FROM shop_documents d \
                 WHERE d.profile_id = ?1 \
                   AND d.doc_type IN ('goods_receipt', 'vendor_bill') \
                   AND d.status IN ('confirmed', 'partial', 'paid', 'posted', 'matched') \
                   AND d.id NOT IN ( \
                     SELECT document_id FROM fin_journal_entries \
                     WHERE profile_id = ?1 AND document_id IS NOT NULL \
                       AND narration NOT LIKE 'Payment received:%' \
                       AND narration NOT LIKE 'Refund issued:%' \
                       AND narration NOT LIKE 'Reversal:%' \
                   )",
                crate::turso_params![profile_id],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(row)) = r.next().await {
            row.get::<i64>(0).unwrap_or(0)
        } else {
            0
        }
    };

    Ok(BackfillResult {
        posted,
        failed,
        remaining,
        errors,
    })
}

// ── Audit Event Listing ───────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocEvent {
    pub id: String,
    pub document_id: String,
    pub event: String,
    pub actor_type: String,
    pub actor_id: Option<String>,
    pub before_json: Option<String>,
    pub after_json: Option<String>,
    pub note: Option<String>,
    pub created_at: i64,
}

#[tauri::command]
pub async fn shop_list_doc_events(
    doc_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<DocEvent>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, document_id, event, actor_type, actor_id, before_json, after_json, note, created_at \
             FROM shop_doc_events \
             WHERE profile_id = ?1 AND document_id = ?2 \
             ORDER BY created_at DESC, id DESC LIMIT 200",
            crate::turso_params![profile_id, doc_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(DocEvent {
            id: row.get(0).unwrap_or_default(),
            document_id: row.get(1).unwrap_or_default(),
            event: row.get(2).unwrap_or_default(),
            actor_type: row.get(3).unwrap_or_default(),
            actor_id: row.get(4).ok(),
            before_json: row.get(5).ok(),
            after_json: row.get(6).ok(),
            note: row.get(7).ok(),
            created_at: row.get(8).unwrap_or(0),
        });
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_money_eq() {
        assert!(money_eq(100.00, 100.004, MONEY_TOL));
        assert!(!money_eq(100.00, 100.01, MONEY_TOL));
        assert!(money_eq(0.0, 0.0, MONEY_TOL));
    }

    #[test]
    fn test_doc_prefix() {
        assert_eq!(doc_prefix("purchase_order"), "PO");
        assert_eq!(doc_prefix("goods_receipt"), "GR");
        assert_eq!(doc_prefix("vendor_bill"), "VB");
        assert_eq!(doc_prefix("sales_order"), "SO");
        assert_eq!(doc_prefix("invoice"), "INV");
    }

    #[test]
    fn test_default_policy_and_flags() {
        let p = DocPolicy::default();
        assert_eq!(p.approval.customer_po.mode, "always");
        assert_eq!(p.approval.vendor_invoice.mode, "always");
        assert_eq!(p.approval.purchase_order.mode, "above_amount");
        assert_eq!(p.matching.mode, "three_way");
        assert_eq!(p.matching.price_tol_pct, 0.0);
        assert_eq!(p.matching.qty_tol_pct, 0.0);
        assert_eq!(p.credit_limit, "warn");

        let f = PoDeskFlags::default();
        assert!(!f.enabled);
        assert!(!f.purchase_accounting_enabled);
    }
}

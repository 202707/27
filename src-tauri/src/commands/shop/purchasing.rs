//! purchasing.rs — Purchase Chain commands (PO Desk Phase 2)
//! Path: src-tauri/src/commands/shop/purchasing.rs
//!
//! Full BusinessKit-native purchase chain:
//!   purchase_order -> goods_receipt (shop_receive_against_po) -> vendor_bill
//!   -> 2-way / 3-way match (shop_match_vendor_bill) -> post (shop_post_vendor_bill)
//!   -> payment (shop_record_vendor_payment) -> AP aging (shop_get_ap_aging)
//!
//! Rules:
//!   - UserDB only, strictly scoped by `profile_id`.
//!   - `purchase_order` is a commitment only and never posts to the journal.
//!   - Over-receipt beyond `doc_policy.matching.qty_tol_pct` is blocked.
//!   - `shop_match_vendor_bill` is strictly read-only (never writes).
//!   - Posting a bill requires match `pass` or explicit logged exception approval.

use crate::commands::fin::journal::post_document_to_journal;
use crate::commands::shop::doc_core::{
    check_duplicate_vendor_invoice, get_doc_policy_inner, is_purchase_accounting_enabled,
    log_doc_event, money_eq, next_doc_number, MONEY_TOL,
};
use crate::db::turso::{TursoConn, TursoParam};
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

fn new_id(prefix: &str) -> String {
    format!("{}_{}", prefix, &Uuid::new_v4().to_string().replace('-', "")[..12])
}

async fn default_warehouse_id(conn: &TursoConn, profile_id: &str) -> Result<String, String> {
    let mut rows = conn
        .query(
            "SELECT id FROM shop_warehouses WHERE profile_id = ?1 AND is_active = 1 \
             ORDER BY is_default DESC, name ASC LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Ok(Some(row)) = rows.next().await {
        return row.get::<String>(0).map_err(|e| e.to_string());
    }
    Err("No active warehouse found. Create a warehouse first.".to_string())
}

async fn team_member_count(conn: &TursoConn, profile_id: &str) -> i64 {
    if let Ok(mut rows) = conn
        .query(
            "SELECT COUNT(*) FROM team_access WHERE profile_id = ?1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            return row.get::<i64>(0).unwrap_or(0) + 1; // +1 for owner
        }
    }
    1
}

// ── Shared Types ──────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PurchaseDocHeader {
    pub id: String,
    pub doc_type: String,
    pub doc_number: String,
    pub ref_number: Option<String>,
    pub parent_id: Option<String>,
    pub parent_doc_number: Option<String>,
    pub vendor_id: Option<String>,
    pub vendor_name: Option<String>,
    pub vendor_email: Option<String>,
    pub warehouse_id: Option<String>,
    pub status: String,
    pub approval_status: Option<String>,
    pub approved_by: Option<String>,
    pub approved_at: Option<i64>,
    pub doc_date: i64,
    pub due_date: Option<i64>,
    pub requested_date: Option<i64>,
    pub vendor_bill_date: Option<i64>,
    pub subtotal: f64,
    pub tax_amount: f64,
    pub grand_total: f64,
    pub amount_paid: f64,
    pub amount_due: f64,
    pub notes: Option<String>,
    pub terms: Option<String>,
    pub ship_to: Option<String>,
    pub source: String,
    pub user_id: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PurchaseDocLine {
    pub id: String,
    pub item_id: String,
    pub item_name: Option<String>,
    pub sku: Option<String>,
    pub source_line_id: Option<String>,
    pub party_sku: Option<String>,
    pub description: Option<String>,
    pub qty: f64,
    pub qty_fulfilled: f64,
    pub qty_billed: f64,
    pub unit_price: f64,
    pub unit_cost: f64,
    pub discount_pct: f64,
    pub tax_rate_pct: f64,
    pub tax_amount: f64,
    pub line_total: f64,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BillExpenseLine {
    pub id: String,
    pub description: String,
    pub gl_account_id: Option<String>,
    pub gl_account_name: Option<String>,
    pub gl_source: Option<String>,
    pub amount: f64,
    pub tax_rate_id: Option<String>,
    pub tax_rate_pct: f64,
    pub tax_amount: f64,
    pub line_total: f64,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PurchaseDocDetail {
    pub header: PurchaseDocHeader,
    pub lines: Vec<PurchaseDocLine>,
    pub expense_lines: Vec<BillExpenseLine>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct PurchaseLineInput {
    pub item_id: String,
    pub source_line_id: Option<String>,
    pub party_sku: Option<String>,
    pub description: Option<String>,
    pub qty: f64,
    pub unit_price: f64,
    pub discount_pct: Option<f64>,
    pub tax_rate_pct: Option<f64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BillExpenseLineInput {
    pub description: String,
    pub gl_account_id: Option<String>,
    pub gl_source: Option<String>,
    pub amount: f64,
    pub tax_rate_id: Option<String>,
    pub tax_rate_pct: Option<f64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreatePurchaseOrderInput {
    pub vendor_id: String,
    pub warehouse_id: Option<String>,
    pub requested_date: Option<i64>,
    pub ship_to: Option<String>,
    pub notes: Option<String>,
    pub terms: Option<String>,
    pub source: Option<String>,
    pub lines: Vec<PurchaseLineInput>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdatePurchaseOrderInput {
    pub po_id: String,
    pub vendor_id: Option<String>,
    pub warehouse_id: Option<String>,
    pub requested_date: Option<i64>,
    pub ship_to: Option<String>,
    pub notes: Option<String>,
    pub terms: Option<String>,
    pub lines: Vec<PurchaseLineInput>,
}

fn calc_line(line: &PurchaseLineInput) -> (f64, f64, f64, f64) {
    let disc_pct = line.discount_pct.unwrap_or(0.0).clamp(0.0, 100.0);
    let tax_pct = line.tax_rate_pct.unwrap_or(0.0).max(0.0);
    let gross = line.qty * line.unit_price;
    let disc_amt = gross * disc_pct / 100.0;
    let taxable = (gross - disc_amt).max(0.0);
    let tax_amt = taxable * tax_pct / 100.0;
    let total = taxable + tax_amt;
    (disc_amt, taxable, tax_amt, total)
}

async fn fetch_doc_header(
    conn: &TursoConn,
    profile_id: &str,
    doc_id: &str,
    expected_type: Option<&str>,
) -> Result<PurchaseDocHeader, String> {
    let mut rows = conn
        .query(
            "SELECT d.id, d.doc_type, d.doc_number, d.ref_number, d.parent_id, \
                    (SELECT p.doc_number FROM shop_documents p WHERE p.id = d.parent_id AND p.profile_id = d.profile_id LIMIT 1), \
                    d.vendor_id, v.name, v.email, d.warehouse_id, d.status, \
                    d.approval_status, d.approved_by, d.approved_at, \
                    d.doc_date, d.due_date, d.requested_date, d.vendor_bill_date, \
                    d.subtotal, d.tax_amount, d.grand_total, d.amount_paid, d.amount_due, \
                    d.notes, d.terms, d.ship_to, COALESCE(d.source, 'manual'), d.user_id, \
                    d.created_at, d.updated_at \
             FROM shop_documents d \
             LEFT JOIN shop_vendors v ON v.id = d.vendor_id AND v.profile_id = d.profile_id \
             WHERE d.profile_id = ?1 AND d.id = ?2 \
               AND (?3 IS NULL OR d.doc_type = ?3) \
             LIMIT 1",
            crate::turso_params![
                profile_id.to_string(),
                doc_id.to_string(),
                expected_type.map(|s| s.to_string())
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(r)) = rows.next().await {
        Ok(PurchaseDocHeader {
            id: r.get(0).unwrap_or_default(),
            doc_type: r.get(1).unwrap_or_default(),
            doc_number: r.get(2).unwrap_or_default(),
            ref_number: r.get(3).ok(),
            parent_id: r.get(4).ok(),
            parent_doc_number: r.get(5).ok(),
            vendor_id: r.get(6).ok(),
            vendor_name: r.get(7).ok(),
            vendor_email: r.get(8).ok(),
            warehouse_id: r.get(9).ok(),
            status: r.get(10).unwrap_or_default(),
            approval_status: r.get(11).ok(),
            approved_by: r.get(12).ok(),
            approved_at: r.get(13).ok(),
            doc_date: r.get(14).unwrap_or(0),
            due_date: r.get(15).ok(),
            requested_date: r.get(16).ok(),
            vendor_bill_date: r.get(17).ok(),
            subtotal: r.get(18).unwrap_or(0.0),
            tax_amount: r.get(19).unwrap_or(0.0),
            grand_total: r.get(20).unwrap_or(0.0),
            amount_paid: r.get(21).unwrap_or(0.0),
            amount_due: r.get(22).unwrap_or(0.0),
            notes: r.get(23).ok(),
            terms: r.get(24).ok(),
            ship_to: r.get(25).ok(),
            source: r.get(26).unwrap_or_else(|_| "manual".to_string()),
            user_id: r.get(27).ok(),
            created_at: r.get(28).unwrap_or(0),
            updated_at: r.get(29).unwrap_or(0),
        })
    } else {
        Err("Document not found".to_string())
    }
}

async fn fetch_doc_lines(
    conn: &TursoConn,
    profile_id: &str,
    doc_id: &str,
) -> Result<Vec<PurchaseDocLine>, String> {
    let mut rows = conn
        .query(
            "SELECT l.id, l.item_id, i.name, i.sku, l.source_line_id, l.party_sku, l.description, \
                    l.qty, COALESCE(l.qty_fulfilled, 0), COALESCE(l.qty_billed, 0), \
                    l.unit_price, l.unit_cost, l.discount_pct, l.tax_rate_pct, l.tax_amount, \
                    l.line_total, l.sort_order \
             FROM shop_document_lines l \
             LEFT JOIN shop_items i ON i.id = l.item_id AND i.profile_id = l.profile_id \
             WHERE l.profile_id = ?1 AND l.document_id = ?2 \
             ORDER BY l.sort_order ASC, l.created_at ASC",
            crate::turso_params![profile_id.to_string(), doc_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        out.push(PurchaseDocLine {
            id: r.get(0).unwrap_or_default(),
            item_id: r.get(1).unwrap_or_default(),
            item_name: r.get(2).ok(),
            sku: r.get(3).ok(),
            source_line_id: r.get(4).ok(),
            party_sku: r.get(5).ok(),
            description: r.get(6).ok(),
            qty: r.get(7).unwrap_or(0.0),
            qty_fulfilled: r.get(8).unwrap_or(0.0),
            qty_billed: r.get(9).unwrap_or(0.0),
            unit_price: r.get(10).unwrap_or(0.0),
            unit_cost: r.get(11).unwrap_or(0.0),
            discount_pct: r.get(12).unwrap_or(0.0),
            tax_rate_pct: r.get(13).unwrap_or(0.0),
            tax_amount: r.get(14).unwrap_or(0.0),
            line_total: r.get(15).unwrap_or(0.0),
            sort_order: r.get(16).unwrap_or(0),
        });
    }
    Ok(out)
}

async fn fetch_expense_lines(
    conn: &TursoConn,
    profile_id: &str,
    doc_id: &str,
) -> Result<Vec<BillExpenseLine>, String> {
    let mut rows = conn
        .query(
            "SELECT e.id, e.description, e.gl_account_id, a.name, e.gl_source, \
                    e.amount, e.tax_rate_id, e.tax_rate_pct, e.tax_amount, e.line_total, e.sort_order \
             FROM shop_bill_expense_lines e \
             LEFT JOIN fin_accounts a ON a.id = e.gl_account_id AND a.profile_id = e.profile_id \
             WHERE e.profile_id = ?1 AND e.document_id = ?2 \
             ORDER BY e.sort_order ASC",
            crate::turso_params![profile_id.to_string(), doc_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        out.push(BillExpenseLine {
            id: r.get(0).unwrap_or_default(),
            description: r.get(1).unwrap_or_default(),
            gl_account_id: r.get(2).ok(),
            gl_account_name: r.get(3).ok(),
            gl_source: r.get(4).ok(),
            amount: r.get(5).unwrap_or(0.0),
            tax_rate_id: r.get(6).ok(),
            tax_rate_pct: r.get(7).unwrap_or(0.0),
            tax_amount: r.get(8).unwrap_or(0.0),
            line_total: r.get(9).unwrap_or(0.0),
            sort_order: r.get(10).unwrap_or(0),
        });
    }
    Ok(out)
}

async fn list_docs_by_type(
    conn: &TursoConn,
    profile_id: &str,
    doc_type: &str,
    status_filter: Option<&str>,
    limit: i64,
    offset: i64,
) -> Result<Vec<PurchaseDocHeader>, String> {
    let st = status_filter
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "all")
        .map(|s| s.to_string());
    let mut rows = conn
        .query(
            "SELECT d.id, d.doc_type, d.doc_number, d.ref_number, d.parent_id, \
                    (SELECT p.doc_number FROM shop_documents p WHERE p.id = d.parent_id AND p.profile_id = d.profile_id LIMIT 1), \
                    d.vendor_id, v.name, v.email, d.warehouse_id, d.status, \
                    d.approval_status, d.approved_by, d.approved_at, \
                    d.doc_date, d.due_date, d.requested_date, d.vendor_bill_date, \
                    d.subtotal, d.tax_amount, d.grand_total, d.amount_paid, d.amount_due, \
                    d.notes, d.terms, d.ship_to, COALESCE(d.source, 'manual'), d.user_id, \
                    d.created_at, d.updated_at \
             FROM shop_documents d \
             LEFT JOIN shop_vendors v ON v.id = d.vendor_id AND v.profile_id = d.profile_id \
             WHERE d.profile_id = ?1 AND d.doc_type = ?2 \
               AND (?3 IS NULL OR d.status = ?3) \
             ORDER BY d.created_at DESC LIMIT ?4 OFFSET ?5",
            crate::turso_params![
                profile_id.to_string(),
                doc_type.to_string(),
                st,
                limit.clamp(1, 200),
                offset.max(0)
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        out.push(PurchaseDocHeader {
            id: r.get(0).unwrap_or_default(),
            doc_type: r.get(1).unwrap_or_default(),
            doc_number: r.get(2).unwrap_or_default(),
            ref_number: r.get(3).ok(),
            parent_id: r.get(4).ok(),
            parent_doc_number: r.get(5).ok(),
            vendor_id: r.get(6).ok(),
            vendor_name: r.get(7).ok(),
            vendor_email: r.get(8).ok(),
            warehouse_id: r.get(9).ok(),
            status: r.get(10).unwrap_or_default(),
            approval_status: r.get(11).ok(),
            approved_by: r.get(12).ok(),
            approved_at: r.get(13).ok(),
            doc_date: r.get(14).unwrap_or(0),
            due_date: r.get(15).ok(),
            requested_date: r.get(16).ok(),
            vendor_bill_date: r.get(17).ok(),
            subtotal: r.get(18).unwrap_or(0.0),
            tax_amount: r.get(19).unwrap_or(0.0),
            grand_total: r.get(20).unwrap_or(0.0),
            amount_paid: r.get(21).unwrap_or(0.0),
            amount_due: r.get(22).unwrap_or(0.0),
            notes: r.get(23).ok(),
            terms: r.get(24).ok(),
            ship_to: r.get(25).ok(),
            source: r.get(26).unwrap_or_else(|_| "manual".to_string()),
            user_id: r.get(27).ok(),
            created_at: r.get(28).unwrap_or(0),
            updated_at: r.get(29).unwrap_or(0),
        });
    }
    Ok(out)
}

async fn insert_doc_lines_batch(
    conn: &TursoConn,
    profile_id: &str,
    doc_id: &str,
    lines: &[PurchaseLineInput],
) -> Result<(f64, f64, f64, f64), String> {
    if lines.is_empty() {
        return Ok((0.0, 0.0, 0.0, 0.0));
    }
    let mut subtotal = 0.0_f64;
    let mut total_disc = 0.0_f64;
    let mut total_tax = 0.0_f64;
    let mut grand_total = 0.0_f64;

    let mut placeholders = Vec::with_capacity(lines.len());
    let mut params: Vec<TursoParam> = Vec::new();
    for (idx, line) in lines.iter().enumerate() {
        if line.qty <= 0.0 || !line.qty.is_finite() {
            return Err(format!("Line {}: quantity must be > 0", idx + 1));
        }
        let (disc_amt, taxable, tax_amt, line_total) = calc_line(line);
        subtotal += line.qty * line.unit_price;
        total_disc += disc_amt;
        total_tax += tax_amt;
        grand_total += line_total;

        placeholders.push(
            "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)".to_string(),
        );
        params.push(TursoParam::from(new_id("docl")));
        params.push(TursoParam::from(profile_id.to_string()));
        params.push(TursoParam::from(doc_id.to_string()));
        params.push(TursoParam::from(line.item_id.clone()));
        params.push(TursoParam::from(line.source_line_id.clone()));
        params.push(TursoParam::from(line.party_sku.clone()));
        params.push(TursoParam::from(line.description.clone()));
        params.push(TursoParam::from(line.qty));
        params.push(TursoParam::from(line.unit_price));
        params.push(TursoParam::from(line.unit_price));
        params.push(TursoParam::from(line.discount_pct.unwrap_or(0.0)));
        params.push(TursoParam::from(disc_amt));
        params.push(TursoParam::from(taxable));
        params.push(TursoParam::from(line.tax_rate_pct.unwrap_or(0.0)));
        params.push(TursoParam::from(tax_amt));
        params.push(TursoParam::from(line_total));
        params.push(TursoParam::from(idx as i64));
    }

    let sql = format!(
        "INSERT INTO shop_document_lines \
         (id, profile_id, document_id, item_id, source_line_id, party_sku, description, \
          qty, unit_price, unit_cost, discount_pct, discount_amt, taxable_amt, \
          tax_rate_pct, tax_amount, line_total, sort_order) \
         VALUES {}",
        placeholders.join(", ")
    );
    conn.execute(&sql, params)
        .await
        .map_err(|e| format!("insert lines: {}", e))?;

    Ok((subtotal, total_disc, total_tax, grand_total))
}

// ── Purchase Orders ───────────────────────────────────────────────────────────

#[tauri::command]
pub async fn shop_create_purchase_order(
    data: CreatePurchaseOrderInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocDetail, String> {
    if data.lines.is_empty() {
        return Err("Purchase order needs at least one line".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let warehouse_id = match data.warehouse_id.filter(|w| !w.trim().is_empty()) {
        Some(w) => w,
        None => default_warehouse_id(&conn, &profile_id).await?,
    };
    let doc_number = next_doc_number(&conn, &profile_id, "purchase_order").await?;
    let doc_id = new_id("po");
    let now = Utc::now().timestamp();
    let source = data.source.unwrap_or_else(|| "manual".to_string());

    let mut subtotal = 0.0;
    let mut disc_total = 0.0;
    let mut tax_total = 0.0;
    let mut grand_total = 0.0;
    for l in &data.lines {
        let (d, _txb, t, lt) = calc_line(l);
        subtotal += l.qty * l.unit_price;
        disc_total += d;
        tax_total += t;
        grand_total += lt;
    }
    let taxable = (subtotal - disc_total).max(0.0);

    conn.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, doc_date, requested_date, \
          vendor_id, warehouse_id, channel, status, subtotal, discount_amt, taxable_amt, \
          tax_amount, grand_total, amount_paid, amount_due, notes, terms, ship_to, source, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?3, 'purchase_order', ?4, ?5, ?6, ?7, ?8, 'dashboard', 'draft', \
                 ?9, ?10, ?11, ?12, ?13, 0, ?13, ?14, ?15, ?16, ?17, ?5, ?5)",
        crate::turso_params![
            doc_id.clone(),
            profile_id.clone(),
            actor_id.clone(),
            doc_number.clone(),
            now,
            data.requested_date,
            data.vendor_id,
            warehouse_id,
            subtotal,
            disc_total,
            taxable,
            tax_total,
            grand_total,
            data.notes,
            data.terms,
            data.ship_to,
            source
        ],
    )
    .await
    .map_err(|e| format!("insert PO: {}", e))?;

    insert_doc_lines_batch(&conn, &profile_id, &doc_id, &data.lines).await?;

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &doc_id,
        "created",
        "user",
        Some(&actor_id),
        None,
        Some(&json!({ "doc_number": doc_number, "grand_total": grand_total }).to_string()),
        None,
    )
    .await;

    Ok(PurchaseDocDetail {
        header: fetch_doc_header(&conn, &profile_id, &doc_id, Some("purchase_order")).await?,
        lines: fetch_doc_lines(&conn, &profile_id, &doc_id).await?,
        expense_lines: Vec::new(),
    })
}

#[tauri::command]
pub async fn shop_update_purchase_order(
    data: UpdatePurchaseOrderInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocDetail, String> {
    if data.lines.is_empty() {
        return Err("Purchase order needs at least one line".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let existing = fetch_doc_header(&conn, &profile_id, &data.po_id, Some("purchase_order")).await?;
    if !matches!(existing.status.as_str(), "draft" | "pending_approval") {
        return Err(format!(
            "Only draft or pending_approval POs can be edited (status: {})",
            existing.status
        ));
    }

    conn.execute(
        "DELETE FROM shop_document_lines WHERE profile_id = ?1 AND document_id = ?2",
        crate::turso_params![profile_id.clone(), data.po_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let (subtotal, disc_total, tax_total, grand_total) =
        insert_doc_lines_batch(&conn, &profile_id, &data.po_id, &data.lines).await?;
    let taxable = (subtotal - disc_total).max(0.0);
    let now = Utc::now().timestamp();

    conn.execute(
        "UPDATE shop_documents SET \
         vendor_id = COALESCE(?1, vendor_id), \
         warehouse_id = COALESCE(?2, warehouse_id), \
         requested_date = ?3, ship_to = ?4, notes = ?5, terms = ?6, \
         subtotal = ?7, discount_amt = ?8, taxable_amt = ?9, tax_amount = ?10, \
         grand_total = ?11, amount_due = ?11, updated_by = ?12, updated_at = ?13 \
         WHERE id = ?14 AND profile_id = ?15",
        crate::turso_params![
            data.vendor_id,
            data.warehouse_id,
            data.requested_date,
            data.ship_to,
            data.notes,
            data.terms,
            subtotal,
            disc_total,
            taxable,
            tax_total,
            grand_total,
            actor_id.clone(),
            now,
            data.po_id.clone(),
            profile_id.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &data.po_id,
        "edited",
        "user",
        Some(&actor_id),
        Some(&json!({ "grand_total": existing.grand_total }).to_string()),
        Some(&json!({ "grand_total": grand_total }).to_string()),
        None,
    )
    .await;

    Ok(PurchaseDocDetail {
        header: fetch_doc_header(&conn, &profile_id, &data.po_id, Some("purchase_order")).await?,
        lines: fetch_doc_lines(&conn, &profile_id, &data.po_id).await?,
        expense_lines: Vec::new(),
    })
}

#[tauri::command]
pub async fn shop_list_purchase_orders(
    status_filter: Option<String>,
    limit: Option<i64>,
    offset: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<PurchaseDocHeader>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    list_docs_by_type(
        &conn,
        &profile_id,
        "purchase_order",
        status_filter.as_deref(),
        limit.unwrap_or(50),
        offset.unwrap_or(0),
    )
    .await
}

#[tauri::command]
pub async fn shop_get_purchase_order(
    po_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocDetail, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    Ok(PurchaseDocDetail {
        header: fetch_doc_header(&conn, &profile_id, &po_id, Some("purchase_order")).await?,
        lines: fetch_doc_lines(&conn, &profile_id, &po_id).await?,
        expense_lines: Vec::new(),
    })
}

#[tauri::command]
pub async fn shop_submit_purchase_order(
    po_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocHeader, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let po = fetch_doc_header(&conn, &profile_id, &po_id, Some("purchase_order")).await?;
    if po.status != "draft" {
        return Err(format!("Only draft POs can be submitted (status: {})", po.status));
    }

    let policy = get_doc_policy_inner(&conn, &profile_id).await?;
    let needs_approval = match policy.approval.purchase_order.mode.as_str() {
        "always" => true,
        "never" => false,
        _ => po.grand_total >= policy.approval.purchase_order.amount,
    };

    let now = Utc::now().timestamp();
    let (new_status, new_approval) = if needs_approval {
        ("pending_approval", "pending")
    } else {
        ("open", "approved")
    };

    conn.execute(
        "UPDATE shop_documents SET status = ?1, approval_status = ?2, \
         approved_by = CASE WHEN ?2 = 'approved' THEN ?3 ELSE approved_by END, \
         approved_at = CASE WHEN ?2 = 'approved' THEN ?4 ELSE approved_at END, \
         updated_at = ?4 \
         WHERE id = ?5 AND profile_id = ?6",
        crate::turso_params![
            new_status.to_string(),
            new_approval.to_string(),
            actor_id.clone(),
            now,
            po_id.clone(),
            profile_id.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &po_id,
        "submitted",
        "user",
        Some(&actor_id),
        Some(&json!({ "status": po.status }).to_string()),
        Some(&json!({ "status": new_status, "approval_status": new_approval }).to_string()),
        None,
    )
    .await;

    fetch_doc_header(&conn, &profile_id, &po_id, Some("purchase_order")).await
}

#[tauri::command]
pub async fn shop_approve_purchase_order(
    po_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocHeader, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let po = fetch_doc_header(&conn, &profile_id, &po_id, Some("purchase_order")).await?;
    if !matches!(po.status.as_str(), "draft" | "pending_approval") {
        return Err(format!("PO {} cannot be approved from status '{}'", po.doc_number, po.status));
    }

    let policy = get_doc_policy_inner(&conn, &profile_id).await?;
    if let Ok(access) = crate::rbac::get_user_access(&state, &profile_id).await {
        if !policy.approval.approver_roles.is_empty()
            && !policy.approval.approver_roles.iter().any(|r| r == &access.role)
        {
            return Err(format!(
                "Role '{}' is not allowed to approve purchase orders",
                access.role
            ));
        }
    }

    if policy.approval.require_different_approver
        && po.user_id.as_deref() == Some(actor_id.as_str())
        && team_member_count(&conn, &profile_id).await > 1
    {
        return Err("Creator cannot approve their own purchase order".to_string());
    }

    let now = Utc::now().timestamp();
    conn.execute(
        "UPDATE shop_documents SET status = 'open', approval_status = 'approved', \
         approved_by = ?1, approved_at = ?2, updated_by = ?1, updated_at = ?2 \
         WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![actor_id.clone(), now, po_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &po_id,
        "approved",
        "user",
        Some(&actor_id),
        Some(&json!({ "status": po.status }).to_string()),
        Some(&json!({ "status": "open", "approval_status": "approved" }).to_string()),
        None,
    )
    .await;

    fetch_doc_header(&conn, &profile_id, &po_id, Some("purchase_order")).await
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SendPoResult {
    pub po_id: String,
    pub doc_number: String,
    pub vendor_email: Option<String>,
    pub mailto_url: String,
    pub status: String,
}

#[tauri::command]
pub async fn shop_send_purchase_order(
    po_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<SendPoResult, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let po = fetch_doc_header(&conn, &profile_id, &po_id, Some("purchase_order")).await?;
    if !matches!(po.status.as_str(), "open" | "partial") {
        return Err(format!(
            "Approve PO {} before sending (status: {})",
            po.doc_number, po.status
        ));
    }

    let lines = fetch_doc_lines(&conn, &profile_id, &po_id).await?;
    let subject = format!("Purchase Order {}", po.doc_number);
    let mut body = format!(
        "Hello {},\n\nPlease find Purchase Order {} (Total: {:.2}).\n\nItems:\n",
        po.vendor_name.as_deref().unwrap_or("Vendor"),
        po.doc_number,
        po.grand_total
    );
    for l in &lines {
        let name = l.item_name.as_deref().or(l.description.as_deref()).unwrap_or(&l.item_id);
        body.push_str(&format!("- {} x {:.2} @ {:.2}\n", name, l.qty, l.unit_price));
    }
    let to = po.vendor_email.clone().unwrap_or_default();
    let mailto_url = format!(
        "mailto:{}?subject={}&body={}",
        urlencoding::encode(&to),
        urlencoding::encode(&subject),
        urlencoding::encode(&body)
    );

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &po_id,
        "sent",
        "user",
        Some(&actor_id),
        None,
        Some(&json!({ "channel": "mailto", "to": to }).to_string()),
        None,
    )
    .await;

    Ok(SendPoResult {
        po_id,
        doc_number: po.doc_number,
        vendor_email: po.vendor_email,
        mailto_url,
        status: po.status,
    })
}

#[tauri::command]
pub async fn shop_cancel_purchase_order(
    po_id: String,
    reason: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocHeader, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let po = fetch_doc_header(&conn, &profile_id, &po_id, Some("purchase_order")).await?;
    if matches!(po.status.as_str(), "received" | "closed" | "cancelled") {
        return Err(format!("PO {} cannot be cancelled from status '{}'", po.doc_number, po.status));
    }

    let now = Utc::now().timestamp();
    let clean_reason = reason.unwrap_or_else(|| "Cancelled by user".to_string());
    conn.execute(
        "UPDATE shop_documents SET status = 'cancelled', voided_at = ?1, voided_by = ?2, \
         void_reason = ?3, updated_at = ?1 WHERE id = ?4 AND profile_id = ?5",
        crate::turso_params![now, actor_id.clone(), clean_reason.clone(), po_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &po_id,
        "cancelled",
        "user",
        Some(&actor_id),
        Some(&json!({ "status": po.status }).to_string()),
        Some(&json!({ "status": "cancelled" }).to_string()),
        Some(&clean_reason),
    )
    .await;

    fetch_doc_header(&conn, &profile_id, &po_id, Some("purchase_order")).await
}

// ── Goods Receipt Against PO ──────────────────────────────────────────────────

#[derive(Debug, Clone, Deserialize)]
pub struct ReceiveAgainstPoLine {
    pub source_line_id: String,
    pub qty: f64,
    pub batch_no: Option<String>,
    pub expiry_date: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ReceiveAgainstPoInput {
    pub po_id: String,
    pub ref_number: Option<String>,
    pub vendor_bill_date: Option<i64>,
    pub notes: Option<String>,
    pub lines: Vec<ReceiveAgainstPoLine>,
}

#[tauri::command]
pub async fn shop_receive_against_po(
    data: ReceiveAgainstPoInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocDetail, String> {
    if data.lines.is_empty() {
        return Err("Select at least one line to receive".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let po = fetch_doc_header(&conn, &profile_id, &data.po_id, Some("purchase_order")).await?;
    if !matches!(po.status.as_str(), "open" | "partial") {
        return Err(format!(
            "PO {} must be open or partial to receive (status: {})",
            po.doc_number, po.status
        ));
    }

    check_duplicate_vendor_invoice(
        &conn,
        &profile_id,
        po.vendor_id.as_deref(),
        data.ref_number.as_deref(),
        None,
    )
    .await?;

    let policy = get_doc_policy_inner(&conn, &profile_id).await?;
    let po_lines = fetch_doc_lines(&conn, &profile_id, &data.po_id).await?;
    let po_map: HashMap<String, PurchaseDocLine> =
        po_lines.into_iter().map(|l| (l.id.clone(), l)).collect();

    // Validate quantities and over-receipt tolerance BEFORE writing.
    let mut validated: Vec<(PurchaseDocLine, &ReceiveAgainstPoLine)> = Vec::new();
    let mut gr_total = 0.0_f64;
    for rx in &data.lines {
        if rx.qty <= 0.0 || !rx.qty.is_finite() {
            return Err("Received quantity must be > 0".into());
        }
        let pl = po_map
            .get(&rx.source_line_id)
            .ok_or_else(|| format!("PO line '{}' not found", rx.source_line_id))?;
        let max_allowed = pl.qty * (1.0 + policy.matching.qty_tol_pct / 100.0);
        if pl.qty_fulfilled + rx.qty > max_allowed + MONEY_TOL {
            return Err(format!(
                "Over-receipt blocked on '{}': ordered {:.2}, already received {:.2}, attempting {:.2} (tolerance {:.1}%)",
                pl.item_name.as_deref().unwrap_or(&pl.item_id),
                pl.qty,
                pl.qty_fulfilled,
                rx.qty,
                policy.matching.qty_tol_pct
            ));
        }
        gr_total += rx.qty * pl.unit_price;
        validated.push((pl.clone(), rx));
    }

    let warehouse_id = match po.warehouse_id.clone().filter(|w| !w.trim().is_empty()) {
        Some(w) => w,
        None => default_warehouse_id(&conn, &profile_id).await?,
    };
    let gr_number = next_doc_number(&conn, &profile_id, "goods_receipt").await?;
    let gr_id = new_id("gr");
    let now = Utc::now().timestamp();

    conn.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, ref_number, parent_id, \
          vendor_bill_date, doc_date, vendor_id, warehouse_id, channel, status, \
          subtotal, taxable_amt, tax_amount, grand_total, amount_paid, amount_due, notes, source, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?3, 'goods_receipt', ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'dashboard', 'confirmed', \
                 ?11, ?11, 0, ?11, 0, ?11, ?12, 'manual', ?8, ?8)",
        crate::turso_params![
            gr_id.clone(),
            profile_id.clone(),
            actor_id.clone(),
            gr_number.clone(),
            data.ref_number,
            data.po_id.clone(),
            data.vendor_bill_date,
            now,
            po.vendor_id.clone(),
            warehouse_id.clone(),
            gr_total,
            data.notes.unwrap_or_else(|| format!("Receipt against {}", po.doc_number))
        ],
    )
    .await
    .map_err(|e| format!("insert GR: {}", e))?;

    // Batch fetch current stock balances for all received items in 1 query.
    let unique_ids: Vec<String> = validated
        .iter()
        .map(|(pl, _)| pl.item_id.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();
    let mut bal_map: HashMap<String, f64> = HashMap::new();
    if !unique_ids.is_empty() {
        let ph = vec!["?"; unique_ids.len()].join(", ");
        let mut bp = vec![
            TursoParam::from(profile_id.clone()),
            TursoParam::from(warehouse_id.clone()),
        ];
        for id in &unique_ids {
            bp.push(TursoParam::from(id.clone()));
        }
        let sql = format!(
            "SELECT item_id, COALESCE(SUM(qty_in) - SUM(qty_out), 0.0) \
             FROM shop_stock_ledger WHERE profile_id = ? AND warehouse_id = ? AND item_id IN ({}) GROUP BY item_id",
            ph
        );
        if let Ok(mut rows) = conn.query(&sql, bp).await {
            while let Ok(Some(r)) = rows.next().await {
                if let (Ok(iid), Ok(b)) = (r.get::<String>(0), r.get::<f64>(1)) {
                    bal_map.insert(iid, b);
                }
            }
        }
    }

    // Insert GR lines + stock ledger + update PO qty_fulfilled
    let mut sl_vals = Vec::with_capacity(validated.len());
    let mut sl_params: Vec<TursoParam> = Vec::new();
    let mut dl_vals = Vec::with_capacity(validated.len());
    let mut dl_params: Vec<TursoParam> = Vec::new();

    for (idx, (pl, rx)) in validated.iter().enumerate() {
        let cur_bal = *bal_map.get(&pl.item_id).unwrap_or(&0.0);
        let new_bal = cur_bal + rx.qty;
        bal_map.insert(pl.item_id.clone(), new_bal);

        sl_vals.push("(?, ?, ?, ?, 'purchase', ?, 0, ?, ?, ?, ?)".to_string());
        sl_params.push(TursoParam::from(new_id("sl")));
        sl_params.push(TursoParam::from(profile_id.clone()));
        sl_params.push(TursoParam::from(pl.item_id.clone()));
        sl_params.push(TursoParam::from(warehouse_id.clone()));
        sl_params.push(TursoParam::from(rx.qty));
        sl_params.push(TursoParam::from(new_bal));
        sl_params.push(TursoParam::from(pl.unit_price));
        sl_params.push(TursoParam::from(gr_id.clone()));
        sl_params.push(TursoParam::from(format!("PO {} receipt {}", po.doc_number, gr_number)));

        let line_total = rx.qty * pl.unit_price;
        dl_vals.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)".to_string());
        dl_params.push(TursoParam::from(new_id("docl")));
        dl_params.push(TursoParam::from(profile_id.clone()));
        dl_params.push(TursoParam::from(gr_id.clone()));
        dl_params.push(TursoParam::from(pl.item_id.clone()));
        dl_params.push(TursoParam::from(Some(pl.id.clone())));
        dl_params.push(TursoParam::from(pl.item_name.clone()));
        dl_params.push(TursoParam::from(rx.qty));
        dl_params.push(TursoParam::from(pl.unit_price));
        dl_params.push(TursoParam::from(pl.unit_price));
        dl_params.push(TursoParam::from(line_total));
        dl_params.push(TursoParam::from(idx as i64));
        dl_params.push(TursoParam::from(pl.party_sku.clone()));

        conn.execute(
            "UPDATE shop_document_lines SET qty_fulfilled = COALESCE(qty_fulfilled, 0) + ?1 \
             WHERE id = ?2 AND profile_id = ?3",
            crate::turso_params![rx.qty, pl.id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    conn.execute(
        &format!(
            "INSERT INTO shop_stock_ledger \
             (id, profile_id, item_id, warehouse_id, movement_type, qty_in, qty_out, \
              balance_after, unit_cost, document_id, notes) VALUES {}",
            sl_vals.join(", ")
        ),
        sl_params,
    )
    .await
    .map_err(|e| format!("insert ledger: {}", e))?;

    conn.execute(
        &format!(
            "INSERT INTO shop_document_lines \
             (id, profile_id, document_id, item_id, source_line_id, description, \
              qty, unit_price, unit_cost, line_total, sort_order, party_sku) VALUES {}",
            dl_vals.join(", ")
        ),
        dl_params,
    )
    .await
    .map_err(|e| format!("insert GR lines: {}", e))?;

    // Recompute PO status: received if all lines fulfilled within MONEY_TOL, else partial
    let updated_po_lines = fetch_doc_lines(&conn, &profile_id, &data.po_id).await?;
    let all_received = updated_po_lines
        .iter()
        .all(|l| l.qty_fulfilled + MONEY_TOL >= l.qty);
    let po_status = if all_received { "received" } else { "partial" };

    conn.execute(
        "UPDATE shop_documents SET status = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![po_status.to_string(), now, data.po_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Posts DR Inventory (1200) / CR GR/IR Clearing (2050) because parent_id is set
    if is_purchase_accounting_enabled(&conn, &profile_id).await {
        let _ = crate::commands::fin::accounts::ensure_purchase_accounts(&conn, &profile_id).await;
        let _ = post_document_to_journal(&conn, &profile_id, &gr_id).await;
    }

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &gr_id,
        "received",
        "user",
        Some(&actor_id),
        None,
        Some(&json!({ "po_id": data.po_id, "gr_number": gr_number, "total": gr_total }).to_string()),
        None,
    )
    .await;
    let _ = log_doc_event(
        &conn,
        &profile_id,
        &data.po_id,
        "received",
        "user",
        Some(&actor_id),
        Some(&json!({ "status": po.status }).to_string()),
        Some(&json!({ "status": po_status, "gr_number": gr_number }).to_string()),
        None,
    )
    .await;

    Ok(PurchaseDocDetail {
        header: fetch_doc_header(&conn, &profile_id, &gr_id, Some("goods_receipt")).await?,
        lines: fetch_doc_lines(&conn, &profile_id, &gr_id).await?,
        expense_lines: Vec::new(),
    })
}

// ── Vendor Bills & 2-Way / 3-Way Match ────────────────────────────────────────

#[derive(Debug, Clone, Deserialize)]
pub struct CreateVendorBillInput {
    pub vendor_id: String,
    pub parent_id: Option<String>, // PO id
    pub ref_number: String,        // Vendor invoice #
    pub vendor_bill_date: Option<i64>,
    pub due_date: Option<i64>,
    pub notes: Option<String>,
    pub source: Option<String>,
    pub lines: Vec<PurchaseLineInput>,
    #[serde(default)]
    pub expense_lines: Vec<BillExpenseLineInput>,
}

#[tauri::command]
pub async fn shop_create_vendor_bill(
    data: CreateVendorBillInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocDetail, String> {
    if data.lines.is_empty() && data.expense_lines.is_empty() {
        return Err("Vendor bill needs at least one item or expense line".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    check_duplicate_vendor_invoice(
        &conn,
        &profile_id,
        Some(&data.vendor_id),
        Some(&data.ref_number),
        None,
    )
    .await?;

    let doc_number = next_doc_number(&conn, &profile_id, "vendor_bill").await?;
    let doc_id = new_id("vb");
    let now = Utc::now().timestamp();
    let parent_id = data.parent_id.filter(|s| !s.trim().is_empty());

    let mut subtotal = 0.0_f64;
    let mut disc_total = 0.0_f64;
    let mut tax_total = 0.0_f64;
    let mut grand_total = 0.0_f64;

    for l in &data.lines {
        let (d, _txb, t, lt) = calc_line(l);
        subtotal += l.qty * l.unit_price;
        disc_total += d;
        tax_total += t;
        grand_total += lt;
    }
    for e in &data.expense_lines {
        let t = e.amount * e.tax_rate_pct.unwrap_or(0.0).max(0.0) / 100.0;
        subtotal += e.amount;
        tax_total += t;
        grand_total += e.amount + t;
    }
    let taxable = (subtotal - disc_total).max(0.0);

    conn.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, ref_number, parent_id, \
          vendor_bill_date, doc_date, due_date, vendor_id, channel, status, \
          subtotal, discount_amt, taxable_amt, tax_amount, grand_total, amount_paid, amount_due, \
          notes, source, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?3, 'vendor_bill', ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'dashboard', 'draft', \
                 ?11, ?12, ?13, ?14, ?15, 0, ?15, ?16, ?17, ?8, ?8)",
        crate::turso_params![
            doc_id.clone(),
            profile_id.clone(),
            actor_id.clone(),
            doc_number.clone(),
            data.ref_number,
            parent_id,
            data.vendor_bill_date,
            now,
            data.due_date,
            data.vendor_id,
            subtotal,
            disc_total,
            taxable,
            tax_total,
            grand_total,
            data.notes,
            data.source.unwrap_or_else(|| "manual".to_string())
        ],
    )
    .await
    .map_err(|e| format!("insert vendor_bill: {}", e))?;

    insert_doc_lines_batch(&conn, &profile_id, &doc_id, &data.lines).await?;

    if !data.expense_lines.is_empty() {
        let mut ph = Vec::with_capacity(data.expense_lines.len());
        let mut params: Vec<TursoParam> = Vec::new();
        for (idx, e) in data.expense_lines.iter().enumerate() {
            let tax_pct = e.tax_rate_pct.unwrap_or(0.0).max(0.0);
            let tax_amt = e.amount * tax_pct / 100.0;
            let lt = e.amount + tax_amt;
            ph.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)".to_string());
            params.push(TursoParam::from(new_id("exp_l")));
            params.push(TursoParam::from(profile_id.clone()));
            params.push(TursoParam::from(doc_id.clone()));
            params.push(TursoParam::from(e.description.clone()));
            params.push(TursoParam::from(e.gl_account_id.clone()));
            params.push(TursoParam::from(
                e.gl_source.clone().unwrap_or_else(|| "manual".to_string()),
            ));
            params.push(TursoParam::from(e.amount));
            params.push(TursoParam::from(e.tax_rate_id.clone()));
            params.push(TursoParam::from(tax_pct));
            params.push(TursoParam::from(tax_amt));
            params.push(TursoParam::from(lt));
            params.push(TursoParam::from(idx as i64));
        }
        let sql = format!(
            "INSERT INTO shop_bill_expense_lines \
             (id, profile_id, document_id, description, gl_account_id, gl_source, \
              amount, tax_rate_id, tax_rate_pct, tax_amount, line_total, sort_order) VALUES {}",
            ph.join(", ")
        );
        conn.execute(&sql, params)
            .await
            .map_err(|e| format!("insert expense lines: {}", e))?;
    }

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &doc_id,
        "created",
        "user",
        Some(&actor_id),
        None,
        Some(&json!({ "doc_number": doc_number, "grand_total": grand_total }).to_string()),
        None,
    )
    .await;

    Ok(PurchaseDocDetail {
        header: fetch_doc_header(&conn, &profile_id, &doc_id, Some("vendor_bill")).await?,
        lines: fetch_doc_lines(&conn, &profile_id, &doc_id).await?,
        expense_lines: fetch_expense_lines(&conn, &profile_id, &doc_id).await?,
    })
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatchLineReport {
    pub bill_line_id: String,
    pub item_id: String,
    pub item_name: Option<String>,
    pub source_line_id: Option<String>,
    pub ordered_qty: f64,
    pub received_qty: f64,
    pub billed_qty_prior: f64,
    pub bill_qty: f64,
    pub po_unit_price: f64,
    pub bill_unit_price: f64,
    pub price_variance_pct: f64,
    pub qty_ok: bool,
    pub price_ok: bool,
    pub status: String, // "pass" | "exception"
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VendorBillMatchReport {
    pub bill_id: String,
    pub bill_number: String,
    pub po_id: Option<String>,
    pub match_mode: String,
    pub price_tol_pct: f64,
    pub qty_tol_pct: f64,
    pub overall_status: String, // "pass" | "exception"
    pub lines: Vec<MatchLineReport>,
    pub expense_total: f64,
    pub missing_gl_count: usize,
    pub blocking_qty_exceeded: bool,
}

/// Strictly read-only 2-way / 3-way match evaluator for a vendor bill. Never writes.
pub async fn match_vendor_bill_inner(
    conn: &TursoConn,
    profile_id: &str,
    bill_id: &str,
) -> Result<VendorBillMatchReport, String> {
    let bill = fetch_doc_header(conn, profile_id, bill_id, Some("vendor_bill")).await?;
    let bill_lines = fetch_doc_lines(conn, profile_id, bill_id).await?;
    let exp_lines = fetch_expense_lines(conn, profile_id, bill_id).await?;
    let policy = get_doc_policy_inner(conn, profile_id).await?;

    let expense_total: f64 = exp_lines.iter().map(|e| e.amount).sum();
    let missing_gl_count = exp_lines
        .iter()
        .filter(|e| e.gl_account_id.as_deref().map(str::trim).unwrap_or("").is_empty())
        .count();

    let mode = policy.matching.mode.clone();
    if mode == "none" || bill.parent_id.is_none() {
        let lines = bill_lines
            .into_iter()
            .map(|l| MatchLineReport {
                bill_line_id: l.id,
                item_id: l.item_id,
                item_name: l.item_name,
                source_line_id: l.source_line_id,
                ordered_qty: 0.0,
                received_qty: 0.0,
                billed_qty_prior: 0.0,
                bill_qty: l.qty,
                po_unit_price: l.unit_price,
                bill_unit_price: l.unit_price,
                price_variance_pct: 0.0,
                qty_ok: true,
                price_ok: true,
                status: "pass".to_string(),
                reason: None,
            })
            .collect();
        let overall = if missing_gl_count > 0 { "exception" } else { "pass" };
        return Ok(VendorBillMatchReport {
            bill_id: bill.id,
            bill_number: bill.doc_number,
            po_id: bill.parent_id,
            match_mode: mode,
            price_tol_pct: policy.matching.price_tol_pct,
            qty_tol_pct: policy.matching.qty_tol_pct,
            overall_status: overall.to_string(),
            lines,
            expense_total,
            missing_gl_count,
            blocking_qty_exceeded: false,
        });
    }

    let po_id = bill.parent_id.clone().unwrap();
    let po_lines = fetch_doc_lines(conn, profile_id, &po_id).await?;
    let po_by_id: HashMap<String, &PurchaseDocLine> =
        po_lines.iter().map(|l| (l.id.clone(), l)).collect();
    let po_by_item: HashMap<String, &PurchaseDocLine> =
        po_lines.iter().map(|l| (l.item_id.clone(), l)).collect();

    let mut line_reports = Vec::new();
    let mut has_exception = missing_gl_count > 0;
    let mut blocking_qty_exceeded = false;

    for bl in &bill_lines {
        let po_line_opt = bl
            .source_line_id
            .as_ref()
            .and_then(|sid| po_by_id.get(sid))
            .copied()
            .or_else(|| po_by_item.get(&bl.item_id).copied());

        if let Some(pl) = po_line_opt {
            let base_qty = if mode == "three_way" {
                pl.qty_fulfilled
            } else {
                pl.qty
            };
            let max_qty = base_qty * (1.0 + policy.matching.qty_tol_pct / 100.0);
            let total_billed = pl.qty_billed + bl.qty;
            let qty_ok = total_billed <= max_qty + MONEY_TOL;
            if !qty_ok && mode == "three_way" {
                blocking_qty_exceeded = true;
            }

            let price_var_pct = if pl.unit_price > 0.0001 {
                ((bl.unit_price - pl.unit_price) / pl.unit_price) * 100.0
            } else if money_eq(bl.unit_price, pl.unit_price, MONEY_TOL) {
                0.0
            } else {
                100.0
            };
            let price_ok = price_var_pct.abs() <= policy.matching.price_tol_pct + 0.0001;

            let mut reasons = Vec::new();
            if !qty_ok {
                reasons.push(format!(
                    "Qty {:.2} (incl. prior {:.2}) exceeds {} qty {:.2}",
                    total_billed,
                    pl.qty_billed,
                    if mode == "three_way" { "received" } else { "ordered" },
                    base_qty
                ));
            }
            if !price_ok {
                reasons.push(format!(
                    "Price {:.2} vs PO {:.2} ({:+.2}%, tol {:.1}%)",
                    bl.unit_price, pl.unit_price, price_var_pct, policy.matching.price_tol_pct
                ));
            }

            let status = if qty_ok && price_ok {
                "pass"
            } else {
                has_exception = true;
                "exception"
            };
            line_reports.push(MatchLineReport {
                bill_line_id: bl.id.clone(),
                item_id: bl.item_id.clone(),
                item_name: bl.item_name.clone(),
                source_line_id: Some(pl.id.clone()),
                ordered_qty: pl.qty,
                received_qty: pl.qty_fulfilled,
                billed_qty_prior: pl.qty_billed,
                bill_qty: bl.qty,
                po_unit_price: pl.unit_price,
                bill_unit_price: bl.unit_price,
                price_variance_pct: (price_var_pct * 100.0).round() / 100.0,
                qty_ok,
                price_ok,
                status: status.to_string(),
                reason: if reasons.is_empty() {
                    None
                } else {
                    Some(reasons.join("; "))
                },
            });
        } else {
            has_exception = true;
            line_reports.push(MatchLineReport {
                bill_line_id: bl.id.clone(),
                item_id: bl.item_id.clone(),
                item_name: bl.item_name.clone(),
                source_line_id: bl.source_line_id.clone(),
                ordered_qty: 0.0,
                received_qty: 0.0,
                billed_qty_prior: 0.0,
                bill_qty: bl.qty,
                po_unit_price: 0.0,
                bill_unit_price: bl.unit_price,
                price_variance_pct: 0.0,
                qty_ok: false,
                price_ok: false,
                status: "exception".to_string(),
                reason: Some("Line not found on linked PO".to_string()),
            });
        }
    }

    Ok(VendorBillMatchReport {
        bill_id: bill.id,
        bill_number: bill.doc_number,
        po_id: Some(po_id),
        match_mode: mode,
        price_tol_pct: policy.matching.price_tol_pct,
        qty_tol_pct: policy.matching.qty_tol_pct,
        overall_status: if has_exception {
            "exception".to_string()
        } else {
            "pass".to_string()
        },
        lines: line_reports,
        expense_total,
        missing_gl_count,
        blocking_qty_exceeded,
    })
}

#[tauri::command]
pub async fn shop_match_vendor_bill(
    bill_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<VendorBillMatchReport, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    match_vendor_bill_inner(&conn, &profile_id, &bill_id).await
}

#[tauri::command]
pub async fn shop_post_vendor_bill(
    bill_id: String,
    exception_approved: Option<bool>,
    exception_reason: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocDetail, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let bill = fetch_doc_header(&conn, &profile_id, &bill_id, Some("vendor_bill")).await?;
    if !matches!(bill.status.as_str(), "draft" | "matched" | "exception" | "pending_approval") {
        return Err(format!(
            "Vendor bill {} cannot be posted from status '{}'",
            bill.doc_number, bill.status
        ));
    }

    let report = match_vendor_bill_inner(&conn, &profile_id, &bill_id).await?;
    if report.blocking_qty_exceeded {
        return Err("Cannot post vendor bill: billed quantity exceeds received quantity".into());
    }

    let is_exception = report.overall_status == "exception";
    if is_exception {
        let approved = exception_approved.unwrap_or(false);
        let reason = exception_reason.as_deref().unwrap_or("").trim();
        if !approved || reason.is_empty() {
            return Err(
                "Vendor bill has match exceptions; explicit exception approval and reason are required to post"
                    .into(),
            );
        }
    }

    // Update qty_billed on linked PO lines + bill line's qty_billed/source_line_id.
    for ml in &report.lines {
        if let Some(ref sid) = ml.source_line_id {
            conn.execute(
                "UPDATE shop_document_lines SET qty_billed = COALESCE(qty_billed, 0) + ?1 \
                 WHERE id = ?2 AND profile_id = ?3",
                crate::turso_params![ml.bill_qty, sid.clone(), profile_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
            conn.execute(
                "UPDATE shop_document_lines SET source_line_id = ?1, qty_billed = ?2 \
                 WHERE id = ?3 AND profile_id = ?4",
                crate::turso_params![sid.clone(), ml.bill_qty, ml.bill_line_id.clone(), profile_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        }
    }

    let now = Utc::now().timestamp();
    conn.execute(
        "UPDATE shop_documents SET status = 'posted', approval_status = 'approved', \
         approved_by = ?1, approved_at = ?2, updated_by = ?1, updated_at = ?2 \
         WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![actor_id.clone(), now, bill_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    if is_purchase_accounting_enabled(&conn, &profile_id).await {
        let _ = crate::commands::fin::accounts::ensure_purchase_accounts(&conn, &profile_id).await;
        post_document_to_journal(&conn, &profile_id, &bill_id).await?;
    }

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &bill_id,
        "posted",
        "user",
        Some(&actor_id),
        Some(&json!({ "status": bill.status, "match": report.overall_status }).to_string()),
        Some(&json!({ "status": "posted", "exception_approved": is_exception }).to_string()),
        exception_reason.as_deref(),
    )
    .await;

    Ok(PurchaseDocDetail {
        header: fetch_doc_header(&conn, &profile_id, &bill_id, Some("vendor_bill")).await?,
        lines: fetch_doc_lines(&conn, &profile_id, &bill_id).await?,
        expense_lines: fetch_expense_lines(&conn, &profile_id, &bill_id).await?,
    })
}

#[tauri::command]
pub async fn shop_list_vendor_bills(
    status_filter: Option<String>,
    limit: Option<i64>,
    offset: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<PurchaseDocHeader>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    list_docs_by_type(
        &conn,
        &profile_id,
        "vendor_bill",
        status_filter.as_deref(),
        limit.unwrap_or(50),
        offset.unwrap_or(0),
    )
    .await
}

#[tauri::command]
pub async fn shop_get_vendor_bill(
    bill_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PurchaseDocDetail, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    Ok(PurchaseDocDetail {
        header: fetch_doc_header(&conn, &profile_id, &bill_id, Some("vendor_bill")).await?,
        lines: fetch_doc_lines(&conn, &profile_id, &bill_id).await?,
        expense_lines: fetch_expense_lines(&conn, &profile_id, &bill_id).await?,
    })
}

// ── AP Aging ──────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApAgingVendorRow {
    pub vendor_id: String,
    pub vendor_name: String,
    pub bucket_0_30: f64,
    pub bucket_31_60: f64,
    pub bucket_61_90: f64,
    pub bucket_90_plus: f64,
    pub total_due: f64,
    pub bill_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApAgingReport {
    pub as_of: i64,
    pub total_0_30: f64,
    pub total_31_60: f64,
    pub total_61_90: f64,
    pub total_90_plus: f64,
    pub grand_total_due: f64,
    pub vendors: Vec<ApAgingVendorRow>,
}

#[tauri::command]
pub async fn shop_get_ap_aging(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ApAgingReport, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();

    let mut rows = conn
        .query(
            "SELECT COALESCE(d.vendor_id, 'unknown'), COALESCE(v.name, 'Unassigned Vendor'), \
                    COALESCE(d.due_date, d.vendor_bill_date, d.doc_date, d.created_at), \
                    COALESCE(d.amount_due, d.grand_total - COALESCE(d.amount_paid, 0)) \
             FROM shop_documents d \
             LEFT JOIN shop_vendors v ON v.id = d.vendor_id AND v.profile_id = d.profile_id \
             WHERE d.profile_id = ?1 \
               AND d.doc_type IN ('goods_receipt', 'vendor_bill') \
               AND d.status IN ('confirmed', 'posted', 'partial', 'matched') \
               AND COALESCE(d.amount_due, d.grand_total - COALESCE(d.amount_paid, 0)) > 0.005",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut by_vendor: HashMap<String, ApAgingVendorRow> = HashMap::new();
    let mut total_0_30 = 0.0;
    let mut total_31_60 = 0.0;
    let mut total_61_90 = 0.0;
    let mut total_90_plus = 0.0;

    while let Ok(Some(r)) = rows.next().await {
        let vid: String = r.get(0).unwrap_or_else(|_| "unknown".to_string());
        let vname: String = r.get(1).unwrap_or_else(|_| "Unassigned Vendor".to_string());
        let raw_due: i64 = r.get(2).unwrap_or(now);
        let due_ts = if raw_due > 20_000_000_000 { raw_due / 1000 } else { raw_due };
        let due: f64 = r.get(3).unwrap_or(0.0);
        let age_days = ((now - due_ts) / 86_400).max(0);

        let entry = by_vendor.entry(vid.clone()).or_insert(ApAgingVendorRow {
            vendor_id: vid,
            vendor_name: vname,
            bucket_0_30: 0.0,
            bucket_31_60: 0.0,
            bucket_61_90: 0.0,
            bucket_90_plus: 0.0,
            total_due: 0.0,
            bill_count: 0,
        });
        if age_days <= 30 {
            entry.bucket_0_30 += due;
            total_0_30 += due;
        } else if age_days <= 60 {
            entry.bucket_31_60 += due;
            total_31_60 += due;
        } else if age_days <= 90 {
            entry.bucket_61_90 += due;
            total_61_90 += due;
        } else {
            entry.bucket_90_plus += due;
            total_90_plus += due;
        }
        entry.total_due += due;
        entry.bill_count += 1;
    }

    let mut vendors: Vec<ApAgingVendorRow> = by_vendor.into_values().collect();
    vendors.sort_by(|a, b| b.total_due.partial_cmp(&a.total_due).unwrap_or(std::cmp::Ordering::Equal));

    Ok(ApAgingReport {
        as_of: now,
        total_0_30,
        total_31_60,
        total_61_90,
        total_90_plus,
        grand_total_due: total_0_30 + total_31_60 + total_61_90 + total_90_plus,
        vendors,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_calc_line_discount_and_tax() {
        let line = PurchaseLineInput {
            item_id: "i1".to_string(),
            source_line_id: None,
            party_sku: None,
            description: None,
            qty: 10.0,
            unit_price: 100.0,
            discount_pct: Some(10.0),
            tax_rate_pct: Some(18.0),
        };
        let (disc, taxable, tax, total) = calc_line(&line);
        assert!(money_eq(disc, 100.0, MONEY_TOL));
        assert!(money_eq(taxable, 900.0, MONEY_TOL));
        assert!(money_eq(tax, 162.0, MONEY_TOL));
        assert!(money_eq(total, 1062.0, MONEY_TOL));
    }
}

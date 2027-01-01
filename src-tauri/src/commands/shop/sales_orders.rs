//! sales_orders.rs — Sales Chain & Customer Part Numbers (PO Desk Phase 3)
//! Path: src-tauri/src/commands/shop/sales_orders.rs
//!
//! What lives here:
//!   - shop_create_sales_order() — draft SO with customer_po_number, requested_date, ship_to
//!   - shop_confirm_sales_order() — credit_limit policy check + stock availability + allow_backorder
//!   - shop_cancel_sales_order() — cancel open/draft/partial SO with audit log
//!   - shop_list_customer_items() / shop_upsert_customer_item() / shop_delete_customer_item()
//!
//! All queries are strictly scoped by `profile_id` on UserDB only.

use crate::commands::shop::doc_core::{
    get_doc_policy_inner, log_doc_event, next_doc_number, MONEY_TOL,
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

#[derive(Debug, Clone, Deserialize)]
pub struct SalesOrderLineInput {
    pub item_id: String,
    pub party_sku: Option<String>,
    pub description: Option<String>,
    pub qty: f64,
    pub unit_price: f64,
    pub discount_pct: Option<f64>,
    pub tax_rate_pct: Option<f64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateSalesOrderInput {
    pub customer_id: String,
    pub customer_po_number: Option<String>,
    pub requested_date: Option<i64>,
    pub ship_to: Option<String>,
    pub notes: Option<String>,
    pub source: Option<String>,
    pub lines: Vec<SalesOrderLineInput>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SalesOrderHeader {
    pub id: String,
    pub doc_number: String,
    pub customer_id: Option<String>,
    pub customer_po_number: Option<String>,
    pub requested_date: Option<i64>,
    pub ship_to: Option<String>,
    pub status: String,
    pub subtotal: f64,
    pub tax_amount: f64,
    pub grand_total: f64,
    pub notes: Option<String>,
    pub source: String,
    pub doc_date: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConfirmSalesOrderResult {
    pub order: SalesOrderHeader,
    pub warnings: Vec<String>,
}

fn calc_so_line(l: &SalesOrderLineInput) -> (f64, f64, f64, f64) {
    let disc_pct = l.discount_pct.unwrap_or(0.0).clamp(0.0, 100.0);
    let tax_pct = l.tax_rate_pct.unwrap_or(0.0).max(0.0);
    let gross = l.qty * l.unit_price;
    let disc = gross * disc_pct / 100.0;
    let taxable = (gross - disc).max(0.0);
    let tax = taxable * tax_pct / 100.0;
    (disc, taxable, tax, taxable + tax)
}

async fn fetch_so_header(
    conn: &TursoConn,
    profile_id: &str,
    order_id: &str,
) -> Result<SalesOrderHeader, String> {
    let mut rows = conn
        .query(
            "SELECT id, doc_number, customer_id, customer_po_number, requested_date, ship_to, \
                    status, subtotal, tax_amount, grand_total, notes, COALESCE(source, 'manual'), doc_date \
             FROM shop_documents \
             WHERE profile_id = ?1 AND id = ?2 AND doc_type IN ('sales_order', 'order') LIMIT 1",
            crate::turso_params![profile_id.to_string(), order_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Ok(Some(r)) = rows.next().await {
        Ok(SalesOrderHeader {
            id: r.get(0).unwrap_or_default(),
            doc_number: r.get(1).unwrap_or_default(),
            customer_id: r.get(2).ok(),
            customer_po_number: r.get(3).ok(),
            requested_date: r.get(4).ok(),
            ship_to: r.get(5).ok(),
            status: r.get(6).unwrap_or_default(),
            subtotal: r.get(7).unwrap_or(0.0),
            tax_amount: r.get(8).unwrap_or(0.0),
            grand_total: r.get(9).unwrap_or(0.0),
            notes: r.get(10).ok(),
            source: r.get(11).unwrap_or_else(|_| "manual".to_string()),
            doc_date: r.get(12).unwrap_or(0),
        })
    } else {
        Err("Sales order not found".to_string())
    }
}

#[tauri::command]
pub async fn shop_create_sales_order(
    data: CreateSalesOrderInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<SalesOrderHeader, String> {
    if data.lines.is_empty() {
        return Err("Sales order needs at least one line".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let doc_number = next_doc_number(&conn, &profile_id, "sales_order").await?;
    let doc_id = new_id("so");
    let now = Utc::now().timestamp();
    let source = data.source.unwrap_or_else(|| "manual".to_string());

    let mut subtotal = 0.0;
    let mut disc_total = 0.0;
    let mut tax_total = 0.0;
    let mut grand_total = 0.0;
    for l in &data.lines {
        if l.qty <= 0.0 || !l.qty.is_finite() {
            return Err("Sales order line quantity must be > 0".into());
        }
        let (d, _txb, t, lt) = calc_so_line(l);
        subtotal += l.qty * l.unit_price;
        disc_total += d;
        tax_total += t;
        grand_total += lt;
    }
    let taxable = (subtotal - disc_total).max(0.0);

    conn.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, user_id, updated_by, doc_type, doc_number, customer_id, \
          customer_po_number, requested_date, ship_to, channel, service_mode, status, \
          subtotal, discount_amt, taxable_amt, tax_amount, grand_total, amount_paid, amount_due, \
          notes, source, doc_date, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?3, 'sales_order', ?4, ?5, ?6, ?7, ?8, 'wholesale', 'delivery', 'draft', \
                 ?9, ?10, ?11, ?12, ?13, 0, ?13, ?14, ?15, ?16, ?16, ?16)",
        crate::turso_params![
            doc_id.clone(),
            profile_id.clone(),
            actor_id.clone(),
            doc_number.clone(),
            data.customer_id,
            data.customer_po_number,
            data.requested_date,
            data.ship_to,
            subtotal,
            disc_total,
            taxable,
            tax_total,
            grand_total,
            data.notes,
            source,
            now
        ],
    )
    .await
    .map_err(|e| format!("insert sales order: {}", e))?;

    let mut placeholders = Vec::with_capacity(data.lines.len());
    let mut params: Vec<TursoParam> = Vec::new();
    for (idx, l) in data.lines.iter().enumerate() {
        let (disc, txb, tax, lt) = calc_so_line(l);
        placeholders.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)".to_string());
        params.push(TursoParam::from(new_id("docl")));
        params.push(TursoParam::from(profile_id.clone()));
        params.push(TursoParam::from(doc_id.clone()));
        params.push(TursoParam::from(l.item_id.clone()));
        params.push(TursoParam::from(l.party_sku.clone()));
        params.push(TursoParam::from(l.description.clone()));
        params.push(TursoParam::from(l.qty));
        params.push(TursoParam::from(l.unit_price));
        params.push(TursoParam::from(l.discount_pct.unwrap_or(0.0)));
        params.push(TursoParam::from(disc));
        params.push(TursoParam::from(txb));
        params.push(TursoParam::from(l.tax_rate_pct.unwrap_or(0.0)));
        params.push(TursoParam::from(tax));
        params.push(TursoParam::from(lt));
        params.push(TursoParam::from(idx as i64));
    }
    let sql = format!(
        "INSERT INTO shop_document_lines \
         (id, profile_id, document_id, item_id, party_sku, description, qty, unit_price, \
          discount_pct, discount_amt, taxable_amt, tax_rate_pct, tax_amount, line_total, sort_order) \
         VALUES {}",
        placeholders.join(", ")
    );
    conn.execute(&sql, params)
        .await
        .map_err(|e| format!("insert SO lines: {}", e))?;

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

    fetch_so_header(&conn, &profile_id, &doc_id).await
}

/// Pure helper: checks whether confirming an SO exceeds the customer's credit limit.
fn evaluate_credit_limit(
    policy_mode: &str,
    credit_limit: f64,
    credit_used: f64,
    order_total: f64,
) -> (Option<String>, bool) {
    if policy_mode == "off" || credit_limit <= 0.0 {
        return (None, false);
    }
    let projected = credit_used + order_total;
    if projected > credit_limit + MONEY_TOL {
        let msg = format!(
            "Customer credit limit exceeded: limit {:.2}, current used {:.2}, order {:.2} (projected {:.2})",
            credit_limit, credit_used, order_total, projected
        );
        (Some(msg), policy_mode == "block")
    } else {
        (None, false)
    }
}

#[tauri::command]
pub async fn shop_confirm_sales_order(
    order_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ConfirmSalesOrderResult, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let so = fetch_so_header(&conn, &profile_id, &order_id).await?;
    if !matches!(so.status.as_str(), "draft" | "pending_approval") {
        return Err(format!("SO {} cannot be confirmed from status '{}'", so.doc_number, so.status));
    }

    let policy = get_doc_policy_inner(&conn, &profile_id).await?;
    let mut warnings = Vec::new();

    // 1. Credit limit check
    if let Some(ref cid) = so.customer_id {
        let mut crows = conn
            .query(
                "SELECT COALESCE(c.credit_limit, 0.0), \
                        COALESCE(c.credit_used, 0.0) + COALESCE(( \
                            SELECT SUM(d.amount_due) FROM shop_documents d \
                            WHERE d.profile_id = c.profile_id AND d.customer_id = c.id \
                              AND d.doc_type = 'invoice' AND d.status IN ('confirmed', 'partial') \
                        ), 0.0) \
                 FROM shop_customers c WHERE c.profile_id = ?1 AND c.id = ?2 LIMIT 1",
                crate::turso_params![profile_id.clone(), cid.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(r)) = crows.next().await {
            let limit: f64 = r.get(0).unwrap_or(0.0);
            let used: f64 = r.get(1).unwrap_or(0.0);
            let (msg_opt, block) = evaluate_credit_limit(&policy.credit_limit, limit, used, so.grand_total);
            if let Some(msg) = msg_opt {
                if block {
                    return Err(msg);
                }
                warnings.push(msg);
            }
        }
    }

    // 2. Stock availability + allow_backorder enforcement (batched in 2 queries)
    let mut lrows = conn
        .query(
            "SELECT l.item_id, l.qty, COALESCE(i.name, l.item_id), \
                    COALESCE(i.track_inventory, 1), COALESCE(i.allow_backorder, 0), COALESCE(i.item_type, 'physical') \
             FROM shop_document_lines l \
             LEFT JOIN shop_items i ON i.id = l.item_id AND i.profile_id = l.profile_id \
             WHERE l.profile_id = ?1 AND l.document_id = ?2",
            crate::turso_params![profile_id.clone(), order_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut lines = Vec::new();
    while let Ok(Some(r)) = lrows.next().await {
        lines.push((
            r.get::<String>(0).unwrap_or_default(),
            r.get::<f64>(1).unwrap_or(0.0),
            r.get::<String>(2).unwrap_or_default(),
            r.get::<i64>(3).unwrap_or(1),
            r.get::<i64>(4).unwrap_or(0),
            r.get::<String>(5).unwrap_or_else(|_| "physical".to_string()),
        ));
    }

    let tracked_ids: Vec<String> = lines
        .iter()
        .filter(|(_, _, _, track, _, itype)| *track == 1 && itype != "service")
        .map(|(id, _, _, _, _, _)| id.clone())
        .collect::<HashSet<_>>()
        .into_iter()
        .collect();

    if !tracked_ids.is_empty() {
        let ph = vec!["?"; tracked_ids.len()].join(", ");
        let mut on_hand_map: HashMap<String, f64> = HashMap::new();
        let mut reserved_map: HashMap<String, f64> = HashMap::new();

        let mut p1 = vec![TursoParam::from(profile_id.clone())];
        for id in &tracked_ids { p1.push(TursoParam::from(id.clone())); }
        let sql_oh = format!(
            "SELECT item_id, COALESCE(SUM(qty_in - qty_out), 0.0) \
             FROM shop_stock_ledger WHERE profile_id = ? AND item_id IN ({}) GROUP BY item_id",
            ph
        );
        if let Ok(mut rows) = conn.query(&sql_oh, p1).await {
            while let Ok(Some(r)) = rows.next().await {
                if let (Ok(id), Ok(q)) = (r.get::<String>(0), r.get::<f64>(1)) {
                    on_hand_map.insert(id, q);
                }
            }
        }

        let mut p2 = vec![TursoParam::from(profile_id.clone()), TursoParam::from(order_id.clone())];
        for id in &tracked_ids { p2.push(TursoParam::from(id.clone())); }
        let sql_res = format!(
            "SELECT l.item_id, COALESCE(SUM(MAX(0, l.qty - COALESCE(l.qty_billed, 0))), 0.0) \
             FROM shop_document_lines l \
             JOIN shop_documents d ON d.id = l.document_id AND d.profile_id = l.profile_id \
             WHERE d.profile_id = ? AND d.id != ? \
               AND d.doc_type IN ('sales_order', 'order') \
               AND d.status IN ('confirmed', 'partial', 'pending_approval', 'open') \
               AND l.item_id IN ({}) \
             GROUP BY l.item_id",
            ph
        );
        if let Ok(mut rows) = conn.query(&sql_res, p2).await {
            while let Ok(Some(r)) = rows.next().await {
                if let (Ok(id), Ok(q)) = (r.get::<String>(0), r.get::<f64>(1)) {
                    reserved_map.insert(id, q);
                }
            }
        }

        let mut blocked_items = Vec::new();
        for (item_id, qty, name, track, allow_bo, itype) in &lines {
            if *track != 1 || itype == "service" {
                continue;
            }
            let available = on_hand_map.get(item_id).copied().unwrap_or(0.0)
                - reserved_map.get(item_id).copied().unwrap_or(0.0);
            if *qty > available + MONEY_TOL {
                if *allow_bo == 0 {
                    blocked_items.push(format!("{} (need {:.2}, available {:.2})", name, qty, available));
                } else {
                    warnings.push(format!(
                        "Backorder allowed for {}: need {:.2}, available {:.2}",
                        name, qty, available
                    ));
                }
            }
        }
        if !blocked_items.is_empty() {
            return Err(format!(
                "Insufficient available stock (backorders disabled): {}",
                blocked_items.join(", ")
            ));
        }
    }

    let now = Utc::now().timestamp();
    conn.execute(
        "UPDATE shop_documents SET status = 'confirmed', updated_by = ?1, updated_at = ?2 \
         WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![actor_id.clone(), now, order_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &order_id,
        "approved",
        "user",
        Some(&actor_id),
        Some(&json!({ "status": so.status }).to_string()),
        Some(&json!({ "status": "confirmed", "warnings": warnings }).to_string()),
        None,
    )
    .await;

    Ok(ConfirmSalesOrderResult {
        order: fetch_so_header(&conn, &profile_id, &order_id).await?,
        warnings,
    })
}

#[tauri::command]
pub async fn shop_cancel_sales_order(
    order_id: String,
    reason: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<SalesOrderHeader, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let so = fetch_so_header(&conn, &profile_id, &order_id).await?;
    if matches!(so.status.as_str(), "invoiced" | "closed" | "cancelled") {
        return Err(format!("SO {} cannot be cancelled from status '{}'", so.doc_number, so.status));
    }

    let now = Utc::now().timestamp();
    let clean_reason = reason.unwrap_or_else(|| "Cancelled by user".to_string());
    conn.execute(
        "UPDATE shop_documents SET status = 'cancelled', voided_at = ?1, voided_by = ?2, \
         void_reason = ?3, updated_at = ?1 WHERE id = ?4 AND profile_id = ?5",
        crate::turso_params![now, actor_id.clone(), clean_reason.clone(), order_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &order_id,
        "cancelled",
        "user",
        Some(&actor_id),
        Some(&json!({ "status": so.status }).to_string()),
        Some(&json!({ "status": "cancelled" }).to_string()),
        Some(&clean_reason),
    )
    .await;

    fetch_so_header(&conn, &profile_id, &order_id).await
}

// ── Customer Part Numbers (shop_customer_items) ───────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomerItemMapping {
    pub id: String,
    pub customer_id: String,
    pub item_id: String,
    pub item_name: Option<String>,
    pub item_sku: Option<String>,
    pub customer_sku: String,
    pub customer_desc: Option<String>,
    pub agreed_price: Option<f64>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpsertCustomerItemInput {
    pub customer_id: String,
    pub item_id: String,
    pub customer_sku: String,
    pub customer_desc: Option<String>,
    pub agreed_price: Option<f64>,
}

#[tauri::command]
pub async fn shop_list_customer_items(
    customer_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CustomerItemMapping>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT ci.id, ci.customer_id, ci.item_id, i.name, i.sku, \
                    ci.customer_sku, ci.customer_desc, ci.agreed_price, ci.created_at \
             FROM shop_customer_items ci \
             LEFT JOIN shop_items i ON i.id = ci.item_id AND i.profile_id = ci.profile_id \
             WHERE ci.profile_id = ?1 AND ci.customer_id = ?2 \
             ORDER BY ci.customer_sku ASC",
            crate::turso_params![profile_id, customer_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        out.push(CustomerItemMapping {
            id: r.get(0).unwrap_or_default(),
            customer_id: r.get(1).unwrap_or_default(),
            item_id: r.get(2).unwrap_or_default(),
            item_name: r.get(3).ok(),
            item_sku: r.get(4).ok(),
            customer_sku: r.get(5).unwrap_or_default(),
            customer_desc: r.get(6).ok(),
            agreed_price: r.get(7).ok(),
            created_at: r.get(8).unwrap_or(0),
        });
    }
    Ok(out)
}

#[tauri::command]
pub async fn shop_upsert_customer_item(
    data: UpsertCustomerItemInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<CustomerItemMapping, String> {
    let sku = data.customer_sku.trim().to_string();
    if sku.is_empty() {
        return Err("Customer part number is required".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = new_id("ci");
    let now = Utc::now().timestamp();

    conn.execute(
        "INSERT INTO shop_customer_items \
         (id, profile_id, customer_id, item_id, customer_sku, customer_desc, agreed_price, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) \
         ON CONFLICT (profile_id, customer_id, customer_sku) DO UPDATE SET \
           item_id = excluded.item_id, \
           customer_desc = excluded.customer_desc, \
           agreed_price = excluded.agreed_price",
        crate::turso_params![
            id,
            profile_id.clone(),
            data.customer_id.clone(),
            data.item_id,
            sku.clone(),
            data.customer_desc,
            data.agreed_price,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT ci.id, ci.customer_id, ci.item_id, i.name, i.sku, \
                    ci.customer_sku, ci.customer_desc, ci.agreed_price, ci.created_at \
             FROM shop_customer_items ci \
             LEFT JOIN shop_items i ON i.id = ci.item_id AND i.profile_id = ci.profile_id \
             WHERE ci.profile_id = ?1 AND ci.customer_id = ?2 AND ci.customer_sku = ?3 LIMIT 1",
            crate::turso_params![profile_id, data.customer_id, sku],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Ok(Some(r)) = rows.next().await {
        Ok(CustomerItemMapping {
            id: r.get(0).unwrap_or_default(),
            customer_id: r.get(1).unwrap_or_default(),
            item_id: r.get(2).unwrap_or_default(),
            item_name: r.get(3).ok(),
            item_sku: r.get(4).ok(),
            customer_sku: r.get(5).unwrap_or_default(),
            customer_desc: r.get(6).ok(),
            agreed_price: r.get(7).ok(),
            created_at: r.get(8).unwrap_or(0),
        })
    } else {
        Err("Failed to read saved customer part number".into())
    }
}

#[tauri::command]
pub async fn shop_delete_customer_item(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM shop_customer_items WHERE profile_id = ?1 AND id = ?2",
        crate::turso_params![profile_id, id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_evaluate_credit_limit() {
        assert_eq!(evaluate_credit_limit("off", 1000.0, 900.0, 500.0), (None, false));
        assert_eq!(evaluate_credit_limit("block", 0.0, 900.0, 500.0), (None, false));
        assert_eq!(evaluate_credit_limit("block", 1000.0, 400.0, 600.0), (None, false));
        let (msg, blocked) = evaluate_credit_limit("warn", 1000.0, 900.0, 200.0);
        assert!(msg.is_some() && !blocked);
        let (msg2, blocked2) = evaluate_credit_limit("block", 1000.0, 900.0, 200.0);
        assert!(msg2.is_some() && blocked2);
    }
}

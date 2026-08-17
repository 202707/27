// src-tauri/src/commands/shop/customers.rs
//
// Phase 3 — Know Your People: Customers
//
// Commands:
//   shop_create_customer     → save new customer (+ crm_contacts row)
//   shop_list_customers      → list all active customers
//   shop_get_customer_detail → single customer + invoice history + totals
//   shop_update_customer     → update customer fields
//   shop_search_customers    → quick search for billing picker

use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

fn new_id(prefix: &str) -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros();
    format!("{}-{}", prefix, ts)
}

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Customer {
    pub id: String,
    pub contact_id: Option<String>,
    pub name: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub gstin: Option<String>,
    pub pan: Option<String>,
    pub dl_no: Option<String>,
    pub billing_addr: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub credit_limit: f64,
    pub credit_used: f64,
    pub loyalty_pts: f64,
    pub total_orders: i64,
    pub total_spent: f64,
    pub is_active: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomerDetail {
    #[serde(flatten)]
    pub customer: Customer,
    pub recent_invoices: Vec<RecentInvoice>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecentInvoice {
    pub id: String,
    pub doc_number: String,
    pub doc_date: i64,
    pub grand_total: f64,
    pub status: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateCustomerData {
    pub name: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub gstin: Option<String>,
    pub pan: Option<String>,
    pub dl_no: Option<String>,
    pub billing_addr: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub credit_limit: Option<f64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateCustomerData {
    pub id: String,
    pub name: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub gstin: Option<String>,
    pub pan: Option<String>,
    pub dl_no: Option<String>,
    pub billing_addr: Option<String>,
    pub city: Option<String>,
    pub state: Option<String>,
    pub credit_limit: Option<f64>,
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// Create a new customer (also writes a crm_contacts row).
#[tauri::command]
pub async fn shop_create_customer(
    data: CreateCustomerData,
    state: State<'_, Arc<AppState>>,
) -> Result<Customer, String> {
    if data.name.trim().is_empty() {
        return Err("Name is required".into());
    }
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let contact_id = new_id("ctc");
    let customer_id = new_id("cust");

    // 1. Insert crm_contacts (best-effort — table might not exist in all profiles)
    let _ = conn
        .execute(
            "INSERT OR IGNORE INTO crm_contacts \
         (id, profile_id, name, phone, email, contact_type) \
         VALUES (?, ?, ?, ?, ?, 'customer')",
            crate::turso_params![
                contact_id.clone(),
                profile_id.clone(),
                data.name.trim().to_string(),
                data.phone.clone().unwrap_or_default(),
                data.email.clone().unwrap_or_default()
            ],
        )
        .await;

    // 2. Insert shop_customers
    conn.execute(
        "INSERT INTO shop_customers \
         (id, profile_id, contact_id, name, phone, email, gstin, pan, dl_no, billing_addr, city, state, credit_limit, is_active) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)",
        crate::turso_params![
            customer_id.clone(),
            profile_id.clone(),
            contact_id,
            data.name.trim().to_string(),
            data.phone.clone().unwrap_or_default(),
            data.email.clone().unwrap_or_default(),
            data.gstin.clone().unwrap_or_default(),
            data.pan.clone().unwrap_or_default(),
            data.dl_no.clone().unwrap_or_default(),
            data.billing_addr.clone().unwrap_or_default(),
            data.city.clone().unwrap_or_default(),
            data.state.clone().unwrap_or_default(),
            data.credit_limit.unwrap_or(0.0)
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(Customer {
        id: customer_id,
        contact_id: None,
        name: data.name.trim().to_string(),
        phone: data.phone,
        email: data.email,
        gstin: data.gstin,
        pan: data.pan,
        dl_no: data.dl_no,
        billing_addr: data.billing_addr,
        city: data.city,
        state: data.state,
        credit_limit: data.credit_limit.unwrap_or(0.0),
        credit_used: 0.0,
        loyalty_pts: 0.0,
        total_orders: 0,
        total_spent: 0.0,
        is_active: 1,
        created_at: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs() as i64,
    })
}

/// List all active customers.
#[tauri::command]
pub async fn shop_list_customers(state: State<'_, Arc<AppState>>) -> Result<Vec<Customer>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, contact_id, name, phone, email, gstin, pan, dl_no, billing_addr, city, state, \
                credit_limit, credit_used, loyalty_pts, total_orders, total_spent, \
                is_active, created_at \
         FROM shop_customers \
         WHERE profile_id = ? AND is_active = 1 \
         ORDER BY name ASC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(Customer {
            id: row.get(0).unwrap_or_default(),
            contact_id: row.get(1).ok(),
            name: row.get(2).unwrap_or_default(),
            phone: row.get::<String>(3).ok().filter(|s| !s.is_empty()),
            email: row.get::<String>(4).ok().filter(|s| !s.is_empty()),
            gstin: row.get::<String>(5).ok().filter(|s| !s.is_empty()),
            pan: row.get::<String>(6).ok().filter(|s| !s.is_empty()),
            dl_no: row.get::<String>(7).ok().filter(|s| !s.is_empty()),
            billing_addr: row.get::<String>(8).ok().filter(|s| !s.is_empty()),
            city: row.get::<String>(9).ok().filter(|s| !s.is_empty()),
            state: row.get::<String>(10).ok().filter(|s| !s.is_empty()),
            credit_limit: row.get(11).unwrap_or(0.0),
            credit_used: row.get(12).unwrap_or(0.0),
            loyalty_pts: row.get(13).unwrap_or(0.0),
            total_orders: row.get(14).unwrap_or(0),
            total_spent: row.get(15).unwrap_or(0.0),
            is_active: row.get(16).unwrap_or(1),
            created_at: row.get(17).unwrap_or(0),
        });
    }
    Ok(out)
}

/// Quick search customers by name or phone for billing picker.
#[tauri::command]
pub async fn shop_search_customers(
    query: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<Customer>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let pattern = format!("%{}%", query.to_lowercase());
    let mut rows = conn
        .query(
            "SELECT id, contact_id, name, phone, email, gstin, pan, dl_no, billing_addr, city, state, \
                credit_limit, credit_used, loyalty_pts, total_orders, total_spent, \
                is_active, created_at \
         FROM shop_customers \
         WHERE profile_id = ? AND is_active = 1 \
           AND (LOWER(name) LIKE ? OR phone LIKE ? OR gstin LIKE ? OR dl_no LIKE ?) \
         ORDER BY name ASC LIMIT 10",
            crate::turso_params![profile_id, pattern.clone(), pattern.clone(), pattern.clone(), pattern],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(Customer {
            id: row.get(0).unwrap_or_default(),
            contact_id: row.get(1).ok(),
            name: row.get(2).unwrap_or_default(),
            phone: row.get::<String>(3).ok().filter(|s| !s.is_empty()),
            email: row.get::<String>(4).ok().filter(|s| !s.is_empty()),
            gstin: row.get::<String>(5).ok().filter(|s| !s.is_empty()),
            pan: row.get::<String>(6).ok().filter(|s| !s.is_empty()),
            dl_no: row.get::<String>(7).ok().filter(|s| !s.is_empty()),
            billing_addr: row.get::<String>(8).ok().filter(|s| !s.is_empty()),
            city: row.get::<String>(9).ok().filter(|s| !s.is_empty()),
            state: row.get::<String>(10).ok().filter(|s| !s.is_empty()),
            credit_limit: row.get(11).unwrap_or(0.0),
            credit_used: row.get(12).unwrap_or(0.0),
            loyalty_pts: row.get(13).unwrap_or(0.0),
            total_orders: row.get(14).unwrap_or(0),
            total_spent: row.get(15).unwrap_or(0.0),
            is_active: row.get(16).unwrap_or(1),
            created_at: row.get(17).unwrap_or(0),
        });
    }
    Ok(out)
}

/// Get a single customer with their recent invoice history.
#[tauri::command]
pub async fn shop_get_customer_detail(
    customer_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<CustomerDetail, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, contact_id, name, phone, email, gstin, pan, dl_no, billing_addr, city, state, \
                credit_limit, credit_used, loyalty_pts, total_orders, total_spent, \
                is_active, created_at \
         FROM shop_customers WHERE id = ? AND profile_id = ? LIMIT 1",
            crate::turso_params![customer_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let customer = if let Ok(Some(row)) = rows.next().await {
        Customer {
            id: row.get(0).unwrap_or_default(),
            contact_id: row.get(1).ok(),
            name: row.get(2).unwrap_or_default(),
            phone: row.get::<String>(3).ok().filter(|s| !s.is_empty()),
            email: row.get::<String>(4).ok().filter(|s| !s.is_empty()),
            gstin: row.get::<String>(5).ok().filter(|s| !s.is_empty()),
            pan: row.get::<String>(6).ok().filter(|s| !s.is_empty()),
            dl_no: row.get::<String>(7).ok().filter(|s| !s.is_empty()),
            billing_addr: row.get::<String>(8).ok().filter(|s| !s.is_empty()),
            city: row.get::<String>(9).ok().filter(|s| !s.is_empty()),
            state: row.get::<String>(10).ok().filter(|s| !s.is_empty()),
            credit_limit: row.get(11).unwrap_or(0.0),
            credit_used: row.get(12).unwrap_or(0.0),
            loyalty_pts: row.get(13).unwrap_or(0.0),
            total_orders: row.get(14).unwrap_or(0),
            total_spent: row.get(15).unwrap_or(0.0),
            is_active: row.get(16).unwrap_or(1),
            created_at: row.get(17).unwrap_or(0),
        }
    } else {
        return Err("Customer not found".into());
    };

    // Recent invoices (last 20)
    let mut inv_rows = conn
        .query(
            "SELECT id, doc_number, doc_date, grand_total, status \
         FROM shop_documents \
         WHERE profile_id = ? AND customer_id = ? AND doc_type = 'invoice' \
         ORDER BY doc_date DESC LIMIT 20",
            crate::turso_params![profile_id, customer_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut recent_invoices = Vec::new();
    while let Ok(Some(row)) = inv_rows.next().await {
        recent_invoices.push(RecentInvoice {
            id: row.get(0).unwrap_or_default(),
            doc_number: row.get(1).unwrap_or_default(),
            doc_date: row.get(2).unwrap_or(0),
            grand_total: row.get(3).unwrap_or(0.0),
            status: row.get(4).unwrap_or_default(),
        });
    }

    Ok(CustomerDetail {
        customer,
        recent_invoices,
    })
}

/// Update customer fields.
#[tauri::command]
pub async fn shop_update_customer(
    data: UpdateCustomerData,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    if data.name.trim().is_empty() {
        return Err("Name is required".into());
    }
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_customers \
         SET name = ?, phone = ?, email = ?, gstin = ?, pan = ?, dl_no = ?, billing_addr = ?, city = ?, state = ?, credit_limit = ?, updated_at = strftime('%s','now') \
         WHERE id = ? AND profile_id = ?",
        crate::turso_params![
            data.name.trim().to_string(),
            data.phone.unwrap_or_default(),
            data.email.unwrap_or_default(),
            data.gstin.unwrap_or_default(),
            data.pan.unwrap_or_default(),
            data.dl_no.unwrap_or_default(),
            data.billing_addr.unwrap_or_default(),
            data.city.unwrap_or_default(),
            data.state.unwrap_or_default(),
            data.credit_limit.unwrap_or(0.0),
            data.id,
            profile_id
        ],
    ).await.map_err(|e| e.to_string())?;

    Ok(())
}

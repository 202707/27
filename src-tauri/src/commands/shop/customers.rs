// src-tauri/src/commands/shop/customers.rs
//
// Phase 3 & Phase 4C — Know Your People: Customers & CRM Capabilities
//
// Commands:
//   shop_create_customer              → save new customer (+ crm_contacts row)
//   shop_list_customers               → list all active customers
//   shop_get_customer_detail          → single customer + invoice history + totals
//   shop_update_customer              → update customer fields
//   shop_update_customer_preferences  → atomic update of marketing, tax, notes, tags, addresses, store credit
//   shop_search_customers             → quick search for billing picker
//   shop_get_customer_billing_context → credit limit, store credit, marketing, and prior unpaid invoices
//   shop_list_tags                    → list customer/product tags
//   shop_create_tag                   → create a new tag

use crate::commands::fin::journal::{account_id_by_code, post_journal_entry};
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
pub struct CreditLedgerEntry {
    pub id: String,
    pub customer_id: String,
    pub entry_type: String,
    pub amount: f64,
    pub balance_after: f64,
    pub document_id: Option<String>,
    pub payment_id: Option<String>,
    pub notes: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct AdjustCreditData {
    pub customer_id: String,
    pub delta_amount: f64,
    pub entry_type: Option<String>,
    pub document_id: Option<String>,
    pub notes: Option<String>,
}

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
    pub store_credit: f64,
    pub loyalty_pts: f64,
    pub total_orders: i64,
    pub total_spent: f64,
    pub notes: Option<String>,
    pub tags: Option<String>,
    pub collect_taxes: i64,
    pub accepts_email_marketing: i64,
    pub accepts_sms_marketing: i64,
    pub addresses: Option<String>,
    pub gst_supply_type: Option<String>,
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
    pub store_credit: Option<f64>,
    pub notes: Option<String>,
    pub tags: Option<String>,
    pub collect_taxes: Option<i64>,
    pub accepts_email_marketing: Option<i64>,
    pub accepts_sms_marketing: Option<i64>,
    pub addresses: Option<String>,
    pub gst_supply_type: Option<String>,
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
    pub store_credit: Option<f64>,
    pub notes: Option<String>,
    pub tags: Option<String>,
    pub collect_taxes: Option<i64>,
    pub accepts_email_marketing: Option<i64>,
    pub accepts_sms_marketing: Option<i64>,
    pub addresses: Option<String>,
    pub gst_supply_type: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateCustomerPreferencesData {
    pub customer_id: String,
    pub accepts_email_marketing: Option<i64>,
    pub accepts_sms_marketing: Option<i64>,
    pub collect_taxes: Option<i64>,
    pub store_credit: Option<f64>,
    pub notes: Option<String>,
    pub tags: Option<String>,
    pub addresses: Option<String>,
    pub gst_supply_type: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopTag {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
    pub tag_type: String,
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

    // 1. Insert crm_contacts (best-effort)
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

    let tags = data.tags.unwrap_or_else(|| "[]".to_string());
    let addresses = data.addresses.unwrap_or_else(|| "[]".to_string());
    let collect_taxes = data.collect_taxes.unwrap_or(1);
    let accepts_email_marketing = data.accepts_email_marketing.unwrap_or(0);
    let accepts_sms_marketing = data.accepts_sms_marketing.unwrap_or(0);
    let gst_supply_type = data.gst_supply_type.unwrap_or_else(|| "regular".to_string());
    let store_credit = data.store_credit.unwrap_or(0.0);

    // 2. Insert shop_customers
    conn.execute(
        "INSERT INTO shop_customers \
         (id, profile_id, contact_id, name, phone, email, gstin, pan, dl_no, billing_addr, city, state, \
          credit_limit, store_credit, notes, tags, collect_taxes, accepts_email_marketing, accepts_sms_marketing, addresses, gst_supply_type, is_active) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)",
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
            data.credit_limit.unwrap_or(0.0),
            store_credit,
            data.notes.clone().unwrap_or_default(),
            tags.clone(),
            collect_taxes,
            accepts_email_marketing,
            accepts_sms_marketing,
            addresses.clone(),
            gst_supply_type.clone()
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
        store_credit,
        loyalty_pts: 0.0,
        total_orders: 0,
        total_spent: 0.0,
        notes: data.notes,
        tags: Some(tags),
        collect_taxes,
        accepts_email_marketing,
        accepts_sms_marketing,
        addresses: Some(addresses),
        gst_supply_type: Some(gst_supply_type),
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
                COALESCE(credit_limit, 0.0), COALESCE(credit_used, 0.0), COALESCE(loyalty_pts, 0.0), \
                COALESCE(total_orders, 0), COALESCE(total_spent, 0.0), \
                COALESCE(is_active, 1), COALESCE(created_at, 0), \
                COALESCE(store_credit, 0.0), notes, COALESCE(tags, '[]'), \
                COALESCE(collect_taxes, 1), \
                COALESCE(accepts_email_marketing, 0), COALESCE(accepts_sms_marketing, 0), \
                COALESCE(addresses, '[]'), COALESCE(gst_supply_type, 'regular') \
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
            id: row.get::<Option<String>>(0).ok().flatten().unwrap_or_default(),
            contact_id: row.get::<Option<String>>(1).ok().flatten(),
            name: row.get::<Option<String>>(2).ok().flatten().unwrap_or_default(),
            phone: row.get::<Option<String>>(3).ok().flatten().filter(|s| !s.is_empty()),
            email: row.get::<Option<String>>(4).ok().flatten().filter(|s| !s.is_empty()),
            gstin: row.get::<Option<String>>(5).ok().flatten().filter(|s| !s.is_empty()),
            pan: row.get::<Option<String>>(6).ok().flatten().filter(|s| !s.is_empty()),
            dl_no: row.get::<Option<String>>(7).ok().flatten().filter(|s| !s.is_empty()),
            billing_addr: row.get::<Option<String>>(8).ok().flatten().filter(|s| !s.is_empty()),
            city: row.get::<Option<String>>(9).ok().flatten().filter(|s| !s.is_empty()),
            state: row.get::<Option<String>>(10).ok().flatten().filter(|s| !s.is_empty()),
            credit_limit: row.get::<Option<f64>>(11).ok().flatten().unwrap_or(0.0),
            credit_used: row.get::<Option<f64>>(12).ok().flatten().unwrap_or(0.0),
            loyalty_pts: row.get::<Option<f64>>(13).ok().flatten().unwrap_or(0.0),
            total_orders: row.get::<Option<i64>>(14).ok().flatten().unwrap_or(0),
            total_spent: row.get::<Option<f64>>(15).ok().flatten().unwrap_or(0.0),
            is_active: row.get::<Option<i64>>(16).ok().flatten().unwrap_or(1),
            created_at: row.get::<Option<i64>>(17).ok().flatten().unwrap_or(0),
            store_credit: row.get::<Option<f64>>(18).ok().flatten().unwrap_or(0.0),
            notes: row.get::<Option<String>>(19).ok().flatten().filter(|s| !s.is_empty()),
            tags: row.get::<Option<String>>(20).ok().flatten(),
            collect_taxes: row.get::<Option<i64>>(21).ok().flatten().unwrap_or(1),
            accepts_email_marketing: row.get::<Option<i64>>(22).ok().flatten().unwrap_or(0),
            accepts_sms_marketing: row.get::<Option<i64>>(23).ok().flatten().unwrap_or(0),
            addresses: row.get::<Option<String>>(24).ok().flatten(),
            gst_supply_type: row.get::<Option<String>>(25).ok().flatten().or_else(|| Some("regular".to_string())),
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
                COALESCE(credit_limit, 0.0), COALESCE(credit_used, 0.0), COALESCE(loyalty_pts, 0.0), \
                COALESCE(total_orders, 0), COALESCE(total_spent, 0.0), \
                COALESCE(is_active, 1), COALESCE(created_at, 0), \
                COALESCE(store_credit, 0.0), notes, COALESCE(tags, '[]'), \
                COALESCE(collect_taxes, 1), \
                COALESCE(accepts_email_marketing, 0), COALESCE(accepts_sms_marketing, 0), \
                COALESCE(addresses, '[]'), COALESCE(gst_supply_type, 'regular') \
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
            id: row.get::<Option<String>>(0).ok().flatten().unwrap_or_default(),
            contact_id: row.get::<Option<String>>(1).ok().flatten(),
            name: row.get::<Option<String>>(2).ok().flatten().unwrap_or_default(),
            phone: row.get::<Option<String>>(3).ok().flatten().filter(|s| !s.is_empty()),
            email: row.get::<Option<String>>(4).ok().flatten().filter(|s| !s.is_empty()),
            gstin: row.get::<Option<String>>(5).ok().flatten().filter(|s| !s.is_empty()),
            pan: row.get::<Option<String>>(6).ok().flatten().filter(|s| !s.is_empty()),
            dl_no: row.get::<Option<String>>(7).ok().flatten().filter(|s| !s.is_empty()),
            billing_addr: row.get::<Option<String>>(8).ok().flatten().filter(|s| !s.is_empty()),
            city: row.get::<Option<String>>(9).ok().flatten().filter(|s| !s.is_empty()),
            state: row.get::<Option<String>>(10).ok().flatten().filter(|s| !s.is_empty()),
            credit_limit: row.get::<Option<f64>>(11).ok().flatten().unwrap_or(0.0),
            credit_used: row.get::<Option<f64>>(12).ok().flatten().unwrap_or(0.0),
            loyalty_pts: row.get::<Option<f64>>(13).ok().flatten().unwrap_or(0.0),
            total_orders: row.get::<Option<i64>>(14).ok().flatten().unwrap_or(0),
            total_spent: row.get::<Option<f64>>(15).ok().flatten().unwrap_or(0.0),
            is_active: row.get::<Option<i64>>(16).ok().flatten().unwrap_or(1),
            created_at: row.get::<Option<i64>>(17).ok().flatten().unwrap_or(0),
            store_credit: row.get::<Option<f64>>(18).ok().flatten().unwrap_or(0.0),
            notes: row.get::<Option<String>>(19).ok().flatten().filter(|s| !s.is_empty()),
            tags: row.get::<Option<String>>(20).ok().flatten(),
            collect_taxes: row.get::<Option<i64>>(21).ok().flatten().unwrap_or(1),
            accepts_email_marketing: row.get::<Option<i64>>(22).ok().flatten().unwrap_or(0),
            accepts_sms_marketing: row.get::<Option<i64>>(23).ok().flatten().unwrap_or(0),
            addresses: row.get::<Option<String>>(24).ok().flatten(),
            gst_supply_type: row.get::<Option<String>>(25).ok().flatten().or_else(|| Some("regular".to_string())),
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
                COALESCE(credit_limit, 0.0), COALESCE(credit_used, 0.0), COALESCE(loyalty_pts, 0.0), \
                COALESCE(total_orders, 0), COALESCE(total_spent, 0.0), \
                COALESCE(is_active, 1), COALESCE(created_at, 0), \
                COALESCE(store_credit, 0.0), notes, COALESCE(tags, '[]'), \
                COALESCE(collect_taxes, 1), \
                COALESCE(accepts_email_marketing, 0), COALESCE(accepts_sms_marketing, 0), \
                COALESCE(addresses, '[]'), COALESCE(gst_supply_type, 'regular') \
         FROM shop_customers WHERE id = ? AND profile_id = ? LIMIT 1",
            crate::turso_params![customer_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let customer = if let Ok(Some(row)) = rows.next().await {
        Customer {
            id: row.get::<Option<String>>(0).ok().flatten().unwrap_or_default(),
            contact_id: row.get::<Option<String>>(1).ok().flatten(),
            name: row.get::<Option<String>>(2).ok().flatten().unwrap_or_default(),
            phone: row.get::<Option<String>>(3).ok().flatten().filter(|s| !s.is_empty()),
            email: row.get::<Option<String>>(4).ok().flatten().filter(|s| !s.is_empty()),
            gstin: row.get::<Option<String>>(5).ok().flatten().filter(|s| !s.is_empty()),
            pan: row.get::<Option<String>>(6).ok().flatten().filter(|s| !s.is_empty()),
            dl_no: row.get::<Option<String>>(7).ok().flatten().filter(|s| !s.is_empty()),
            billing_addr: row.get::<Option<String>>(8).ok().flatten().filter(|s| !s.is_empty()),
            city: row.get::<Option<String>>(9).ok().flatten().filter(|s| !s.is_empty()),
            state: row.get::<Option<String>>(10).ok().flatten().filter(|s| !s.is_empty()),
            credit_limit: row.get::<Option<f64>>(11).ok().flatten().unwrap_or(0.0),
            credit_used: row.get::<Option<f64>>(12).ok().flatten().unwrap_or(0.0),
            loyalty_pts: row.get::<Option<f64>>(13).ok().flatten().unwrap_or(0.0),
            total_orders: row.get::<Option<i64>>(14).ok().flatten().unwrap_or(0),
            total_spent: row.get::<Option<f64>>(15).ok().flatten().unwrap_or(0.0),
            is_active: row.get::<Option<i64>>(16).ok().flatten().unwrap_or(1),
            created_at: row.get::<Option<i64>>(17).ok().flatten().unwrap_or(0),
            store_credit: row.get::<Option<f64>>(18).ok().flatten().unwrap_or(0.0),
            notes: row.get::<Option<String>>(19).ok().flatten().filter(|s| !s.is_empty()),
            tags: row.get::<Option<String>>(20).ok().flatten(),
            collect_taxes: row.get::<Option<i64>>(21).ok().flatten().unwrap_or(1),
            accepts_email_marketing: row.get::<Option<i64>>(22).ok().flatten().unwrap_or(0),
            accepts_sms_marketing: row.get::<Option<i64>>(23).ok().flatten().unwrap_or(0),
            addresses: row.get::<Option<String>>(24).ok().flatten(),
            gst_supply_type: row.get::<Option<String>>(25).ok().flatten().or_else(|| Some("regular".to_string())),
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
         SET name = ?, phone = ?, email = ?, gstin = ?, pan = ?, dl_no = ?, billing_addr = ?, city = ?, state = ?, \
             credit_limit = ?, store_credit = COALESCE(?, store_credit), notes = COALESCE(?, notes), \
             tags = COALESCE(?, tags), collect_taxes = COALESCE(?, collect_taxes), \
             accepts_email_marketing = COALESCE(?, accepts_email_marketing), \
             accepts_sms_marketing = COALESCE(?, accepts_sms_marketing), \
             addresses = COALESCE(?, addresses), \
             gst_supply_type = COALESCE(?, gst_supply_type), \
             updated_at = strftime('%s','now') \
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
            data.store_credit,
            data.notes,
            data.tags,
            data.collect_taxes,
            data.accepts_email_marketing,
            data.accepts_sms_marketing,
            data.addresses,
            data.gst_supply_type,
            data.id,
            profile_id
        ],
    ).await.map_err(|e| e.to_string())?;

    Ok(())
}

/// Atomic update for CRM preferences (marketing toggles, tax collection, notes, tags, store credit, addresses, GST supply type).
#[tauri::command]
pub async fn shop_update_customer_preferences(
    data: UpdateCustomerPreferencesData,
    state: State<'_, Arc<AppState>>,
) -> Result<CustomerDetail, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_customers \
         SET accepts_email_marketing = COALESCE(?, accepts_email_marketing), \
             accepts_sms_marketing = COALESCE(?, accepts_sms_marketing), \
             collect_taxes = COALESCE(?, collect_taxes), \
             store_credit = COALESCE(?, store_credit), \
             notes = COALESCE(?, notes), \
             tags = COALESCE(?, tags), \
             addresses = COALESCE(?, addresses), \
             gst_supply_type = COALESCE(?, gst_supply_type), \
             updated_at = strftime('%s','now') \
         WHERE id = ? AND profile_id = ?",
        crate::turso_params![
            data.accepts_email_marketing,
            data.accepts_sms_marketing,
            data.collect_taxes,
            data.store_credit,
            data.notes,
            data.tags,
            data.addresses,
            data.gst_supply_type,
            data.customer_id.clone(),
            profile_id.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    shop_get_customer_detail(data.customer_id, state).await
}

// ── Customer Billing Context (Credit Line + Store Credit + Live Prior Dues) ──

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OutstandingInvoiceSummary {
    pub document_id: String,
    pub doc_number: String,
    pub grand_total: f64,
    pub amount_paid: f64,
    pub amount_due: f64,
    pub doc_date: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomerBillingContext {
    pub customer_id: String,
    pub customer_name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub credit_limit: f64,
    pub credit_used: f64,
    pub store_credit: f64,
    pub collect_taxes: i64,
    pub accepts_email_marketing: i64,
    pub accepts_sms_marketing: i64,
    pub notes: Option<String>,
    pub tags: Option<String>,
    pub addresses: Option<String>,
    pub gst_supply_type: String,
    pub total_spent: f64,
    pub total_orders: i64,
    pub available_credit: f64,
    pub is_over_limit: bool,
    pub outstanding_invoices: Vec<OutstandingInvoiceSummary>,
}

#[tauri::command]
pub async fn shop_get_customer_billing_context(
    customer_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<CustomerBillingContext, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Fetch customer info
    let mut cust_rows = conn
        .query(
            "SELECT name, email, phone, credit_limit, store_credit, collect_taxes, \
                    accepts_email_marketing, accepts_sms_marketing, notes, tags, addresses, \
                    total_spent, total_orders, COALESCE(gst_supply_type, 'regular') \
             FROM shop_customers WHERE id = ? AND profile_id = ? LIMIT 1",
            crate::turso_params![customer_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (
        customer_name,
        email,
        phone,
        credit_limit,
        store_credit,
        collect_taxes,
        accepts_email_marketing,
        accepts_sms_marketing,
        notes,
        tags,
        addresses,
        total_spent,
        total_orders,
        gst_supply_type,
    ) = if let Ok(Some(row)) = cust_rows.next().await {
        (
            row.get::<String>(0).unwrap_or_default(),
            row.get::<String>(1).ok().filter(|s| !s.is_empty()),
            row.get::<String>(2).ok().filter(|s| !s.is_empty()),
            row.get::<f64>(3).unwrap_or(0.0),
            row.get::<f64>(4).unwrap_or(0.0),
            row.get::<i64>(5).unwrap_or(1),
            row.get::<i64>(6).unwrap_or(0),
            row.get::<i64>(7).unwrap_or(0),
            row.get::<String>(8).ok().filter(|s| !s.is_empty()),
            row.get::<String>(9).ok(),
            row.get::<String>(10).ok(),
            row.get::<f64>(11).unwrap_or(0.0),
            row.get::<i64>(12).unwrap_or(0),
            row.get::<String>(13).unwrap_or_else(|_| "regular".to_string()),
        )
    } else {
        return Err("Customer not found".into());
    };

    // 2. Fetch live outstanding invoices
    let mut inv_rows = conn
        .query(
            "SELECT id, doc_number, grand_total, amount_paid, amount_due, doc_date \
             FROM shop_documents \
             WHERE profile_id = ? AND customer_id = ? \
               AND doc_type IN ('invoice', 'pos', 'sales_order') \
               AND status IN ('confirmed', 'partial') \
               AND amount_due > 0.005 \
              ORDER BY doc_date ASC",
            crate::turso_params![profile_id.clone(), customer_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut outstanding_invoices = Vec::new();
    let mut live_credit_used = 0.0_f64;

    while let Ok(Some(row)) = inv_rows.next().await {
        let amount_due: f64 = row.get(4).unwrap_or(0.0);
        live_credit_used += amount_due;
        outstanding_invoices.push(OutstandingInvoiceSummary {
            document_id: row.get(0).unwrap_or_default(),
            doc_number: row.get(1).unwrap_or_default(),
            grand_total: row.get(2).unwrap_or(0.0),
            amount_paid: row.get(3).unwrap_or(0.0),
            amount_due,
            doc_date: row.get(5).unwrap_or(0),
        });
    }

    let available_credit = if credit_limit > 0.0 {
        (credit_limit - live_credit_used).max(0.0)
    } else {
        0.0
    };
    let is_over_limit = credit_limit > 0.0 && live_credit_used >= credit_limit;

    Ok(CustomerBillingContext {
        customer_id,
        customer_name,
        email,
        phone,
        credit_limit,
        credit_used: live_credit_used,
        store_credit,
        collect_taxes,
        accepts_email_marketing,
        accepts_sms_marketing,
        notes,
        tags,
        addresses,
        gst_supply_type,
        total_spent,
        total_orders,
        available_credit,
        is_over_limit,
        outstanding_invoices,
    })
}

// ── Tag Management ───────────────────────────────────────────────────────────

#[tauri::command]
pub async fn shop_list_tags(
    tag_type: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ShopTag>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let t_type = tag_type.unwrap_or_else(|| "customer".to_string());
    let mut rows = conn
        .query(
            "SELECT id, name, color, tag_type FROM shop_tags WHERE profile_id = ? AND tag_type = ? ORDER BY name ASC",
            crate::turso_params![profile_id, t_type],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(ShopTag {
            id: row.get(0).unwrap_or_default(),
            name: row.get(1).unwrap_or_default(),
            color: row.get::<String>(2).ok(),
            tag_type: row.get(3).unwrap_or_default(),
        });
    }
    Ok(out)
}

#[tauri::command]
pub async fn shop_create_tag(
    name: String,
    color: Option<String>,
    tag_type: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopTag, String> {
    if name.trim().is_empty() {
        return Err("Tag name is required".into());
    }
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let tag_id = new_id("tag");
    let t_type = tag_type.unwrap_or_else(|| "customer".to_string());
    let tag_name = name.trim().to_string();

    conn.execute(
        "INSERT INTO shop_tags (id, profile_id, name, color, tag_type) VALUES (?, ?, ?, ?, ?) \
         ON CONFLICT (profile_id, name, tag_type) DO UPDATE SET color = COALESCE(excluded.color, shop_tags.color)",
        crate::turso_params![tag_id.clone(), profile_id.clone(), tag_name.clone(), color.clone(), t_type.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(ShopTag {
        id: tag_id,
        name: tag_name,
        color,
        tag_type: t_type,
    })
}

// ── Store Credit Ledger & Adjustments ─────────────────────────────────────────

#[tauri::command]
pub async fn shop_adjust_customer_credit(
    data: AdjustCreditData,
    state: State<'_, Arc<AppState>>,
) -> Result<Customer, String> {
    if data.customer_id.trim().is_empty() {
        return Err("Customer ID is required".into());
    }
    if data.delta_amount.abs() < 0.0001 {
        return Err("Adjustment amount must be non-zero".into());
    }
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Fetch current customer
    let mut rows = conn
        .query(
            "SELECT id, name, COALESCE(store_credit, 0.0) FROM shop_customers WHERE id = ? AND profile_id = ?",
            crate::turso_params![data.customer_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (_cust_name, curr_credit) = if let Ok(Some(row)) = rows.next().await {
        let name: String = row.get(1).unwrap_or_default();
        let sc: f64 = row.get(2).unwrap_or(0.0);
        (name, sc)
    } else {
        return Err("Customer not found".into());
    };

    let new_credit = (curr_credit + data.delta_amount).max(0.0);
    let entry_type = data.entry_type.unwrap_or_else(|| {
        if data.delta_amount > 0.0 {
            "issuance".to_string()
        } else {
            "adjustment".to_string()
        }
    });

    // 2. Update customer table
    conn.execute(
        "UPDATE shop_customers SET store_credit = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
        crate::turso_params![new_credit, data.customer_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    // 3. Append to ledger
    let ledger_id = new_id("scl");
    let note_text = data.notes.clone().unwrap_or_else(|| {
        format!("Store credit {} of ₹{:.2}", entry_type, data.delta_amount.abs())
    });

    conn.execute(
        "INSERT INTO shop_customer_credit_ledger \
         (id, profile_id, customer_id, entry_type, amount, balance_after, document_id, payment_id, notes) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        crate::turso_params![
            ledger_id,
            profile_id.clone(),
            data.customer_id.clone(),
            entry_type.clone(),
            data.delta_amount,
            new_credit,
            data.document_id.clone(),
            None::<String>,
            note_text
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // 4. Double-entry journal posting:
    // Branch on economic event type:
    // A. Return Refund (tied to document or entry_type == "refund"):
    //    Debit 4001 (Sales Returns / Contra-Revenue) · Credit 2150 (Store Credit Liability)
    // B. Goodwill / Courtesy Credit (manual drawer adjustment, no return document):
    //    Debit 5400 (Marketing & Customer Goodwill) · Credit 2150 (Store Credit Liability)
    // C. Negative Adjustment (liability cancellation / expiry):
    //    Debit 2150 (Store Credit Liability) · Credit 4100 (Other Income / Breakage)
    let is_return_refund = entry_type == "refund" || data.document_id.is_some();
    let liab_id = account_id_by_code(&conn, &profile_id, "2150").await;

    if let Some(liab) = liab_id {
        let abs_amt = data.delta_amount.abs();
        if data.delta_amount > 0.0 {
            // Credit issuance
            if is_return_refund {
                let rev_id = account_id_by_code(&conn, &profile_id, "4001").await;
                if let Some(rev) = rev_id {
                    let narration = format!("Store credit refund for return: ₹{:.2}", abs_amt);
                    let lines = vec![
                        (rev, abs_amt, 0.0_f64, Some(format!("Sales return refund for customer {}", data.customer_id))),
                        (liab, 0.0_f64, abs_amt, Some("Store credit liability created".to_string())),
                    ];
                    let _ = post_journal_entry(
                        &conn,
                        &profile_id,
                        &narration,
                        data.document_id.as_deref(),
                        &lines,
                    )
                    .await;
                }
            } else {
                // Goodwill / Courtesy / Promotional credit: debit Marketing & Promotional Expense (5400) or Misc (5900)
                let mktg_id = if let Some(id) = account_id_by_code(&conn, &profile_id, "5400").await {
                    Some(id)
                } else {
                    account_id_by_code(&conn, &profile_id, "5900").await
                };

                if let Some(mktg) = mktg_id {
                    let narration = format!("Customer goodwill store credit issued: ₹{:.2}", abs_amt);
                    let lines = vec![
                        (mktg, abs_amt, 0.0_f64, Some(format!("Courtesy/goodwill credit for customer {}", data.customer_id))),
                        (liab, 0.0_f64, abs_amt, Some("Store credit liability created".to_string())),
                    ];
                    let _ = post_journal_entry(
                        &conn,
                        &profile_id,
                        &narration,
                        data.document_id.as_deref(),
                        &lines,
                    )
                    .await;
                }
            }
        } else {
            // Negative adjustment: debit Store Credit Liability (2150) · credit Other Income (4100) or Misc (5900)
            let inc_id = if let Some(id) = account_id_by_code(&conn, &profile_id, "4100").await {
                Some(id)
            } else {
                account_id_by_code(&conn, &profile_id, "5900").await
            };

            if let Some(inc) = inc_id {
                let narration = format!("Store credit liability adjustment: -₹{:.2}", abs_amt);
                let lines = vec![
                    (liab, abs_amt, 0.0_f64, Some(format!("Credit adjustment for customer {}", data.customer_id))),
                    (inc, 0.0_f64, abs_amt, Some("Store credit liability reduction / breakage income".to_string())),
                ];
                let _ = post_journal_entry(
                    &conn,
                    &profile_id,
                    &narration,
                    data.document_id.as_deref(),
                    &lines,
                )
                .await;
            }
        }
    }

    // 5. Fetch updated customer
    let mut c_rows = conn
        .query(
            "SELECT id, contact_id, name, phone, email, gstin, pan, dl_no, billing_addr, city, state, \
                COALESCE(credit_limit, 0.0), COALESCE(credit_used, 0.0), COALESCE(loyalty_pts, 0.0), \
                COALESCE(total_orders, 0), COALESCE(total_spent, 0.0), \
                COALESCE(is_active, 1), COALESCE(created_at, 0), \
                COALESCE(store_credit, 0.0), notes, COALESCE(tags, '[]'), \
                COALESCE(collect_taxes, 1), \
                COALESCE(accepts_email_marketing, 0), COALESCE(accepts_sms_marketing, 0), \
                COALESCE(addresses, '[]'), COALESCE(gst_supply_type, 'regular') \
         FROM shop_customers WHERE id = ? AND profile_id = ? LIMIT 1",
            crate::turso_params![data.customer_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = c_rows.next().await {
        Ok(Customer {
            id: row.get::<Option<String>>(0).ok().flatten().unwrap_or_default(),
            contact_id: row.get::<Option<String>>(1).ok().flatten(),
            name: row.get::<Option<String>>(2).ok().flatten().unwrap_or_default(),
            phone: row.get::<Option<String>>(3).ok().flatten().filter(|s| !s.is_empty()),
            email: row.get::<Option<String>>(4).ok().flatten().filter(|s| !s.is_empty()),
            gstin: row.get::<Option<String>>(5).ok().flatten().filter(|s| !s.is_empty()),
            pan: row.get::<Option<String>>(6).ok().flatten().filter(|s| !s.is_empty()),
            dl_no: row.get::<Option<String>>(7).ok().flatten().filter(|s| !s.is_empty()),
            billing_addr: row.get::<Option<String>>(8).ok().flatten().filter(|s| !s.is_empty()),
            city: row.get::<Option<String>>(9).ok().flatten().filter(|s| !s.is_empty()),
            state: row.get::<Option<String>>(10).ok().flatten().filter(|s| !s.is_empty()),
            credit_limit: row.get::<Option<f64>>(11).ok().flatten().unwrap_or(0.0),
            credit_used: row.get::<Option<f64>>(12).ok().flatten().unwrap_or(0.0),
            loyalty_pts: row.get::<Option<f64>>(13).ok().flatten().unwrap_or(0.0),
            total_orders: row.get::<Option<i64>>(14).ok().flatten().unwrap_or(0),
            total_spent: row.get::<Option<f64>>(15).ok().flatten().unwrap_or(0.0),
            is_active: row.get::<Option<i64>>(16).ok().flatten().unwrap_or(1),
            created_at: row.get::<Option<i64>>(17).ok().flatten().unwrap_or(0),
            store_credit: row.get::<Option<f64>>(18).ok().flatten().unwrap_or(0.0),
            notes: row.get::<Option<String>>(19).ok().flatten().filter(|s| !s.is_empty()),
            tags: row.get::<Option<String>>(20).ok().flatten(),
            collect_taxes: row.get::<Option<i64>>(21).ok().flatten().unwrap_or(1),
            accepts_email_marketing: row.get::<Option<i64>>(22).ok().flatten().unwrap_or(0),
            accepts_sms_marketing: row.get::<Option<i64>>(23).ok().flatten().unwrap_or(0),
            addresses: row.get::<Option<String>>(24).ok().flatten(),
            gst_supply_type: row.get::<Option<String>>(25).ok().flatten().or_else(|| Some("regular".to_string())),
        })
    } else {
        Err("Customer not found".into())
    }
}

#[tauri::command]
pub async fn shop_get_customer_credit_ledger(
    customer_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CreditLedgerEntry>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, customer_id, entry_type, amount, balance_after, document_id, payment_id, notes, created_at \
             FROM shop_customer_credit_ledger \
             WHERE profile_id = ? AND customer_id = ? \
             ORDER BY created_at DESC, id DESC LIMIT 100",
            crate::turso_params![profile_id, customer_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(CreditLedgerEntry {
            id: row.get(0).unwrap_or_default(),
            customer_id: row.get(1).unwrap_or_default(),
            entry_type: row.get(2).unwrap_or_default(),
            amount: row.get(3).unwrap_or(0.0),
            balance_after: row.get(4).unwrap_or(0.0),
            document_id: row.get::<String>(5).ok(),
            payment_id: row.get::<String>(6).ok(),
            notes: row.get::<String>(7).ok(),
            created_at: row.get(8).unwrap_or(0),
        });
    }

    Ok(out)
}


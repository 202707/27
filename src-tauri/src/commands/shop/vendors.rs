// src-tauri/src/commands/shop/vendors.rs
//
// Phase 3 — Know Your People: Vendors
//
// Commands:
//   shop_create_vendor      → save new vendor (+ crm_contacts row)
//   shop_list_vendors       → list all active vendors
//   shop_get_vendor_detail  → single vendor + purchase history
//   shop_update_vendor      → update vendor fields
//   shop_link_vendor_item   → link vendor to item with price (shop_vendor_items)
//   shop_list_vendors_for_item → which vendors supply an item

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
pub struct Vendor {
    pub id: String,
    pub contact_id: Option<String>,
    pub name: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub gstin: Option<String>,
    pub payment_terms: String,
    pub lead_time_days: i64,
    pub credit_used: f64,
    pub gst_compliance_rating: Option<i64>,
    pub b2b_url: Option<String>,
    pub media_id: Option<String>,
    pub image_url: Option<String>,
    pub is_active: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VendorDetail {
    #[serde(flatten)]
    pub vendor: Vendor,
    pub supplied_items: Vec<VendorItem>,
    pub recent_receipts: Vec<RecentReceipt>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VendorItem {
    pub item_id: String,
    pub item_name: String,
    pub purchase_price: f64,
    pub is_preferred: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RecentReceipt {
    pub id: String,
    pub doc_number: String,
    pub doc_date: i64,
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateVendorData {
    pub name: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub gstin: Option<String>,
    pub payment_terms: Option<String>,
    pub gst_compliance_rating: Option<i64>,
    pub b2b_url: Option<String>,
    pub media_id: Option<String>,
    pub image_url: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateVendorData {
    pub id: String,
    pub name: String,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub gstin: Option<String>,
    pub payment_terms: Option<String>,
    pub gst_compliance_rating: Option<i64>,
    pub b2b_url: Option<String>,
    pub media_id: Option<String>,
    pub image_url: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LinkVendorItemData {
    pub vendor_id: String,
    pub item_id: String,
    pub purchase_price: f64,
    pub is_preferred: Option<bool>,
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// Create a new vendor.
#[tauri::command]
pub async fn shop_create_vendor(
    data: CreateVendorData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vendor, String> {
    if data.name.trim().is_empty() {
        return Err("Name is required".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let contact_id = new_id("ctc");
    let vendor_id = new_id("vnd");
    let terms = data
        .payment_terms
        .as_deref()
        .unwrap_or("immediate")
        .to_string();

    // 1. crm_contacts row (best-effort)
    let _ = conn
        .execute(
            "INSERT OR IGNORE INTO crm_contacts \
         (id, profile_id, name, phone, email, contact_type) \
         VALUES (?, ?, ?, ?, ?, 'vendor')",
            crate::turso_params![
                contact_id.clone(),
                profile_id.clone(),
                data.name.trim().to_string(),
                data.phone.clone().unwrap_or_default(),
                data.email.clone().unwrap_or_default()
            ],
        )
        .await;

    let b2b_url = data
        .b2b_url
        .as_deref()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    // 2. shop_vendors
    conn.execute(
        "INSERT INTO shop_vendors \
         (id, profile_id, contact_id, name, phone, email, gstin, payment_terms, gst_compliance_rating, b2b_url, media_id, image_url, is_active) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)",
        crate::turso_params![
            vendor_id.clone(),
            profile_id.clone(),
            contact_id,
            data.name.trim().to_string(),
            data.phone.clone().unwrap_or_default(),
            data.email.clone().unwrap_or_default(),
            data.gstin.clone().unwrap_or_default(),
            terms.clone(),
            data.gst_compliance_rating,
            b2b_url.clone(),
            data.media_id.clone(),
            data.image_url.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(Vendor {
        id: vendor_id,
        contact_id: None,
        name: data.name.trim().to_string(),
        phone: data.phone,
        email: data.email,
        gstin: data.gstin,
        payment_terms: terms,
        lead_time_days: 3,
        credit_used: 0.0,
        gst_compliance_rating: data.gst_compliance_rating,
        b2b_url,
        media_id: data.media_id,
        image_url: data.image_url,
        is_active: 1,
        created_at: std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs() as i64,
    })
}

/// List all active vendors.
#[tauri::command]
pub async fn shop_list_vendors(window: tauri::WebviewWindow,state: State<'_, Arc<AppState>>) -> Result<Vec<Vendor>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, contact_id, name, phone, email, gstin, \
                payment_terms, lead_time_days, credit_used, gst_compliance_rating, is_active, created_at, \
                media_id, image_url, b2b_url \
         FROM shop_vendors \
         WHERE profile_id = ? AND is_active = 1 \
         ORDER BY name ASC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(Vendor {
            id: row.get(0).unwrap_or_default(),
            contact_id: row.get(1).ok(),
            name: row.get(2).unwrap_or_default(),
            phone: row.get::<String>(3).ok().filter(|s| !s.is_empty()),
            email: row.get::<String>(4).ok().filter(|s| !s.is_empty()),
            gstin: row.get::<String>(5).ok().filter(|s| !s.is_empty()),
            payment_terms: row.get(6).unwrap_or_else(|_| "immediate".into()),
            lead_time_days: row.get(7).unwrap_or(3),
            credit_used: row.get(8).unwrap_or(0.0),
            gst_compliance_rating: row.get(9).ok(),
            b2b_url: row.get::<Option<String>>(14).ok().flatten().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
            media_id: row.get::<Option<String>>(12).ok().flatten().filter(|s| !s.is_empty()),
            image_url: row.get::<Option<String>>(13).ok().flatten().filter(|s| !s.is_empty()),
            is_active: row.get(10).unwrap_or(1),
            created_at: row.get(11).unwrap_or(0),
        });
    }
    Ok(out)
}

/// Get a single vendor with items they supply and recent receipts.
#[tauri::command]
pub async fn shop_get_vendor_detail(
    vendor_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<VendorDetail, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, contact_id, name, phone, email, gstin, \
                payment_terms, lead_time_days, credit_used, gst_compliance_rating, is_active, created_at, \
                media_id, image_url, b2b_url \
         FROM shop_vendors WHERE id = ? AND profile_id = ? LIMIT 1",
            crate::turso_params![vendor_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let vendor = if let Ok(Some(row)) = rows.next().await {
        Vendor {
            id: row.get(0).unwrap_or_default(),
            contact_id: row.get(1).ok(),
            name: row.get(2).unwrap_or_default(),
            phone: row.get::<String>(3).ok().filter(|s| !s.is_empty()),
            email: row.get::<String>(4).ok().filter(|s| !s.is_empty()),
            gstin: row.get::<String>(5).ok().filter(|s| !s.is_empty()),
            payment_terms: row.get(6).unwrap_or_else(|_| "immediate".into()),
            lead_time_days: row.get(7).unwrap_or(3),
            credit_used: row.get(8).unwrap_or(0.0),
            gst_compliance_rating: row.get(9).ok(),
            b2b_url: row.get::<Option<String>>(14).ok().flatten().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
            media_id: row.get::<Option<String>>(12).ok().flatten().filter(|s| !s.is_empty()),
            image_url: row.get::<Option<String>>(13).ok().flatten().filter(|s| !s.is_empty()),
            is_active: row.get(10).unwrap_or(1),
            created_at: row.get(11).unwrap_or(0),
        }
    } else {
        return Err("Vendor not found".into());
    };

    // Items this vendor supplies
    let mut vi_rows = conn
        .query(
            "SELECT vi.item_id, i.name, vi.purchase_price, vi.is_preferred \
         FROM shop_vendor_items vi \
         JOIN shop_items i ON i.id = vi.item_id \
         WHERE vi.vendor_id = ? AND vi.profile_id = ? \
         ORDER BY i.name ASC",
            crate::turso_params![vendor_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut supplied_items = Vec::new();
    while let Ok(Some(row)) = vi_rows.next().await {
        supplied_items.push(VendorItem {
            item_id: row.get(0).unwrap_or_default(),
            item_name: row.get(1).unwrap_or_default(),
            purchase_price: row.get(2).unwrap_or(0.0),
            is_preferred: row.get(3).unwrap_or(0),
        });
    }

    // Recent goods receipts linked to this vendor via vendor_id (no fragile notes LIKE)
    let mut rec_rows = conn
        .query(
            "SELECT id, doc_number, doc_date, notes \
         FROM shop_documents \
         WHERE profile_id = ?1 AND doc_type = 'goods_receipt' AND vendor_id = ?2 \
         ORDER BY COALESCE(vendor_bill_date, doc_date) DESC LIMIT 10",
            crate::turso_params![profile_id, vendor_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut recent_receipts = Vec::new();
    while let Ok(Some(row)) = rec_rows.next().await {
        recent_receipts.push(RecentReceipt {
            id: row.get(0).unwrap_or_default(),
            doc_number: row.get(1).unwrap_or_default(),
            doc_date: row.get(2).unwrap_or(0),
            notes: row.get::<String>(3).ok(),
        });
    }

    Ok(VendorDetail {
        vendor,
        supplied_items,
        recent_receipts,
    })
}

/// Update vendor fields.
#[tauri::command]
pub async fn shop_update_vendor(
    data: UpdateVendorData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    if data.name.trim().is_empty() {
        return Err("Name is required".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let b2b_url = data
        .b2b_url
        .as_deref()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());

    conn.execute(
        "UPDATE shop_vendors \
         SET name = ?, phone = ?, email = ?, gstin = ?, payment_terms = ?, gst_compliance_rating = ?, \
             b2b_url = ?, media_id = COALESCE(?, media_id), image_url = COALESCE(?, image_url), \
             updated_at = strftime('%s','now') \
         WHERE id = ? AND profile_id = ?",
        crate::turso_params![
            data.name.trim().to_string(),
            data.phone.unwrap_or_default(),
            data.email.unwrap_or_default(),
            data.gstin.unwrap_or_default(),
            data.payment_terms.unwrap_or_else(|| "immediate".into()),
            data.gst_compliance_rating,
            b2b_url,
            data.media_id,
            data.image_url,
            data.id,
            profile_id
        ],
    ).await.map_err(|e| e.to_string())?;

    Ok(())
}

/// Link a vendor to an item with a purchase price.
#[tauri::command]
pub async fn shop_link_vendor_item(
    data: LinkVendorItemData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let is_preferred = data.is_preferred.unwrap_or(false) as i64;
    let vi_id = new_id("vi");

    conn.execute(
        "INSERT INTO shop_vendor_items \
         (id, profile_id, vendor_id, item_id, purchase_price, is_preferred) \
         VALUES (?, ?, ?, ?, ?, ?) \
         ON CONFLICT(vendor_id, item_id) DO UPDATE SET \
           purchase_price = excluded.purchase_price, \
           is_preferred = excluded.is_preferred",
        crate::turso_params![
            vi_id,
            profile_id,
            data.vendor_id,
            data.item_id,
            data.purchase_price,
            is_preferred
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

/// List vendors who supply a given item (for the product detail view).
#[tauri::command]
pub async fn shop_list_vendors_for_item(
    item_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<VendorItem>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT vi.item_id, v.name, vi.purchase_price, vi.is_preferred \
         FROM shop_vendor_items vi \
         JOIN shop_vendors v ON v.id = vi.vendor_id \
         WHERE vi.item_id = ? AND vi.profile_id = ? \
         ORDER BY vi.is_preferred DESC, v.name ASC",
            crate::turso_params![item_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(VendorItem {
            item_id: row.get(0).unwrap_or_default(),
            item_name: row.get(1).unwrap_or_default(),
            purchase_price: row.get(2).unwrap_or(0.0),
            is_preferred: row.get(3).unwrap_or(0),
        });
    }
    Ok(out)
}

// ── Vendor B2B Portal Proxy (in-app, no browser needed) ───────────────────────

struct ParsedB2BTarget {
    origin: String,
    customers_id: String,
    phone: Option<String>,
    email: Option<String>,
    u_slug: Option<String>,
}

fn is_disallowed_private_ip(host: &str) -> bool {
    if let Ok(ip) = host.parse::<std::net::IpAddr>() {
        match ip {
            std::net::IpAddr::V4(v4) => {
                let o = v4.octets();
                if v4.is_loopback() {
                    return false; // handled separately for http localhost
                }
                v4.is_private()
                    || v4.is_link_local()
                    || v4.is_unspecified()
                    || (o[0] == 100 && (o[1] & 0b1100_0000) == 64)
            }
            std::net::IpAddr::V6(v6) => {
                !v6.is_loopback() && (v6.is_unspecified() || (v6.segments()[0] & 0xfe00) == 0xfc00)
            }
        }
    } else {
        false
    }
}

fn parse_vendor_b2b_target(raw_url: &str) -> Result<ParsedB2BTarget, String> {
    let trimmed = raw_url.trim();
    if trimmed.is_empty() {
        return Err("Vendor B2B Portal URL is empty".into());
    }
    let parsed = reqwest::Url::parse(trimmed)
        .map_err(|_| "Invalid B2B URL. Paste the full https:// link shared by the vendor.".to_string())?;

    let host = parsed
        .host_str()
        .ok_or_else(|| "B2B URL is missing a hostname.".to_string())?
        .to_ascii_lowercase();

    let is_local_dev = host == "localhost" || host == "127.0.0.1";
    match parsed.scheme() {
        "https" => {}
        "http" if is_local_dev => {}
        _ => return Err("Vendor B2B URL must start with https://".into()),
    }

    if !is_local_dev && is_disallowed_private_ip(&host) {
        return Err("Private network hosts are not allowed for vendor B2B URLs.".into());
    }

    let origin = match parsed.port() {
        Some(p) => format!("{}://{}:{}", parsed.scheme(), host, p),
        None => format!("{}://{}", parsed.scheme(), host),
    };

    let mut customers_id = String::new();
    let mut phone: Option<String> = None;
    let mut email: Option<String> = None;
    let mut u_slug: Option<String> = None;

    for (k, v) in parsed.query_pairs() {
        let val = v.trim().to_string();
        if val.is_empty() {
            continue;
        }
        match k.as_ref() {
            "customers_id" | "customer_id" | "customers.id" | "id" => {
                if customers_id.is_empty() {
                    customers_id = val;
                }
            }
            "phone" => phone = Some(val),
            "email" => email = Some(val),
            "u" | "profile" => u_slug = Some(val),
            _ => {}
        }
    }

    if u_slug.is_none() {
        let segs: Vec<&str> = parsed
            .path_segments()
            .map(|it| it.filter(|s| !s.is_empty()).collect())
            .unwrap_or_default();
        if segs.len() >= 2 && segs[1].eq_ignore_ascii_case("b2b") && !segs[0].eq_ignore_ascii_case("b2b") {
            u_slug = Some(segs[0].to_string());
        }
    }

    if customers_id.is_empty() || (phone.is_none() && email.is_none()) {
        return Err(
            "Vendor B2B URL must include customers_id and either phone or email (copy the link directly from the supplier's Customers page)."
                .into(),
        );
    }

    Ok(ParsedB2BTarget {
        origin,
        customers_id,
        phone,
        email,
        u_slug,
    })
}

fn build_b2b_endpoint_url(
    target: &ParsedB2BTarget,
    api_path: &str,
    extra: &[(&str, &str)],
) -> Result<reqwest::Url, String> {
    let base = format!("{}{}", target.origin, api_path);
    let mut url = reqwest::Url::parse(&base).map_err(|e| e.to_string())?;
    {
        let mut qp = url.query_pairs_mut();
        qp.append_pair("customers_id", &target.customers_id);
        if let Some(ref p) = target.phone {
            qp.append_pair("phone", p);
        }
        if let Some(ref e) = target.email {
            qp.append_pair("email", e);
        }
        if let Some(ref u) = target.u_slug {
            qp.append_pair("u", u);
        }
        for (k, v) in extra {
            qp.append_pair(k, v);
        }
    }
    Ok(url)
}

async fn load_vendor_b2b_target(
    vendor_id: &str,
    window: &tauri::WebviewWindow,
    state: &State<'_, Arc<AppState>>,
) -> Result<ParsedB2BTarget, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT b2b_url FROM shop_vendors WHERE id = ? AND profile_id = ? LIMIT 1",
            crate::turso_params![vendor_id.to_string(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let raw_url = match rows.next().await {
        Ok(Some(row)) => row
            .get::<Option<String>>(0)
            .ok()
            .flatten()
            .unwrap_or_default(),
        _ => return Err("Vendor not found".into()),
    };

    parse_vendor_b2b_target(&raw_url)
}

fn build_b2b_http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())
}

async fn decode_b2b_json_response(resp: reqwest::Response) -> Result<serde_json::Value, String> {
    let status = resp.status();
    let text = resp.text().await.map_err(|e| e.to_string())?;
    let val: serde_json::Value = serde_json::from_str(&text).map_err(|_| {
        format!(
            "Vendor portal did not return valid JSON (HTTP {}). Make sure the supplier site is running and updated.",
            status.as_u16()
        )
    })?;

    if !status.is_success() || val.get("ok").and_then(|v| v.as_bool()) == Some(false) {
        let msg = val
            .get("error")
            .and_then(|e| e.as_str())
            .unwrap_or("Vendor portal request failed");
        return Err(msg.to_string());
    }
    Ok(val)
}

#[derive(Debug, Deserialize, Serialize)]
pub struct SubmitB2BItemInput {
    #[serde(rename = "itemId")]
    pub item_id: String,
    pub qty: f64,
}

/// Fetch catalog, customer info, past B2B orders, and invoices from a vendor's saved `b2b_url`.
#[tauri::command]
pub async fn shop_fetch_vendor_b2b_portal(
    vendor_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    let target = load_vendor_b2b_target(&vendor_id, &window, &state).await?;
    let url = build_b2b_endpoint_url(&target, "/api/b2b/portal", &[])?;
    let client = build_b2b_http_client()?;
    let resp = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Failed to reach vendor portal: {}", e))?;
    decode_b2b_json_response(resp).await
}

/// Fetch itemized document detail + payment dates from a vendor's B2B portal.
#[tauri::command]
pub async fn shop_fetch_vendor_b2b_doc_detail(
    vendor_id: String,
    doc_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    let target = load_vendor_b2b_target(&vendor_id, &window, &state).await?;
    let url = build_b2b_endpoint_url(&target, "/api/b2b/order-detail", &[("docId", doc_id.trim())])?;
    let client = build_b2b_http_client()?;
    let resp = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch vendor document: {}", e))?;
    decode_b2b_json_response(resp).await
}

/// Submit a new wholesale B2B order directly to the vendor's B2B portal endpoint.
#[tauri::command]
pub async fn shop_submit_vendor_b2b_order(
    vendor_id: String,
    items: Vec<SubmitB2BItemInput>,
    notes: Option<String>,
    service_mode: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    if items.is_empty() {
        return Err("Select at least one item to order.".into());
    }
    let target = load_vendor_b2b_target(&vendor_id, &window, &state).await?;
    let url = build_b2b_endpoint_url(&target, "/api/b2b/orders", &[])?;
    let body = serde_json::json!({
        "customers_id": target.customers_id,
        "phone": target.phone,
        "email": target.email,
        "u": target.u_slug,
        "items": items,
        "notes": notes,
        "serviceMode": service_mode.unwrap_or_else(|| "delivery".into()),
    });
    let client = build_b2b_http_client()?;
    let resp = client
        .post(url)
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Failed to place order on vendor portal: {}", e))?;
    decode_b2b_json_response(resp).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_subdomain_and_custom_domain_b2b_urls() {
        let sub = parse_vendor_b2b_target(
            "https://ajeetbiharsharif.businesskit.in/b2b/?customers_id=cust-123&phone=9386508093",
        )
        .expect("subdomain url should parse");
        assert_eq!(sub.origin, "https://ajeetbiharsharif.businesskit.in");
        assert_eq!(sub.customers_id, "cust-123");
        assert_eq!(sub.phone.as_deref(), Some("9386508093"));
        assert_eq!(sub.u_slug, None);

        let ep = build_b2b_endpoint_url(&sub, "/api/b2b/portal", &[]).unwrap();
        assert_eq!(
            ep.as_str(),
            "https://ajeetbiharsharif.businesskit.in/api/b2b/portal?customers_id=cust-123&phone=9386508093"
        );

        let custom = parse_vendor_b2b_target(
            "https://orders.vendorerp.com/b2b/products?customers.id=c_9&email=ap@buyer.com",
        )
        .expect("custom domain url should parse");
        assert_eq!(custom.origin, "https://orders.vendorerp.com");
        assert_eq!(custom.customers_id, "c_9");
        assert_eq!(custom.email.as_deref(), Some("ap@buyer.com"));

        let local = parse_vendor_b2b_target(
            "http://localhost:3001/alexhormozi/b2b/order?customers_id=c_1&phone=9999988888",
        )
        .expect("localhost dev url should parse");
        assert_eq!(local.origin, "http://localhost:3001");
        assert_eq!(local.u_slug.as_deref(), Some("alexhormozi"));
    }

    #[test]
    fn rejects_invalid_missing_params_and_ssrf_hosts() {
        assert!(parse_vendor_b2b_target("http://vendor.com/b2b/?customers_id=c1&phone=12345").is_err());
        assert!(parse_vendor_b2b_target("https://169.254.169.254/b2b/?customers_id=c1&phone=12345").is_err());
        assert!(parse_vendor_b2b_target("https://192.168.1.50/b2b/?customers_id=c1&phone=12345").is_err());
        assert!(parse_vendor_b2b_target("https://vendor.com/b2b/?customers_id=c1").is_err());
        assert!(parse_vendor_b2b_target("https://vendor.com/b2b/?phone=9386508093").is_err());
    }
}

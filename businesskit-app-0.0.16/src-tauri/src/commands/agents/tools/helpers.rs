// src-tauri/src/commands/agents/tools/helpers.rs
// Shared DB resolution helpers for agent tools.
// HARD RULE: only touches UserDB tables via active profile_id. Never touches CentralConn.

use crate::db::turso::TursoConn;
use crate::turso_params;
use uuid::Uuid;

/// Resolves the default active warehouse for the given profile, or creates "Main Warehouse" if none exist.
pub async fn get_or_create_default_warehouse(conn: &TursoConn, profile_id: &str) -> Result<String, String> {
    let mut rows = conn
        .query(
            "SELECT id FROM shop_warehouses WHERE profile_id = ?1 AND is_active = 1 ORDER BY is_default DESC, created_at ASC LIMIT 1",
            turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        return row.get::<String>(0).map_err(|e| e.to_string());
    }

    let wh_id = format!("wh_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    conn.execute(
        "INSERT INTO shop_warehouses (id, profile_id, name, warehouse_type, is_default, is_active) \
         VALUES (?1, ?2, 'Main Warehouse', 'general', 1, 1)",
        turso_params![wh_id.clone(), profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(wh_id)
}

/// Resolves an existing vendor from shop_vendors by name (exact or substring), or creates a new vendor record.
pub async fn resolve_or_create_vendor(
    conn: &TursoConn,
    profile_id: &str,
    vendor_name: &str,
    payment_terms: Option<&str>,
) -> Result<(String, String), String> {
    let clean_name = vendor_name.trim();
    if clean_name.is_empty() {
        return Err("Vendor name cannot be empty".into());
    }
    let terms = payment_terms.unwrap_or("Net 30").trim();

    let mut rows = conn
        .query(
            "SELECT id, name, payment_terms FROM shop_vendors WHERE profile_id = ?1 AND (LOWER(name) = LOWER(?2) OR name LIKE ?3) ORDER BY CASE WHEN LOWER(name) = LOWER(?2) THEN 0 ELSE 1 END LIMIT 1",
            turso_params![profile_id, clean_name, format!("%{}%", clean_name)],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let vid = row.get::<String>(0).map_err(|e| e.to_string())?;
        let vname = row.get::<String>(1).unwrap_or_else(|_| clean_name.to_string());
        if !terms.is_empty() {
            let _ = conn
                .execute(
                    "UPDATE shop_vendors SET payment_terms = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
                    turso_params![terms, vid.clone(), profile_id],
                )
                .await;
        }
        return Ok((vid, vname));
    }

    let new_vid = format!("vend_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    conn.execute(
        "INSERT INTO shop_vendors (id, profile_id, name, payment_terms, is_active) \
         VALUES (?1, ?2, ?3, ?4, 1)",
        turso_params![new_vid.clone(), profile_id, clean_name, terms],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok((new_vid, clean_name.to_string()))
}

/// Resolves an item from shop_items or shop_item_variants by SKU, ID, exact name, or partial name.
/// If not found anywhere in the profile catalog, creates a new shop_items record.
pub async fn resolve_or_create_item(
    conn: &TursoConn,
    profile_id: &str,
    item_ref: &str,
    default_cost: f64,
) -> Result<(String, String, String), String> {
    let query_ref = item_ref.trim();
    if query_ref.is_empty() {
        return Err("Item identifier cannot be empty".into());
    }

    // 1. Check shop_items
    let mut rows = conn
        .query(
            "SELECT id, name, sku FROM shop_items WHERE profile_id = ?1 AND (sku = ?2 OR id = ?2 OR LOWER(name) = LOWER(?2) OR name LIKE ?3) ORDER BY CASE WHEN sku = ?2 THEN 0 WHEN id = ?2 THEN 1 WHEN LOWER(name) = LOWER(?2) THEN 2 ELSE 3 END LIMIT 1",
            turso_params![profile_id, query_ref, format!("%{}%", query_ref)],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let item_id = row.get::<String>(0).map_err(|e| e.to_string())?;
        let item_name = row.get::<String>(1).unwrap_or_else(|_| query_ref.to_string());
        let sku_str = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
        return Ok((item_id, item_name, sku_str));
    }

    // 2. Check shop_item_variants
    let mut vrows = conn
        .query(
            "SELECT v.item_id, i.name, v.sku FROM shop_item_variants v \
             JOIN shop_items i ON v.item_id = i.id \
             WHERE i.profile_id = ?1 AND (v.sku = ?2 OR LOWER(v.name) = LOWER(?2) OR v.name LIKE ?3) LIMIT 1",
            turso_params![profile_id, query_ref, format!("%{}%", query_ref)],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = vrows.next().await.map_err(|e| e.to_string())? {
        let item_id = row.get::<String>(0).map_err(|e| e.to_string())?;
        let item_name = row.get::<String>(1).unwrap_or_else(|_| query_ref.to_string());
        let sku_str = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
        return Ok((item_id, item_name, sku_str));
    }

    // 3. Auto-create item in shop_items
    let new_id = format!("item_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let new_name = query_ref.to_string();
    let clean_sku = if query_ref.contains(' ') || query_ref.len() > 16 {
        format!("SKU-{}", &Uuid::new_v4().to_string().replace('-', "")[..8].to_uppercase())
    } else {
        query_ref.to_uppercase()
    };
    let slug = format!(
        "item-{}",
        query_ref
            .to_lowercase()
            .replace(' ', "-")
            .replace(|c: char| !c.is_alphanumeric() && c != '-', "")
    );

    conn.execute(
        "INSERT INTO shop_items (id, profile_id, sku, name, slug, cost_price, item_type, is_active) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'physical', 1)",
        turso_params![
            new_id.clone(),
            profile_id,
            clean_sku.clone(),
            new_name.clone(),
            slug,
            default_cost
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok((new_id, new_name, clean_sku))
}

/// Computes live stock on hand for a given item in a warehouse from shop_stock_ledger.
pub async fn get_stock_balance(
    conn: &TursoConn,
    profile_id: &str,
    item_id: &str,
    warehouse_id: &str,
) -> Result<f64, String> {
    let mut bal_rows = conn
        .query(
            "SELECT COALESCE(SUM(qty_in - qty_out), 0.0) FROM shop_stock_ledger \
             WHERE profile_id = ?1 AND item_id = ?2 AND warehouse_id = ?3",
            turso_params![profile_id, item_id, warehouse_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = bal_rows.next().await.map_err(|e| e.to_string())? {
        Ok(row.get::<f64>(0).unwrap_or(0.0))
    } else {
        Ok(0.0)
    }
}

/// Parses date string into Unix epoch timestamp, defaulting to now.
pub fn parse_date_to_timestamp(date_str: Option<&str>) -> i64 {
    if let Some(ds) = date_str {
        let trimmed = ds.trim();
        if let Ok(ndt) = chrono::NaiveDate::parse_from_str(trimmed, "%Y-%m-%d") {
            if let Some(dt) = ndt.and_hms_opt(0, 0, 0) {
                return dt.and_utc().timestamp();
            }
        } else if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(trimmed) {
            return dt.timestamp();
        }
    }
    chrono::Utc::now().timestamp()
}

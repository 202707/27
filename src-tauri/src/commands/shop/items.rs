// src-tauri/src/commands/shop/items.rs
//
// Shop item (product) commands — Phase 1
//
// What this file does:
//   CRUD commands for shop_items. Products are the core of the billing loop.
//   Every item has a type (physical/service), category, unit, and price.
//   list_items returns items for the active profile, optionally filtered by type.
//   Slugs are auto-generated from the name (lowercased, spaces → hyphens).
//
// Tables used: shop_items
// Commands: list_items, get_item, create_item, update_item, delete_item

use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopItem {
    pub id: String,
    pub profile_id: String,
    pub item_type: String,
    pub category_id: String,
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub sku: Option<String>,
    pub unit_id: Option<String>,
    pub price: f64,
    pub cost_price: f64,
    pub currency: String,
    pub is_taxable: i64,
    pub is_active: i64,
    pub published: i64,
    pub sort_order: i64,
    pub created_at: i64,
    pub updated_at: i64,
    pub track_inventory: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateItemData {
    pub name: String,
    pub price: f64,
    pub cost_price: Option<f64>,
    pub category_id: String,
    pub unit_id: Option<String>,
    pub item_type: Option<String>,
    pub description: Option<String>,
    pub sku: Option<String>,
    pub is_taxable: Option<bool>,
    pub track_inventory: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateItemData {
    pub name: Option<String>,
    pub price: Option<f64>,
    pub cost_price: Option<f64>,
    pub category_id: Option<String>,
    pub unit_id: Option<String>,
    pub description: Option<String>,
    pub sku: Option<String>,
    pub is_taxable: Option<bool>,
    pub is_active: Option<bool>,
    pub track_inventory: Option<i64>,
    pub published: Option<i64>,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn slugify(name: &str) -> String {
    name.to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '-' })
        .collect::<String>()
        .split('-')
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join("-")
}

fn new_id() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros();
    format!("item-{}", ts)
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// List all items for the active profile. Optionally filter by item_type.
#[tauri::command]
pub async fn shop_list_items(
    item_type: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ShopItem>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let (sql, rows_result) = if let Some(ref t) = item_type {
        let sql = "SELECT id, profile_id, item_type, category_id, name, slug, description, sku, \
                   unit_id, price, cost_price, currency, is_taxable, is_active, published, sort_order, \
                   created_at, updated_at, track_inventory FROM shop_items \
                   WHERE profile_id = ? AND item_type = ? AND is_active = 1 \
                   ORDER BY sort_order ASC, name ASC";
        (sql, conn.query(sql, libsql::params![profile_id.clone(), t.clone()]).await)
    } else {
        let sql = "SELECT id, profile_id, item_type, category_id, name, slug, description, sku, \
                   unit_id, price, cost_price, currency, is_taxable, is_active, published, sort_order, \
                   created_at, updated_at, track_inventory FROM shop_items \
                   WHERE profile_id = ? AND is_active = 1 \
                   ORDER BY sort_order ASC, name ASC";
        (sql, conn.query(sql, libsql::params![profile_id.clone()]).await)
    };
    let _ = sql; // suppress unused warning

    let mut rows = rows_result.map_err(|e| e.to_string())?;
    let mut items = Vec::new();

    while let Ok(Some(row)) = rows.next().await {
        items.push(ShopItem {
            id:              row.get(0).unwrap_or_default(),
            profile_id:      row.get(1).unwrap_or_default(),
            item_type:       row.get(2).unwrap_or_else(|_| "physical".to_string()),
            category_id:     row.get(3).unwrap_or_default(),
            name:            row.get(4).unwrap_or_default(),
            slug:            row.get(5).unwrap_or_default(),
            description:     row.get(6).ok(),
            sku:             row.get(7).ok(),
            unit_id:         row.get(8).ok(),
            price:           row.get(9).unwrap_or(0.0),
            cost_price:      row.get(10).unwrap_or(0.0),
            currency:        row.get(11).unwrap_or_else(|_| "INR".to_string()),
            is_taxable:      row.get(12).unwrap_or(1),
            is_active:       row.get(13).unwrap_or(1),
            published:       row.get(14).unwrap_or(0),
            sort_order:      row.get(15).unwrap_or(0),
            created_at:      row.get(16).unwrap_or(0),
            updated_at:      row.get(17).unwrap_or(0),
            track_inventory: row.get(18).unwrap_or(0),
        });
    }

    Ok(items)
}

/// Get a single item by id.
#[tauri::command]
pub async fn shop_get_item(
    item_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopItem, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, item_type, category_id, name, slug, description, sku, \
         unit_id, price, cost_price, currency, is_taxable, is_active, published, sort_order, \
         created_at, updated_at, track_inventory FROM shop_items \
         WHERE id = ? AND profile_id = ?",
        libsql::params![item_id, profile_id],
    ).await.map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        Ok(ShopItem {
            id:              row.get(0).unwrap_or_default(),
            profile_id:      row.get(1).unwrap_or_default(),
            item_type:       row.get(2).unwrap_or_else(|_| "physical".to_string()),
            category_id:     row.get(3).unwrap_or_default(),
            name:            row.get(4).unwrap_or_default(),
            slug:            row.get(5).unwrap_or_default(),
            description:     row.get(6).ok(),
            sku:             row.get(7).ok(),
            unit_id:         row.get(8).ok(),
            price:           row.get(9).unwrap_or(0.0),
            cost_price:      row.get(10).unwrap_or(0.0),
            currency:        row.get(11).unwrap_or_else(|_| "INR".to_string()),
            is_taxable:      row.get(12).unwrap_or(1),
            is_active:       row.get(13).unwrap_or(1),
            published:       row.get(14).unwrap_or(0),
            sort_order:      row.get(15).unwrap_or(0),
            created_at:      row.get(16).unwrap_or(0),
            updated_at:      row.get(17).unwrap_or(0),
            track_inventory: row.get(18).unwrap_or(0),
        })
    } else {
        Err(format!("Item not found"))
    }
}

/// Create a new shop item.
#[tauri::command]
pub async fn shop_create_item(
    data: CreateItemData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopItem, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let id   = new_id();
    // Slug = slugified name + timestamp suffix → always unique within profile
    let slug_base = slugify(&data.name);
    let ts_suffix = {
        use std::time::{SystemTime, UNIX_EPOCH};
        SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis()
    };
    let slug = format!("{}-{}", slug_base, ts_suffix);
    let item_type = data.item_type.unwrap_or_else(|| "physical".to_string());
    let cost_price = data.cost_price.unwrap_or(0.0);
    let is_taxable: i64 = if data.is_taxable.unwrap_or(true) { 1 } else { 0 };
    let track_inventory: i64 = data.track_inventory.unwrap_or(1);

    conn.execute(
        "INSERT INTO shop_items \
         (id, profile_id, item_type, category_id, name, slug, description, sku, \
          unit_id, price, cost_price, currency, is_taxable, is_active, sort_order, track_inventory) \
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, 1, 0, ?)",
        libsql::params![
            id.clone(), profile_id.clone(), item_type,
            data.category_id, data.name, slug,
            data.description, data.sku, data.unit_id,
            data.price, cost_price, is_taxable, track_inventory
        ],
    ).await.map_err(|e| e.to_string())?;

    shop_get_item(id, state).await
}

/// Update an existing shop item.
#[tauri::command]
pub async fn shop_update_item(
    item_id: String,
    data: UpdateItemData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopItem, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if let Some(ref name) = data.name {
        let slug = slugify(name);
        conn.execute(
            "UPDATE shop_items SET name = ?, slug = ?, updated_at = strftime('%s','now') \
             WHERE id = ? AND profile_id = ?",
            libsql::params![name.clone(), slug, item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(price) = data.price {
        conn.execute(
            "UPDATE shop_items SET price = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![price, item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(cost) = data.cost_price {
        conn.execute(
            "UPDATE shop_items SET cost_price = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![cost, item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(ref cat) = data.category_id {
        conn.execute(
            "UPDATE shop_items SET category_id = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![cat.clone(), item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(ref uid) = data.unit_id {
        conn.execute(
            "UPDATE shop_items SET unit_id = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![uid.clone(), item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(ref desc) = data.description {
        conn.execute(
            "UPDATE shop_items SET description = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![desc.clone(), item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(ref sku) = data.sku {
        conn.execute(
            "UPDATE shop_items SET sku = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![sku.clone(), item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(taxable) = data.is_taxable {
        let v: i64 = if taxable { 1 } else { 0 };
        conn.execute(
            "UPDATE shop_items SET is_taxable = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![v, item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(active) = data.is_active {
        let v: i64 = if active { 1 } else { 0 };
        conn.execute(
            "UPDATE shop_items SET is_active = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![v, item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(ti) = data.track_inventory {
        conn.execute(
            "UPDATE shop_items SET track_inventory = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![ti, item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }
    if let Some(pub_val) = data.published {
        conn.execute(
            "UPDATE shop_items SET published = ?, updated_at = strftime('%s','now') WHERE id = ? AND profile_id = ?",
            libsql::params![pub_val, item_id.clone(), profile_id.clone()],
        ).await.map_err(|e| e.to_string())?;
    }

    shop_get_item(item_id, state).await
}

/// Soft-delete (set is_active = 0) a shop item.
#[tauri::command]
pub async fn shop_delete_item(
    item_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_items SET is_active = 0, updated_at = strftime('%s','now') \
         WHERE id = ? AND profile_id = ?",
        libsql::params![item_id, profile_id],
    ).await.map_err(|e| e.to_string())?;

    Ok(())
}

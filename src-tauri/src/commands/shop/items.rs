// src-tauri/src/commands/shop/items.rs
//
// Shop item (product) commands — Phase 1
//
// Tables used: shop_items
// Commands: shop_list_items, shop_get_item, shop_create_item, shop_update_item, shop_delete_item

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
    pub collection_id: Option<String>,
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub sku: Option<String>,
    pub unit_id: Option<String>,
    pub hsn_sac_code: Option<String>,
    pub price: f64,
    pub cost_price: f64,
    pub default_mrp: f64,
    pub discount_pct: f64,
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
    pub default_mrp: Option<f64>,
    pub discount_pct: Option<f64>,
    pub category_id: String,
    pub collection_id: Option<String>,
    pub unit_id: Option<String>,
    pub item_type: Option<String>,
    pub description: Option<String>,
    pub sku: Option<String>,
    pub hsn_sac_code: Option<String>,
    pub is_taxable: Option<bool>,
    pub track_inventory: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateItemData {
    pub name: Option<String>,
    pub price: Option<f64>,
    pub cost_price: Option<f64>,
    pub default_mrp: Option<f64>,
    pub discount_pct: Option<f64>,
    pub category_id: Option<String>,
    pub collection_id: Option<String>,
    pub unit_id: Option<String>,
    pub description: Option<String>,
    pub sku: Option<String>,
    pub hsn_sac_code: Option<String>,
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

/// Row → ShopItem from a SELECT with columns in this order:
/// 0:id 1:profile_id 2:item_type 3:category_id 4:collection_id 5:name 6:slug
/// 7:description 8:sku 9:unit_id 10:hsn_sac_code
/// 11:price 12:cost_price 13:default_mrp 14:discount_pct 15:currency
/// 16:is_taxable 17:is_active 18:published 19:sort_order
/// 20:created_at 21:updated_at 22:track_inventory
fn row_to_item(row: crate::db::turso::TursoRow) -> ShopItem {
    ShopItem {
        id: row.get(0).unwrap_or_default(),
        profile_id: row.get(1).unwrap_or_default(),
        item_type: row.get(2).unwrap_or_else(|_| "physical".to_string()),
        category_id: row.get(3).unwrap_or_default(),
        collection_id: row.get(4).ok(),
        name: row.get(5).unwrap_or_default(),
        slug: row.get(6).unwrap_or_default(),
        description: row.get(7).ok(),
        sku: row.get(8).ok(),
        unit_id: row.get(9).ok(),
        hsn_sac_code: row.get(10).ok(),
        price: row.get(11).unwrap_or(0.0),
        cost_price: row.get(12).unwrap_or(0.0),
        default_mrp: row.get(13).unwrap_or(0.0),
        discount_pct: row.get(14).unwrap_or(0.0),
        currency: row.get(15).unwrap_or_else(|_| "INR".to_string()),
        is_taxable: row.get(16).unwrap_or(1),
        is_active: row.get(17).unwrap_or(1),
        published: row.get(18).unwrap_or(0),
        sort_order: row.get(19).unwrap_or(0),
        created_at: row.get(20).unwrap_or(0),
        updated_at: row.get(21).unwrap_or(0),
        track_inventory: row.get(22).unwrap_or(0),
    }
}

const SELECT_COLS: &str = "id, profile_id, item_type, category_id, collection_id, name, slug, description, sku, \
     unit_id, hsn_sac_code, price, cost_price, default_mrp, discount_pct, currency, \
     is_taxable, is_active, published, sort_order, created_at, updated_at, track_inventory";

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

    let mut rows = if let Some(ref t) = item_type {
        conn.query(
            &format!(
                "SELECT {SELECT_COLS} FROM shop_items \
                      WHERE profile_id = ?1 AND item_type = ?2 AND is_active = 1 \
                      ORDER BY sort_order ASC, name ASC"
            ),
            crate::turso_params![profile_id, t.clone()],
        )
        .await
        .map_err(|e| e.to_string())?
    } else {
        conn.query(
            &format!(
                "SELECT {SELECT_COLS} FROM shop_items \
                      WHERE profile_id = ?1 AND is_active = 1 \
                      ORDER BY sort_order ASC, name ASC"
            ),
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?
    };

    let mut items = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        items.push(row_to_item(row));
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

    let mut rows = conn
        .query(
            &format!("SELECT {SELECT_COLS} FROM shop_items WHERE id = ?1 AND profile_id = ?2"),
            crate::turso_params![item_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        Ok(row_to_item(row))
    } else {
        Err("Item not found".into())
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

    let id = new_id();
    let slug_base = slugify(&data.name);
    let ts_suffix = {
        use std::time::{SystemTime, UNIX_EPOCH};
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_millis()
    };
    let slug = format!("{}-{}", slug_base, ts_suffix);
    let item_type = data.item_type.unwrap_or_else(|| "physical".to_string());
    let cost_price = data.cost_price.unwrap_or(0.0);
    let default_mrp = data.default_mrp.unwrap_or(0.0);
    let discount_pct = data.discount_pct.unwrap_or(0.0);
    let is_taxable: i64 = if data.is_taxable.unwrap_or(true) {
        1
    } else {
        0
    };
    let track_inventory: i64 = data.track_inventory.unwrap_or(1);

    conn.execute(
        "INSERT INTO shop_items \
         (id, profile_id, item_type, category_id, collection_id, name, slug, description, sku, \
          hsn_sac_code, unit_id, price, cost_price, default_mrp, discount_pct, \
          currency, is_taxable, is_active, sort_order, track_inventory) \
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,'INR',?15,1,0,?16)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            item_type,
            data.category_id,
            data.collection_id,
            data.name,
            slug,
            data.description,
            data.sku,
            data.hsn_sac_code,
            data.unit_id,
            data.price,
            cost_price,
            default_mrp,
            discount_pct,
            is_taxable,
            track_inventory
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    shop_get_item(id, state).await
}

/// Update an existing shop item (only provided fields are changed).
#[tauri::command]
pub async fn shop_update_item(
    item_id: String,
    data: UpdateItemData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopItem, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    macro_rules! update_col {
        ($col:expr, $val:expr) => {
            conn.execute(
                &format!(
                    "UPDATE shop_items SET {} = ?1, updated_at = strftime('%s','now') \
                          WHERE id = ?2 AND profile_id = ?3",
                    $col
                ),
                crate::turso_params![$val, item_id.clone(), profile_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        };
    }

    if let Some(ref name) = data.name {
        let slug = slugify(name);
        conn.execute(
            "UPDATE shop_items SET name = ?1, slug = ?2, updated_at = strftime('%s','now') \
             WHERE id = ?3 AND profile_id = ?4",
            crate::turso_params![name.clone(), slug, item_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    }
    if let Some(v) = data.price {
        update_col!("price", v);
    }
    if let Some(v) = data.cost_price {
        update_col!("cost_price", v);
    }
    if let Some(v) = data.default_mrp {
        update_col!("default_mrp", v);
    }
    if let Some(v) = data.discount_pct {
        update_col!("discount_pct", v);
    }
    if let Some(ref v) = data.category_id {
        update_col!("category_id", v.clone());
    }
    if let Some(ref v) = data.collection_id {
        update_col!("collection_id", v.clone());
    }
    if let Some(ref v) = data.unit_id {
        update_col!("unit_id", v.clone());
    }
    if let Some(ref v) = data.description {
        update_col!("description", v.clone());
    }
    if let Some(ref v) = data.sku {
        update_col!("sku", v.clone());
    }
    if let Some(ref v) = data.hsn_sac_code {
        update_col!("hsn_sac_code", v.clone());
    }
    if let Some(v) = data.is_taxable {
        update_col!("is_taxable", if v { 1_i64 } else { 0 });
    }
    if let Some(v) = data.is_active {
        update_col!("is_active", if v { 1_i64 } else { 0 });
    }
    if let Some(v) = data.track_inventory {
        update_col!("track_inventory", v);
    }
    if let Some(v) = data.published {
        update_col!("published", v);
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
         WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![item_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

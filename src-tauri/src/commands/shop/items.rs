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
    pub user_id: Option<String>,
    pub updated_by: Option<String>,
    pub link_id: Option<String>,
    pub affiliate_id: Option<String>,
    pub item_type: String,
    pub category_id: String,
    pub shop_category_id: Option<String>,
    pub parent_id: Option<String>,
    pub collection_id: Option<String>,
    pub brand_id: Option<String>,
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub external_url: Option<String>,
    pub sku: Option<String>,
    pub unit_id: Option<String>,
    pub hsn_sac_code: Option<String>,
    pub media_id: Option<String>,
    pub slider_id: Option<String>,
    pub video_url: Option<String>,
    pub video_media_id: Option<String>,
    pub price: f64,
    pub cost_price: f64,
    pub compare_price: Option<f64>,
    pub default_mrp: f64,
    pub unit_price: f64,
    pub discount_pct: f64,
    pub extra_discount: f64,
    pub currency: String,
    pub tax_rate_id: Option<String>,
    pub is_taxable: i64,
    pub tax_inclusive: i64,
    pub is_active: i64,
    pub published: i64,
    pub sort_order: i64,
    pub created_at: i64,
    pub updated_at: i64,
    pub track_inventory: i64,
    pub sections: Option<String>,
    pub hide_default_sections: i64,
    pub faq: Option<String>,
    pub additional_details: Option<String>,
    pub ai_summary: Option<String>,
    pub options: Option<String>,
    pub variant_group_by: Option<String>,
    pub has_variants: i64,
    pub weight: Option<f64>,
    pub weight_unit: Option<String>,
    pub dim_length: Option<f64>,
    pub width: Option<f64>,
    pub height: Option<f64>,
    pub dimension_unit: Option<String>,
    pub pack_size: Option<String>,
    pub conversion_factor: Option<f64>,
    pub scheme_on: Option<f64>,
    pub scheme_free: Option<f64>,
    pub country_of_origin: Option<String>,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    pub seo_og_image: Option<String>,
    pub seo_robots: Option<String>,
    pub seo_block_indexing: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateItemData {
    pub name: String,
    pub price: f64,
    pub user_id: Option<String>,
    pub updated_by: Option<String>,
    pub link_id: Option<String>,
    pub affiliate_id: Option<String>,
    pub cost_price: Option<f64>,
    pub compare_price: Option<f64>,
    pub default_mrp: Option<f64>,
    pub unit_price: Option<f64>,
    pub discount_pct: Option<f64>,
    pub extra_discount: Option<f64>,
    pub currency: Option<String>,
    pub category_id: Option<String>,
    pub shop_category_id: Option<String>,
    pub parent_id: Option<String>,
    pub collection_id: Option<String>,
    pub brand_id: Option<String>,
    pub unit_id: Option<String>,
    pub item_type: Option<String>,
    pub description: Option<String>,
    pub external_url: Option<String>,
    pub sku: Option<String>,
    pub hsn_sac_code: Option<String>,
    pub media_id: Option<String>,
    pub slider_id: Option<String>,
    pub video_url: Option<String>,
    pub video_media_id: Option<String>,
    pub tax_rate_id: Option<String>,
    pub is_taxable: Option<bool>,
    pub tax_inclusive: Option<bool>,
    pub track_inventory: Option<i64>,
    pub sections: Option<String>,
    pub hide_default_sections: Option<i64>,
    pub faq: Option<String>,
    pub additional_details: Option<String>,
    pub ai_summary: Option<String>,
    pub options: Option<String>,
    pub variant_group_by: Option<String>,
    pub has_variants: Option<i64>,
    pub weight: Option<f64>,
    pub weight_unit: Option<String>,
    pub dim_length: Option<f64>,
    pub width: Option<f64>,
    pub height: Option<f64>,
    pub dimension_unit: Option<String>,
    pub pack_size: Option<String>,
    pub conversion_factor: Option<f64>,
    pub scheme_on: Option<f64>,
    pub scheme_free: Option<f64>,
    pub country_of_origin: Option<String>,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    pub seo_og_image: Option<String>,
    pub seo_robots: Option<String>,
    pub seo_block_indexing: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateItemData {
    pub user_id: Option<String>,
    pub updated_by: Option<String>,
    pub name: Option<String>,
    pub price: Option<f64>,
    pub link_id: Option<String>,
    pub affiliate_id: Option<String>,
    pub cost_price: Option<f64>,
    pub compare_price: Option<f64>,
    pub default_mrp: Option<f64>,
    pub unit_price: Option<f64>,
    pub discount_pct: Option<f64>,
    pub extra_discount: Option<f64>,
    pub currency: Option<String>,
    pub category_id: Option<String>,
    pub shop_category_id: Option<String>,
    pub parent_id: Option<String>,
    pub collection_id: Option<String>,
    pub brand_id: Option<String>,
    pub unit_id: Option<String>,
    pub description: Option<String>,
    pub external_url: Option<String>,
    pub sku: Option<String>,
    pub hsn_sac_code: Option<String>,
    pub media_id: Option<String>,
    pub slider_id: Option<String>,
    pub video_url: Option<String>,
    pub video_media_id: Option<String>,
    pub tax_rate_id: Option<String>,
    pub is_taxable: Option<bool>,
    pub tax_inclusive: Option<bool>,
    pub is_active: Option<bool>,
    pub track_inventory: Option<i64>,
    pub published: Option<i64>,
    pub sections: Option<String>,
    pub hide_default_sections: Option<i64>,
    pub faq: Option<String>,
    pub additional_details: Option<String>,
    pub ai_summary: Option<String>,
    pub options: Option<String>,
    pub variant_group_by: Option<String>,
    pub has_variants: Option<i64>,
    pub weight: Option<f64>,
    pub weight_unit: Option<String>,
    pub dim_length: Option<f64>,
    pub width: Option<f64>,
    pub height: Option<f64>,
    pub dimension_unit: Option<String>,
    pub pack_size: Option<String>,
    pub conversion_factor: Option<f64>,
    pub scheme_on: Option<f64>,
    pub scheme_free: Option<f64>,
    pub country_of_origin: Option<String>,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    pub seo_og_image: Option<String>,
    pub seo_robots: Option<String>,
    pub seo_block_indexing: Option<i64>,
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
/// 0:id 1:profile_id 2:user_id 3:updated_by 4:link_id 5:affiliate_id 6:item_type 7:category_id 8:shop_category_id 9:parent_id 10:collection_id 11:brand_id 12:name 13:slug
/// 14:description 15:external_url 16:sku 17:unit_id 18:hsn_sac_code
/// 19:media_id 20:slider_id 21:video_url 22:video_media_id 23:price 24:cost_price 25:compare_price 26:default_mrp 27:unit_price 28:discount_pct 29:extra_discount 30:currency
/// 31:tax_rate_id 32:is_taxable 33:tax_inclusive 34:is_active 35:published 36:sort_order
/// 37:created_at 38:updated_at 39:track_inventory 40:sections 41:hide_default_sections 42:faq 43:additional_details 44:ai_summary 45:options 46:variant_group_by 47:has_variants
/// 48:weight 49:weight_unit 50:dim_length 51:width 52:height 53:dimension_unit 54:pack_size 55:conversion_factor 56:scheme_on 57:scheme_free 58:country_of_origin
/// 59:seo_title 60:seo_description 61:seo_og_image 62:seo_robots 63:seo_block_indexing
fn row_to_item(row: crate::db::turso::TursoRow) -> ShopItem {
    ShopItem {
        id: row.get(0).unwrap_or_default(),
        profile_id: row.get(1).unwrap_or_default(),
        user_id: row.get(2).ok(),
        updated_by: row.get(3).ok(),
        link_id: row.get(4).ok(),
        affiliate_id: row.get(5).ok(),
        item_type: row.get(6).unwrap_or_else(|_| "physical".to_string()),
        category_id: row.get(7).unwrap_or_else(|_| "cat_6".to_string()),
        shop_category_id: row.get(8).ok(),
        parent_id: row.get(9).ok(),
        collection_id: row.get(10).ok(),
        brand_id: row.get(11).ok(),
        name: row.get(12).unwrap_or_default(),
        slug: row.get(13).unwrap_or_default(),
        description: row.get(14).ok(),
        external_url: row.get(15).ok(),
        sku: row.get(16).ok(),
        unit_id: row.get(17).ok(),
        hsn_sac_code: row.get(18).ok(),
        media_id: row.get(19).ok(),
        slider_id: row.get(20).ok(),
        video_url: row.get(21).ok(),
        video_media_id: row.get(22).ok(),
        price: row.get(23).unwrap_or(0.0),
        cost_price: row.get(24).unwrap_or(0.0),
        compare_price: row.get(25).ok(),
        default_mrp: row.get(26).unwrap_or(0.0),
        unit_price: row.get(27).unwrap_or(0.0),
        discount_pct: row.get(28).unwrap_or(0.0),
        extra_discount: row.get(29).unwrap_or(0.0),
        currency: row.get(30).unwrap_or_else(|_| "INR".to_string()),
        tax_rate_id: row.get(31).ok(),
        is_taxable: row.get(32).unwrap_or(1),
        tax_inclusive: row.get(33).unwrap_or(0),
        is_active: row.get(34).unwrap_or(1),
        published: row.get(35).unwrap_or(0),
        sort_order: row.get(36).unwrap_or(0),
        created_at: row.get(37).unwrap_or(0),
        updated_at: row.get(38).unwrap_or(0),
        track_inventory: row.get(39).unwrap_or(0),
        sections: row.get(40).ok(),
        hide_default_sections: row.get(41).unwrap_or(0),
        faq: row.get(42).ok(),
        additional_details: row.get(43).ok(),
        ai_summary: row.get(44).ok(),
        options: row.get(45).ok(),
        variant_group_by: row.get(46).ok(),
        has_variants: row.get(47).unwrap_or(0),
        weight: row.get(48).ok(),
        weight_unit: row.get(49).ok(),
        dim_length: row.get(50).ok(),
        width: row.get(51).ok(),
        height: row.get(52).ok(),
        dimension_unit: row.get(53).ok(),
        pack_size: row.get(54).ok(),
        conversion_factor: row.get(55).ok(),
        scheme_on: row.get(56).ok(),
        scheme_free: row.get(57).ok(),
        country_of_origin: row.get(58).ok(),
        seo_title: row.get(59).ok(),
        seo_description: row.get(60).ok(),
        seo_og_image: row.get(61).ok(),
        seo_robots: row.get(62).ok(),
        seo_block_indexing: row.get(63).unwrap_or(0),
    }
}

const SELECT_COLS: &str = "id, profile_id, user_id, updated_by, link_id, affiliate_id, item_type, category_id, shop_category_id, parent_id, collection_id, brand_id, name, slug, description, external_url, sku, \
     unit_id, hsn_sac_code, media_id, slider_id, video_url, video_media_id, price, cost_price, compare_price, default_mrp, unit_price, discount_pct, extra_discount, currency, \
     tax_rate_id, is_taxable, tax_inclusive, is_active, published, sort_order, created_at, updated_at, track_inventory, sections, hide_default_sections, faq, additional_details, ai_summary, \
     options, variant_group_by, has_variants, \
     weight, weight_unit, dim_length, width, height, dimension_unit, pack_size, conversion_factor, scheme_on, scheme_free, country_of_origin, \
     seo_title, seo_description, seo_og_image, seo_robots, seo_block_indexing";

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
                      WHERE profile_id = ?1 AND item_type = ?2 AND (archived = 0 OR archived IS NULL) \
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
                      WHERE profile_id = ?1 AND (archived = 0 OR archived IS NULL) \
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
    let user_id = match data.user_id {
        Some(ref u) if !u.trim().is_empty() => u.clone(),
        _ => state.get_current_user_id().await,
    };
    let item_type = data.item_type.unwrap_or_else(|| "physical".to_string());
    let item_currency = data.currency.unwrap_or_else(|| "INR".to_string());
    let cost_price = data.cost_price.unwrap_or(0.0);
    let default_mrp = data.default_mrp.unwrap_or(0.0);
    let unit_price = data.unit_price.unwrap_or(0.0);
    let discount_pct = data.discount_pct.unwrap_or(0.0);
    let extra_discount = data.extra_discount.unwrap_or(0.0);
    let is_taxable: i64 = if data.is_taxable.unwrap_or(true) {
        1
    } else {
        0
    };
    let tax_inclusive: i64 = if data.tax_inclusive.unwrap_or(false) {
        1
    } else {
        0
    };
    let track_inventory: i64 = data.track_inventory.unwrap_or(1);
    let sections = data.sections.unwrap_or_else(|| "[]".to_string());
    let hide_default_sections: i64 = data.hide_default_sections.unwrap_or(0);
    let faq = data.faq.unwrap_or_else(|| "[]".to_string());
    let additional_details = data.additional_details.unwrap_or_else(|| "{}".to_string());
    let options = data.options.unwrap_or_else(|| "[]".to_string());
    let variant_group_by = data.variant_group_by;
    let has_variants: i64 = data.has_variants.unwrap_or(0);

    let raw_cat = data.category_id.unwrap_or_default();
    let category_id = if raw_cat.trim().is_empty() {
        "cat_6".to_string()
    } else {
        raw_cat
    };

    conn.execute(
        "INSERT INTO shop_items \
         (id, profile_id, user_id, updated_by, link_id, affiliate_id, item_type, category_id, shop_category_id, parent_id, collection_id, brand_id, name, slug, description, external_url, sku, \
          hsn_sac_code, unit_id, media_id, slider_id, video_url, video_media_id, price, cost_price, compare_price, default_mrp, unit_price, discount_pct, extra_discount, \
          currency, tax_rate_id, is_taxable, tax_inclusive, is_active, sort_order, track_inventory, sections, hide_default_sections, faq, additional_details, ai_summary, \
          options, variant_group_by, has_variants, \
          weight, weight_unit, dim_length, width, height, dimension_unit, pack_size, conversion_factor, scheme_on, scheme_free, country_of_origin, \
          seo_title, seo_description, seo_og_image, seo_robots, seo_block_indexing) \
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25,?26,?27,?28,?29,?30,?31,?32,?33,?34,1,0,?35,?36,?37,?38,?39,?40,?41,?42,?43,?44,?45,?46,?47,?48,?49,?50,?51,?52,?53,?54,?55,?56,?57,?58,?59)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            user_id.clone(),
            user_id,
            data.link_id,
            data.affiliate_id,
            item_type.clone(),
            category_id,
            data.shop_category_id,
            data.parent_id,
            data.collection_id,
            data.brand_id,
            data.name.clone(),
            slug,
            data.description,
            data.external_url,
            data.sku,
            data.hsn_sac_code,
            data.unit_id,
            data.media_id,
            data.slider_id,
            data.video_url,
            data.video_media_id,
            data.price,
            cost_price,
            data.compare_price,
            default_mrp,
            unit_price,
            discount_pct,
            extra_discount,
            item_currency,
            data.tax_rate_id,
            is_taxable,
            tax_inclusive,
            track_inventory,
            sections,
            hide_default_sections,
            faq,
            additional_details,
            data.ai_summary,
            options,
            variant_group_by,
            has_variants,
            data.weight.unwrap_or(0.0),
            data.weight_unit.unwrap_or_else(|| "kg".to_string()),
            data.dim_length.unwrap_or(0.0),
            data.width.unwrap_or(0.0),
            data.height.unwrap_or(0.0),
            data.dimension_unit.unwrap_or_else(|| "cm".to_string()),
            data.pack_size,
            data.conversion_factor.unwrap_or(1.0),
            data.scheme_on.unwrap_or(0.0),
            data.scheme_free.unwrap_or(0.0),
            data.country_of_origin,
            data.seo_title,
            data.seo_description,
            data.seo_og_image,
            data.seo_robots,
            data.seo_block_indexing.unwrap_or(0)
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    if item_type == "stay" || item_type == "booking" {
        conn.execute(
            "INSERT OR REPLACE INTO shop_locations \
             (id, profile_id, location_type, name, base_rate, status, is_active) \
             VALUES (?, ?, 'room', ?, ?, 'available', 1)",
            crate::turso_params![
                id.clone(),
                profile_id.clone(),
                data.name,
                data.price,
            ],
        )
        .await
        .ok();
    }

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

    let active_user_id = match data.updated_by {
        Some(ref u) if !u.trim().is_empty() => u.clone(),
        _ => state.get_current_user_id().await,
    };

    // Update last modifier (updated_by)
    conn.execute(
        "UPDATE shop_items SET updated_by = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
        crate::turso_params![active_user_id, item_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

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
    if let Some(ref v) = data.link_id {
        update_col!("link_id", v.clone());
    }
    if let Some(ref v) = data.affiliate_id {
        update_col!("affiliate_id", v.clone());
    }
    if let Some(ref v) = data.external_url {
        update_col!("external_url", v.clone());
    }
    if let Some(ref v) = data.media_id {
        update_col!("media_id", v.clone());
    }
    if let Some(ref v) = data.slider_id {
        update_col!("slider_id", v.clone());
    }
    if let Some(ref v) = data.video_url {
        update_col!("video_url", v.clone());
    }
    if let Some(ref v) = data.video_media_id {
        update_col!("video_media_id", v.clone());
    }
    if let Some(v) = data.price {
        update_col!("price", v);
    }
    if let Some(v) = data.cost_price {
        update_col!("cost_price", v);
    }
    if let Some(v) = data.compare_price {
        update_col!("compare_price", v);
    }
    if let Some(v) = data.default_mrp {
        update_col!("default_mrp", v);
    }
    if let Some(v) = data.unit_price {
        update_col!("unit_price", v);
    }
    if let Some(v) = data.discount_pct {
        update_col!("discount_pct", v);
    }
    if let Some(v) = data.extra_discount {
        update_col!("extra_discount", v);
    }
    if let Some(ref v) = data.category_id {
        update_col!("category_id", v.clone());
    }
    if let Some(ref v) = data.shop_category_id {
        update_col!("shop_category_id", v.clone());
    }
    if let Some(ref v) = data.parent_id {
        update_col!("parent_id", v.clone());
    }
    if let Some(ref v) = data.collection_id {
        update_col!("collection_id", v.clone());
    }
    if let Some(ref v) = data.brand_id {
        if v.trim().is_empty() || v == "none" {
            update_col!("brand_id", None::<String>);
        } else {
            update_col!("brand_id", Some(v.clone()));
        }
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
    if let Some(ref v) = data.currency {
        update_col!("currency", v.clone());
    }
    if let Some(ref v) = data.tax_rate_id {
        if v.trim().is_empty() || v == "none" {
            update_col!("tax_rate_id", None::<String>);
        } else {
            update_col!("tax_rate_id", Some(v.clone()));
        }
    }
    if let Some(v) = data.is_taxable {
        update_col!("is_taxable", if v { 1_i64 } else { 0 });
    }
    if let Some(v) = data.tax_inclusive {
        update_col!("tax_inclusive", if v { 1_i64 } else { 0 });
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
    if let Some(ref v) = data.sections {
        update_col!("sections", v.clone());
    }
    if let Some(v) = data.hide_default_sections {
        update_col!("hide_default_sections", v);
    }
    if let Some(ref v) = data.faq {
        update_col!("faq", v.clone());
    }
    if let Some(ref v) = data.additional_details {
        update_col!("additional_details", v.clone());
    }
    if let Some(ref v) = data.ai_summary {
        update_col!("ai_summary", v.clone());
    }
    if let Some(ref v) = data.options {
        update_col!("options", v.clone());
    }
    if let Some(ref v) = data.variant_group_by {
        update_col!("variant_group_by", v.clone());
    }
    if let Some(v) = data.has_variants {
        update_col!("has_variants", v);
    }
    if let Some(v) = data.weight {
        update_col!("weight", v);
    }
    if let Some(ref v) = data.weight_unit {
        update_col!("weight_unit", v.clone());
    }
    if let Some(v) = data.dim_length {
        update_col!("dim_length", v);
    }
    if let Some(v) = data.width {
        update_col!("width", v);
    }
    if let Some(v) = data.height {
        update_col!("height", v);
    }
    if let Some(ref v) = data.dimension_unit {
        update_col!("dimension_unit", v.clone());
    }
    if let Some(ref v) = data.pack_size {
        update_col!("pack_size", v.clone());
    }
    if let Some(v) = data.conversion_factor {
        update_col!("conversion_factor", v);
    }
    if let Some(v) = data.scheme_on {
        update_col!("scheme_on", v);
    }
    if let Some(v) = data.scheme_free {
        update_col!("scheme_free", v);
    }
    if let Some(ref v) = data.country_of_origin {
        update_col!("country_of_origin", v.clone());
    }
    if let Some(ref v) = data.seo_title {
        update_col!("seo_title", v.clone());
    }
    if let Some(ref v) = data.seo_description {
        update_col!("seo_description", v.clone());
    }
    if let Some(ref v) = data.seo_og_image {
        update_col!("seo_og_image", v.clone());
    }
    if let Some(ref v) = data.seo_robots {
        update_col!("seo_robots", v.clone());
    }
    if let Some(v) = data.seo_block_indexing {
        update_col!("seo_block_indexing", v);
    }

    shop_get_item(item_id, state).await
}

// ── Batch Item Commands ────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ItemBatch {
    pub id: String,
    pub profile_id: String,
    pub item_id: String,
    pub batch_no: String,
    pub mfg_date: Option<i64>,
    pub expiry_date: Option<i64>,
    pub qty_received: f64,
    pub qty_remaining: f64,
    pub purchase_price: f64,
    pub mrp: f64,
    pub landing_cost: f64,
    pub pack_size: Option<String>,
    pub conversion_factor: f64,
    pub shelf_location: Option<String>,
    pub is_active: i64,
    pub created_at: i64,
}

/// List active batches with available stock for a specific item (FEFO ordered).
#[tauri::command]
pub async fn shop_list_item_batches(
    item_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ItemBatch>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, item_id, batch_no, mfg_date, expiry_date, \
             qty_received, qty_remaining, purchase_price, mrp, landing_cost, \
             pack_size, conversion_factor, shelf_location, is_active, created_at \
             FROM shop_item_batches \
             WHERE profile_id = ?1 AND item_id = ?2 AND is_active = 1 \
             ORDER BY expiry_date ASC, created_at ASC",
            crate::turso_params![profile_id, item_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        list.push(ItemBatch {
            id: row.get(0).unwrap_or_default(),
            profile_id: row.get(1).unwrap_or_default(),
            item_id: row.get(2).unwrap_or_default(),
            batch_no: row.get(3).unwrap_or_default(),
            mfg_date: row.get(4).ok(),
            expiry_date: row.get(5).ok(),
            qty_received: row.get(6).unwrap_or(0.0),
            qty_remaining: row.get(7).unwrap_or(0.0),
            purchase_price: row.get(8).unwrap_or(0.0),
            mrp: row.get(9).unwrap_or(0.0),
            landing_cost: row.get(10).unwrap_or(0.0),
            pack_size: row.get(11).ok(),
            conversion_factor: row.get(12).unwrap_or(1.0),
            shelf_location: row.get(13).ok(),
            is_active: row.get(14).unwrap_or(1),
            created_at: row.get(15).unwrap_or(0),
        });
    }
    Ok(list)
}

/// List all active batches with qty_remaining > 0 across all items for fast in-memory POS billing.
#[tauri::command]
pub async fn shop_list_all_active_batches(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ItemBatch>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, item_id, batch_no, mfg_date, expiry_date, \
             qty_received, qty_remaining, purchase_price, mrp, landing_cost, \
             pack_size, conversion_factor, shelf_location, is_active, created_at \
             FROM shop_item_batches \
             WHERE profile_id = ?1 AND is_active = 1 AND qty_remaining > 0 \
             ORDER BY expiry_date ASC, created_at ASC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        list.push(ItemBatch {
            id: row.get(0).unwrap_or_default(),
            profile_id: row.get(1).unwrap_or_default(),
            item_id: row.get(2).unwrap_or_default(),
            batch_no: row.get(3).unwrap_or_default(),
            mfg_date: row.get(4).ok(),
            expiry_date: row.get(5).ok(),
            qty_received: row.get(6).unwrap_or(0.0),
            qty_remaining: row.get(7).unwrap_or(0.0),
            purchase_price: row.get(8).unwrap_or(0.0),
            mrp: row.get(9).unwrap_or(0.0),
            landing_cost: row.get(10).unwrap_or(0.0),
            pack_size: row.get(11).ok(),
            conversion_factor: row.get(12).unwrap_or(1.0),
            shelf_location: row.get(13).ok(),
            is_active: row.get(14).unwrap_or(1),
            created_at: row.get(15).unwrap_or(0),
        });
    }
    Ok(list)
}

/// Soft-delete / archive (set archived = 1) a shop item.
#[tauri::command]
pub async fn shop_delete_item(
    item_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_items SET archived = 1, archived_at = strftime('%s','now'), updated_at = strftime('%s','now') \
         WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![item_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_locations SET archived = 1, archived_at = strftime('%s','now'), updated_at = strftime('%s','now') \
         WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![item_id, profile_id],
    )
    .await
    .ok();

    Ok(())
}

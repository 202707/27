// src-tauri/src/commands/shop/categories.rs
//
// Shop category commands — Phase 1
//
// Commands:
//   shop_list_categories   — flat list (with parent_id) for active profile
//   shop_create_category   — insert new row, returns full ShopCategory
//   shop_update_category   — name / slug / parent_id update
//   shop_delete_category   — soft-deactivate (is_active = 0)

use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopCategory {
    pub id: String,
    pub profile_id: String,
    pub parent_id: Option<String>,
    pub name: String,
    pub slug: String,
    pub sort_order: i64,
    pub is_active: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateCategoryData {
    pub name: String,
    pub slug: Option<String>,
    pub parent_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateCategoryData {
    pub name: String,
    pub slug: Option<String>,
    pub parent_id: Option<String>,
}

fn make_slug(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { '-' })
        .collect::<String>()
        .split('-')
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join("-")
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// List all active categories for the active profile, ordered by sort_order then name.
#[tauri::command]
pub async fn shop_list_categories(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ShopCategory>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, parent_id, name, slug, sort_order, is_active \
         FROM shop_categories \
         WHERE profile_id = ? AND is_active = 1 \
         ORDER BY sort_order ASC, name ASC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut cats = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        cats.push(ShopCategory {
            id: row.get(0).unwrap_or_default(),
            profile_id: row.get(1).unwrap_or_default(),
            parent_id: row.get(2).ok(),
            name: row.get(3).unwrap_or_default(),
            slug: row.get(4).unwrap_or_default(),
            sort_order: row.get(5).unwrap_or(0),
            is_active: row.get(6).unwrap_or(1),
        });
    }
    Ok(cats)
}

/// Create a new category for the active profile.
#[tauri::command]
pub async fn shop_create_category(
    data: CreateCategoryData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopCategory, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    use std::time::{SystemTime, UNIX_EPOCH};
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros();
    let id = format!("cat-{}", ts);
    let slug = data
        .slug
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| make_slug(&data.name));

    conn.execute(
        "INSERT INTO shop_categories \
         (id, profile_id, parent_id, name, slug, sort_order, is_active) \
         VALUES (?, ?, ?, ?, ?, 0, 1)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            data.parent_id.clone(),
            data.name.clone(),
            slug.clone(),
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(ShopCategory {
        id,
        profile_id,
        parent_id: data.parent_id,
        name: data.name,
        slug,
        sort_order: 0,
        is_active: 1,
    })
}

/// Update an existing category's name, slug, or parent.
#[tauri::command]
pub async fn shop_update_category(
    category_id: String,
    data: UpdateCategoryData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopCategory, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let slug = data
        .slug
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| make_slug(&data.name));

    conn.execute(
        "UPDATE shop_categories \
         SET name = ?, slug = ?, parent_id = ? \
         WHERE id = ? AND profile_id = ?",
        crate::turso_params![
            data.name.clone(),
            slug.clone(),
            data.parent_id.clone(),
            category_id.clone(),
            profile_id.clone(),
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(ShopCategory {
        id: category_id,
        profile_id,
        parent_id: data.parent_id,
        name: data.name,
        slug,
        sort_order: 0,
        is_active: 1,
    })
}

/// Soft-delete a category (sets is_active = 0). Products keep their category_id.
#[tauri::command]
pub async fn shop_delete_category(
    category_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_categories SET is_active = 0 WHERE id = ? AND profile_id = ?",
        crate::turso_params![category_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

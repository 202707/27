// src-tauri/src/commands/links.rs
use crate::db::links::{CreateLinkData, LinkRow, UpdateLinkData};
use crate::AppState;
use std::sync::Arc;
use tauri::State;

// ── Links ────────────────────────────────────────────────────────────────────

/// Get all links for the active profile
#[tauri::command]
pub async fn get_links(window: tauri::WebviewWindow,state: State<'_, Arc<AppState>>) -> Result<Vec<LinkRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.get_links(&profile_id).await.map_err(|e| e.to_string())
}

/// Create a new link
#[tauri::command]
pub async fn create_link(
    data: CreateLinkData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<LinkRow, String> {
    state.require_license_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.create_link(&data).await.map_err(|e| e.to_string())
}

/// Update an existing link
#[tauri::command]
pub async fn update_link(
    id: String,
    data: UpdateLinkData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<LinkRow, String> {
    state.require_license_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.update_link(&id, &data)
        .await
        .map_err(|e| e.to_string())?;
    db.get_link(&id).await.map_err(|e| e.to_string())
}

/// Delete a link
#[tauri::command]
pub async fn delete_link(id: String, window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.delete_link(&id).await.map_err(|e| e.to_string())
}

/// Reorder links within a category (bulk update order_index)
#[tauri::command]
pub async fn reorder_links(
    updates: Vec<(String, i64)>, // tuple: (link_id, new_order_index)
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    for (id, order_index) in updates {
        db.update_link(
            &id,
            &UpdateLinkData {
                order_index: Some(order_index),
                ..Default::default()
            },
        )
        .await
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

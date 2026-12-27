use crate::db::pages::{CreatePageData, PageRecord, UpdatePageData};
use crate::AppState;
use std::sync::Arc;
use tauri::State;

#[tauri::command]
pub async fn get_pages_by_profile(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<PageRecord>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.get_pages(&profile_id).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_page_by_id(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PageRecord, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.get_page(&profile_id, &id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_page_by_slug(
    slug: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PageRecord, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.get_page_by_slug(&profile_id, &slug)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn create_page(
    data: CreatePageData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PageRecord, String> {
    state.require_license_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.create_page(&data).await.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn update_page(
    id: String,
    data: UpdatePageData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<PageRecord, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.update_page(&profile_id, &id, &data)
        .await
        .map_err(|e| e.to_string())?;
    db.get_page(&profile_id, &id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_page(id: String, window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    db.delete_page(&profile_id, &id)
        .await
        .map_err(|e| e.to_string())
}

#[derive(Debug, serde::Serialize, serde::Deserialize)]
pub struct UserComponentRecord {
    pub id: String,
    pub profile_id: String,
    pub name: String,
    pub thumbnail_url: Option<String>,
    pub html: String,
    pub css: String,
    pub js: Option<String>,
    pub ts: Option<String>,
    pub schema: Option<String>,
    pub collection: Option<String>,
    pub r#type: String,
    pub source: Option<String>,
    #[serde(default)]
    pub is_global: Option<i64>,
    pub created_at: String,
}

#[tauri::command]
pub async fn get_user_components(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<UserComponentRecord>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = match conn
        .query(
            "SELECT id, profile_id, name, thumbnail_url, html, css, js, ts, schema, collection, type, source, created_at, is_global FROM user_components WHERE profile_id = ?1 ORDER BY created_at DESC",
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        Ok(r) => r,
        Err(_) => conn
            .query(
                "SELECT id, profile_id, name, thumbnail_url, html, css, js, ts, schema, collection, type, source, created_at, 0 FROM user_components WHERE profile_id = ?1 ORDER BY created_at DESC",
                crate::turso_params![profile_id],
            )
            .await
            .map_err(|e| format!("get_user_components query failed: {e}"))?,
    };

    let mut list = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let created_at_str = match row.get::<String>(12) {
            Ok(s) => s,
            Err(_) => row.get::<i64>(12).map(|n| n.to_string()).unwrap_or_default(),
        };
        let is_global_val = row.get::<i64>(13).ok();

        list.push(UserComponentRecord {
            id: row.get(0).unwrap_or_default(),
            profile_id: row.get(1).unwrap_or_default(),
            name: row.get(2).unwrap_or_default(),
            thumbnail_url: row.get(3).unwrap_or(None),
            html: row.get(4).unwrap_or_default(),
            css: row.get(5).unwrap_or_default(),
            js: row.get(6).unwrap_or(None),
            ts: row.get(7).unwrap_or(None),
            schema: row.get(8).unwrap_or(None),
            collection: row.get(9).unwrap_or(None),
            r#type: row.get(10).unwrap_or_else(|_| "custom".to_string()),
            source: row.get(11).unwrap_or(None),
            is_global: is_global_val,
            created_at: created_at_str,
        });
    }

    Ok(list)
}

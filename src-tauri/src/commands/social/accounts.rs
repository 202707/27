// src-tauri/src/commands/social/accounts.rs
// Social account CRUD + multi-provider link management (Composio primary / Zernio secondary).

use super::{account_from_row, SocialAccountRow};
use crate::AppState;
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

// ── Commands ──────────────────────────────────────────────────────────────────

/// List all connected social accounts for the active profile.
#[tauri::command]
pub async fn list_social_accounts(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SocialAccountRow>, String> {
    let profile_id = match state.require_profile_for_window(window.label()).await {
        Ok(p) => p,
        Err(_) => return Ok(Vec::new()),
    };
    let db = match state.require_user_db_for_window(window.label()).await {
        Ok(d) => d,
        Err(_) => return Ok(Vec::new()),
    };
    let conn = match db.conn() {
        Ok(c) => c,
        Err(_) => return Ok(Vec::new()),
    };

    let mut rows = conn.query(
        "SELECT a.id, a.profile_id, a.platform, a.platform_user_id, a.platform_username, a.platform_display_name,
                a.platform_avatar_url, a.platform_bio, a.platform_verified, a.platform_data, a.token_expires_at,
                a.is_connected, a.follower_count, a.following_count, a.platform_post_count as post_count,
                c.connection_id, c.external_account_id, a.created_at, a.updated_at
         FROM social_accounts a
         LEFT JOIN social_account_connections c ON a.id = c.social_account_id AND c.is_primary = 1
         WHERE a.profile_id = ?1 ORDER BY a.platform ASC",
        crate::turso_params![profile_id],
    ).await.map_err(|e| e.to_string())?;

    let mut accounts = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        accounts.push(account_from_row(&row)?);
    }
    Ok(accounts)
}

async fn upsert_account_connection_link(
    conn: &crate::db::turso::TursoConn,
    social_account_id: &str,
    conn_id: &str,
    external_profile_id: Option<String>,
    external_account_id: Option<String>,
    external_user_id: Option<String>,
) -> Result<(), String> {
    let mut svc_rows = conn
        .query(
            "SELECT CASE WHEN LOWER(COALESCE(provider, '')) = 'composio' OR LOWER(COALESCE(service, '')) = 'composio' THEN 'composio' ELSE LOWER(COALESCE(service, '')) END
             FROM connections WHERE id = ?1 LIMIT 1",
            crate::turso_params![conn_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let service = if let Some(row) = svc_rows.next().await.map_err(|e| e.to_string())? {
        row.get::<String>(0).unwrap_or_default()
    } else {
        String::new()
    };

    // Enforce single is_primary = 1 per account, always preferring active Composio primary
    // while keeping Zernio linked as secondary (is_primary = 0).
    let make_primary: i64 = if service == "composio" {
        1
    } else {
        let mut comp_rows = conn
            .query(
                "SELECT 1 FROM social_account_connections sac
                 JOIN connections k ON k.id = sac.connection_id
                 WHERE sac.social_account_id = ?1
                   AND sac.connection_id != ?2
                   AND (LOWER(COALESCE(k.provider, '')) = 'composio' OR LOWER(COALESCE(k.service, '')) = 'composio')
                   AND COALESCE(k.is_active, 1) = 1
                 LIMIT 1",
                crate::turso_params![social_account_id.to_string(), conn_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if comp_rows.next().await.map_err(|e| e.to_string())?.is_some() {
            0
        } else {
            1
        }
    };

    if make_primary == 1 {
        conn.execute(
            "UPDATE social_account_connections SET is_primary = 0 WHERE social_account_id = ?1 AND connection_id != ?2",
            crate::turso_params![social_account_id.to_string(), conn_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    conn.execute(
        "INSERT INTO social_account_connections (
            social_account_id, connection_id, external_profile_id, external_account_id, external_user_id, is_primary, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, unixepoch())
         ON CONFLICT(social_account_id, connection_id) DO UPDATE SET
            external_profile_id = excluded.external_profile_id,
            external_account_id = excluded.external_account_id,
            external_user_id = excluded.external_user_id,
            is_primary = excluded.is_primary",
        crate::turso_params![
            social_account_id.to_string(),
            conn_id.to_string(),
            external_profile_id,
            external_account_id,
            external_user_id,
            make_primary
        ],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Upsert a social account (connect or refresh token).
/// On conflict(profile_id, platform) updates the token fields.
#[tauri::command]
pub async fn upsert_social_account(
    platform: String,
    platform_user_id: String,
    username: Option<String>,
    display_name: Option<String>,
    avatar_url: Option<String>,
    platform_bio: Option<String>,
    platform_verified: Option<i64>,
    platform_data: Option<String>,
    follower_count: Option<i64>,
    following_count: Option<i64>,
    post_count: Option<i64>,
    connection_id: Option<String>,
    external_account_id: Option<String>,
    external_profile_id: Option<String>,
    external_user_id: Option<String>,
    _access_token: Option<String>,
    _refresh_token: Option<String>,
    token_expires_at: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<SocialAccountRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    let z_id = external_account_id.clone().unwrap_or_default();
    let mut check_rows = conn.query(
        "SELECT a.id FROM social_accounts a 
         LEFT JOIN social_account_connections c ON a.id = c.social_account_id
         WHERE a.profile_id = ?1 AND (
            (c.external_account_id IS NOT NULL AND c.external_account_id != '' AND c.external_account_id = ?2) OR 
            (a.platform = ?3 AND (
                (a.platform_user_id != '' AND a.platform_user_id = ?4) OR 
                (a.platform_username IS NOT NULL AND a.platform_username != '' AND a.platform_username = ?5)
            ))
        ) LIMIT 1",
        crate::turso_params![profile_id.clone(), z_id, platform.clone(), platform_user_id.clone(), username.clone().unwrap_or_default()],
    ).await.map_err(|e| e.to_string())?;

    let final_account_id;
    if let Some(row) = check_rows.next().await.map_err(|e| e.to_string())? {
        let existing_id: String = row.get(0).map_err(|e| e.to_string())?;
        final_account_id = existing_id.clone();
        conn.execute(
            "UPDATE social_accounts SET
               platform_user_id = ?1,
               platform_username = COALESCE(?2, platform_username),
               platform_display_name = COALESCE(?3, platform_display_name),
               platform_avatar_url = COALESCE(?4, platform_avatar_url),
               platform_bio = COALESCE(?5, platform_bio),
               platform_verified = COALESCE(?6, platform_verified),
               platform_data = COALESCE(?7, platform_data),
               follower_count = COALESCE(?8, follower_count),
               following_count = COALESCE(?9, following_count),
               platform_post_count = COALESCE(?10, platform_post_count),
               token_expires_at = COALESCE(?12, token_expires_at),
               is_connected = 1,
               updated_at = unixepoch()
             WHERE id = ?11",
            crate::turso_params![
                platform_user_id.clone(),
                username.clone(),
                display_name.clone(),
                avatar_url.clone(),
                platform_bio.clone(),
                platform_verified.unwrap_or(0),
                platform_data.clone(),
                follower_count,
                following_count,
                post_count,
                existing_id,
                token_expires_at
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

        if let Some(conn_id) = connection_id.clone() {
            upsert_account_connection_link(
                &conn,
                &final_account_id,
                &conn_id,
                external_profile_id.clone(),
                external_account_id.clone(),
                external_user_id.clone(),
            )
            .await?;
        }

        let mut rows = conn.query(
            "SELECT a.id, a.profile_id, a.platform, a.platform_user_id, a.platform_username, a.platform_display_name,
                    a.platform_avatar_url, a.platform_bio, a.platform_verified, a.platform_data, a.token_expires_at,
                    a.is_connected, a.follower_count, a.following_count, a.platform_post_count as post_count,
                    c.connection_id, c.external_account_id, a.created_at, a.updated_at
             FROM social_accounts a
             LEFT JOIN social_account_connections c ON a.id = c.social_account_id AND c.is_primary = 1
             WHERE a.id = ?1 LIMIT 1",
            crate::turso_params![final_account_id],
        ).await.map_err(|e| e.to_string())?;

        if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
            return account_from_row(&row);
        }
    } else {
        final_account_id = id.clone();
        conn.execute(
            "INSERT INTO social_accounts
               (id, profile_id, platform, platform_user_id, platform_username, platform_display_name,
                platform_avatar_url, platform_bio, platform_verified, platform_data,
                follower_count, following_count, platform_post_count,
                token_expires_at, is_connected, created_at, updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,1, unixepoch(), unixepoch())",
            crate::turso_params![
                id, profile_id.clone(), platform.clone(), platform_user_id.clone(),
                username.clone(), display_name.clone(), avatar_url.clone(),
                platform_bio.clone(), platform_verified.unwrap_or(0), platform_data.unwrap_or_else(|| "{}".to_string()),
                follower_count.unwrap_or(0), following_count.unwrap_or(0), post_count.unwrap_or(0),
                token_expires_at
            ],
        ).await.map_err(|e| e.to_string())?;

        if let Some(conn_id) = connection_id.clone() {
            upsert_account_connection_link(
                &conn,
                &final_account_id,
                &conn_id,
                external_profile_id.clone(),
                external_account_id.clone(),
                external_user_id.clone(),
            )
            .await?;
        }

        let mut rows = conn.query(
            "SELECT a.id, a.profile_id, a.platform, a.platform_user_id, a.platform_username, a.platform_display_name,
                    a.platform_avatar_url, a.platform_bio, a.platform_verified, a.platform_data, a.token_expires_at,
                    a.is_connected, a.follower_count, a.following_count, a.platform_post_count as post_count,
                    c.connection_id, c.external_account_id, a.created_at, a.updated_at
             FROM social_accounts a
             LEFT JOIN social_account_connections c ON a.id = c.social_account_id AND c.is_primary = 1
             WHERE a.id = ?1 LIMIT 1",
            crate::turso_params![final_account_id],
        ).await.map_err(|e| e.to_string())?;

        if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
            return account_from_row(&row);
        }
    }

    Err("Failed to retrieve upserted social account".to_string())
}

/// Disconnect a social account — sets is_connected=0, clears tokens.
#[tauri::command]
pub async fn disconnect_social_account(
    account_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE social_accounts SET
           is_connected = 0,
           updated_at = unixepoch()
         WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![account_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Permanently delete a social account and its connection links for the active profile.
#[tauri::command]
pub async fn delete_social_account(
    account_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM social_account_connections WHERE social_account_id = ?1",
        crate::turso_params![account_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM social_accounts WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![account_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}


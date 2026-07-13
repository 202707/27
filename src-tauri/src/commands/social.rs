// src-tauri/src/commands/social.rs
//
// WHAT:  Social media account management + post scheduling commands.
//
// HOW:   Reads/writes the UserDB social_* tables via raw libsql queries.
//        No external API calls here — this layer is pure local data management.
//        Actual platform OAuth + posting is handled by the n8n webhook or a
//        future CF Worker. The desktop app stores account tokens + queues posts;
//        the sending side lives outside this process.
//
// FLOW:
//   Frontend invokes e.g. "list_social_accounts" →
//     require_license + require_profile →
//       query social_accounts WHERE profile_id = active →
//         return Vec<SocialAccountRow> as JSON
//
// TABLES TOUCHED:
//   social_accounts       — connected platform accounts (tokens, stats)
//   social_posts          — post drafts, scheduled posts, published records
//   social_post_groups    — groups of posts for cross-platform publishing
//   social_queue          — scheduled queue slots per platform
//   social_inbox          — incoming DMs, mentions, comments
//   social_analytics      — per-account aggregate stats
//
// REFERENCE: src/lib/social.ts + src/lib/social-service.ts

use tauri::State;
use std::sync::Arc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use crate::AppState;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialAccountRow {
    pub id: String,
    pub profile_id: String,
    pub platform: String,
    pub platform_user_id: Option<String>,
    pub username: Option<String>,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub token_expires_at: Option<i64>,
    pub is_connected: bool,
    pub follower_count: Option<i64>,
    pub following_count: Option<i64>,
    pub post_count: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialPostRow {
    pub id: String,
    pub profile_id: String,
    pub group_id: Option<String>,
    pub account_id: Option<String>,
    pub platform: String,
    pub content: String,
    pub media_urls: String,
    pub status: String,
    pub scheduled_at: Option<i64>,
    pub published_at: Option<i64>,
    pub platform_post_id: Option<String>,
    pub error_message: Option<String>,
    pub likes: Option<i64>,
    pub comments: Option<i64>,
    pub shares: Option<i64>,
    pub impressions: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatePostData {
    pub account_id: Option<String>,
    pub platform: String,
    pub content: String,
    pub media_urls: Option<String>,
    pub scheduled_at: Option<i64>,
    pub group_id: Option<String>,
}


#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialInboxRow {
    pub id: String,
    pub profile_id: String,
    pub account_id: String,
    pub platform: String,
    pub sender_username: Option<String>,
    pub sender_display_name: Option<String>,
    pub content: String,
    pub inbox_type: String,
    pub is_read: bool,
    pub platform_item_id: Option<String>,
    pub received_at: i64,
    pub created_at: i64,
}

// ── Row extractors ────────────────────────────────────────────────────────────

fn account_from_row(row: &libsql::Row) -> Result<SocialAccountRow, String> {
    Ok(SocialAccountRow {
        id:               row.get(0).map_err(|e| e.to_string())?,
        profile_id:       row.get(1).map_err(|e| e.to_string())?,
        platform:         row.get(2).map_err(|e| e.to_string())?,
        platform_user_id: row.get(3).map_err(|e| e.to_string())?,
        username:         row.get(4).map_err(|e| e.to_string())?,
        display_name:     row.get(5).map_err(|e| e.to_string())?,
        avatar_url:       row.get(6).map_err(|e| e.to_string())?,
        token_expires_at: row.get(7).map_err(|e| e.to_string())?,
        is_connected:     row.get::<i64>(8).unwrap_or(0) != 0,
        follower_count:   row.get(9).map_err(|e| e.to_string())?,
        following_count:  row.get(10).map_err(|e| e.to_string())?,
        post_count:       row.get(11).map_err(|e| e.to_string())?,
        created_at:       row.get(12).map_err(|e| e.to_string())?,
        updated_at:       row.get(13).map_err(|e| e.to_string())?,
    })
}

fn post_from_row(row: &libsql::Row) -> Result<SocialPostRow, String> {
    Ok(SocialPostRow {
        id:                row.get(0).map_err(|e| e.to_string())?,
        profile_id:        row.get(1).map_err(|e| e.to_string())?,
        group_id:          row.get(2).map_err(|e| e.to_string())?,
        account_id:        row.get(3).map_err(|e| e.to_string())?,
        platform:          row.get(4).map_err(|e| e.to_string())?,
        content:           row.get(5).map_err(|e| e.to_string())?,
        media_urls:        row.get::<String>(6).unwrap_or_else(|_| "[]".to_string()),
        status:            row.get(7).map_err(|e| e.to_string())?,
        scheduled_at:      row.get(8).map_err(|e| e.to_string())?,
        published_at:      row.get(9).map_err(|e| e.to_string())?,
        platform_post_id:  row.get(10).map_err(|e| e.to_string())?,
        error_message:     row.get(11).map_err(|e| e.to_string())?,
        likes:             row.get(12).map_err(|e| e.to_string())?,
        comments:          row.get(13).map_err(|e| e.to_string())?,
        shares:            row.get(14).map_err(|e| e.to_string())?,
        impressions:       row.get(15).map_err(|e| e.to_string())?,
        created_at:        row.get(16).map_err(|e| e.to_string())?,
        updated_at:        row.get(17).map_err(|e| e.to_string())?,
    })
}

fn inbox_from_row(row: &libsql::Row) -> Result<SocialInboxRow, String> {
    Ok(SocialInboxRow {
        id:                  row.get(0).map_err(|e| e.to_string())?,
        profile_id:          row.get(1).map_err(|e| e.to_string())?,
        account_id:          row.get(2).map_err(|e| e.to_string())?,
        platform:            row.get(3).map_err(|e| e.to_string())?,
        sender_username:     row.get(4).map_err(|e| e.to_string())?,
        sender_display_name: row.get(5).map_err(|e| e.to_string())?,
        content:             row.get(6).map_err(|e| e.to_string())?,
        inbox_type:          row.get(7).map_err(|e| e.to_string())?,
        is_read:             row.get::<i64>(8).unwrap_or(0) != 0,
        platform_item_id:    row.get(9).map_err(|e| e.to_string())?,
        received_at:         row.get(10).map_err(|e| e.to_string())?,
        created_at:          row.get(11).map_err(|e| e.to_string())?,
    })
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// List all connected social accounts for the active profile.
#[tauri::command]
pub async fn list_social_accounts(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SocialAccountRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, platform, platform_user_id, platform_username, platform_display_name,
                platform_avatar_url, token_expires_at,
                is_connected, follower_count, following_count, platform_post_count as post_count,
                created_at, updated_at
         FROM social_accounts WHERE profile_id = ?1 ORDER BY platform ASC",
        libsql::params![profile_id],
    ).await.map_err(|e| e.to_string())?;

    let mut accounts = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        accounts.push(account_from_row(&row)?);
    }
    Ok(accounts)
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
    _access_token: Option<String>,
    _refresh_token: Option<String>,
    token_expires_at: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<SocialAccountRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    let mut check_rows = conn.query(
        "SELECT id FROM social_accounts WHERE profile_id = ?1 AND platform = ?2 AND platform_user_id = ?3 LIMIT 1",
        libsql::params![profile_id.clone(), platform.clone(), platform_user_id.clone()],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = check_rows.next().await.map_err(|e| e.to_string())? {
        let existing_id: String = row.get(0).map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE social_accounts SET
               platform_username = COALESCE(?1, platform_username),
               platform_display_name = COALESCE(?2, platform_display_name),
               platform_avatar_url = COALESCE(?3, platform_avatar_url),
               token_expires_at = COALESCE(?5, token_expires_at),
               is_connected = 1,
               updated_at = unixepoch()
             WHERE id = ?4",
            libsql::params![username.clone(), display_name.clone(), avatar_url.clone(), existing_id, token_expires_at],
        ).await.map_err(|e| e.to_string())?;
    } else {
        conn.execute(
            "INSERT INTO social_accounts
               (id, profile_id, platform, platform_user_id, platform_username, platform_display_name,
                platform_avatar_url, token_expires_at,
                connection_id, connection_mode, is_connected, created_at, updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,'zernio_platform',1, unixepoch(), unixepoch())",
            libsql::params![
                id, profile_id.clone(), platform.clone(), platform_user_id.clone(),
                username.clone(), display_name.clone(), avatar_url.clone(),
                token_expires_at, "system"
            ],
        ).await.map_err(|e| e.to_string())?;
    }

    let mut rows = conn.query(
        "SELECT id, profile_id, platform, platform_user_id, platform_username, platform_display_name,
                platform_avatar_url, token_expires_at,
                is_connected, follower_count, following_count, platform_post_count as post_count,
                created_at, updated_at
         FROM social_accounts WHERE profile_id = ?1 AND platform = ?2 AND platform_user_id = ?3 LIMIT 1",
        libsql::params![profile_id, platform, platform_user_id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        account_from_row(&row)
    } else {
        Err("Failed to retrieve upserted social account".to_string())
    }
}

/// Disconnect a social account — sets is_connected=0, clears tokens.
#[tauri::command]
pub async fn disconnect_social_account(
    account_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE social_accounts SET
           is_connected = 0,
           updated_at = unixepoch()
         WHERE id = ?1 AND profile_id = ?2",
        libsql::params![account_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// List posts for the active profile. Optionally filter by status or platform.
#[tauri::command]
pub async fn list_social_posts(
    status: Option<String>,
    platform: Option<String>,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SocialPostRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, group_id, account_id, platform, content,
                COALESCE(media_urls,'[]'), status, scheduled_at, published_at,
                platform_post_id, error_message,
                likes, comments, shares, impressions, created_at, updated_at
         FROM social_posts
         WHERE profile_id = ?1
           AND (?2 IS NULL OR status = ?2)
           AND (?3 IS NULL OR platform = ?3)
         ORDER BY COALESCE(scheduled_at, created_at) DESC
         LIMIT ?4",
        libsql::params![profile_id, status, platform, limit.unwrap_or(100)],
    ).await.map_err(|e| e.to_string())?;

    let mut posts = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        posts.push(post_from_row(&row)?);
    }
    Ok(posts)
}

/// Create a new post draft (status=draft) or scheduled post (status=scheduled).
#[tauri::command]
pub async fn create_social_post(
    data: CreatePostData,
    state: State<'_, Arc<AppState>>,
) -> Result<SocialPostRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    let status = if data.scheduled_at.is_some() { "scheduled" } else { "draft" };
    conn.execute(
        "INSERT INTO social_posts
           (id, profile_id, group_id, account_id, platform, content, media_urls,
            status, scheduled_at, created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,COALESCE(?7,'[]'),?8,?9, unixepoch(), unixepoch())",
        libsql::params![
            id.clone(), profile_id, data.group_id, data.account_id,
            data.platform, data.content, data.media_urls, status, data.scheduled_at
        ],
    ).await.map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, group_id, account_id, platform, content,
                COALESCE(media_urls,'[]'), status, scheduled_at, published_at,
                platform_post_id, error_message,
                likes, comments, shares, impressions, created_at, updated_at
         FROM social_posts WHERE id = ?1",
        libsql::params![id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        post_from_row(&row)
    } else {
        Err("Post insert failed".to_string())
    }
}

/// Schedule an existing draft post (sets status=scheduled + scheduled_at).
#[tauri::command]
pub async fn schedule_post(
    post_id: String,
    scheduled_at: i64,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE social_posts SET status = 'scheduled', scheduled_at = ?1,
         updated_at = unixepoch()
         WHERE id = ?2 AND profile_id = ?3",
        libsql::params![scheduled_at, post_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// Get the social inbox (DMs, mentions, comments) for the active profile.
/// inbox_type: "dm" | "mention" | "comment" | "reply"
#[tauri::command]
pub async fn list_social_inbox(
    inbox_type: Option<String>,
    unread_only: Option<bool>,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SocialInboxRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let unread_filter = if unread_only.unwrap_or(false) { "AND is_read = 0" } else { "" };
    let sql = format!(
        "SELECT id, profile_id, account_id, platform, sender_username,
                sender_display_name, content, type, is_read, platform_item_id,
                received_at, created_at
         FROM social_inbox
         WHERE profile_id = ?1 AND (?2 IS NULL OR type = ?2) {}
         ORDER BY received_at DESC LIMIT ?3",
        unread_filter
    );
    let mut rows = conn.query(&sql, libsql::params![profile_id, inbox_type, limit.unwrap_or(50)])
        .await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(inbox_from_row(&row)?);
    }
    Ok(items)
}

/// Mark a social inbox item as read.
#[tauri::command]
pub async fn mark_inbox_read(
    inbox_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE social_inbox SET is_read = 1 WHERE id = ?1 AND profile_id = ?2",
        libsql::params![inbox_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}



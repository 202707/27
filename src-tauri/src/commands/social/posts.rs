// src-tauri/src/commands/social/posts.rs
// Social post CRUD, creation, scheduling, syncing, and deletion.

use super::dispatch::{
    dispatch_remote_post, fetch_social_post_row, mark_artifact_posted_if_applicable,
    prepare_social_media_items, resolve_social_dispatch_connection,
    resolve_zernio_api_key_for_account, SocialDispatchPlan,
};
use super::{post_from_row, CreatePostData, SocialPostRow};
use crate::AppState;
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

/// List posts for the active profile. Optionally filter by status or platform.
#[tauri::command]
pub async fn list_social_posts(
    status: Option<String>,
    platform: Option<String>,
    limit: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SocialPostRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT CAST(id AS TEXT), CAST(profile_id AS TEXT), CAST(group_id AS TEXT), CAST(account_id AS TEXT), CAST(platform AS TEXT), CAST(content AS TEXT),
                CAST(COALESCE(media_items,'[]') AS TEXT), CAST(status AS TEXT), CAST(scheduled_for AS TEXT), CAST(published_at AS TEXT),
                CAST(platform_post_id AS TEXT), CAST(platform_post_url AS TEXT), CAST(error AS TEXT),
                CAST(0 AS TEXT) as likes, CAST(0 AS TEXT) as comments, CAST(0 AS TEXT) as shares, CAST(0 AS TEXT) as impressions, CAST(scheduled_via AS TEXT), CAST(created_at AS TEXT), CAST(updated_at AS TEXT),
                CAST(COALESCE(approval_status, 'auto_sent') AS TEXT), CAST(COALESCE(source, 'manual') AS TEXT), CAST(source_id AS TEXT),
                CAST(COALESCE(ai_generated, 0) AS TEXT), CAST(ai_label AS TEXT), CAST(COALESCE(labels, '[]') AS TEXT), CAST(idempotency_key AS TEXT),
                CAST(COALESCE(content_version, 1) AS TEXT), CAST(approved_by AS TEXT)
         FROM social_posts
         WHERE profile_id = ?1
           AND COALESCE(hidden, 0) = 0
           AND (?2 IS NULL OR status = ?2)
           AND (?3 IS NULL OR platform = ?3)
         ORDER BY COALESCE(scheduled_for, created_at) DESC
         LIMIT ?4",
        crate::turso_params![profile_id, status, platform, limit.unwrap_or(100)],
    ).await.map_err(|e| {
        let err_str = format!("SQL ERROR in list_social_posts: {}", e);
        std::fs::write("/tmp/sql_error.txt", &err_str).ok();
        err_str
    })?;

    let mut posts = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| {
        let err_str = format!("ROW ERROR in list_social_posts: {}", e);
        std::fs::write("/tmp/sql_error.txt", &err_str).ok();
        err_str
    })? {
        posts.push(post_from_row(&row).map_err(|e| {
            let err_str = format!("PARSE ERROR in list_social_posts: {}", e);
            std::fs::write("/tmp/sql_error.txt", &err_str).ok();
            err_str
        })?);
    }
    Ok(posts)
}

/// Create a new post draft (status=draft) or scheduled post (status=scheduled).

#[tauri::command]
pub async fn create_social_post(
    data: CreatePostData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
) -> Result<SocialPostRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = data
        .id
        .clone()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| Uuid::new_v4().to_string());

    let mode = data.mode.clone().unwrap_or_else(|| "draft".to_string());
    if mode == "schedule" {
        if let Some(ts) = data.scheduled_for {
            if ts < chrono::Utc::now().timestamp() - 30 {
                return Err("Cannot schedule a post in the past.".to_string());
            }
        } else {
            return Err("scheduledFor timestamp is required for schedule mode.".to_string());
        }
    }

    let mut external_post_id = None;
    let mut final_status = "draft".to_string();
    let mut external_account_id: Option<String> = None;
    let mut final_media = data.media_items.clone();
    let mut platform_post_id: Option<String> = None;
    let mut platform_post_url: Option<String> = None;
    let mut error_message: Option<String> = None;
    let mut scheduled_via = "byok".to_string();
    let mut published_at: Option<i64> = None;

    if mode != "draft" {
        let acc_id = data
            .account_id
            .clone()
            .ok_or_else(|| "No accountId provided".to_string())?;

        match resolve_social_dispatch_connection(
            &conn,
            &profile_id,
            &acc_id,
            &data.platform,
            &mode,
            data.connection_id.as_deref(),
        )
        .await?
        {
            SocialDispatchPlan::LocalComposioSchedule {
                external_account_id: ext_acc_id,
                ..
            } => {
                final_status = "scheduled".to_string();
                external_account_id = Some(ext_acc_id);
                scheduled_via = "composio".to_string();
            }
            SocialDispatchPlan::Remote(dispatch) => {
                let client = crate::db::turso::create_shared_http_client();
                let (media_items, uploaded_media) = prepare_social_media_items(
                    &conn,
                    &profile_id,
                    &acc_id,
                    data.media_items.as_deref(),
                    &dispatch,
                    &client,
                )
                .await?;
                if uploaded_media.is_some() {
                    final_media = uploaded_media;
                }

                let outcome = dispatch_remote_post(
                    &dispatch,
                    &data.platform,
                    &data.content,
                    &mode,
                    data.scheduled_for,
                    &media_items,
                    &client,
                )
                .await?;

                final_status = outcome.final_status;
                external_post_id = outcome.external_post_id;
                external_account_id = Some(dispatch.external_account_id);
                platform_post_id = outcome.platform_post_id;
                platform_post_url = outcome.platform_post_url;
                error_message = outcome.error_message;
                scheduled_via = dispatch.service;
                if final_status == "published" {
                    published_at = Some(chrono::Utc::now().timestamp());
                }
            }
        }
    }

    let is_publish_now = if mode == "publish" || mode == "now" { 1 } else { 0 };
    let is_use_queue = if mode == "queue" { 1 } else { 0 };
    let clean_source = data
        .source
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("manual")
        .to_string();
    let clean_source_id = data
        .source_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);

    // Insert into local database
    conn.execute(
        "INSERT INTO social_posts
           (id, profile_id, group_id, account_id, platform, content, media_items,
            status, scheduled_for, published_at, created_at, updated_at, external_post_id, external_account_id,
            publish_now, use_queue, platform_post_id, platform_post_url, error, scheduled_via, source, source_id)
         VALUES (?1,?2,?3,?4,?5,?6,COALESCE(?7,'[]'),?8,?9,?10, unixepoch(), unixepoch(), ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)",
        crate::turso_params![
            id.clone(), profile_id.clone(), data.group_id, data.account_id.clone().unwrap_or_default(),
            data.platform, data.content, final_media, final_status.clone(), data.scheduled_for, published_at,
            external_post_id, external_account_id, is_publish_now, is_use_queue,
            platform_post_id, platform_post_url, error_message, scheduled_via,
            clean_source.clone(), clean_source_id.clone()
        ],
    ).await.map_err(|e| e.to_string())?;

    if final_status == "published" {
        mark_artifact_posted_if_applicable(
            &conn,
            &profile_id,
            Some(clean_source.as_str()),
            clean_source_id.as_deref(),
        )
        .await;
    }

    let created = fetch_social_post_row(&conn, &id).await?;
    crate::emit_to_profile_bg(
        &app_handle,
        &profile_id,
        "social-post-updated",
        serde_json::json!({
            "post_id": created.id,
            "status": created.status,
            "platform": created.platform,
        }),
    );
    Ok(created)
}

/// Update an existing social post draft/scheduled post, incrementing `content_version`
/// and invalidating any prior approval.
#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdatePostData {
    pub content: String,
    pub media_items: Option<String>,
    pub scheduled_for: Option<i64>,
    pub mode: Option<String>,
}

#[tauri::command]
pub async fn update_social_post(
    id: String,
    data: UpdatePostData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    app_handle: tauri::AppHandle,
) -> Result<SocialPostRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut prior_rows = conn
        .query(
            "SELECT account_id, platform, COALESCE(media_items, '[]'), scheduled_for, \
                    COALESCE(source, 'manual'), COALESCE(approval_status, 'auto_sent'), \
                    COALESCE(approval_required, 0), COALESCE(content_version, 1), approved_sha256 \
             FROM social_posts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let pr = prior_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Post not found".to_string())?;
    let account_id: String = pr.get(0).unwrap_or_default();
    let platform: String = pr.get(1).unwrap_or_default();
    let old_media: String = pr.get(2).unwrap_or_else(|_| "[]".into());
    let source: String = pr.get(4).unwrap_or_else(|_| "manual".into());
    let prev_app_status: String = pr.get(5).unwrap_or_else(|_| "auto_sent".into());
    let prev_req: i64 = pr.get(6).unwrap_or(0);
    let prev_ver: i64 = pr.get(7).unwrap_or(1);
    let prev_approved_sha: Option<String> = pr.get(8).unwrap_or(None);

    let new_media = data.media_items.unwrap_or(old_media);
    let next_ver = prev_ver + 1;
    let next_status = match data.mode.as_deref().unwrap_or("draft") {
        "schedule" if data.scheduled_for.is_some() => "scheduled",
        _ => "draft",
    };

    conn.execute(
        "UPDATE social_posts
         SET content = ?1,
             media_items = ?2,
             scheduled_for = ?3,
             status = ?4,
             content_version = ?5,
             approval_status = CASE WHEN ?6 = 1 OR approved_sha256 IS NOT NULL OR source = 'agent' THEN 'pending' ELSE approval_status END,
             approved_sha256 = NULL,
             approved_history_id = NULL,
             approved_by = NULL,
             approved_at = NULL,
             updated_at = unixepoch()
         WHERE id = ?7 AND profile_id = ?8",
        crate::turso_params![
            data.content.clone(),
            new_media.clone(),
            data.scheduled_for,
            next_status,
            next_ver,
            prev_req,
            id.clone(),
            profile_id.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    if prev_approved_sha.is_some() || prev_req == 1 || prev_app_status == "approved" || source == "agent" {
        let actor = state.get_current_approval_actor().await;
        let mh = crate::commands::agents::approval_audit::hash_social_media_strict(Some(new_media.as_str()))
            .await
            .unwrap_or_default();
        let (snap, sha) = crate::commands::agents::approval_audit::build_social_post_snapshot(
            &account_id,
            &platform,
            &data.content,
            data.scheduled_for,
            next_status,
            mh,
        );
        let _ = crate::commands::agents::approval_audit::record_approval_event(
            &conn,
            &profile_id,
            "social_post",
            None,
            "social_posts",
            &id,
            "invalidated",
            &actor,
            next_ver,
            &sha,
            &snap,
            Some("Social post edited; prior approval invalidated"),
            "desktop",
        )
        .await;
    }

    let updated = fetch_social_post_row(&conn, &id).await?;
    crate::emit_to_profile_bg(
        &app_handle,
        &profile_id,
        "social-post-updated",
        serde_json::json!({
            "post_id": updated.id,
            "status": updated.status,
            "platform": updated.platform,
        }),
    );
    Ok(updated)
}

/// Schedule an existing draft post (sets status=scheduled + scheduled_for).
#[tauri::command]
pub async fn schedule_post(
    post_id: String,
    scheduled_for: i64,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE social_posts SET status = 'scheduled', scheduled_for = ?1,
         updated_at = unixepoch() WHERE id = ?2 AND profile_id = ?3",
        crate::turso_params![scheduled_for, post_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn sync_social_posts(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
    app_handle: tauri::AppHandle,
) -> Result<i32, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut updated_count = 0;
    let client = crate::db::turso::create_shared_http_client();

    // Continuous feed sync (latest 50 posts from Zernio, idempotent on external_post_id)
    {
        let mut api_key = None;
        if let Ok(mut key_rows) = conn
            .query(
                "SELECT COALESCE(access_token, client_id) FROM connections WHERE profile_id = ?1 AND service = 'zernio' AND is_active = 1 ORDER BY created_at DESC LIMIT 1",
                crate::turso_params![profile_id.clone()],
            )
            .await
        {
            if let Ok(Some(row)) = key_rows.next().await {
                api_key = row.get::<String>(0).ok().filter(|s| !s.trim().is_empty());
            }
        }
        if api_key.is_none() {
            api_key = std::env::var("ZERNIO_API_KEY").ok();
        }

        if let Some(key) = api_key {
            let res = client
                .get("https://api.zernio.com/v1/posts?limit=50")
                .bearer_auth(key)
                .send()
                .await;

            if let Ok(response) = res {
                if response.status().is_success() {
                    let text = response.text().await.unwrap_or_default();
                    if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(&text) {
                        if let Some(posts) = parsed.get("posts").and_then(|p| p.as_array()) {
                            for post in posts {
                                let ext_post_id =
                                    post.get("id").and_then(|v| v.as_str()).unwrap_or_default();
                                let content = post
                                    .get("content")
                                    .and_then(|v| v.as_str())
                                    .unwrap_or_default();
                                let status = post
                                    .get("status")
                                    .and_then(|v| v.as_str())
                                    .unwrap_or("published");
                                let published_at = post
                                    .get("publishedAt")
                                    .and_then(|v| v.as_str())
                                    .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                                    .map(|dt| dt.timestamp());
                                let scheduled_for = post
                                    .get("scheduledFor")
                                    .and_then(|v| v.as_str())
                                    .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                                    .map(|dt| dt.timestamp());

                                if let Some(platforms) =
                                    post.get("platforms").and_then(|p| p.as_array())
                                {
                                    for p in platforms {
                                        let platform = p
                                            .get("platform")
                                            .and_then(|v| v.as_str())
                                            .unwrap_or_default();
                                        let platform_id =
                                            p.get("platformPostId").and_then(|v| v.as_str());
                                        let platform_url =
                                            p.get("platformPostUrl").and_then(|v| v.as_str());
                                        let p_status = p
                                            .get("status")
                                            .and_then(|v| v.as_str())
                                            .unwrap_or(status);

                                        // Need to match with local account_id
                                        let acc_id = if let Ok(mut acc_id_query) = conn.query("SELECT id FROM social_accounts WHERE profile_id = ?1 AND platform = ?2 LIMIT 1", crate::turso_params![profile_id.clone(), platform]).await {
                                            if let Ok(Some(row)) = acc_id_query.next().await {
                                                row.get::<String>(0).unwrap_or_default()
                                            } else {
                                                continue;
                                            }
                                        } else {
                                            continue;
                                        };

                                        let unique_ext_post_id =
                                            format!("{}_{}", ext_post_id, platform);
                                        let already_exists = if let Ok(mut er) = conn
                                            .query(
                                                "SELECT id FROM social_posts WHERE profile_id = ?1 AND external_post_id = ?2 LIMIT 1",
                                                crate::turso_params![profile_id.clone(), unique_ext_post_id.clone()],
                                            )
                                            .await
                                        {
                                            er.next().await.ok().flatten().is_some()
                                        } else {
                                            false
                                        };

                                        if already_exists {
                                            continue;
                                        }

                                        let id = uuid::Uuid::new_v4().to_string();
                                        let media_items_json = p
                                            .get("mediaItems")
                                            .or_else(|| post.get("mediaItems"))
                                            .map(|m| m.to_string())
                                            .unwrap_or_else(|| "[]".to_string());

                                        let _ = conn.execute(
                                            "INSERT OR IGNORE INTO social_posts 
                                             (id, profile_id, account_id, platform, content, media_items, status, external_post_id, platform_post_id, platform_post_url, published_at, scheduled_for, created_at, updated_at) 
                                             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, unixepoch(), unixepoch())",
                                            crate::turso_params![id, profile_id.clone(), acc_id, platform, content, media_items_json, p_status, unique_ext_post_id, platform_id, platform_url, published_at, scheduled_for]
                                        ).await;
                                        updated_count += 1;
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    let mut rows = conn.query(
        "SELECT CAST(sp.id AS TEXT), CAST(sp.external_post_id AS TEXT), CAST(sp.platform AS TEXT), CAST(COALESCE(c.access_token, c.client_id) AS TEXT),
                CAST(COALESCE(sp.source, 'manual') AS TEXT), CAST(sp.source_id AS TEXT)
         FROM social_posts sp
         JOIN social_accounts sa ON sp.account_id = sa.id
         JOIN social_account_connections sac ON sa.id = sac.social_account_id AND sac.is_primary = 1
         JOIN connections c ON sac.connection_id = c.id
         WHERE sp.profile_id = ?1 AND (sp.status IN ('publishing', 'scheduled') OR (sp.status = 'published' AND sp.platform_post_url IS NULL)) AND sp.external_post_id IS NOT NULL",
        crate::turso_params![profile_id.clone()],
    ).await.map_err(|e| e.to_string())?;

    let mut pending_syncs = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let post_id: String = row.get(0).map_err(|e| e.to_string())?;
        let external_post_id: String = row.get(1).map_err(|e| e.to_string())?;
        let platform: String = row.get(2).unwrap_or_default();
        let api_key = row
            .get::<String>(3)
            .ok()
            .or_else(|| std::env::var("ZERNIO_API_KEY").ok());
        let source = row.get::<String>(4).unwrap_or_else(|_| "manual".to_string());
        let source_id: Option<String> = row.get(5).unwrap_or(None);
        pending_syncs.push((post_id, external_post_id, platform, api_key, source, source_id));
    }
    drop(rows); // release the read lock!

    let client = crate::db::turso::create_shared_http_client();

    for (post_id, external_post_id, platform, api_key, post_source, post_source_id) in pending_syncs {
        if let Some(key) = api_key {
            let res = client
                .get(&format!(
                    "https://api.zernio.com/v1/posts/{}",
                    external_post_id
                ))
                .bearer_auth(key)
                .send()
                .await;

            if let Ok(response) = res {
                if response.status().is_success() {
                    let text = response.text().await.unwrap_or_default();
                    let parsed: serde_json::Value =
                        serde_json::from_str(&text).unwrap_or(serde_json::json!({}));

                    if let Some(post) = parsed.get("post") {
                        // Extract top-level status
                        let status = post
                            .get("status")
                            .and_then(|v| v.as_str())
                            .unwrap_or("publishing");

                        // Extract platform specifics
                        let mut platform_id = None;
                        let mut platform_url = None;
                        let mut error_msg = None;
                        let mut p_status = status.to_string();

                        if let Some(platforms) = post.get("platforms").and_then(|p| p.as_array()) {
                            for p in platforms {
                                if p.get("platform").and_then(|v| v.as_str())
                                    == Some(platform.as_str())
                                {
                                    platform_id = p
                                        .get("platformPostId")
                                        .and_then(|v| v.as_str().map(String::from));
                                    platform_url = p
                                        .get("platformPostUrl")
                                        .and_then(|v| v.as_str().map(String::from));
                                    error_msg = p
                                        .get("errorMessage")
                                        .and_then(|v| v.as_str().map(String::from));
                                    if let Some(s) = p.get("status").and_then(|v| v.as_str()) {
                                        p_status = s.to_string();
                                    }
                                }
                            }
                        }

                        // Also look up publishedAt if available
                        let published_at = post
                            .get("publishedAt")
                            .and_then(|v| v.as_str())
                            .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                            .map(|dt| dt.timestamp());

                        conn.execute(
                            "UPDATE social_posts 
                             SET status = ?1, platform_post_id = COALESCE(?2, platform_post_id), 
                                 platform_post_url = COALESCE(?3, platform_post_url), error = ?4,
                                 published_at = COALESCE(?5, published_at), updated_at = unixepoch()
                             WHERE id = ?6",
                            crate::turso_params![
                                p_status.clone(),
                                platform_id,
                                platform_url,
                                error_msg,
                                published_at,
                                post_id
                            ],
                        )
                        .await
                        .map_err(|e| e.to_string())?;
                        if p_status == "published" {
                            mark_artifact_posted_if_applicable(
                                &conn,
                                &profile_id,
                                Some(post_source.as_str()),
                                post_source_id.as_deref(),
                            )
                            .await;
                        }
                        updated_count += 1;
                    }
                }
            }
        }
    }

    if updated_count > 0 {
        crate::emit_to_profile_bg(
            &app_handle,
            &profile_id,
            "social-post-updated",
            serde_json::json!({ "updated_count": updated_count }),
        );
    }

    Ok(updated_count)
}

#[tauri::command]
pub async fn delete_social_post(
    id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let _profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT external_post_id, profile_id, account_id FROM social_posts WHERE id = ?1",
            crate::turso_params![id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let external_post_id: Option<String> = row.get(0).ok();
        let row_profile_id: String = row.get(1).unwrap_or_default();
        let row_account_id: Option<String> = row.get(2).ok();
        if let Some(z_id) = external_post_id.filter(|s| !s.trim().is_empty()) {
            if let Some(api_key) =
                resolve_zernio_api_key_for_account(&conn, &row_profile_id, row_account_id.as_deref()).await
            {
                let client = crate::db::turso::create_shared_http_client();
                let _ = client
                    .delete(&format!("https://api.zernio.com/v1/posts/{}", z_id))
                    .bearer_auth(api_key)
                    .send()
                    .await;
            }
        }
    }

    conn.execute(
        "DELETE FROM social_posts WHERE id = ?1",
        crate::turso_params![id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}


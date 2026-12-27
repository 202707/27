// src-tauri/src/commands/social/analytics.rs
// Social analytics views, post analytics, and sync timestamp updates.

#[tauri::command]
pub async fn get_social_analytics_view(
    profile_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<serde_json::Value, String> {
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let mut rows = conn
        .query(
            "SELECT * FROM social_analytics_view WHERE profile_id = ?1",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let mut map = serde_json::Map::new();
        for i in 0..row.column_count() {
            let name = row.column_name(i as i32).unwrap_or("").to_string();
            let val = match row.get_value(i) {
                crate::db::turso::CellValue::Null => serde_json::Value::Null,
                crate::db::turso::CellValue::Integer(n) => serde_json::json!(n),
                crate::db::turso::CellValue::Float(f) => serde_json::json!(f),
                crate::db::turso::CellValue::Text(t) => {
                    // Try to parse as JSON if it looks like an object or array
                    if (t.starts_with('{') && t.ends_with('}'))
                        || (t.starts_with('[') && t.ends_with(']'))
                    {
                        serde_json::from_str(&t).unwrap_or_else(|_| serde_json::json!(t))
                    } else {
                        serde_json::json!(t)
                    }
                }
            };
            map.insert(name, val);
        }
        Ok(serde_json::Value::Object(map))
    } else {
        Ok(serde_json::json!({}))
    }
}

#[tauri::command]
pub async fn get_social_post_analytics(
    profile_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<serde_json::Value, String> {
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    // Join posts with post_analytics
    let query = "
        SELECT 
            p.id, p.platform, p.content, p.media_items AS media_urls, p.platform_post_url, p.ai_label, p.source, p.created_at, p.status, p.published_at,
            a.likes, a.comments, a.shares, a.reposts, a.impressions, a.reach, a.clicks, a.saves, a.views, a.engagement_rate
        FROM social_posts p
        LEFT JOIN social_post_analytics a ON a.post_id = p.id
        WHERE p.profile_id = ?1 AND p.status = 'published'
        ORDER BY p.published_at DESC
        LIMIT 50
    ";
    let mut rows = conn
        .query(query, crate::turso_params![profile_id])
        .await
        .map_err(|e| e.to_string())?;

    let mut posts = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let mut map = serde_json::Map::new();
        for i in 0..row.column_count() {
            let name = row.column_name(i as i32).unwrap_or("").to_string();
            let val = match row.get_value(i) {
                crate::db::turso::CellValue::Null => serde_json::Value::Null,
                crate::db::turso::CellValue::Integer(n) => serde_json::json!(n),
                crate::db::turso::CellValue::Float(f) => serde_json::json!(f),
                crate::db::turso::CellValue::Text(t) => {
                    if (t.starts_with('{') && t.ends_with('}'))
                        || (t.starts_with('[') && t.ends_with(']'))
                    {
                        serde_json::from_str(&t).unwrap_or_else(|_| serde_json::json!(t))
                    } else {
                        serde_json::json!(t)
                    }
                }
            };
            map.insert(name, val);
        }
        posts.push(serde_json::Value::Object(map));
    }

    Ok(serde_json::json!(posts))
}

#[tauri::command]
pub async fn get_single_post_analytics(
    post_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<serde_json::Value, String> {
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    // Join posts with post_analytics
    let query = "
        SELECT 
            p.id, p.platform, p.content, p.media_items AS media_urls, p.platform_post_url, p.ai_label, p.source, p.created_at, p.status, p.published_at,
            a.likes, a.comments, a.shares, a.reposts, a.impressions, a.reach, a.clicks, a.saves, a.views, a.engagement_rate
        FROM social_posts p
        LEFT JOIN social_post_analytics a ON a.post_id = p.id
        WHERE p.id = ?1
    ";
    let mut rows = conn
        .query(query, crate::turso_params![post_id])
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let mut map = serde_json::Map::new();
        for i in 0..row.column_count() {
            let name = row.column_name(i as i32).unwrap_or("").to_string();
            let val = match row.get_value(i) {
                crate::db::turso::CellValue::Null => serde_json::Value::Null,
                crate::db::turso::CellValue::Integer(n) => serde_json::json!(n),
                crate::db::turso::CellValue::Float(f) => serde_json::json!(f),
                crate::db::turso::CellValue::Text(t) => {
                    if (t.starts_with('{') && t.ends_with('}'))
                        || (t.starts_with('[') && t.ends_with(']'))
                    {
                        serde_json::from_str(&t).unwrap_or_else(|_| serde_json::json!(t))
                    } else {
                        serde_json::json!(t)
                    }
                }
            };
            map.insert(name, val);
        }
        Ok(serde_json::Value::Object(map))
    } else {
        Ok(serde_json::json!({}))
    }
}

#[tauri::command]
pub async fn sync_social_analytics(
    profile_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<(), String> {
    log::debug!("SOCIAL ANALYTICS SYNC: Profile {}", profile_id);
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    sync_social_analytics_internal(&conn, &profile_id).await
}

pub(crate) async fn sync_social_analytics_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<(), String> {
    let profile_id = profile_id.to_string();

    // Pull live analytics from Zernio when connected for this profile (best-effort)
    if let Some(api_key) =
        super::dispatch::resolve_zernio_api_key_for_account(&conn, &profile_id, None).await
    {
        let client = crate::db::turso::create_shared_http_client();
        if let Ok(resp) = client
            .get("https://api.zernio.com/v1/analytics")
            .bearer_auth(&api_key)
            .send()
            .await
        {
            if resp.status().is_success() {
                if let Ok(json) = resp.json::<serde_json::Value>().await {
                    let posts_arr = json
                        .get("posts")
                        .or_else(|| json.get("data"))
                        .and_then(|v| v.as_array());
                    if let Some(items) = posts_arr {
                        for item in items {
                            let ext_id = item
                                .get("postId")
                                .or_else(|| item.get("_id"))
                                .or_else(|| item.get("id"))
                                .and_then(|v| v.as_str())
                                .unwrap_or("");
                            if ext_id.is_empty() {
                                continue;
                            }
                            let likes = item.get("likes").and_then(|v| v.as_i64()).unwrap_or(0);
                            let comments = item.get("comments").and_then(|v| v.as_i64()).unwrap_or(0);
                            let shares = item.get("shares").and_then(|v| v.as_i64()).unwrap_or(0);
                            let impressions = item.get("impressions").and_then(|v| v.as_i64()).unwrap_or(0);
                            let reach = item.get("reach").and_then(|v| v.as_i64()).unwrap_or(0);
                            let clicks = item.get("clicks").and_then(|v| v.as_i64()).unwrap_or(0);
                            let saves = item.get("saves").and_then(|v| v.as_i64()).unwrap_or(0);
                            let views = item.get("views").and_then(|v| v.as_i64()).unwrap_or(0);
                            let eng_bps = if impressions > 0 {
                                ((likes + comments + shares + saves) * 10000) / impressions
                            } else {
                                0
                            };

                            if let Ok(mut prows) = conn
                                .query(
                                    "SELECT id, account_id, platform FROM social_posts WHERE profile_id = ?1 AND (external_post_id = ?2 OR platform_post_id = ?2) LIMIT 1",
                                    crate::turso_params![profile_id.clone(), ext_id.to_string()],
                                )
                                .await
                            {
                                if let Ok(Some(pr)) = prows.next().await {
                                    let pid = pr.get::<String>(0).unwrap_or_default();
                                    let aid = pr.get::<Option<String>>(1).unwrap_or(None).unwrap_or_default();
                                    let plat = pr.get::<String>(2).unwrap_or_default();
                                    let pa_id = uuid::Uuid::new_v4().to_string();
                                    let _ = conn.execute(
                                        "INSERT INTO social_post_analytics (
                                            id, post_id, profile_id, account_id, platform,
                                            likes, comments, shares, impressions, reach, clicks, saves, views,
                                            engagement_rate, analytics_synced_at, created_at, updated_at
                                         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, unixepoch(), unixepoch(), unixepoch())
                                         ON CONFLICT(post_id) DO UPDATE SET
                                            likes = excluded.likes,
                                            comments = excluded.comments,
                                            shares = excluded.shares,
                                            impressions = excluded.impressions,
                                            reach = excluded.reach,
                                            clicks = excluded.clicks,
                                            saves = excluded.saves,
                                            views = excluded.views,
                                            engagement_rate = excluded.engagement_rate,
                                            analytics_synced_at = unixepoch(),
                                            updated_at = unixepoch()",
                                        crate::turso_params![pa_id, pid, profile_id.clone(), aid, plat, likes, comments, shares, impressions, reach, clicks, saves, views, eng_bps],
                                    ).await;
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Recompute per-account aggregate analytics from local social_posts + social_post_analytics
    if let Ok(mut accs) = conn
        .query(
            "SELECT id, follower_count FROM social_accounts WHERE profile_id = ?1",
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        while let Ok(Some(acc)) = accs.next().await {
            let aid = acc.get::<String>(0).unwrap_or_default();
            let followers = acc.get::<i64>(1).unwrap_or(0);
            if aid.is_empty() {
                continue;
            }
            if let Ok(mut agg_rows) = conn
                .query(
                    "SELECT
                       COUNT(p.id),
                       COALESCE(SUM(CASE WHEN p.status = 'scheduled' THEN 1 ELSE 0 END), 0),
                       COALESCE(SUM(CASE WHEN p.status = 'published' THEN 1 ELSE 0 END), 0),
                       COALESCE(SUM(CASE WHEN p.status = 'failed' THEN 1 ELSE 0 END), 0),
                       COALESCE(SUM(pa.likes), 0),
                       COALESCE(SUM(pa.comments), 0),
                       COALESCE(SUM(pa.shares), 0),
                       COALESCE(SUM(pa.impressions), 0),
                       COALESCE(SUM(pa.reach), 0),
                       COALESCE(SUM(pa.clicks), 0),
                       COALESCE(SUM(pa.saves), 0),
                       COALESCE(SUM(pa.views), 0)
                     FROM social_posts p
                     LEFT JOIN social_post_analytics pa ON pa.post_id = p.id
                     WHERE p.profile_id = ?1 AND p.account_id = ?2 AND COALESCE(p.hidden, 0) = 0",
                    crate::turso_params![profile_id.clone(), aid.clone()],
                )
                .await
            {
                if let Ok(Some(ar)) = agg_rows.next().await {
                    let t_posts = ar.get::<i64>(0).unwrap_or(0);
                    let t_sched = ar.get::<i64>(1).unwrap_or(0);
                    let t_pub = ar.get::<i64>(2).unwrap_or(0);
                    let t_fail = ar.get::<i64>(3).unwrap_or(0);
                    let t_likes = ar.get::<i64>(4).unwrap_or(0);
                    let t_comms = ar.get::<i64>(5).unwrap_or(0);
                    let t_shares = ar.get::<i64>(6).unwrap_or(0);
                    let t_imp = ar.get::<i64>(7).unwrap_or(0);
                    let t_reach = ar.get::<i64>(8).unwrap_or(0);
                    let t_clicks = ar.get::<i64>(9).unwrap_or(0);
                    let t_saves = ar.get::<i64>(10).unwrap_or(0);
                    let t_views = ar.get::<i64>(11).unwrap_or(0);
                    let avg_eng = if t_imp > 0 {
                        ((t_likes + t_comms + t_shares + t_saves) * 10000) / t_imp
                    } else {
                        0
                    };
                    let sa_id = uuid::Uuid::new_v4().to_string();
                    let _ = conn.execute(
                        "INSERT INTO social_analytics (
                            id, profile_id, account_id, follower_count,
                            total_posts, total_scheduled, total_published, total_failed,
                            total_likes, total_comments, total_shares, total_impressions,
                            total_reach, total_clicks, total_saves, total_views,
                            avg_engagement_rate, last_aggregated_at, last_synced_at, created_at, updated_at
                         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, unixepoch(), unixepoch(), unixepoch(), unixepoch())
                         ON CONFLICT(account_id) DO UPDATE SET
                            follower_count = excluded.follower_count,
                            total_posts = excluded.total_posts,
                            total_scheduled = excluded.total_scheduled,
                            total_published = excluded.total_published,
                            total_failed = excluded.total_failed,
                            total_likes = excluded.total_likes,
                            total_comments = excluded.total_comments,
                            total_shares = excluded.total_shares,
                            total_impressions = excluded.total_impressions,
                            total_reach = excluded.total_reach,
                            total_clicks = excluded.total_clicks,
                            total_saves = excluded.total_saves,
                            total_views = excluded.total_views,
                            avg_engagement_rate = excluded.avg_engagement_rate,
                            last_aggregated_at = unixepoch(),
                            last_synced_at = unixepoch(),
                            updated_at = unixepoch()",
                        crate::turso_params![
                            sa_id, profile_id.clone(), aid, followers,
                            t_posts, t_sched, t_pub, t_fail,
                            t_likes, t_comms, t_shares, t_imp,
                            t_reach, t_clicks, t_saves, t_views, avg_eng
                        ],
                    ).await;
                }
            }
        }
    }

    conn.execute(
        "UPDATE social_accounts SET metrics_synced_at = unixepoch(), updated_at = unixepoch() WHERE profile_id = ?1",
        crate::turso_params![profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn sync_social_posts_analytics(
    profile_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<(), String> {
    log::debug!("ZERNIO POST ANALYTICS SYNC: Profile {}", profile_id);
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE social_post_analytics SET analytics_synced_at = unixepoch() WHERE profile_id = ?1",
        crate::turso_params![profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

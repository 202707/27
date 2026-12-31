// src-tauri/src/commands/social/dispatch.rs
// Dual-provider social dispatch routing (Composio 1st, Zernio 2nd), media prep & atomic publish.

use super::{post_from_row, SocialPostRow};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Serialize)]
struct PresignedUrlReq {
    filename: String,
    #[serde(rename = "contentType")]
    content_type: String,
}

#[derive(Serialize)]
struct ZernioPostPlatform {
    platform: String,
    #[serde(rename = "accountId")]
    account_id: String,
}

#[derive(Serialize)]
pub(super) struct ZernioPostMedia {
    #[serde(rename = "type")]
    pub(super) media_type: String,
    pub(super) url: String,
}

#[derive(Serialize)]
struct ZernioPostReq {
    content: String,
    platforms: Vec<ZernioPostPlatform>,
    #[serde(rename = "mediaItems", skip_serializing_if = "Vec::is_empty")]
    media_items: Vec<ZernioPostMedia>,
    #[serde(rename = "publishNow")]
    publish_now: bool,
    #[serde(rename = "useQueue")]
    use_queue: bool,
    #[serde(rename = "scheduledFor", skip_serializing_if = "Option::is_none")]
    scheduled_for: Option<String>,
}

#[derive(Deserialize, Debug)]
struct ZernioResPlatform {
    #[serde(rename = "platformPostId")]
    pub(super) platform_post_id: Option<String>,
    #[serde(rename = "platformPostUrl")]
    pub(super) platform_post_url: Option<String>,
    platform: Option<String>,
}

#[derive(Deserialize, Debug)]
struct ZernioPostInner {
    #[serde(rename = "_id")]
    id: String,
    status: String,
    #[serde(rename = "platformPostId")]
    pub(super) platform_post_id: Option<String>,
    #[serde(rename = "platformPostUrl")]
    pub(super) platform_post_url: Option<String>,
    #[serde(default)]
    platforms: Vec<ZernioResPlatform>,
}

#[derive(Deserialize, Debug)]
struct ZernioPostRes {
    post: ZernioPostInner,
}

#[derive(Debug, Clone)]
pub struct SocialDispatchConn {
    pub service: String,
    pub connection_id: String,
    pub api_key: String,
    pub external_account_id: String,
}

#[derive(Debug, Clone)]
pub enum SocialDispatchPlan {
    Remote(SocialDispatchConn),
    LocalComposioSchedule {
        external_account_id: String,
        connection_id: String,
    },
}

pub(super) async fn mark_artifact_posted_if_applicable(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    source: Option<&str>,
    source_id: Option<&str>,
) {
    let is_artifact = source
        .map(|s| s.trim().eq_ignore_ascii_case("artifact"))
        .unwrap_or(false);
    let Some(artifact_id) = source_id.map(str::trim).filter(|s| !s.is_empty()) else {
        return;
    };
    if !is_artifact {
        return;
    }
    let _ = conn
        .execute(
            "UPDATE artifacts SET is_posted = 1, updated_at = strftime('%s','now') WHERE id = ?1 AND profile_id = ?2",
            crate::turso_params![artifact_id.to_string(), profile_id.to_string()],
        )
        .await;
}

pub(super) struct DispatchOutcome {
    pub(super) final_status: String,
    pub(super) external_post_id: Option<String>,
    pub(super) platform_post_id: Option<String>,
    pub(super) platform_post_url: Option<String>,
    pub(super) error_message: Option<String>,
}

fn composio_supports_direct_publish(platform: &str) -> bool {
    matches!(
        platform.trim().to_ascii_lowercase().as_str(),
        "instagram"
            | "twitter"
            | "x"
            | "linkedin"
            | "facebook"
            | "googlebusiness"
            | "google_business_profile"
            | "whatsapp"
    )
}

pub(crate) async fn resolve_zernio_api_key_for_account(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    account_id: Option<&str>,
) -> Option<String> {
    if let Some(acc_id) = account_id.filter(|s| !s.trim().is_empty()) {
        if let Ok(mut rows) = conn
            .query(
                "SELECT COALESCE(k.access_token, k.client_id)
                 FROM social_account_connections sac
                 JOIN connections k ON k.id = sac.connection_id
                 WHERE sac.social_account_id = ?1
                   AND LOWER(COALESCE(k.service, '')) = 'zernio'
                   AND COALESCE(k.is_active, 1) = 1
                 ORDER BY sac.created_at DESC LIMIT 1",
                crate::turso_params![acc_id.to_string()],
            )
            .await
        {
            if let Ok(Some(row)) = rows.next().await {
                if let Ok(k) = row.get::<String>(0) {
                    if !k.trim().is_empty() {
                        return Some(k);
                    }
                }
            }
        }
    }

    if let Ok(mut rows) = conn
        .query(
            "SELECT COALESCE(access_token, client_id)
             FROM connections
             WHERE profile_id = ?1
               AND LOWER(COALESCE(service, '')) = 'zernio'
               AND COALESCE(is_active, 1) = 1
             ORDER BY created_at DESC LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(k) = row.get::<String>(0) {
                if !k.trim().is_empty() {
                    return Some(k);
                }
            }
        }
    }

    std::env::var("ZERNIO_API_KEY")
        .ok()
        .filter(|s| !s.trim().is_empty())
}

/// Resolve the provider connection for publishing or scheduling a social post.
/// Prefers Composio first for immediate publishing on supported platforms,
/// falls back to Zernio, and prefers Zernio for server-side `schedule` / `queue`.
pub(crate) async fn resolve_social_dispatch_connection(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    account_id: &str,
    platform: &str,
    mode: &str,
    preferred_connection_id: Option<&str>,
) -> Result<SocialDispatchPlan, String> {
    let mut rows = conn
        .query(
            "SELECT sac.connection_id,
                    CASE
                        WHEN LOWER(COALESCE(k.provider, '')) = 'composio' OR LOWER(COALESCE(k.service, '')) = 'composio'
                        THEN 'composio'
                        ELSE LOWER(COALESCE(k.service, ''))
                    END AS resolved_service,
                    COALESCE(
                        NULLIF(TRIM(COALESCE(k.access_token, '')), ''),
                        NULLIF(TRIM(COALESCE(k.client_id, '')), ''),
                        NULLIF(TRIM(COALESCE(p.access_token, '')), ''),
                        NULLIF(TRIM(COALESCE(p.client_id, '')), ''),
                        ''
                    ) AS resolved_api_key,
                    sac.external_account_id,
                    COALESCE(k.is_active, 1)
             FROM social_account_connections sac
             LEFT JOIN connections k ON k.id = sac.connection_id
             LEFT JOIN connections p ON p.id = k.parent_id
             WHERE sac.social_account_id = ?1
             ORDER BY sac.is_primary DESC, sac.created_at DESC",
            crate::turso_params![account_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut candidates: Vec<SocialDispatchConn> = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let connection_id = row.get::<String>(0).unwrap_or_default();
        let service = row.get::<String>(1).unwrap_or_default();
        let mut api_key = row.get::<String>(2).unwrap_or_default();
        let external_account_id = row.get::<String>(3).unwrap_or_default();
        let is_active = row.get::<i64>(4).unwrap_or(1) != 0;

        if !is_active || external_account_id.trim().is_empty() {
            continue;
        }
        if api_key.trim().is_empty() && service == "zernio" {
            if let Some(env_k) = std::env::var("ZERNIO_API_KEY").ok() {
                api_key = env_k;
            }
        }
        if api_key.trim().is_empty() {
            continue;
        }
        candidates.push(SocialDispatchConn {
            service,
            connection_id,
            api_key,
            external_account_id,
        });
    }

    if let Some(pref_id) = preferred_connection_id.filter(|s| !s.trim().is_empty()) {
        if let Some(found) = candidates.iter().find(|c| c.connection_id == pref_id) {
            return Ok(SocialDispatchPlan::Remote(found.clone()));
        }
        return Err(format!(
            "Preferred connection {} is not linked or missing credentials for account {}",
            pref_id, account_id
        ));
    }

    if candidates.is_empty() {
        // Fallback when user has an account imported only with ZERNIO_API_KEY env var
        if let Some(env_key) = resolve_zernio_api_key_for_account(conn, profile_id, Some(account_id)).await {
            let mut ext_rows = conn
                .query(
                    "SELECT external_account_id, connection_id FROM social_account_connections WHERE social_account_id = ?1 LIMIT 1",
                    crate::turso_params![account_id.to_string()],
                )
                .await
                .map_err(|e| e.to_string())?;
            if let Some(r) = ext_rows.next().await.map_err(|e| e.to_string())? {
                if let Ok(ext_id) = r.get::<String>(0) {
                    if !ext_id.trim().is_empty() {
                        return Ok(SocialDispatchPlan::Remote(SocialDispatchConn {
                            service: "zernio".to_string(),
                            connection_id: r.get::<String>(1).unwrap_or_default(),
                            api_key: env_key,
                            external_account_id: ext_id,
                        }));
                    }
                }
            }
        }
        return Err(format!(
            "Account {} is not connected to an active Composio or Zernio provider.",
            account_id
        ));
    }

    if mode == "schedule" || mode == "queue" {
        if let Some(zernio) = candidates.iter().find(|c| c.service == "zernio") {
            return Ok(SocialDispatchPlan::Remote(zernio.clone()));
        }
        if mode == "schedule" {
            if let Some(composio) = candidates.iter().find(|c| c.service == "composio") {
                return Ok(SocialDispatchPlan::LocalComposioSchedule {
                    external_account_id: composio.external_account_id.clone(),
                    connection_id: composio.connection_id.clone(),
                });
            }
        }
        return Err(format!(
            "Auto-queue requires a connected Zernio account for {} (account {}).",
            platform, account_id
        ));
    }

    // Immediate publish: Composio first when direct publish is supported, else Zernio second.
    if composio_supports_direct_publish(platform) {
        if let Some(composio) = candidates.iter().find(|c| c.service == "composio") {
            return Ok(SocialDispatchPlan::Remote(composio.clone()));
        }
    }
    if let Some(zernio) = candidates.iter().find(|c| c.service == "zernio") {
        return Ok(SocialDispatchPlan::Remote(zernio.clone()));
    }
    if candidates.iter().any(|c| c.service == "composio") {
        return Err(format!(
            "Direct Composio publishing for '{}' is not wired yet; link Zernio as secondary provider on account {}.",
            platform, account_id
        ));
    }

    Ok(SocialDispatchPlan::Remote(candidates.remove(0)))
}

async fn upload_file_via_zernio_presign(
    client: &reqwest::Client,
    zernio_api_key: &str,
    local_path: &str,
) -> Result<String, String> {
    let file_bytes =
        std::fs::read(local_path).map_err(|e| format!("Failed to read media file: {}", e))?;
    let mime = mime_guess::from_path(local_path)
        .first_or_octet_stream()
        .to_string();
    let filename = std::path::Path::new(local_path)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("upload")
        .to_string();

    let presigned_res = client
        .post("https://api.zernio.com/v1/media/presign")
        .header("Authorization", format!("Bearer {}", zernio_api_key))
        .json(&PresignedUrlReq {
            filename,
            content_type: mime.clone(),
        })
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !presigned_res.status().is_success() {
        let err = presigned_res.text().await.unwrap_or_default();
        return Err(format!("Failed to get presigned URL: {}", err));
    }
    let raw_text = presigned_res.text().await.unwrap_or_default();
    let presigned_json: serde_json::Value =
        serde_json::from_str(&raw_text).map_err(|e| format!("Presigned decode error: {}", e))?;
    let root_or_media = presigned_json.get("media").unwrap_or(&presigned_json);

    let upload_url = root_or_media
        .get("uploadUrl")
        .or_else(|| root_or_media.get("upload_url"))
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_string();
    let public_url = root_or_media
        .get("publicUrl")
        .or_else(|| root_or_media.get("public_url"))
        .or_else(|| root_or_media.get("url"))
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_string();

    if upload_url.is_empty() || public_url.is_empty() {
        return Err(format!(
            "Failed to parse uploadUrl or publicUrl from presign response: {}",
            raw_text
        ));
    }

    let put_res = client
        .put(&upload_url)
        .header("Content-Type", mime)
        .body(file_bytes)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !put_res.status().is_success() {
        let err = put_res.text().await.unwrap_or_default();
        return Err(format!("Failed to upload media: {}", err));
    }

    Ok(public_url)
}

pub(super) async fn prepare_social_media_items(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    account_id: &str,
    raw_media: Option<&str>,
    dispatch: &SocialDispatchConn,
    client: &reqwest::Client,
) -> Result<(Vec<ZernioPostMedia>, Option<String>), String> {
    let trimmed = raw_media.map(str::trim).unwrap_or("");
    if trimmed.is_empty() || trimmed == "[]" {
        return Ok((Vec::new(), Some("[]".to_string())));
    }

    // Already serialized JSON array (`[{"type":"image","url":"https://..."}]` or `["https://..."]`)
    if trimmed.starts_with('[') {
        if let Ok(arr) = serde_json::from_str::<Vec<serde_json::Value>>(trimmed) {
            let mut items = Vec::new();
            for entry in arr {
                if let Some(url) = entry.as_str() {
                    if url.starts_with("http://") || url.starts_with("https://") {
                        items.push(ZernioPostMedia {
                            media_type: "image".to_string(),
                            url: url.to_string(),
                        });
                    }
                } else if let Some(url) = entry.get("url").and_then(|v| v.as_str()) {
                    let media_type = entry
                        .get("type")
                        .and_then(|v| v.as_str())
                        .unwrap_or("image")
                        .to_string();
                    if url.starts_with("http://") || url.starts_with("https://") {
                        items.push(ZernioPostMedia {
                            media_type,
                            url: url.to_string(),
                        });
                    }
                }
            }
            let stored = serde_json::to_string(&items).ok();
            return Ok((items, stored));
        }
    }

    // Already an external URL
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        let items = vec![ZernioPostMedia {
            media_type: "image".to_string(),
            url: trimmed.to_string(),
        }];
        let stored = serde_json::to_string(&items).ok();
        return Ok((items, stored));
    }

    // Local filesystem path -> upload to R2 (for Composio) or Zernio presign
    let public_url = if dispatch.service == "composio" {
        let r2_cfg = crate::commands::media::get_r2_config_from_conn(conn, profile_id).await;
        if r2_cfg.is_configured {
            if let Some(base_public) = r2_cfg
                .public_url
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                let file_bytes = std::fs::read(trimmed)
                    .map_err(|e| format!("Failed to read media file: {}", e))?;
                let mime = mime_guess::from_path(trimmed)
                    .first_or_octet_stream()
                    .to_string();
                let ext = std::path::Path::new(trimmed)
                    .extension()
                    .and_then(|s| s.to_str())
                    .unwrap_or("bin");
                let key = format!("social/{}/{}.{}", profile_id, Uuid::new_v4(), ext);
                crate::commands::media::upload_bytes_to_r2(&r2_cfg, &key, &file_bytes, &mime, None)
                    .await?;
                format!("{}/{}", base_public.trim_end_matches('/'), key)
            } else if let Some(z_key) =
                resolve_zernio_api_key_for_account(conn, profile_id, Some(account_id)).await
            {
                upload_file_via_zernio_presign(client, &z_key, trimmed).await?
            } else {
                return Err("R2 public URL or Zernio API key required to host local media for Composio.".to_string());
            }
        } else if let Some(z_key) =
            resolve_zernio_api_key_for_account(conn, profile_id, Some(account_id)).await
        {
            upload_file_via_zernio_presign(client, &z_key, trimmed).await?
        } else {
            return Err("Configure Cloudflare R2 or connect Zernio to upload local media for Composio publishing.".to_string());
        }
    } else {
        upload_file_via_zernio_presign(client, &dispatch.api_key, trimmed).await?
    };

    let items = vec![ZernioPostMedia {
        media_type: "image".to_string(),
        url: public_url,
    }];
    let stored = serde_json::to_string(&items).ok();
    Ok((items, stored))
}

pub(super) async fn dispatch_remote_post(
    dispatch: &SocialDispatchConn,
    platform: &str,
    content: &str,
    mode: &str,
    scheduled_for: Option<i64>,
    media_items: &[ZernioPostMedia],
    client: &reqwest::Client,
) -> Result<DispatchOutcome, String> {
    if dispatch.service == "composio" && composio_supports_direct_publish(platform) {
        #[cfg(test)]
        if let Some(mock_url) = dispatch.external_account_id.strip_prefix("test_http::") {
            let res = client
                .post(mock_url)
                .json(&serde_json::json!({ "platform": platform, "content": content }))
                .send()
                .await
                .map_err(|e| e.to_string())?;
            if !res.status().is_success() {
                return Err(format!("Mock social publish failed: HTTP {}", res.status()));
            }
            return Ok(DispatchOutcome {
                final_status: "published".to_string(),
                external_post_id: None,
                platform_post_id: Some("mock_social_1".to_string()),
                platform_post_url: Some("https://example.test/post/1".to_string()),
                error_message: None,
            });
        }
        let public_url = media_items.first().map(|m| m.url.as_str());
        let (post_id, post_url) = match platform.trim().to_ascii_lowercase().as_str() {
            "instagram" => {
                crate::commands::composio_integration::publish_social_post_composio_instagram(
                    &dispatch.api_key,
                    &dispatch.external_account_id,
                    content,
                    public_url,
                )
                .await?
            }
            "twitter" | "x" => {
                crate::commands::composio_integration::publish_social_post_composio_twitter(
                    &dispatch.api_key,
                    &dispatch.external_account_id,
                    content,
                )
                .await?
            }
            "linkedin" => {
                crate::commands::composio_integration::publish_social_post_composio_linkedin(
                    &dispatch.api_key,
                    &dispatch.external_account_id,
                    content,
                )
                .await?
            }
            "facebook" => {
                crate::commands::composio_integration::publish_social_post_composio_facebook(
                    &dispatch.api_key,
                    &dispatch.external_account_id,
                    content,
                    public_url,
                )
                .await?
            }
            "googlebusiness" | "google_business_profile" => {
                crate::commands::composio_integration::publish_social_post_composio_google_business(
                    &dispatch.api_key,
                    &dispatch.external_account_id,
                    content,
                    public_url,
                )
                .await?
            }
            "whatsapp" => {
                return Err("WhatsApp does not support public feed posts; send approved replies or sequence/broadcast messages via Inbox instead.".to_string());
            }
            other => {
                return Err(format!("Composio direct publish is not supported for '{}'", other));
            }
        };

        return Ok(DispatchOutcome {
            final_status: "published".to_string(),
            external_post_id: None,
            platform_post_id: Some(post_id),
            platform_post_url: Some(post_url),
            error_message: None,
        });
    }

    let scheduled_for_iso = scheduled_for.map(|ts| {
        chrono::DateTime::from_timestamp(ts, 0)
            .unwrap_or_default()
            .to_rfc3339_opts(chrono::SecondsFormat::Secs, true)
    });

    let req = ZernioPostReq {
        content: content.to_string(),
        platforms: vec![ZernioPostPlatform {
            platform: platform.to_string(),
            account_id: dispatch.external_account_id.clone(),
        }],
        media_items: media_items
            .iter()
            .map(|m| ZernioPostMedia {
                media_type: m.media_type.clone(),
                url: m.url.clone(),
            })
            .collect(),
        publish_now: mode == "publish",
        use_queue: mode == "queue",
        scheduled_for: scheduled_for_iso,
    };

    let post_res = client
        .post("https://api.zernio.com/v1/posts")
        .header("Authorization", format!("Bearer {}", dispatch.api_key))
        .json(&req)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !post_res.status().is_success() {
        let err = post_res.text().await.unwrap_or_default();
        return Err(format!("Zernio create post failed: {}", err));
    }

    let raw_post_text = post_res.text().await.unwrap_or_default();
    log::debug!("Post Create Raw Response: {}", raw_post_text);
    let parsed_json: serde_json::Value =
        serde_json::from_str(&raw_post_text).unwrap_or(serde_json::json!({}));
    let post_json: ZernioPostRes = serde_json::from_str(&raw_post_text)
        .map_err(|e| format!("Post decode error: {}", e))?;

    let mut final_status = post_json.post.status.clone();
    let mut manual_id = None;
    let mut manual_url = None;
    let mut error_message = None;

    if let Some(platforms) = parsed_json
        .get("post")
        .and_then(|p| p.get("platforms"))
        .and_then(|p| p.as_array())
    {
        for p in platforms {
            if p.get("platform").and_then(|v| v.as_str()) == Some(platform) {
                manual_id = p
                    .get("platformPostId")
                    .and_then(|v| v.as_str().map(String::from));
                manual_url = p
                    .get("platformPostUrl")
                    .and_then(|v| v.as_str().map(String::from));
                if let Some(s) = p.get("status").and_then(|v| v.as_str()) {
                    final_status = s.to_string();
                }
                if let Some(e) = p.get("errorMessage").and_then(|v| v.as_str()) {
                    error_message = Some(e.to_string());
                }
            }
        }
    }

    let platform_post_id = post_json
        .post
        .platform_post_id
        .or_else(|| {
            post_json
                .post
                .platforms
                .iter()
                .find(|p| p.platform.as_deref() == Some(platform))
                .and_then(|p| p.platform_post_id.clone())
        })
        .or(manual_id);

    let platform_post_url = post_json
        .post
        .platform_post_url
        .or_else(|| {
            post_json
                .post
                .platforms
                .iter()
                .find(|p| p.platform.as_deref() == Some(platform))
                .and_then(|p| p.platform_post_url.clone())
        })
        .or(manual_url);

    Ok(DispatchOutcome {
        final_status,
        external_post_id: Some(post_json.post.id),
        platform_post_id,
        platform_post_url,
        error_message,
    })
}

pub(super) async fn fetch_social_post_row(
    conn: &crate::db::turso::TursoConn,
    post_id: &str,
) -> Result<SocialPostRow, String> {
    let mut rows = conn
        .query(
            "SELECT CAST(id AS TEXT), CAST(profile_id AS TEXT), CAST(group_id AS TEXT), CAST(account_id AS TEXT), CAST(platform AS TEXT), CAST(content AS TEXT),
                    CAST(COALESCE(media_items,'[]') AS TEXT), CAST(status AS TEXT), CAST(scheduled_for AS TEXT), CAST(published_at AS TEXT),
                    CAST(platform_post_id AS TEXT), CAST(platform_post_url AS TEXT), CAST(error AS TEXT),
                    CAST(0 AS TEXT) as likes, CAST(0 AS TEXT) as comments, CAST(0 AS TEXT) as shares, CAST(0 AS TEXT) as impressions, CAST(scheduled_via AS TEXT), CAST(created_at AS TEXT), CAST(updated_at AS TEXT),
                    CAST(COALESCE(approval_status, 'auto_sent') AS TEXT), CAST(COALESCE(source, 'manual') AS TEXT), CAST(source_id AS TEXT),
                    CAST(COALESCE(ai_generated, 0) AS TEXT), CAST(ai_label AS TEXT), CAST(COALESCE(labels, '[]') AS TEXT), CAST(idempotency_key AS TEXT),
                    CAST(COALESCE(content_version, 1) AS TEXT), CAST(approved_by AS TEXT)
             FROM social_posts WHERE id = ?1",
            crate::turso_params![post_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        post_from_row(&row)
    } else {
        Err(format!("Social post {} not found", post_id))
    }
}

/// Atomically claim and publish an existing local `social_posts` row (`draft`, `scheduled`, `queued`, `failed`).
/// Uses Composio first for supported direct-publish platforms, falling back to Zernio.
pub async fn publish_social_post_by_id(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    post_id: &str,
) -> Result<SocialPostRow, String> {
    let mut post_rows = conn
        .query(
            "SELECT account_id, platform, content, COALESCE(media_items, '[]')
             FROM social_posts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![post_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let post_row = post_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Post {} not found", post_id))?;

    let account_id = post_row
        .get::<String>(0)
        .ok()
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| format!("Post {} has no account_id assigned", post_id))?;
    let platform = post_row.get::<String>(1).map_err(|e| e.to_string())?;
    let content = post_row.get::<String>(2).unwrap_or_default();
    let media_raw = post_row.get::<String>(3).ok();

    // Atomic CAS claim FIRST so no concurrent edit can slip in between hash verification and publish.
    let mut claimed = conn
        .query(
            "UPDATE social_posts
             SET status = 'publishing', error = NULL, updated_at = unixepoch()
             WHERE id = ?1 AND profile_id = ?2
               AND status IN ('draft', 'scheduled', 'queued', 'failed')
             RETURNING account_id, platform, content, COALESCE(media_items, '[]'), scheduled_for, \
                       source, approval_status, COALESCE(approval_required, 0), \
                       COALESCE(content_version, 1), approved_sha256, approved_history_id",
            crate::turso_params![post_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let Some(crow) = claimed.next().await.map_err(|e| e.to_string())? else {
        return Err(format!(
            "Post {} is not in a publishable state (already published or publishing)",
            post_id
        ));
    };

    // Always hash and publish the exact claimed row fields (never re-read mutable fields).
    let account_id = crow
        .get::<String>(0)
        .ok()
        .filter(|s| !s.trim().is_empty())
        .unwrap_or(account_id);
    let platform = crow.get::<String>(1).unwrap_or(platform);
    let content = crow.get::<String>(2).unwrap_or(content);
    let media_raw = crow.get::<String>(3).ok().or(media_raw);
    let scheduled_for = crow.get::<Option<i64>>(4).unwrap_or(None);
    let source = crow.get::<Option<String>>(5).unwrap_or(None);
    let approval_status = crow.get::<String>(6).unwrap_or_else(|_| "auto_sent".into());
    let approval_required = crow.get::<i64>(7).unwrap_or(0);
    let content_version = crow.get::<i64>(8).unwrap_or(1);
    let approved_sha: Option<String> = crow.get(9).unwrap_or(None);
    let _approved_hid: Option<String> = crow.get(10).unwrap_or(None);

    let needs_check = crate::commands::agents::approval_audit::social_post_requires_approval_check(
        conn,
        profile_id,
        post_id,
        source.as_deref(),
        &approval_status,
        approval_required,
    )
    .await;
    let mut verified_audit: Option<(String, String)> = None;
    if needs_check {
        let sys_actor = crate::commands::agents::approval_audit::ApprovalActor::system("publisher");
        let check_res: Result<(String, String), String> = async {
            let mh = crate::commands::agents::approval_audit::hash_social_media_strict(media_raw.as_deref()).await?;
            let (snap, sha) = crate::commands::agents::approval_audit::build_social_post_snapshot(
                &account_id,
                &platform,
                &content,
                scheduled_for,
                "publish",
                mh,
            );
            crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
                conn,
                profile_id,
                "social_post",
                None,
                "social_posts",
                post_id,
                approved_sha.as_deref(),
                content_version,
                &sha,
                &snap,
                &sys_actor,
                "publish",
                "desktop",
            )
            .await?;
            Ok((sha, snap))
        }
        .await;
        match check_res {
            Ok(pair) => verified_audit = Some(pair),
            Err(err_msg) => {
                let _ = conn
                    .execute(
                        "UPDATE social_posts
                         SET status = 'draft',
                             approval_status = 'pending',
                             approved_by = NULL,
                             approved_at = NULL,
                             approved_sha256 = NULL,
                             approved_history_id = NULL,
                             error = ?1,
                             updated_at = unixepoch()
                         WHERE id = ?2 AND profile_id = ?3 AND status = 'publishing'",
                        crate::turso_params![err_msg.clone(), post_id.to_string(), profile_id.to_string()],
                    )
                    .await;
                return Err(err_msg);
            }
        }
    }

    let mut dispatch = match resolve_social_dispatch_connection(
        conn,
        profile_id,
        &account_id,
        &platform,
        "publish",
        None,
    )
    .await
    {
        Ok(SocialDispatchPlan::Remote(d)) => d,
        Ok(SocialDispatchPlan::LocalComposioSchedule { .. }) => {
            let err = "Unexpected local schedule plan for publish mode".to_string();
            let _ = conn
                .execute(
                    "UPDATE social_posts SET status = 'failed', error = ?1, updated_at = unixepoch() WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![err.clone(), post_id.to_string(), profile_id.to_string()],
                )
                .await;
            return Err(err);
        }
        Err(err) => {
            let _ = conn
                .execute(
                    "UPDATE social_posts SET status = 'failed', error = ?1, updated_at = unixepoch() WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![err.clone(), post_id.to_string(), profile_id.to_string()],
                )
                .await;
            return Err(err);
        }
    };

    let client = crate::db::turso::create_shared_http_client();
    let (media_items, mut final_media) = match prepare_social_media_items(
        conn,
        profile_id,
        &account_id,
        media_raw.as_deref(),
        &dispatch,
        &client,
    )
    .await
    {
        Ok(res) => res,
        Err(err) => {
            let _ = conn
                .execute(
                    "UPDATE social_posts SET status = 'failed', error = ?1, updated_at = unixepoch() WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![err.clone(), post_id.to_string(), profile_id.to_string()],
                )
                .await;
            return Err(err);
        }
    };

    let outcome = match dispatch_remote_post(
        &dispatch,
        &platform,
        &content,
        "publish",
        None,
        &media_items,
        &client,
    )
    .await
    {
        Ok(out) => out,
        Err(primary_err) => {
            // Dual-provider resilience: if Composio (1st) failed and a Zernio (2nd) connection exists, failover cleanly.
            let mut failover_outcome: Option<DispatchOutcome> = None;
            if dispatch.service == "composio" {
                if let Ok(SocialDispatchPlan::Remote(zernio_conn)) = resolve_social_dispatch_connection(
                    conn,
                    profile_id,
                    &account_id,
                    &platform,
                    "schedule",
                    None,
                )
                .await
                {
                    if zernio_conn.service == "zernio" {
                        if let Ok((z_media, z_final)) = prepare_social_media_items(
                            conn,
                            profile_id,
                            &account_id,
                            media_raw.as_deref(),
                            &zernio_conn,
                            &client,
                        )
                        .await
                        {
                            if let Ok(out) = dispatch_remote_post(
                                &zernio_conn,
                                &platform,
                                &content,
                                "publish",
                                None,
                                &z_media,
                                &client,
                            )
                            .await
                            {
                                log::warn!(
                                    "[social] Composio publish failed ({}); succeeded via Zernio 2nd failover",
                                    primary_err
                                );
                                dispatch = zernio_conn;
                                if z_final.is_some() {
                                    final_media = z_final;
                                }
                                failover_outcome = Some(out);
                            }
                        }
                    }
                }
            }
            match failover_outcome {
                Some(out) => out,
                None => {
                    let _ = conn
                        .execute(
                            "UPDATE social_posts SET status = 'failed', error = ?1, updated_at = unixepoch() WHERE id = ?2 AND profile_id = ?3",
                            crate::turso_params![primary_err.clone(), post_id.to_string(), profile_id.to_string()],
                        )
                        .await;
                    return Err(primary_err);
                }
            }
        }
    };

    let published_ts = if outcome.final_status == "published" {
        Some(chrono::Utc::now().timestamp())
    } else {
        None
    };

    if let Some((sha, snap)) = verified_audit {
        if outcome.final_status == "published" {
            let sys_actor = crate::commands::agents::approval_audit::ApprovalActor::system("publisher");
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                "social_post",
                None,
                "social_posts",
                post_id,
                "executed",
                &sys_actor,
                content_version,
                &sha,
                &snap,
                None,
                "desktop",
            )
            .await;
        }
    }

    conn.execute(
        "UPDATE social_posts
         SET status = ?1,
             published_at = COALESCE(?2, published_at),
             approval_status = CASE WHEN approval_status = 'pending' THEN 'approved' ELSE approval_status END,
             external_post_id = COALESCE(?3, external_post_id),
             external_account_id = ?4,
             platform_post_id = COALESCE(?5, platform_post_id),
             platform_post_url = COALESCE(?6, platform_post_url),
             media_items = COALESCE(?7, media_items),
             scheduled_via = ?8,
             error = ?9,
             updated_at = unixepoch()
         WHERE id = ?10 AND profile_id = ?11",
        crate::turso_params![
            outcome.final_status,
            published_ts,
            outcome.external_post_id,
            dispatch.external_account_id,
            outcome.platform_post_id,
            outcome.platform_post_url,
            final_media,
            dispatch.service,
            outcome.error_message,
            post_id.to_string(),
            profile_id.to_string()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let updated_row = fetch_social_post_row(conn, post_id).await?;
    if updated_row.status == "published" {
        mark_artifact_posted_if_applicable(
            conn,
            profile_id,
            Some(updated_row.source.as_str()),
            updated_row.source_id.as_deref(),
        )
        .await;
    }
    Ok(updated_row)
}


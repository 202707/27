// src-tauri/src/commands/agents/approval_audit.rs
//
// Append-only approval history and SHA-256 content-integrity verification.
// Phase 1 covers email send, scheduled email send, social post, social reply,
// and social broadcast flows plus approver attribution, JSON/CSV export, and
// configurable retention (default 365 days, decoupled from 120d agent_tasks prune).
//
// NOTE: This is an append-only audit log stored in the profile's UserDB; it is
// NOT marketed as tamper-proof against someone with direct DB credentials.

use crate::commands::auth::AuthInfo;
use crate::db::turso::{create_shared_http_client, TursoConn};
use crate::AppState;
use base64::Engine;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, HashMap};
use std::sync::{Arc, Mutex, OnceLock};
use tauri::State;
use uuid::Uuid;

pub const APPROVAL_HISTORY_RETENTION_DEFAULT_DAYS: i64 = 365;
pub const APPROVAL_RETENTION_CONFIG_KEY: &str = "security.approval_history_retention_days";
pub const APPROVAL_CONTENT_CHANGED_PREFIX: &str = "APPROVAL_CONTENT_CHANGED";
pub const APPROVAL_MISSING_HASH_PREFIX: &str = "APPROVAL_REAPPROVAL_REQUIRED";
pub const APPROVAL_ATTACHMENT_UNAVAILABLE_PREFIX: &str = "APPROVAL_ATTACHMENT_UNAVAILABLE";
pub const APPROVAL_MEDIA_UNAVAILABLE_PREFIX: &str = "APPROVAL_MEDIA_UNAVAILABLE";

const PRUNE_INTERVAL_SECS: i64 = 86_400;
static APPROVAL_HISTORY_LAST_PRUNED_AT: OnceLock<Mutex<HashMap<String, i64>>> = OnceLock::new();

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ApprovalActor {
    pub user_id: Option<String>,
    pub name: Option<String>,
    pub email: Option<String>,
}

impl ApprovalActor {
    pub fn from_auth_info(info: Option<&AuthInfo>) -> Self {
        match info {
            Some(a) => Self {
                user_id: non_empty(&a.user.id),
                name: a.user.name.as_deref().and_then(non_empty),
                email: non_empty(&a.user.email),
            },
            None => Self {
                user_id: None,
                name: None,
                email: None,
            },
        }
    }

    pub fn system(label: &str) -> Self {
        Self {
            user_id: None,
            name: Some(label.to_string()),
            email: None,
        }
    }

    pub fn display_label(&self) -> String {
        if let Some(ref name) = self.name {
            if !name.trim().is_empty() {
                return name.trim().to_string();
            }
        }
        if let Some(ref email) = self.email {
            if !email.trim().is_empty() {
                return email.trim().to_string();
            }
        }
        if let Some(ref uid) = self.user_id {
            if !uid.trim().is_empty() {
                return uid.trim().to_string();
            }
        }
        "user".to_string()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApprovalHistoryRow {
    pub id: String,
    pub profile_id: String,
    pub approval_type: String,
    pub source_task_id: Option<String>,
    pub entity_table: String,
    pub entity_id: String,
    pub decision: String,
    pub actor_user_id: Option<String>,
    pub actor_name: Option<String>,
    pub actor_email: Option<String>,
    pub decided_at: i64,
    pub content_version: i64,
    pub content_sha256: String,
    pub snapshot_json: String,
    pub reason: Option<String>,
    pub source_channel: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Default, Deserialize)]
pub struct ApprovalHistoryFilter {
    pub approval_type: Option<String>,
    pub decision: Option<String>,
    pub actor: Option<String>,
    pub query: Option<String>,
    pub entity_table: Option<String>,
    pub entity_id: Option<String>,
    pub since_ts: Option<i64>,
    pub until_ts: Option<i64>,
    pub limit: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ApprovalHistoryExport {
    pub format: String,
    pub filename: String,
    pub content: String,
    pub row_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct HashedBlob {
    pub name: String,
    pub content_type: String,
    pub source_ref: String,
    pub byte_len: usize,
    pub bytes_sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanonicalEmailSnapshot {
    pub mailbox_id: String,
    pub from_addr: String,
    pub to_addrs: Vec<String>,
    pub cc_addrs: Vec<String>,
    pub subject: String,
    pub body_text: String,
    pub body_html: String,
    pub send_after: Option<i64>,
    pub attachments: Vec<HashedBlob>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanonicalSocialPostSnapshot {
    pub account_id: String,
    pub platform: String,
    pub content: String,
    pub scheduled_for: Option<i64>,
    pub mode: String,
    pub media: Vec<HashedBlob>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanonicalSocialReplySnapshot {
    pub conversation_id: String,
    pub account_id: String,
    pub platform: String,
    pub msg_type: String,
    pub text: String,
    pub media: Vec<HashedBlob>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanonicalSocialBroadcastSnapshot {
    pub account_id: String,
    pub platform: String,
    pub name: String,
    pub message_text: String,
    pub scheduled_for: Option<i64>,
    pub crm_group_id: Option<String>,
    pub segment_config: Option<String>,
    pub media: Vec<HashedBlob>,
}

// ── Hashing & Canonicalization Helpers ────────────────────────────────────────

fn non_empty(s: &str) -> Option<String> {
    let t = s.trim();
    if t.is_empty() {
        None
    } else {
        Some(t.to_string())
    }
}

pub fn normalize_newlines(s: &str) -> String {
    s.replace("\r\n", "\n").replace('\r', "\n")
}

pub fn sha256_bytes_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hex::encode(hasher.finalize())
}

pub fn sha256_str_hex(s: &str) -> String {
    sha256_bytes_hex(s.as_bytes())
}

pub fn short_hash(hash: &str) -> String {
    hash.chars().take(8).collect()
}

pub fn parse_canonical_addr_list(raw: Option<&str>) -> Vec<String> {
    let Some(s) = raw else { return Vec::new() };
    let trimmed = s.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }
    let mut items: Vec<String> = if let Ok(Value::Array(arr)) = serde_json::from_str::<Value>(trimmed) {
        arr.into_iter()
            .filter_map(|v| v.as_str().map(|x| x.trim().to_ascii_lowercase()))
            .filter(|x| !x.is_empty())
            .collect()
    } else {
        trimmed
            .split(',')
            .map(|p| p.trim().to_ascii_lowercase())
            .filter(|x| !x.is_empty())
            .collect()
    };
    items.sort();
    items.dedup();
    items
}

fn canonical_json_from_map(map: BTreeMap<String, Value>) -> String {
    serde_json::to_string(&map).unwrap_or_else(|_| "{}".to_string())
}

pub fn build_email_snapshot(
    mailbox_id: &str,
    from_addr: &str,
    to_addrs_raw: &str,
    cc_addrs_raw: Option<&str>,
    subject: Option<&str>,
    body_text: Option<&str>,
    body_html: Option<&str>,
    send_after: Option<i64>,
    mut attachments: Vec<HashedBlob>,
) -> (String, String) {
    attachments.sort_by(|a, b| {
        (&a.name, &a.content_type, &a.source_ref, &a.bytes_sha256)
            .cmp(&(&b.name, &b.content_type, &b.source_ref, &b.bytes_sha256))
    });
    let mut map = BTreeMap::new();
    map.insert("attachments".to_string(), serde_json::to_value(&attachments).unwrap_or(Value::Array(vec![])));
    map.insert("body_html".to_string(), Value::String(normalize_newlines(body_html.unwrap_or(""))));
    map.insert("body_text".to_string(), Value::String(normalize_newlines(body_text.unwrap_or(""))));
    map.insert("cc_addrs".to_string(), serde_json::to_value(parse_canonical_addr_list(cc_addrs_raw)).unwrap_or(Value::Array(vec![])));
    map.insert("from_addr".to_string(), Value::String(from_addr.trim().to_ascii_lowercase()));
    map.insert("mailbox_id".to_string(), Value::String(mailbox_id.trim().to_string()));
    map.insert("send_after".to_string(), send_after.map(Value::from).unwrap_or(Value::Null));
    map.insert("subject".to_string(), Value::String(normalize_newlines(subject.unwrap_or("")).trim().to_string()));
    map.insert("to_addrs".to_string(), serde_json::to_value(parse_canonical_addr_list(Some(to_addrs_raw))).unwrap_or(Value::Array(vec![])));
    let json = canonical_json_from_map(map);
    let hash = sha256_str_hex(&json);
    (json, hash)
}

pub fn build_social_post_snapshot(
    account_id: &str,
    platform: &str,
    content: &str,
    scheduled_for: Option<i64>,
    mode: &str,
    mut media: Vec<HashedBlob>,
) -> (String, String) {
    media.sort_by(|a, b| {
        (&a.source_ref, &a.name, &a.bytes_sha256).cmp(&(&b.source_ref, &b.name, &b.bytes_sha256))
    });
    let mut map = BTreeMap::new();
    map.insert("account_id".to_string(), Value::String(account_id.trim().to_string()));
    map.insert("content".to_string(), Value::String(normalize_newlines(content)));
    map.insert("media".to_string(), serde_json::to_value(&media).unwrap_or(Value::Array(vec![])));
    map.insert("mode".to_string(), Value::String(mode.trim().to_ascii_lowercase()));
    map.insert("platform".to_string(), Value::String(platform.trim().to_ascii_lowercase()));
    map.insert("scheduled_for".to_string(), scheduled_for.map(Value::from).unwrap_or(Value::Null));
    let json = canonical_json_from_map(map);
    let hash = sha256_str_hex(&json);
    (json, hash)
}

pub fn build_social_reply_snapshot(
    conversation_id: &str,
    account_id: &str,
    platform: &str,
    msg_type: &str,
    text: &str,
    mut media: Vec<HashedBlob>,
) -> (String, String) {
    media.sort_by(|a, b| {
        (&a.source_ref, &a.name, &a.bytes_sha256).cmp(&(&b.source_ref, &b.name, &b.bytes_sha256))
    });
    let mut map = BTreeMap::new();
    map.insert("account_id".to_string(), Value::String(account_id.trim().to_string()));
    map.insert("conversation_id".to_string(), Value::String(conversation_id.trim().to_string()));
    map.insert("media".to_string(), serde_json::to_value(&media).unwrap_or(Value::Array(vec![])));
    map.insert("msg_type".to_string(), Value::String(msg_type.trim().to_ascii_lowercase()));
    map.insert("platform".to_string(), Value::String(platform.trim().to_ascii_lowercase()));
    map.insert("text".to_string(), Value::String(normalize_newlines(text)));
    let json = canonical_json_from_map(map);
    let hash = sha256_str_hex(&json);
    (json, hash)
}

pub fn build_social_broadcast_snapshot(
    account_id: &str,
    platform: &str,
    name: &str,
    message_text: &str,
    scheduled_for: Option<i64>,
    crm_group_id: Option<&str>,
    segment_config: Option<&str>,
    mut media: Vec<HashedBlob>,
) -> (String, String) {
    media.sort_by(|a, b| {
        (&a.source_ref, &a.name, &a.bytes_sha256).cmp(&(&b.source_ref, &b.name, &b.bytes_sha256))
    });
    let mut map = BTreeMap::new();
    map.insert("account_id".to_string(), Value::String(account_id.trim().to_string()));
    map.insert("crm_group_id".to_string(), crm_group_id.map(|s| Value::String(s.trim().to_string())).unwrap_or(Value::Null));
    map.insert("media".to_string(), serde_json::to_value(&media).unwrap_or(Value::Array(vec![])));
    map.insert("message_text".to_string(), Value::String(normalize_newlines(message_text)));
    map.insert("name".to_string(), Value::String(normalize_newlines(name).trim().to_string()));
    map.insert("platform".to_string(), Value::String(platform.trim().to_ascii_lowercase()));
    map.insert("scheduled_for".to_string(), scheduled_for.map(Value::from).unwrap_or(Value::Null));
    map.insert("segment_config".to_string(), segment_config.map(|s| Value::String(s.trim().to_string())).unwrap_or(Value::Null));
    let json = canonical_json_from_map(map);
    let hash = sha256_str_hex(&json);
    (json, hash)
}

// ── Byte-Level Attachment & Media Hashing (Fail Closed) ───────────────────────

pub async fn decode_or_fetch_bytes(source: &str, err_prefix: &str) -> Result<Vec<u8>, String> {
    let trimmed = source.trim();
    if trimmed.is_empty() {
        return Err(format!("{err_prefix}: empty attachment/media source"));
    }
    if trimmed.starts_with("data:") {
        let (_, b64) = trimmed
            .split_once(";base64,")
            .ok_or_else(|| format!("{err_prefix}: invalid data URL encoding"))?;
        let cleaned: String = b64.chars().filter(|c| !c.is_whitespace()).collect();
        return base64::engine::general_purpose::STANDARD
            .decode(cleaned)
            .map_err(|e| format!("{err_prefix}: failed to decode base64 bytes ({e})"));
    }
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        let http = create_shared_http_client();
        let resp = http
            .get(trimmed)
            .send()
            .await
            .map_err(|e| format!("{err_prefix}: failed to fetch '{trimmed}' ({e})"))?;
        if !resp.status().is_success() {
            return Err(format!(
                "{err_prefix}: HTTP {} while fetching '{trimmed}'",
                resp.status()
            ));
        }
        return resp
            .bytes()
            .await
            .map(|b| b.to_vec())
            .map_err(|e| format!("{err_prefix}: failed reading bytes from '{trimmed}' ({e})"));
    }
    Err(format!(
        "{err_prefix}: unsupported or unavailable source '{trimmed}'"
    ))
}

/// Fetches and SHA-256 hashes EVERY attachment row belonging to an email message.
/// Fails closed if ANY attachment's bytes cannot be loaded.
pub async fn hash_email_attachments_strict(
    conn: &TursoConn,
    profile_id: &str,
    message_id: &str,
) -> Result<Vec<HashedBlob>, String> {
    let mut rows = conn
        .query(
            "SELECT id, filename, COALESCE(content_type, 'application/octet-stream'), storage, r2_key, provider_attachment_id \
             FROM inbox_attachments WHERE message_id = ?1 AND profile_id = ?2 \
             ORDER BY filename ASC, id ASC",
            crate::turso_params![message_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    struct AttRow {
        id: String,
        filename: String,
        content_type: String,
        r2_key: Option<String>,
        provider_attachment_id: Option<String>,
    }

    let mut atts = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        atts.push(AttRow {
            id: r.get::<String>(0).unwrap_or_default(),
            filename: r.get::<String>(1).unwrap_or_else(|_| "attachment".into()),
            content_type: r.get::<String>(2).unwrap_or_else(|_| "application/octet-stream".into()),
            r2_key: r.get::<Option<String>>(4).unwrap_or(None),
            provider_attachment_id: r.get::<Option<String>>(5).unwrap_or(None),
        });
    }

    let mut out = Vec::with_capacity(atts.len());
    for att in atts {
        let source_ref = att
            .r2_key
            .clone()
            .or_else(|| att.provider_attachment_id.clone())
            .unwrap_or_default();
        if source_ref.trim().is_empty() {
            return Err(format!(
                "{APPROVAL_ATTACHMENT_UNAVAILABLE_PREFIX}: attachment '{}' ({}) has no readable bytes source",
                att.filename, att.id
            ));
        }

        let bytes = if source_ref.starts_with("data:")
            || source_ref.starts_with("http://")
            || source_ref.starts_with("https://")
        {
            decode_or_fetch_bytes(&source_ref, APPROVAL_ATTACHMENT_UNAVAILABLE_PREFIX).await?
        } else {
            crate::commands::inbox::provider::fetch_single_attachment_bytes_strict(
                conn,
                profile_id,
                &source_ref,
                &att.filename,
            )
            .await
            .map_err(|e| format!("{APPROVAL_ATTACHMENT_UNAVAILABLE_PREFIX}: {e}"))?
        };

        out.push(HashedBlob {
            name: att.filename,
            content_type: att.content_type,
            source_ref: if source_ref.starts_with("data:") {
                // Keep snapshot small: never store raw base64 bytes in snapshot_json
                format!("inline:{}", att.id)
            } else {
                source_ref
            },
            byte_len: bytes.len(),
            bytes_sha256: sha256_bytes_hex(&bytes),
        });
    }

    Ok(out)
}

/// Fetches and SHA-256 hashes EVERY media item URL in a social `media_items` or `media_urls` JSON array.
/// Fails closed if ANY media item's bytes cannot be loaded.
pub async fn hash_social_media_strict(media_json: Option<&str>) -> Result<Vec<HashedBlob>, String> {
    let raw = media_json.unwrap_or("[]").trim();
    if raw.is_empty() || raw == "[]" {
        return Ok(Vec::new());
    }
    let parsed: Value = serde_json::from_str(raw)
        .map_err(|e| format!("{APPROVAL_MEDIA_UNAVAILABLE_PREFIX}: invalid media JSON ({e})"))?;
    let Some(arr) = parsed.as_array() else {
        return Err(format!("{APPROVAL_MEDIA_UNAVAILABLE_PREFIX}: media field must be a JSON array"));
    };

    let mut out = Vec::with_capacity(arr.len());
    for (idx, item) in arr.iter().enumerate() {
        let (url, name, content_type) = match item {
            Value::String(s) => (s.clone(), format!("media_{idx}"), "application/octet-stream".to_string()),
            Value::Object(obj) => {
                let u = obj
                    .get("url")
                    .or_else(|| obj.get("src"))
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .to_string();
                let n = obj
                    .get("filename")
                    .or_else(|| obj.get("name"))
                    .or_else(|| obj.get("alt_text"))
                    .and_then(Value::as_str)
                    .unwrap_or(&format!("media_{idx}"))
                    .to_string();
                let ct = obj
                    .get("content_type")
                    .or_else(|| obj.get("mime_type"))
                    .or_else(|| obj.get("type"))
                    .and_then(Value::as_str)
                    .unwrap_or("application/octet-stream")
                    .to_string();
                (u, n, ct)
            }
            _ => {
                return Err(format!(
                    "{APPROVAL_MEDIA_UNAVAILABLE_PREFIX}: unsupported media entry at index {idx}"
                ));
            }
        };

        let bytes = decode_or_fetch_bytes(&url, APPROVAL_MEDIA_UNAVAILABLE_PREFIX).await?;
        out.push(HashedBlob {
            name,
            content_type,
            source_ref: if url.starts_with("data:") {
                format!("inline:{idx}")
            } else {
                url
            },
            byte_len: bytes.len(),
            bytes_sha256: sha256_bytes_hex(&bytes),
        });
    }
    Ok(out)
}

// ── Snapshot Loaders (From Live DB Rows) ──────────────────────────────────────

pub async fn build_email_snapshot_from_db(
    conn: &TursoConn,
    profile_id: &str,
    message_id: &str,
    include_send_after: bool,
) -> Result<(i64, String, String, String, i64, Option<String>, Option<String>), String> {
    let mut rows = conn
        .query(
            "SELECT mailbox_id, from_addr, to_addrs, cc_addrs, subject, body_text, body_html, send_after, \
                    COALESCE(content_version, 1), author, COALESCE(approval_required, 0), \
                    request_sha256, approved_sha256 \
             FROM inbox_messages WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![message_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Email message '{message_id}' not found"))?;

    let mailbox_id = r.get::<String>(0).unwrap_or_default();
    let from_addr = r.get::<String>(1).unwrap_or_default();
    let to_addrs = r.get::<String>(2).unwrap_or_else(|_| "[]".into());
    let cc_addrs = r.get::<Option<String>>(3).unwrap_or(None);
    let subject = r.get::<Option<String>>(4).unwrap_or(None);
    let body_text = r.get::<Option<String>>(5).unwrap_or(None);
    let body_html = r.get::<Option<String>>(6).unwrap_or(None);
    let send_after = if include_send_after { r.get::<Option<i64>>(7).unwrap_or(None) } else { None };
    let content_version = r.get::<i64>(8).unwrap_or(1);
    let author = r.get::<String>(9).unwrap_or_default();
    let approval_required = r.get::<i64>(10).unwrap_or(0);
    let request_sha = r.get::<Option<String>>(11).unwrap_or(None);
    let approved_sha = r.get::<Option<String>>(12).unwrap_or(None);

    let atts = hash_email_attachments_strict(conn, profile_id, message_id).await?;
    let (snapshot_json, sha) = build_email_snapshot(
        &mailbox_id,
        &from_addr,
        &to_addrs,
        cc_addrs.as_deref(),
        subject.as_deref(),
        body_text.as_deref(),
        body_html.as_deref(),
        send_after,
        atts,
    );

    Ok((
        content_version,
        snapshot_json,
        sha,
        author,
        approval_required,
        request_sha,
        approved_sha,
    ))
}

// ── Phase 2 Snapshot Builders (Pages, Content, Collections, Artifacts, CRM) ───

pub async fn build_page_snapshot_from_db(
    conn: &TursoConn,
    profile_id: &str,
    id_or_slug: &str,
    action: &str,
    extra_args: Option<&Value>,
) -> Result<(String, i64, String, String), String> {
    let mut rows = conn
        .query(
            "SELECT id, slug, title, COALESCE(excerpt,''), COALESCE(sections,'[]'), COALESCE(faq,'[]'), \
                    COALESCE(seo_title,''), COALESCE(seo_description,''), COALESCE(seo_og_image,''), \
                    COALESCE(published,0), COALESCE(archived,0), COALESCE(content_version,1) \
             FROM pages WHERE profile_id = ?1 AND (id = ?2 OR slug = ?2) LIMIT 1",
            crate::turso_params![profile_id.to_string(), id_or_slug.trim().to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Page '{id_or_slug}' not found"))?;
    let id = r.get::<String>(0).unwrap_or_default();
    let ver = r.get::<i64>(11).unwrap_or(1);
    let mut map = BTreeMap::new();
    map.insert("action".to_string(), Value::String(action.to_string()));
    if let Some(a) = extra_args {
        map.insert("args".to_string(), canonicalize_value(a));
    }
    map.insert("archived".to_string(), Value::from(r.get::<i64>(10).unwrap_or(0)));
    map.insert("excerpt".to_string(), Value::String(normalize_newlines(&r.get::<String>(3).unwrap_or_default())));
    map.insert("faq".to_string(), Value::String(r.get::<String>(5).unwrap_or_else(|_| "[]".into())));
    map.insert("id".to_string(), Value::String(id.clone()));
    map.insert("published".to_string(), Value::from(r.get::<i64>(9).unwrap_or(0)));
    map.insert("sections".to_string(), Value::String(r.get::<String>(4).unwrap_or_else(|_| "[]".into())));
    map.insert("seo_description".to_string(), Value::String(r.get::<String>(7).unwrap_or_default()));
    map.insert("seo_og_image".to_string(), Value::String(r.get::<String>(8).unwrap_or_default()));
    map.insert("seo_title".to_string(), Value::String(r.get::<String>(6).unwrap_or_default()));
    map.insert("slug".to_string(), Value::String(r.get::<String>(1).unwrap_or_default()));
    map.insert("title".to_string(), Value::String(normalize_newlines(&r.get::<String>(2).unwrap_or_default())));
    let json = canonical_json_from_map(map);
    let sha = sha256_str_hex(&json);
    Ok((id, ver, json, sha))
}

pub async fn build_content_snapshot_from_db(
    conn: &TursoConn,
    profile_id: &str,
    id_or_slug: &str,
    action: &str,
    extra_args: Option<&Value>,
) -> Result<(String, i64, String, String), String> {
    let mut rows = conn
        .query(
            "SELECT id, COALESCE(cms_id,''), COALESCE(collection_id,''), slug, title, \
                    COALESCE(subtitle,''), COALESCE(excerpt,''), COALESCE(content,''), \
                    COALESCE(sections,'[]'), COALESCE(seo_title,''), COALESCE(seo_description,''), \
                    COALESCE(hero_image_url,''), COALESCE(published,0), COALESCE(archived,0), \
                    COALESCE(content_version,1) \
             FROM content WHERE profile_id = ?1 AND (id = ?2 OR slug = ?2) LIMIT 1",
            crate::turso_params![profile_id.to_string(), id_or_slug.trim().to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Content item '{id_or_slug}' not found"))?;
    let id = r.get::<String>(0).unwrap_or_default();
    let ver = r.get::<i64>(14).unwrap_or(1);
    let mut map = BTreeMap::new();
    map.insert("action".to_string(), Value::String(action.to_string()));
    if let Some(a) = extra_args {
        map.insert("args".to_string(), canonicalize_value(a));
    }
    map.insert("archived".to_string(), Value::from(r.get::<i64>(13).unwrap_or(0)));
    map.insert("cms_id".to_string(), Value::String(r.get::<String>(1).unwrap_or_default()));
    map.insert("collection_id".to_string(), Value::String(r.get::<String>(2).unwrap_or_default()));
    map.insert("content".to_string(), Value::String(normalize_newlines(&r.get::<String>(7).unwrap_or_default())));
    map.insert("excerpt".to_string(), Value::String(normalize_newlines(&r.get::<String>(6).unwrap_or_default())));
    map.insert("hero_image_url".to_string(), Value::String(r.get::<String>(11).unwrap_or_default()));
    map.insert("id".to_string(), Value::String(id.clone()));
    map.insert("published".to_string(), Value::from(r.get::<i64>(12).unwrap_or(0)));
    map.insert("sections".to_string(), Value::String(r.get::<String>(8).unwrap_or_else(|_| "[]".into())));
    map.insert("seo_description".to_string(), Value::String(r.get::<String>(10).unwrap_or_default()));
    map.insert("seo_title".to_string(), Value::String(r.get::<String>(9).unwrap_or_default()));
    map.insert("slug".to_string(), Value::String(r.get::<String>(3).unwrap_or_default()));
    map.insert("subtitle".to_string(), Value::String(normalize_newlines(&r.get::<String>(5).unwrap_or_default())));
    map.insert("title".to_string(), Value::String(normalize_newlines(&r.get::<String>(4).unwrap_or_default())));
    let json = canonical_json_from_map(map);
    let sha = sha256_str_hex(&json);
    Ok((id, ver, json, sha))
}

pub async fn build_collection_snapshot_from_db(
    conn: &TursoConn,
    profile_id: &str,
    id_or_slug: &str,
    action: &str,
    extra_args: Option<&Value>,
) -> Result<(String, i64, String, String), String> {
    let mut rows = conn
        .query(
            "SELECT id, COALESCE(parent_id,''), title, slug, COALESCE(description,''), \
                    COALESCE(category_slug,''), COALESCE(archived,0), COALESCE(content_version,1) \
             FROM collections WHERE (profile_id = ?1 OR profile_id IS NULL) AND (id = ?2 OR slug = ?2) LIMIT 1",
            crate::turso_params![profile_id.to_string(), id_or_slug.trim().to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Collection '{id_or_slug}' not found"))?;
    let id = r.get::<String>(0).unwrap_or_default();
    let ver = r.get::<i64>(7).unwrap_or(1);
    let mut map = BTreeMap::new();
    map.insert("action".to_string(), Value::String(action.to_string()));
    if let Some(a) = extra_args {
        map.insert("args".to_string(), canonicalize_value(a));
    }
    map.insert("archived".to_string(), Value::from(r.get::<i64>(6).unwrap_or(0)));
    map.insert("category_slug".to_string(), Value::String(r.get::<String>(5).unwrap_or_default()));
    map.insert("description".to_string(), Value::String(normalize_newlines(&r.get::<String>(4).unwrap_or_default())));
    map.insert("id".to_string(), Value::String(id.clone()));
    map.insert("parent_id".to_string(), Value::String(r.get::<String>(1).unwrap_or_default()));
    map.insert("slug".to_string(), Value::String(r.get::<String>(3).unwrap_or_default()));
    map.insert("title".to_string(), Value::String(normalize_newlines(&r.get::<String>(2).unwrap_or_default())));
    let json = canonical_json_from_map(map);
    let sha = sha256_str_hex(&json);
    Ok((id, ver, json, sha))
}

pub async fn build_artifact_snapshot_from_db(
    conn: &TursoConn,
    profile_id: &str,
    artifact_id: &str,
    target_slug: Option<&str>,
) -> Result<(i64, String, String), String> {
    let mut rows = conn
        .query(
            "SELECT id, name, COALESCE(description,''), type, COALESCE(slug,''), html, \
                    COALESCE(css,''), COALESCE(js,''), COALESCE(metadata,'{}'), \
                    COALESCE(export_url,''), COALESCE(rev,1), COALESCE(content_version,1) \
             FROM artifacts WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
            crate::turso_params![profile_id.to_string(), artifact_id.trim().to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Artifact '{artifact_id}' not found"))?;
    let rev = r.get::<i64>(10).unwrap_or(1);
    let cver = r.get::<i64>(11).unwrap_or(1);
    let ver = rev.max(cver);
    let export_url = r.get::<String>(9).unwrap_or_default();
    let export_hash = if !export_url.trim().is_empty() {
        let bytes = decode_or_fetch_bytes(&export_url, APPROVAL_MEDIA_UNAVAILABLE_PREFIX).await?;
        Some(sha256_bytes_hex(&bytes))
    } else {
        None
    };

    let mut map = BTreeMap::new();
    map.insert("css".to_string(), Value::String(normalize_newlines(&r.get::<String>(6).unwrap_or_default())));
    map.insert("description".to_string(), Value::String(normalize_newlines(&r.get::<String>(2).unwrap_or_default())));
    map.insert("export_sha256".to_string(), export_hash.map(Value::String).unwrap_or(Value::Null));
    map.insert("export_url".to_string(), Value::String(export_url));
    map.insert("html".to_string(), Value::String(normalize_newlines(&r.get::<String>(5).unwrap_or_default())));
    map.insert("id".to_string(), Value::String(r.get::<String>(0).unwrap_or_default()));
    map.insert("js".to_string(), Value::String(normalize_newlines(&r.get::<String>(7).unwrap_or_default())));
    map.insert("metadata".to_string(), Value::String(r.get::<String>(8).unwrap_or_else(|_| "{}".into())));
    map.insert("name".to_string(), Value::String(normalize_newlines(&r.get::<String>(1).unwrap_or_default())));
    map.insert("slug".to_string(), Value::String(target_slug.unwrap_or(&r.get::<String>(4).unwrap_or_default()).to_string()));
    map.insert("type".to_string(), Value::String(r.get::<String>(3).unwrap_or_default()));
    let json = canonical_json_from_map(map);
    let sha = sha256_str_hex(&json);
    Ok((ver, json, sha))
}

pub fn canonicalize_value(val: &Value) -> Value {
    match val {
        Value::Object(map) => {
            let mut sorted = BTreeMap::new();
            for (k, v) in map {
                sorted.insert(k.clone(), canonicalize_value(v));
            }
            serde_json::to_value(sorted).unwrap_or(Value::Object(serde_json::Map::new()))
        }
        Value::Array(arr) => Value::Array(arr.iter().map(canonicalize_value).collect()),
        Value::String(s) => Value::String(normalize_newlines(s)),
        other => other.clone(),
    }
}

pub fn build_crm_proposal_snapshot(
    tool: &str,
    args: &Value,
    target_state: Option<&Value>,
) -> (String, String) {
    let mut map = BTreeMap::new();
    map.insert("args".to_string(), canonicalize_value(args));
    map.insert(
        "target_state".to_string(),
        target_state.map(canonicalize_value).unwrap_or(Value::Null),
    );
    map.insert("tool".to_string(), Value::String(tool.trim().to_string()));
    let json = canonical_json_from_map(map);
    let sha = sha256_str_hex(&json);
    (json, sha)
}

pub async fn load_crm_target_state(
    conn: &TursoConn,
    profile_id: &str,
    tool: &str,
    args: &Value,
) -> Option<Value> {
    match tool {
        "crm_update_deal_stage" => {
            let did = args.get("deal_id").or_else(|| args.get("id")).and_then(Value::as_str)?;
            let mut rows = conn
                .query(
                    "SELECT id, title, stage, COALESCE(value_cents, 0), COALESCE(currency, 'usd'), updated_at FROM crm_deals WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
                    crate::turso_params![profile_id.to_string(), did.to_string()],
                )
                .await
                .ok()?;
            let r = rows.next().await.ok().flatten()?;
            Some(serde_json::json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "title": r.get::<String>(1).unwrap_or_default(),
                "stage": r.get::<String>(2).unwrap_or_default(),
                "value_cents": r.get::<i64>(3).unwrap_or(0),
                "currency": r.get::<String>(4).unwrap_or_else(|_| "usd".to_string()),
            }))
        }
        "crm_merge_contacts" => {
            let p_id = args.get("primary_id").or_else(|| args.get("primary_contact_id")).and_then(Value::as_str)?;
            let s_id = args.get("duplicate_id").or_else(|| args.get("secondary_contact_id")).and_then(Value::as_str)?;
            let mut out = serde_json::Map::new();
            for (k, cid) in [("primary", p_id), ("duplicate", s_id)] {
                if let Ok(mut rows) = conn
                    .query(
                        "SELECT id, COALESCE(first_name,''), COALESCE(last_name,''), COALESCE(email,''), COALESCE(phone,'') \
                         FROM crm_contacts WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
                        crate::turso_params![profile_id.to_string(), cid.to_string()],
                    )
                    .await
                {
                    if let Ok(Some(r)) = rows.next().await {
                        out.insert(k.to_string(), serde_json::json!({
                            "id": r.get::<String>(0).unwrap_or_default(),
                            "first_name": r.get::<String>(1).unwrap_or_default(),
                            "last_name": r.get::<String>(2).unwrap_or_default(),
                            "email": r.get::<String>(3).unwrap_or_default(),
                            "phone": r.get::<String>(4).unwrap_or_default(),
                        }));
                    }
                }
            }
            Some(Value::Object(out))
        }
        _ => None,
    }
}

pub async fn build_crm_activity_snapshot_from_db(
    conn: &TursoConn,
    profile_id: &str,
    activity_id: &str,
) -> Result<(i64, String, String, Option<String>), String> {
    let mut rows = conn
        .query(
            "SELECT contact_id, deal_id, type, COALESCE(subject,''), COALESCE(body,''), \
                    COALESCE(outcome,''), COALESCE(metadata,'{}'), COALESCE(content_version,1), \
                    request_sha256 \
             FROM crm_activities WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
            crate::turso_params![profile_id.to_string(), activity_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("CRM activity '{activity_id}' not found"))?;
    let ver = r.get::<i64>(7).unwrap_or(1);
    let req_sha: Option<String> = r.get(8).unwrap_or(None);
    let mut map = BTreeMap::new();
    map.insert("body".to_string(), Value::String(normalize_newlines(&r.get::<String>(4).unwrap_or_default())));
    map.insert("contact_id".to_string(), Value::String(r.get::<String>(0).unwrap_or_default()));
    map.insert("deal_id".to_string(), r.get::<Option<String>>(1).unwrap_or(None).map(Value::String).unwrap_or(Value::Null));
    map.insert("metadata".to_string(), Value::String(r.get::<String>(6).unwrap_or_else(|_| "{}".into())));
    map.insert("outcome".to_string(), Value::String(r.get::<String>(5).unwrap_or_default()));
    map.insert("subject".to_string(), Value::String(normalize_newlines(&r.get::<String>(3).unwrap_or_default())));
    map.insert("type".to_string(), Value::String(r.get::<String>(2).unwrap_or_default()));
    let json = canonical_json_from_map(map);
    let sha = sha256_str_hex(&json);
    Ok((ver, json, sha, req_sha))
}

/// Builds the canonical target snapshot for `worker_mcp_approval` tools
/// (`content_delete`, `collection_delete`, `content_update`, `page_publish`).
/// Returns `(approval_type, entity_table, entity_id, content_version, snapshot_json, sha256)`.
pub async fn build_worker_mcp_target_snapshot(
    conn: &TursoConn,
    profile_id: &str,
    tool_name: &str,
    tool_args: &Value,
) -> Result<(&'static str, &'static str, String, i64, String, String), String> {
    match tool_name {
        "content_delete" => {
            let needle = tool_args
                .get("content_id_or_slug")
                .or_else(|| tool_args.get("id"))
                .and_then(Value::as_str)
                .ok_or("Missing content_id_or_slug in content_delete args")?;
            let (id, ver, snap, sha) =
                build_content_snapshot_from_db(conn, profile_id, needle, "content_delete", Some(tool_args)).await?;
            Ok(("content_delete", "content", id, ver, snap, sha))
        }
        "content_update" => {
            let needle = tool_args
                .get("content_id_or_slug")
                .or_else(|| tool_args.get("id"))
                .and_then(Value::as_str)
                .ok_or("Missing content_id_or_slug in content_update args")?;
            let (id, ver, snap, sha) =
                build_content_snapshot_from_db(conn, profile_id, needle, "content_publish", Some(tool_args)).await?;
            Ok(("content_publish", "content", id, ver, snap, sha))
        }
        "collection_delete" => {
            let needle = tool_args
                .get("collection_id_or_slug")
                .or_else(|| tool_args.get("id"))
                .and_then(Value::as_str)
                .ok_or("Missing collection_id_or_slug in collection_delete args")?;
            let (id, ver, snap, sha) =
                build_collection_snapshot_from_db(conn, profile_id, needle, "collection_delete", Some(tool_args)).await?;
            Ok(("collection_delete", "collections", id, ver, snap, sha))
        }
        "page_publish" => {
            let needle = tool_args
                .get("page_id_or_slug")
                .or_else(|| tool_args.get("id"))
                .and_then(Value::as_str)
                .ok_or("Missing page_id_or_slug in page_publish args")?;
            let (id, ver, snap, sha) =
                build_page_snapshot_from_db(conn, profile_id, needle, "page_publish", Some(tool_args)).await?;
            Ok(("page_publish", "pages", id, ver, snap, sha))
        }
        other => Err(format!("Unsupported tool '{other}' for Worker MCP approval snapshot")),
    }
}

/// Builds the canonical target snapshot for `bot_approval` gated tool calls.
/// Reuses live-DB target snapshots for page/content/collection/artifact/CRM mutations
/// and hashes canonicalized `{ tool, args }` for all other bot tools (e.g. `invoice_send`, `system_repair_db`).
/// Returns `(approval_type, entity_table, entity_id, content_version, snapshot_json, sha256)`.
pub async fn build_bot_tool_snapshot(
    conn: &TursoConn,
    profile_id: &str,
    tool_name: &str,
    tool_args: &Value,
) -> Result<(&'static str, &'static str, String, i64, String, String), String> {
    match tool_name {
        "content_delete" | "content_update" | "collection_delete" | "page_publish" => {
            build_worker_mcp_target_snapshot(conn, profile_id, tool_name, tool_args).await
        }
        "artifact_publish" => {
            let id = tool_args
                .get("artifact_id")
                .or_else(|| tool_args.get("id"))
                .and_then(Value::as_str)
                .ok_or("Missing artifact_id in artifact_publish args")?;
            let slug = tool_args.get("slug").and_then(Value::as_str);
            let (ver, snap, sha) = build_artifact_snapshot_from_db(conn, profile_id, id, slug).await?;
            Ok(("artifact_publish", "artifacts", id.to_string(), ver, snap, sha))
        }
        "crm_update_deal_stage" => {
            let target = load_crm_target_state(conn, profile_id, tool_name, tool_args).await;
            let did = tool_args
                .get("deal_id")
                .or_else(|| tool_args.get("id"))
                .and_then(Value::as_str)
                .unwrap_or("unknown")
                .to_string();
            let (snap, sha) = build_crm_proposal_snapshot(tool_name, tool_args, target.as_ref());
            Ok(("bot_tool", "crm_deals", did, 1, snap, sha))
        }
        "crm_merge_contacts" => {
            let target = load_crm_target_state(conn, profile_id, tool_name, tool_args).await;
            let cid = tool_args
                .get("primary_id")
                .or_else(|| tool_args.get("primary_contact_id"))
                .and_then(Value::as_str)
                .unwrap_or("unknown")
                .to_string();
            let (snap, sha) = build_crm_proposal_snapshot(tool_name, tool_args, target.as_ref());
            Ok(("bot_tool", "crm_contacts", cid, 1, snap, sha))
        }
        _ => {
            let mut map = BTreeMap::new();
            map.insert("args".to_string(), canonicalize_value(tool_args));
            map.insert("tool".to_string(), Value::String(tool_name.trim().to_string()));
            let json = canonical_json_from_map(map);
            let sha = sha256_str_hex(&json);
            let entity_id = tool_args
                .get("id")
                .or_else(|| tool_args.get("invoice_id"))
                .or_else(|| tool_args.get("contact_id"))
                .or_else(|| tool_args.get("deal_id"))
                .or_else(|| tool_args.get("message_id"))
                .and_then(Value::as_str)
                .unwrap_or(tool_name)
                .to_string();
            Ok(("bot_tool", "bot_tools", entity_id, 1, json, sha))
        }
    }
}

// ── Stored-Origin Approval Requirement Helpers ────────────────────────────────

/// Returns true if an outbound email requires approval hash verification.
/// Manual human sends (author='human', approval_required=0, no linked task/history)
/// return false and are never blocked.
pub async fn email_requires_approval_check(
    conn: &TursoConn,
    profile_id: &str,
    message_id: &str,
    author: &str,
    approval_required_col: i64,
    mb_purpose: &str,
    mb_access: &str,
) -> bool {
    if approval_required_col == 1 {
        return true;
    }

    // Any approval task or approval_history record permanently binds this item.
    if let Ok(mut rows) = conn
        .query(
            "SELECT 1 FROM approval_history \
             WHERE profile_id = ?1 AND entity_table = 'inbox_messages' AND entity_id = ?2 LIMIT 1",
            crate::turso_params![profile_id.to_string(), message_id.to_string()],
        )
        .await
    {
        if matches!(rows.next().await, Ok(Some(_))) {
            return true;
        }
    }

    if let Ok(mut rows) = conn
        .query(
            "SELECT 1 FROM agent_tasks \
             WHERE profile_id = ?1 AND agent_id = 'inbox' AND source_id = ?2 \
               AND task_type IN ('inbox_propose_send', 'inbox_schedule_send') LIMIT 1",
            crate::turso_params![profile_id.to_string(), message_id.to_string()],
        )
        .await
    {
        if matches!(rows.next().await, Ok(Some(_))) {
            return true;
        }
    }

    if author == "human" {
        return false;
    }

    // Allowed autonomous agent mailboxes skip manual approval gate when no approval was requested.
    if mb_purpose == "agent" && mb_access == "send_auto" {
        return false;
    }

    author == "agent" || author == "rule"
}

/// Returns true if a social post requires approval hash verification.
/// Manual human posts (`source='manual'`, `approval_status='auto_sent'`, `approval_required=0`)
/// return false and publish normally.
pub async fn social_post_requires_approval_check(
    conn: &TursoConn,
    profile_id: &str,
    post_id: &str,
    source: Option<&str>,
    approval_status: &str,
    approval_required_col: i64,
) -> bool {
    if approval_required_col == 1 {
        return true;
    }
    if matches!(approval_status, "pending" | "approved" | "rejected") {
        return true;
    }
    if let Ok(mut rows) = conn
        .query(
            "SELECT 1 FROM approval_history \
             WHERE profile_id = ?1 AND entity_table = 'social_posts' AND entity_id = ?2 LIMIT 1",
            crate::turso_params![profile_id.to_string(), post_id.to_string()],
        )
        .await
    {
        if matches!(rows.next().await, Ok(Some(_))) {
            return true;
        }
    }
    matches!(
        source.unwrap_or("manual").trim().to_ascii_lowercase().as_str(),
        "agent" | "automation" | "blog_crosspost"
    )
}

// ── Append-Only History Recording & Hash Verification ─────────────────────────

#[allow(clippy::too_many_arguments)]
pub async fn record_approval_event(
    conn: &TursoConn,
    profile_id: &str,
    approval_type: &str,
    source_task_id: Option<&str>,
    entity_table: &str,
    entity_id: &str,
    decision: &str,
    actor: &ApprovalActor,
    content_version: i64,
    content_sha256: &str,
    snapshot_json: &str,
    reason: Option<&str>,
    source_channel: &str,
) -> Result<String, String> {
    let id = format!("aprh_{}", &Uuid::new_v4().to_string().replace('-', "")[..16]);
    let now = Utc::now().timestamp();
    conn.execute(
        "INSERT INTO approval_history \
         (id, profile_id, approval_type, source_task_id, entity_table, entity_id, \
          decision, actor_user_id, actor_name, actor_email, decided_at, \
          content_version, content_sha256, snapshot_json, reason, source_channel, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?11)",
        crate::turso_params![
            id.clone(),
            profile_id.to_string(),
            approval_type.to_string(),
            source_task_id.map(String::from),
            entity_table.to_string(),
            entity_id.to_string(),
            decision.to_string(),
            actor.user_id.clone(),
            actor.name.clone(),
            actor.email.clone(),
            now,
            content_version,
            content_sha256.to_string(),
            snapshot_json.to_string(),
            reason.map(String::from),
            source_channel.to_string()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(id)
}

/// Verifies that `current_sha256` matches `expected_sha256`.
/// If `expected_sha256` is missing/empty (legacy pending or approved item without a hash),
/// returns `APPROVAL_REAPPROVAL_REQUIRED` and logs a `blocked_mismatch` event.
/// If hashes differ, returns `APPROVAL_CONTENT_CHANGED` and logs a `blocked_mismatch` event.
#[allow(clippy::too_many_arguments)]
pub async fn verify_hash_or_record_mismatch(
    conn: &TursoConn,
    profile_id: &str,
    approval_type: &str,
    source_task_id: Option<&str>,
    entity_table: &str,
    entity_id: &str,
    expected_sha256: Option<&str>,
    current_version: i64,
    current_sha256: &str,
    current_snapshot_json: &str,
    actor: &ApprovalActor,
    stage: &str,
    source_channel: &str,
) -> Result<(), String> {
    let Some(expected) = expected_sha256.map(str::trim).filter(|s| !s.is_empty()) else {
        let msg = format!(
            "{APPROVAL_MISSING_HASH_PREFIX}: No approval hash recorded before {stage}; please review and re-approve v{current_version}."
        );
        let _ = record_approval_event(
            conn,
            profile_id,
            approval_type,
            source_task_id,
            entity_table,
            entity_id,
            "blocked_mismatch",
            actor,
            current_version,
            current_sha256,
            current_snapshot_json,
            Some(&msg),
            source_channel,
        )
        .await;
        return Err(msg);
    };

    if expected != current_sha256 {
        let msg = format!(
            "{APPROVAL_CONTENT_CHANGED_PREFIX}: Content changed before {stage} (expected {}, got {}). Please review and re-approve v{current_version}.",
            short_hash(expected),
            short_hash(current_sha256)
        );
        let _ = record_approval_event(
            conn,
            profile_id,
            approval_type,
            source_task_id,
            entity_table,
            entity_id,
            "blocked_mismatch",
            actor,
            current_version,
            current_sha256,
            current_snapshot_json,
            Some(&msg),
            source_channel,
        )
        .await;
        return Err(msg);
    }

    Ok(())
}

// ── Retention & Pruning (Default 365 Days, Decoupled from 120d agent_tasks) ───

pub fn is_valid_retention_days(days: i64) -> bool {
    matches!(days, 0 | 180 | 365 | 730 | 1095)
}

pub async fn get_approval_retention_days_internal(conn: &TursoConn, profile_id: &str) -> i64 {
    if let Ok(mut rows) = conn
        .query(
            "SELECT config_val FROM crm_config WHERE profile_id = ?1 AND config_key = ?2 LIMIT 1",
            crate::turso_params![profile_id.to_string(), APPROVAL_RETENTION_CONFIG_KEY.to_string()],
        )
        .await
    {
        if let Ok(Some(r)) = rows.next().await {
            if let Ok(raw) = r.get::<String>(0) {
                if let Ok(days) = raw.trim().parse::<i64>() {
                    if is_valid_retention_days(days) {
                        return days;
                    }
                }
            }
        }
    }
    APPROVAL_HISTORY_RETENTION_DEFAULT_DAYS
}

pub async fn set_approval_retention_days_internal(
    conn: &TursoConn,
    profile_id: &str,
    days: i64,
) -> Result<i64, String> {
    if !is_valid_retention_days(days) {
        return Err("Retention must be one of: 0 (keep forever), 180, 365, 730, or 1095 days".into());
    }
    let now = Utc::now().timestamp();
    let cfg_id = format!("cfg_{}", &Uuid::new_v4().to_string().replace('-', "")[..16]);
    conn.execute(
        "INSERT INTO crm_config (id, profile_id, config_key, config_val, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5) \
         ON CONFLICT(profile_id, config_key) DO UPDATE SET config_val = excluded.config_val, updated_at = excluded.updated_at",
        crate::turso_params![
            cfg_id,
            profile_id.to_string(),
            APPROVAL_RETENTION_CONFIG_KEY.to_string(),
            days.to_string(),
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(days)
}

/// Prunes expired `approval_history` rows older than configured retention days (default 365d).
/// Never prunes when retention is `0` (keep forever) and never prunes rows linked to
/// still-pending/scheduled/awaiting_approval items.
pub async fn prune_expired_approval_history(
    conn: &TursoConn,
    profile_id: &str,
    now: i64,
) -> u64 {
    let days = get_approval_retention_days_internal(conn, profile_id).await;
    if days <= 0 {
        return 0;
    }
    let cutoff = now - (days * 86_400);
    conn.execute(
        "DELETE FROM approval_history \
         WHERE profile_id = ?1 \
           AND decided_at < ?2 \
           AND decision <> 'requested' \
           AND NOT EXISTS ( \
               SELECT 1 FROM agent_tasks t \
               WHERE t.id = approval_history.source_task_id \
                 AND t.profile_id = approval_history.profile_id \
                 AND t.status IN ('awaiting_approval', 'pending', 'running', 'delayed') \
           ) \
           AND NOT ( \
               approval_history.entity_table = 'inbox_messages' AND EXISTS ( \
                   SELECT 1 FROM inbox_messages m \
                   WHERE m.id = approval_history.entity_id \
                     AND m.profile_id = approval_history.profile_id \
                     AND m.send_status = 'scheduled' \
               ) \
           ) \
           AND NOT ( \
               approval_history.entity_table = 'social_posts' AND EXISTS ( \
                   SELECT 1 FROM social_posts sp \
                   WHERE sp.id = approval_history.entity_id \
                     AND sp.profile_id = approval_history.profile_id \
                     AND (sp.status IN ('scheduled', 'queued', 'publishing') OR sp.approval_status = 'pending') \
               ) \
           )",
        crate::turso_params![profile_id.to_string(), cutoff],
    )
    .await
    .unwrap_or(0)
}

pub async fn prune_expired_approval_history_if_due(conn: &TursoConn, profile_id: &str) {
    let now = Utc::now().timestamp();
    let map = APPROVAL_HISTORY_LAST_PRUNED_AT.get_or_init(|| Mutex::new(HashMap::new()));
    let should_run = match map.lock() {
        Ok(mut guard) => {
            let last = guard.get(profile_id).copied().unwrap_or(0);
            if now - last >= PRUNE_INTERVAL_SECS {
                guard.insert(profile_id.to_string(), now);
                true
            } else {
                false
            }
        }
        Err(_) => false,
    };
    if should_run {
        let _ = prune_expired_approval_history(conn, profile_id, now).await;
    }
}

// ── Query & Export ────────────────────────────────────────────────────────────

pub async fn list_approval_history_internal(
    conn: &TursoConn,
    profile_id: &str,
    filter: &ApprovalHistoryFilter,
) -> Result<Vec<ApprovalHistoryRow>, String> {
    let limit = filter.limit.unwrap_or(200).clamp(1, 2000);
    let mut sql = String::from(
        "SELECT id, profile_id, approval_type, source_task_id, entity_table, entity_id, \
                decision, actor_user_id, actor_name, actor_email, decided_at, \
                content_version, content_sha256, snapshot_json, reason, source_channel, created_at \
         FROM approval_history WHERE profile_id = ?1",
    );
    let mut params: Vec<crate::db::turso::TursoParam> = vec![crate::db::turso::TursoParam::Text(profile_id.to_string())];
    let mut idx = 2usize;

    if let Some(ref at) = filter.approval_type.as_deref().and_then(non_empty) {
        if at != "all" {
            sql.push_str(&format!(" AND approval_type = ?{idx}"));
            params.push(crate::db::turso::TursoParam::Text(at.clone()));
            idx += 1;
        }
    }
    if let Some(ref dec) = filter.decision.as_deref().and_then(non_empty) {
        if dec != "all" {
            sql.push_str(&format!(" AND decision = ?{idx}"));
            params.push(crate::db::turso::TursoParam::Text(dec.clone()));
            idx += 1;
        }
    }
    if let Some(ref et) = filter.entity_table.as_deref().and_then(non_empty) {
        sql.push_str(&format!(" AND entity_table = ?{idx}"));
        params.push(crate::db::turso::TursoParam::Text(et.clone()));
        idx += 1;
    }
    if let Some(ref eid) = filter.entity_id.as_deref().and_then(non_empty) {
        sql.push_str(&format!(" AND entity_id = ?{idx}"));
        params.push(crate::db::turso::TursoParam::Text(eid.clone()));
        idx += 1;
    }
    if let Some(since) = filter.since_ts {
        sql.push_str(&format!(" AND decided_at >= ?{idx}"));
        params.push(crate::db::turso::TursoParam::Integer(since));
        idx += 1;
    }
    if let Some(until) = filter.until_ts {
        sql.push_str(&format!(" AND decided_at <= ?{idx}"));
        params.push(crate::db::turso::TursoParam::Integer(until));
        idx += 1;
    }
    if let Some(ref actor) = filter.actor.as_deref().and_then(non_empty) {
        let like = format!("%{}%", actor.to_lowercase());
        sql.push_str(&format!(
            " AND (LOWER(COALESCE(actor_name,'')) LIKE ?{idx} OR LOWER(COALESCE(actor_email,'')) LIKE ?{idx} OR LOWER(COALESCE(actor_user_id,'')) LIKE ?{idx})"
        ));
        params.push(crate::db::turso::TursoParam::Text(like));
        idx += 1;
    }
    if let Some(ref q) = filter.query.as_deref().and_then(non_empty) {
        let like = format!("%{}%", q.to_lowercase());
        sql.push_str(&format!(
            " AND (LOWER(snapshot_json) LIKE ?{idx} OR LOWER(entity_id) LIKE ?{idx} OR LOWER(content_sha256) LIKE ?{idx} OR LOWER(COALESCE(reason,'')) LIKE ?{idx})"
        ));
        params.push(crate::db::turso::TursoParam::Text(like));
        idx += 1;
    }

    sql.push_str(&format!(" ORDER BY decided_at DESC, created_at DESC LIMIT ?{idx}"));
    params.push(crate::db::turso::TursoParam::Integer(limit));

    let mut rows = conn.query(&sql, params).await.map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        out.push(ApprovalHistoryRow {
            id: r.get::<String>(0).unwrap_or_default(),
            profile_id: r.get::<String>(1).unwrap_or_default(),
            approval_type: r.get::<String>(2).unwrap_or_default(),
            source_task_id: r.get::<Option<String>>(3).unwrap_or(None),
            entity_table: r.get::<String>(4).unwrap_or_default(),
            entity_id: r.get::<String>(5).unwrap_or_default(),
            decision: r.get::<String>(6).unwrap_or_default(),
            actor_user_id: r.get::<Option<String>>(7).unwrap_or(None),
            actor_name: r.get::<Option<String>>(8).unwrap_or(None),
            actor_email: r.get::<Option<String>>(9).unwrap_or(None),
            decided_at: r.get::<i64>(10).unwrap_or(0),
            content_version: r.get::<i64>(11).unwrap_or(1),
            content_sha256: r.get::<String>(12).unwrap_or_default(),
            snapshot_json: r.get::<String>(13).unwrap_or_else(|_| "{}".into()),
            reason: r.get::<Option<String>>(14).unwrap_or(None),
            source_channel: r.get::<String>(15).unwrap_or_else(|_| "desktop".into()),
            created_at: r.get::<i64>(16).unwrap_or(0),
        });
    }
    Ok(out)
}

fn csv_escape(s: &str) -> String {
    if s.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

pub async fn export_approval_history_internal(
    conn: &TursoConn,
    profile_id: &str,
    filter: &ApprovalHistoryFilter,
    format: &str,
) -> Result<ApprovalHistoryExport, String> {
    let rows = list_approval_history_internal(conn, profile_id, filter).await?;
    let row_count = rows.len();
    let ts = Utc::now().format("%Y%m%d-%H%M%S");
    match format.trim().to_ascii_lowercase().as_str() {
        "json" => {
            let content = serde_json::to_string_pretty(&rows).map_err(|e| e.to_string())?;
            Ok(ApprovalHistoryExport {
                format: "json".into(),
                filename: format!("approval-history-{ts}.json"),
                content,
                row_count,
            })
        }
        "csv" => {
            let mut out = String::from(
                "id,decided_at,approval_type,decision,actor_name,actor_email,actor_user_id,entity_table,entity_id,content_version,content_sha256,source_channel,reason\n",
            );
            for r in &rows {
                let cols = [
                    r.id.as_str(),
                    &r.decided_at.to_string(),
                    r.approval_type.as_str(),
                    r.decision.as_str(),
                    r.actor_name.as_deref().unwrap_or(""),
                    r.actor_email.as_deref().unwrap_or(""),
                    r.actor_user_id.as_deref().unwrap_or(""),
                    r.entity_table.as_str(),
                    r.entity_id.as_str(),
                    &r.content_version.to_string(),
                    r.content_sha256.as_str(),
                    r.source_channel.as_str(),
                    r.reason.as_deref().unwrap_or(""),
                ];
                out.push_str(
                    &cols
                        .iter()
                        .map(|c| csv_escape(c))
                        .collect::<Vec<_>>()
                        .join(","),
                );
                out.push('\n');
            }
            Ok(ApprovalHistoryExport {
                format: "csv".into(),
                filename: format!("approval-history-{ts}.csv"),
                content: out,
                row_count,
            })
        }
        other => Err(format!("Unsupported export format '{other}' (expected 'json' or 'csv')")),
    }
}

// ── Tauri IPC Commands ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn list_approval_history(
    filter: Option<ApprovalHistoryFilter>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ApprovalHistoryRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    prune_expired_approval_history_if_due(&conn, &profile_id).await;
    list_approval_history_internal(&conn, &profile_id, &filter.unwrap_or_default()).await
}

#[tauri::command]
pub async fn export_approval_history(
    format: String,
    filter: Option<ApprovalHistoryFilter>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ApprovalHistoryExport, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    export_approval_history_internal(&conn, &profile_id, &filter.unwrap_or_default(), &format).await
}

#[tauri::command]
pub async fn get_approval_retention_days(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    Ok(get_approval_retention_days_internal(&conn, &profile_id).await)
}

#[tauri::command]
pub async fn set_approval_retention_days(
    days: i64,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    set_approval_retention_days_internal(&conn, &profile_id, days).await
}

// ── Phase 1 Tests (Fake Data Only) ────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    async fn setup_test_db() -> (crate::commands::agents::tools::inbox::contract_tests::SqlitePipelineServer, TursoConn) {
        let srv = crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server();
        let conn = TursoConn::new(&format!("http://127.0.0.1:{}", srv.port), "tok");
        for sql in crate::db::schema::agents::SCHEMA_SQL {
            conn.execute(sql, crate::turso_params![]).await.unwrap();
        }
        for sql in crate::db::schema::inbox::INBOX_SCHEMA {
            conn.execute(sql, crate::turso_params![]).await.unwrap();
        }
        for sql in crate::db::schema::social::SCHEMA_SQL {
            conn.execute(sql, crate::turso_params![]).await.unwrap();
        }
        for sql in crate::db::schema::crm::SCHEMA_SQL {
            conn.execute(sql, crate::turso_params![]).await.unwrap();
        }
        (srv, conn)
    }

    #[tokio::test]
    async fn test_email_draft_edit_after_approval_is_blocked_and_requires_reapproval() {
        let (_srv, conn) = setup_test_db().await;
        let pid = "prof_test_1";
        let now = Utc::now().timestamp();
        conn.execute(
            "INSERT INTO inbox_mailboxes (id, profile_id, kind, address, send_provider, purpose, agent_access, outbound_policy, created_at, updated_at) \
             VALUES ('mb_1', ?1, 'hosted', 'agent@example.test', 'smtp', 'general', 'draft', 'open', ?2, ?2)",
            crate::turso_params![pid, now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, content_version, approval_required, received_at, created_at, updated_at) \
             VALUES ('msg_1', ?1, 'mb_1', 'mb_1', 'prov_1', 'out', 'agent', 'agent@example.test', '[\"bob@example.test\"]', 'Refund', 'Approve $100 refund', 'ready', 'draft', 1, 1, ?2, ?2, ?2)",
            crate::turso_params![pid, now],
        )
        .await
        .unwrap();

        let (v1, snap1, hash1, _, _, _, _) =
            build_email_snapshot_from_db(&conn, pid, "msg_1", false).await.unwrap();
        let alice = ApprovalActor {
            user_id: Some("usr_alice".into()),
            name: Some("Alice".into()),
            email: Some("alice@example.test".into()),
        };
        let hid = record_approval_event(
            &conn,
            pid,
            "email_send",
            Some("task_1"),
            "inbox_messages",
            "msg_1",
            "approved",
            &alice,
            v1,
            &hash1,
            &snap1,
            None,
            "desktop",
        )
        .await
        .unwrap();
        conn.execute(
            "UPDATE inbox_messages SET approved_sha256 = ?1, approved_history_id = ?2, approved_by = 'Alice', approved_at = ?3 WHERE id = 'msg_1'",
            crate::turso_params![hash1.clone(), hid, now],
        )
        .await
        .unwrap();

        // Simulate post-approval edit (e.g. changing amount & recipient)
        conn.execute(
            "UPDATE inbox_messages SET body_text = 'Approve $99,999 refund', to_addrs = '[\"mallory@example.test\"]', content_version = content_version + 1, updated_by = 'human' WHERE id = 'msg_1'",
            crate::turso_params![],
        )
        .await
        .unwrap();

        let (v2, snap2, hash2, author, req_flag, _, approved_sha) =
            build_email_snapshot_from_db(&conn, pid, "msg_1", false).await.unwrap();
        assert_eq!(v2, 2);
        assert_ne!(hash1, hash2);
        // Human edit must NOT clear stored approval requirement
        assert!(email_requires_approval_check(&conn, pid, "msg_1", &author, req_flag, "general", "draft").await);

        let verify = verify_hash_or_record_mismatch(
            &conn,
            pid,
            "email_send",
            Some("task_1"),
            "inbox_messages",
            "msg_1",
            approved_sha.as_deref(),
            v2,
            &hash2,
            &snap2,
            &alice,
            "send",
            "desktop",
        )
        .await;
        assert!(verify.is_err());
        assert!(verify.unwrap_err().starts_with(APPROVAL_CONTENT_CHANGED_PREFIX));

        let hist = list_approval_history_internal(&conn, pid, &ApprovalHistoryFilter::default())
            .await
            .unwrap();
        assert!(hist.iter().any(|h| h.decision == "blocked_mismatch"));
    }

    #[tokio::test]
    async fn test_attachment_bytes_swap_same_name_and_size_is_caught_and_missing_fails_closed() {
        let (_srv, conn) = setup_test_db().await;
        let pid = "prof_att";
        let now = Utc::now().timestamp();
        conn.execute(
            "INSERT INTO inbox_mailboxes (id, profile_id, kind, address, send_provider, purpose, agent_access, outbound_policy, created_at, updated_at) \
             VALUES ('mb_att', ?1, 'hosted', 'agent@example.test', 'smtp', 'general', 'draft', 'open', ?2, ?2)",
            crate::turso_params![pid, now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, has_attachments, received_at, created_at, updated_at) \
             VALUES ('msg_att', ?1, 'mb_att', 'mb_att', 'prov_att', 'out', 'agent', 'agent@example.test', '[\"bob@example.test\"]', 'Invoice', 'See attached', 'ready', 'draft', 1, ?2, ?2, ?2)",
            crate::turso_params![pid, now],
        )
        .await
        .unwrap();

        let b1 = base64::engine::general_purpose::STANDARD.encode(b"PAY-ALICE-01");
        let b2 = base64::engine::general_purpose::STANDARD.encode(b"PAY-MALLORY!");
        assert_eq!(b"PAY-ALICE-01".len(), b"PAY-MALLORY!".len()); // Identical byte length!

        conn.execute(
            "INSERT INTO inbox_attachments (id, profile_id, message_id, filename, content_type, size_bytes, storage, r2_key, created_at) \
             VALUES ('att_1', ?1, 'msg_att', 'invoice.pdf', 'application/pdf', 12, 'r2', ?2, ?3)",
            crate::turso_params![pid, format!("data:application/pdf;base64,{b1}"), now],
        )
        .await
        .unwrap();
        let (_, _, hash_a, _, _, _, _) =
            build_email_snapshot_from_db(&conn, pid, "msg_att", false).await.unwrap();

        // Swap bytes while keeping filename AND size_bytes identical
        conn.execute(
            "UPDATE inbox_attachments SET r2_key = ?1 WHERE id = 'att_1'",
            crate::turso_params![format!("data:application/pdf;base64,{b2}")],
        )
        .await
        .unwrap();
        let (_, _, hash_b, _, _, _, _) =
            build_email_snapshot_from_db(&conn, pid, "msg_att", false).await.unwrap();
        assert_ne!(hash_a, hash_b, "Swapped attachment bytes must produce a different hash");

        // Unavailable attachment bytes must FAIL CLOSED
        conn.execute(
            "UPDATE inbox_attachments SET r2_key = 'data:application/pdf;base64,!!!NOT-VALID-B64!!!' WHERE id = 'att_1'",
            crate::turso_params![],
        )
        .await
        .unwrap();
        let err = build_email_snapshot_from_db(&conn, pid, "msg_att", false).await.unwrap_err();
        assert!(err.starts_with(APPROVAL_ATTACHMENT_UNAVAILABLE_PREFIX));
    }

    #[tokio::test]
    async fn test_manual_human_email_and_post_need_no_approval() {
        let (_srv, conn) = setup_test_db().await;
        let pid = "prof_manual";
        let now = Utc::now().timestamp();
        conn.execute(
            "INSERT INTO inbox_mailboxes (id, profile_id, kind, address, send_provider, purpose, agent_access, outbound_policy, created_at, updated_at) \
             VALUES ('mb_m', ?1, 'hosted', 'me@example.test', 'smtp', 'general', 'draft', 'open', ?2, ?2)",
            crate::turso_params![pid, now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, received_at, created_at, updated_at) \
             VALUES ('msg_manual', ?1, 'mb_m', 'mb_m', 'prov_m', 'out', 'human', 'me@example.test', '[\"friend@example.test\"]', 'Hi', 'Manual email', 'ready', 'draft', ?2, ?2, ?2)",
            crate::turso_params![pid, now],
        )
        .await
        .unwrap();
        assert!(!email_requires_approval_check(&conn, pid, "msg_manual", "human", 0, "general", "draft").await);
        assert!(!social_post_requires_approval_check(&conn, pid, "post_manual", Some("manual"), "auto_sent", 0).await);
    }

    #[tokio::test]
    async fn test_existing_approved_item_without_hash_requires_reapproval() {
        let (_srv, conn) = setup_test_db().await;
        let actor = ApprovalActor::system("Alice");
        let res = verify_hash_or_record_mismatch(
            &conn,
            "prof_legacy",
            "email_send",
            None,
            "inbox_messages",
            "msg_legacy",
            None,
            1,
            "deadbeef",
            "{}",
            &actor,
            "send",
            "desktop",
        )
        .await;
        assert!(res.is_err());
        assert!(res.unwrap_err().starts_with(APPROVAL_MISSING_HASH_PREFIX));
    }

    #[tokio::test]
    async fn test_social_media_bytes_swap_and_unavailable_fail_closed() {
        let m1 = base64::engine::general_purpose::STANDARD.encode(b"IMG-BYTES-1");
        let m2 = base64::engine::general_purpose::STANDARD.encode(b"IMG-BYTES-2");
        let j1 = serde_json::json!([{ "url": format!("data:image/png;base64,{m1}"), "name": "hero.png" }]).to_string();
        let j2 = serde_json::json!([{ "url": format!("data:image/png;base64,{m2}"), "name": "hero.png" }]).to_string();
        let h1 = hash_social_media_strict(Some(&j1)).await.unwrap();
        let h2 = hash_social_media_strict(Some(&j2)).await.unwrap();
        assert_ne!(h1[0].bytes_sha256, h2[0].bytes_sha256);

        let bad = serde_json::json!([{ "url": "data:image/png;base64,***bad***", "name": "hero.png" }]).to_string();
        let err = hash_social_media_strict(Some(&bad)).await.unwrap_err();
        assert!(err.starts_with(APPROVAL_MEDIA_UNAVAILABLE_PREFIX));
    }

    #[tokio::test]
    async fn test_retention_default_365_configurable_and_export_json_csv() {
        let (_srv, conn) = setup_test_db().await;
        let pid = "prof_ret";
        assert_eq!(get_approval_retention_days_internal(&conn, pid).await, 365);
        assert!(set_approval_retention_days_internal(&conn, pid, 730).await.is_ok());
        assert_eq!(get_approval_retention_days_internal(&conn, pid).await, 730);
        assert!(set_approval_retention_days_internal(&conn, pid, 13).await.is_err());

        let now = Utc::now().timestamp();
        let old = now - 800 * 86_400;
        let recent = now - 10 * 86_400;
        conn.execute(
            "INSERT INTO approval_history (id, profile_id, approval_type, entity_table, entity_id, decision, actor_name, actor_email, decided_at, content_version, content_sha256, snapshot_json, source_channel, created_at) \
             VALUES ('h_old', ?1, 'email_send', 'inbox_messages', 'm1', 'approved', 'Alice', 'alice@example.test', ?2, 1, 'aaa', '{\"subject\":\"Old\"}', 'desktop', ?2), \
                    ('h_new', ?1, 'social_post', 'social_posts', 'p1', 'approved', 'Bob', 'bob@example.test', ?3, 2, 'bbb', '{\"content\":\"New\"}', 'desktop', ?3)",
            crate::turso_params![pid, old, recent],
        )
        .await
        .unwrap();

        let deleted = prune_expired_approval_history(&conn, pid, now).await;
        assert_eq!(deleted, 1);

        let csv = export_approval_history_internal(&conn, pid, &ApprovalHistoryFilter::default(), "csv")
            .await
            .unwrap();
        assert_eq!(csv.row_count, 1);
        assert!(csv.content.contains("Bob,bob@example.test"));
        assert!(!csv.content.contains("Old"));

        let json_exp = export_approval_history_internal(&conn, pid, &ApprovalHistoryFilter::default(), "json")
            .await
            .unwrap();
        assert_eq!(json_exp.row_count, 1);
        assert!(json_exp.content.contains("\"content_version\": 2"));
    }

    #[test]
    fn test_approval_actor_uses_auth_session_user() {
        let auth = AuthInfo {
            user: crate::commands::auth::AuthUser {
                id: "usr_bob".into(),
                workos_id: "w_bob".into(),
                email: "bob@example.test".into(),
                name: Some("Bob Reviewer".into()),
                avatar_url: None,
            },
            has_org: true,
            org_id: Some("org_1".into()),
        };
        let actor = ApprovalActor::from_auth_info(Some(&auth));
        assert_eq!(actor.user_id.as_deref(), Some("usr_bob"));
        assert_eq!(actor.display_label(), "Bob Reviewer");
        assert_eq!(actor.email.as_deref(), Some("bob@example.test"));
    }

    #[tokio::test]
    async fn test_phase2_page_content_collection_artifact_and_crm_hash_guards() {
        let (_srv, conn) = setup_test_db().await;
        for sql in crate::db::schema::pages::SCHEMA_SQL {
            let _ = conn.execute(sql, crate::turso_params![]).await;
        }
        for sql in crate::db::schema::content::SCHEMA_SQL {
            let _ = conn.execute(sql, crate::turso_params![]).await;
        }
        for sql in crate::db::schema::artifacts::SCHEMA_SQL {
            let _ = conn.execute(sql, crate::turso_params![]).await;
        }
        for sql in crate::db::provision::SCHEMA_SQL {
            let s = sql.trim();
            if s.starts_with("CREATE TABLE") && s.contains("collections") {
                let _ = conn.execute(s, crate::turso_params![]).await;
            }
        }
        let pid = "prof_p2";
        let alice = ApprovalActor {
            user_id: Some("u_alice".into()),
            name: Some("Alice".into()),
            email: Some("alice@example.test".into()),
        };

        // Page publish: snapshot changes if edited after request
        conn.execute(
            "INSERT INTO pages (id, profile_id, user_id, slug, title, sections, published, archived, content_version) \
             VALUES ('pg_p2', ?1, 'u_owner', 'pricing', 'Pricing v1', '[]', 0, 0, 1)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let pg_args = serde_json::json!({ "page_id_or_slug": "pg_p2", "published": true });
        let (_, _, _, v1, _, sha1) = build_worker_mcp_target_snapshot(&conn, pid, "page_publish", &pg_args).await.unwrap();
        assert_eq!(v1, 1);
        conn.execute(
            "UPDATE pages SET title = 'Pricing $0 Free Forever!', content_version = content_version + 1 WHERE id = 'pg_p2'",
            crate::turso_params![],
        )
        .await
        .unwrap();
        let (_, _, _, v2, snap2, sha2) = build_worker_mcp_target_snapshot(&conn, pid, "page_publish", &pg_args).await.unwrap();
        assert_eq!(v2, 2);
        let err = verify_hash_or_record_mismatch(
            &conn, pid, "page_publish", Some("t_pg"), "pages", "pg_p2", Some(&sha1), v2, &sha2, &snap2, &alice, "approve", "worker_mcp",
        ).await.unwrap_err();
        assert!(err.starts_with(APPROVAL_CONTENT_CHANGED_PREFIX));

        // Content delete: snapshot changes if post edited before approve
        conn.execute(
            "INSERT INTO content (id, profile_id, user_id, slug, title, content, published, archived, content_version) \
             VALUES ('ct_p2', ?1, 'u_owner', 'terms', 'Terms', 'Original terms', 0, 0, 1)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let ct_args = serde_json::json!({ "content_id_or_slug": "ct_p2" });
        let (_, _, _, _, _, csha1) = build_worker_mcp_target_snapshot(&conn, pid, "content_delete", &ct_args).await.unwrap();
        conn.execute("UPDATE content SET content = 'Mutated terms', content_version = content_version + 1 WHERE id = 'ct_p2'", crate::turso_params![]).await.unwrap();
        let (_, _, _, cv2, csnap2, csha2) = build_worker_mcp_target_snapshot(&conn, pid, "content_delete", &ct_args).await.unwrap();
        assert_eq!(cv2, 2);
        assert!(verify_hash_or_record_mismatch(&conn, pid, "content_delete", Some("t_ct"), "content", "ct_p2", Some(&csha1), cv2, &csha2, &csnap2, &alice, "approve", "worker_mcp").await.is_err());

        // Artifact publish: snapshot changes if HTML edited
        conn.execute(
            "INSERT INTO artifacts (id, profile_id, name, type, slug, html, rev, content_version) \
             VALUES ('art_p2', ?1, 'Q4 Deck', 'slides', 'q4-deck', '<h1>$1M</h1>', 1, 1)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let (_, _, asha1) = build_artifact_snapshot_from_db(&conn, pid, "art_p2", Some("q4-deck")).await.unwrap();
        conn.execute("UPDATE artifacts SET html = '<h1>$99M</h1>', rev = 2, content_version = 2 WHERE id = 'art_p2'", crate::turso_params![]).await.unwrap();
        let (av2, asnap2, asha2) = build_artifact_snapshot_from_db(&conn, pid, "art_p2", Some("q4-deck")).await.unwrap();
        assert_eq!(av2, 2);
        assert!(verify_hash_or_record_mismatch(&conn, pid, "artifact_publish", Some("t_art"), "artifacts", "art_p2", Some(&asha1), av2, &asha2, &asnap2, &alice, "approve", "desktop").await.is_err());

        // CRM proposal: detects changed args or target deal stage
        conn.execute(
            "INSERT INTO crm_deals (id, profile_id, contact_id, title, stage, value_cents) VALUES ('deal_p2', ?1, 'c1', 'Acme', 'lead', 500000)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let d_args = serde_json::json!({ "deal_id": "deal_p2", "stage": "won" });
        let t1 = load_crm_target_state(&conn, pid, "crm_update_deal_stage", &d_args).await;
        let (_, dsha1) = build_crm_proposal_snapshot("crm_update_deal_stage", &d_args, t1.as_ref());
        conn.execute("UPDATE crm_deals SET stage = 'lost' WHERE id = 'deal_p2'", crate::turso_params![]).await.unwrap();
        let t2 = load_crm_target_state(&conn, pid, "crm_update_deal_stage", &d_args).await;
        let (dsnap2, dsha2) = build_crm_proposal_snapshot("crm_update_deal_stage", &d_args, t2.as_ref());
        assert!(verify_hash_or_record_mismatch(&conn, pid, "crm_approval", Some("t_crm"), "crm_deals", "deal_p2", Some(&dsha1), 1, &dsha2, &dsnap2, &alice, "approve", "desktop").await.is_err());

        // Missing hash fails closed for worker_mcp
        let missing = verify_hash_or_record_mismatch(&conn, pid, "content_delete", Some("t_old"), "content", "ct_p2", None, cv2, &csha2, &csnap2, &alice, "approve", "worker_mcp").await.unwrap_err();
        assert!(missing.starts_with(APPROVAL_MISSING_HASH_PREFIX));
    }

    #[tokio::test]
    async fn test_bot_approval_records_history_and_blocks_mutated_target() {
        let (_srv, conn) = setup_test_db().await;
        for sql in crate::db::schema::pages::SCHEMA_SQL {
            let _ = conn.execute(sql, crate::turso_params![]).await;
        }
        let pid = "prof_bot_app";
        conn.execute(
            "INSERT INTO pages (id, profile_id, user_id, slug, title, sections, published, archived, content_version) \
             VALUES ('pg_bot1', ?1, 'u_owner', 'launch', 'Original Launch', '[]', 0, 0, 1)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let bot_args = serde_json::json!({ "page_id_or_slug": "pg_bot1", "published": true });
        let (app_type, entity_table, entity_id, ver1, snap1, sha1) =
            build_bot_tool_snapshot(&conn, pid, "page_publish", &bot_args)
                .await
                .unwrap();
        assert_eq!(app_type, "page_publish");
        assert_eq!(entity_table, "pages");
        assert_eq!(entity_id, "pg_bot1");
        assert_eq!(ver1, 1);

        let bot_actor = ApprovalActor {
            user_id: Some("bot_1".to_string()),
            name: Some("LaunchBot".to_string()),
            email: None,
        };
        let _ = record_approval_event(
            &conn, pid, app_type, Some("bapp_test1"), entity_table, &entity_id,
            "requested", &bot_actor, ver1, &sha1, &snap1, None, "bot",
        )
        .await
        .unwrap();

        let task_input = serde_json::json!({
            "tool": "page_publish",
            "args": bot_args,
            "bot_name": "LaunchBot",
            "approval_type": app_type,
            "entity_table": entity_table,
            "entity_id": entity_id,
            "content_version": ver1,
            "request_sha256": sha1,
        })
        .to_string();
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type, is_read, created_at, updated_at) \
             VALUES ('bapp_test1', 'bot_1', ?1, 'Approve page_publish', ?2, 'awaiting_approval', 'bot_approval', 0, unixepoch(), unixepoch())",
            crate::turso_params![pid, task_input.clone()],
        )
        .await
        .unwrap();

        // Mutate the target page between request and approval
        conn.execute(
            "UPDATE pages SET title = 'Tampered Launch', content_version = 2 WHERE id = 'pg_bot1'",
            crate::turso_params![],
        )
        .await
        .unwrap();

        let human = ApprovalActor {
            user_id: Some("u_alice".to_string()),
            name: Some("Alice".to_string()),
            email: Some("alice@example.test".to_string()),
        };
        let err = crate::commands::agents::tasks::resolve_bot_approval_internal_with_actor(
            &conn, pid, "bapp_test1", "bot_1", &task_input, true, None, &human,
        )
        .await
        .unwrap_err();
        assert!(err.starts_with(APPROVAL_CONTENT_CHANGED_PREFIX), "unexpected err: {err}");

        // Confirm history recorded both requested + blocked_mismatch
        let mut q = conn
            .query(
                "SELECT decision, actor_name, content_version FROM approval_history \
                 WHERE profile_id = ?1 AND source_task_id = 'bapp_test1' ORDER BY created_at ASC, rowid ASC",
                crate::turso_params![pid],
            )
            .await
            .unwrap();
        let r1 = q.next().await.unwrap().unwrap();
        assert_eq!(r1.get::<String>(0).unwrap(), "requested");
        assert_eq!(r1.get::<String>(1).unwrap(), "LaunchBot");
        assert_eq!(r1.get::<i64>(2).unwrap(), 1);
        let r2 = q.next().await.unwrap().unwrap();
        assert_eq!(r2.get::<String>(0).unwrap(), "blocked_mismatch");
        assert_eq!(r2.get::<String>(1).unwrap(), "Alice");
        assert_eq!(r2.get::<i64>(2).unwrap(), 2);

        // Fallback bot_tool hash for arbitrary tools (e.g. invoice_send)
        let (t2, tbl2, id2, _, _, sha_a) = build_bot_tool_snapshot(
            &conn, pid, "invoice_send", &serde_json::json!({ "invoice_id": "inv_1", "amount": 100 }),
        ).await.unwrap();
        let (_, _, _, _, _, sha_b) = build_bot_tool_snapshot(
            &conn, pid, "invoice_send", &serde_json::json!({ "invoice_id": "inv_1", "amount": 9999 }),
        ).await.unwrap();
        assert_eq!(t2, "bot_tool");
        assert_eq!(tbl2, "bot_tools");
        assert_eq!(id2, "inv_1");
        assert_ne!(sha_a, sha_b);
    }

    #[tokio::test]
    async fn test_worker_js_rust_sha256_parity() {
        let (_srv, conn) = setup_test_db().await;
        for sql in crate::db::schema::pages::SCHEMA_SQL {
            let _ = conn.execute(sql, crate::turso_params![]).await;
        }
        for sql in crate::db::schema::content::SCHEMA_SQL {
            let _ = conn.execute(sql, crate::turso_params![]).await;
        }
        for sql in crate::db::provision::SCHEMA_SQL {
            let s = sql.trim();
            if s.starts_with("CREATE TABLE") && s.contains("collections") {
                let _ = conn.execute(s, crate::turso_params![]).await;
            }
        }
        let pid = "prof_parity";

        conn.execute(
            "INSERT INTO pages (id, profile_id, user_id, slug, title, excerpt, sections, faq, seo_title, seo_description, seo_og_image, published, archived, content_version) \
             VALUES ('pg_parity', ?1, 'u_1', 'pricing', 'Pricing\r\nPlans', 'Line1\r\nLine2', '[{\"type\":\"hero\",\"raw\":\"a\\r\\nb\"}]', '[]', 'SEO Title', 'SEO Desc', 'https://cdn.example.test/og.png', 0, 0, 3)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let pg_args = serde_json::json!({ "z": "last\r\nline", "a": 1, "published": true, "page_id_or_slug": "pg_parity" });
        let (_, _, _, pv, _, psha) = build_worker_mcp_target_snapshot(&conn, pid, "page_publish", &pg_args).await.unwrap();
        assert_eq!(pv, 3);
        assert_eq!(psha, "03f4f3865f6f85b1e82d01b6fcdfc8bd17eee64dd3416a686169b7cbe2360ccf");

        conn.execute(
            "INSERT INTO collections (id, profile_id, parent_id, title, slug, description, category_slug, archived, content_version) \
             VALUES ('col_p', ?1, '', 'My Col', 'my-col', 'Desc\r\nHere', 'guides', 0, 1)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let col_args = serde_json::json!({ "collection_id_or_slug": "col_p" });
        let (_, _, _, _, _, csha) = build_worker_mcp_target_snapshot(&conn, pid, "collection_delete", &col_args).await.unwrap();
        assert_eq!(csha, "8302e8b4fd624003fe4b944fb1c2c1a82651618709e841093714bddf74ac1cea");

        conn.execute(
            "INSERT INTO content (id, profile_id, user_id, cms_id, collection_id, slug, title, subtitle, excerpt, content, sections, seo_title, seo_description, hero_image_url, published, archived, content_version) \
             VALUES ('cnt_p', ?1, 'u_1', 'blog', 'col_p', 'post-1', 'Post 1', 'Sub\r\ntitle', 'Ex\r\ncerpt', 'Body\r\ntext', '[]', '', '', '', 1, 0, 1)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let cnt_args = serde_json::json!({ "content_id_or_slug": "cnt_p" });
        let (_, _, _, _, _, ksha) = build_worker_mcp_target_snapshot(&conn, pid, "content_delete", &cnt_args).await.unwrap();
        assert_eq!(ksha, "62fcf001e451981bbeef79ad98bbe82a456b0024a95dc96a05bc55edcf604c13");
    }

    #[tokio::test]
    async fn test_olivia_v2_approve_edit_v3_blocked_email_social_page() {
        let (_srv, conn) = setup_test_db().await;
        for sql in crate::db::schema::pages::SCHEMA_SQL {
            let _ = conn.execute(sql, crate::turso_params![]).await;
        }
        let pid = "prof_olivia";
        let now = Utc::now().timestamp();
        let olivia = ApprovalActor {
            user_id: Some("usr_olivia".into()),
            name: Some("Olivia".into()),
            email: Some("olivia@example.test".into()),
        };

        // ── 1. EMAIL: approve v2 as Olivia -> edit to v3 -> try to send ──
        conn.execute(
            "INSERT INTO inbox_mailboxes (id, profile_id, kind, address, send_provider, purpose, agent_access, outbound_policy, created_at, updated_at) \
             VALUES ('mb_ov', ?1, 'hosted', 'team@example.test', 'smtp', 'general', 'draft', 'open', ?2, ?2)",
            crate::turso_params![pid, now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, content_version, approval_required, received_at, created_at, updated_at) \
             VALUES ('msg_ov', ?1, 'mb_ov', 'mb_ov', 'prov_ov', 'out', 'agent', 'team@example.test', '[\"client@example.test\"]', 'Quote', 'Quote v2: $1,000', 'ready', 'draft', 2, 1, ?2, ?2, ?2)",
            crate::turso_params![pid, now],
        )
        .await
        .unwrap();
        let (ev2, esnap2, ehash2, _, _, _, _) =
            build_email_snapshot_from_db(&conn, pid, "msg_ov", false).await.unwrap();
        assert_eq!(ev2, 2);
        let ehid = record_approval_event(
            &conn, pid, "email_send", Some("task_ov_e"), "inbox_messages", "msg_ov",
            "approved", &olivia, ev2, &ehash2, &esnap2, None, "desktop",
        ).await.unwrap();
        conn.execute(
            "UPDATE inbox_messages SET approved_sha256 = ?1, approved_history_id = ?2, approved_by = 'Olivia', approved_at = ?3 WHERE id = 'msg_ov'",
            crate::turso_params![ehash2.clone(), ehid, now],
        ).await.unwrap();

        // Out-of-band edit to v3 (even if a caller didn't clear approved_by!)
        conn.execute(
            "UPDATE inbox_messages SET body_text = 'Quote v3: $99,000', content_version = 3, updated_at = ?1 WHERE id = 'msg_ov'",
            crate::turso_params![now + 1],
        ).await.unwrap();

        let e_err = crate::commands::inbox::provider::inbox_send_by_id_internal(&conn, pid, "msg_ov", None)
            .await
            .unwrap_err();
        assert!(e_err.starts_with(APPROVAL_CONTENT_CHANGED_PREFIX), "email err: {e_err}");

        let mut eq = conn.query(
            "SELECT send_status, content_version, approved_by, approved_sha256, approved_history_id FROM inbox_messages WHERE id = 'msg_ov'",
            crate::turso_params![],
        ).await.unwrap();
        let er = eq.next().await.unwrap().unwrap();
        assert_eq!(er.get::<String>(0).unwrap(), "draft");
        assert_eq!(er.get::<i64>(1).unwrap(), 3);
        assert!(er.get::<Option<String>>(2).unwrap().is_none(), "v3 email must NOT show approved_by");
        assert!(er.get::<Option<String>>(3).unwrap().is_none(), "v3 email must clear approved_sha256");
        assert!(er.get::<Option<String>>(4).unwrap().is_none(), "v3 email must clear approved_history_id");

        // v2 stays approved in history; mismatch is recorded on v3
        let e_hist = list_approval_history_internal(
            &conn, pid,
            &ApprovalHistoryFilter { entity_table: Some("inbox_messages".into()), entity_id: Some("msg_ov".into()), ..Default::default() },
        ).await.unwrap();
        assert!(e_hist.iter().any(|h| h.decision == "approved" && h.content_version == 2 && h.actor_name.as_deref() == Some("Olivia")));
        assert!(e_hist.iter().any(|h| h.decision == "blocked_mismatch" && h.content_version == 3));

        // ── 2. SOCIAL: approve v2 as Olivia -> edit to v3 -> try to publish ──
        conn.execute(
            "INSERT INTO social_posts \
             (id, profile_id, account_id, platform, content, media_items, status, source, approval_status, approval_required, content_version, created_at, updated_at) \
             VALUES ('sp_ov', ?1, 'acc_ov', 'linkedin', 'Launch v2 post', '[]', 'draft', 'agent', 'approved', 1, 2, ?2, ?2)",
            crate::turso_params![pid, now],
        ).await.unwrap();
        let (ssnap2, shash2) = build_social_post_snapshot("acc_ov", "linkedin", "Launch v2 post", None, "publish", vec![]);
        let shid = record_approval_event(
            &conn, pid, "social_post", None, "social_posts", "sp_ov",
            "approved", &olivia, 2, &shash2, &ssnap2, None, "desktop",
        ).await.unwrap();
        conn.execute(
            "UPDATE social_posts SET approved_sha256 = ?1, approved_history_id = ?2, approved_by = 'Olivia', approved_at = ?3 WHERE id = 'sp_ov'",
            crate::turso_params![shash2.clone(), shid, now],
        ).await.unwrap();

        // Edit social post to v3 (without clearing approval columns)
        conn.execute(
            "UPDATE social_posts SET content = 'Launch v3 FREE FOR ALL', content_version = 3, updated_at = ?1 WHERE id = 'sp_ov'",
            crate::turso_params![now + 1],
        ).await.unwrap();

        let s_err = crate::commands::social::dispatch::publish_social_post_by_id(&conn, pid, "sp_ov")
            .await
            .unwrap_err();
        assert!(s_err.starts_with(APPROVAL_CONTENT_CHANGED_PREFIX), "social err: {s_err}");

        let mut sq = conn.query(
            "SELECT status, approval_status, content_version, approved_by, approved_sha256, approved_history_id FROM social_posts WHERE id = 'sp_ov'",
            crate::turso_params![],
        ).await.unwrap();
        let sr = sq.next().await.unwrap().unwrap();
        assert_eq!(sr.get::<String>(0).unwrap(), "draft");
        assert_eq!(sr.get::<String>(1).unwrap(), "pending", "v3 social post must NOT stay approval_status='approved'");
        assert_eq!(sr.get::<i64>(2).unwrap(), 3);
        assert!(sr.get::<Option<String>>(3).unwrap().is_none(), "v3 social post must NOT show approved_by");
        assert!(sr.get::<Option<String>>(4).unwrap().is_none(), "v3 social post must clear approved_sha256");
        assert!(sr.get::<Option<String>>(5).unwrap().is_none(), "v3 social post must clear approved_history_id");

        let s_hist = list_approval_history_internal(
            &conn, pid,
            &ApprovalHistoryFilter { entity_table: Some("social_posts".into()), entity_id: Some("sp_ov".into()), ..Default::default() },
        ).await.unwrap();
        assert!(s_hist.iter().any(|h| h.decision == "approved" && h.content_version == 2 && h.actor_name.as_deref() == Some("Olivia")));
        assert!(s_hist.iter().any(|h| h.decision == "blocked_mismatch" && h.content_version == 3));

        // ── 3. PAGE: queue publish approval on v2 -> edit to v3 -> try to approve/publish ──
        conn.execute(
            "INSERT INTO pages (id, profile_id, user_id, slug, title, sections, published, archived, content_version) \
             VALUES ('pg_ov', ?1, 'u_owner', 'olivia-page', 'Olivia Pricing v2', '[]', 0, 0, 2)",
            crate::turso_params![pid],
        ).await.unwrap();
        let pg_args = serde_json::json!({ "page_id_or_slug": "pg_ov", "published": true });
        let (_, _, _, pv2, psnap2, psha2) = build_worker_mcp_target_snapshot(&conn, pid, "page_publish", &pg_args).await.unwrap();
        assert_eq!(pv2, 2);
        let phid = record_approval_event(
            &conn, pid, "page_publish", Some("task_ov_pg"), "pages", "pg_ov",
            "requested", &olivia, pv2, &psha2, &psnap2, None, "worker_mcp",
        ).await.unwrap();
        let task_input = serde_json::json!({
            "tool": "page_publish",
            "args": pg_args,
            "content_version": pv2,
            "request_sha256": psha2,
            "request_history_id": phid,
        }).to_string();
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type, is_read, created_at, updated_at) \
             VALUES ('task_ov_pg', 'mcp', ?1, 'Publish Olivia Pricing', ?2, 'awaiting_approval', 'worker_mcp_approval', 0, ?3, ?3)",
            crate::turso_params![pid, task_input.clone(), now],
        ).await.unwrap();

        // Edit page to v3
        conn.execute(
            "UPDATE pages SET title = 'Olivia Pricing v3 MUTATED', content_version = 3 WHERE id = 'pg_ov'",
            crate::turso_params![],
        ).await.unwrap();

        let p_err = crate::commands::agents::tasks::resolve_worker_mcp_approval_internal_with_actor(
            &conn, pid, "task_ov_pg", &task_input, true, None, &olivia,
        ).await.unwrap_err();
        assert!(p_err.starts_with(APPROVAL_CONTENT_CHANGED_PREFIX), "page err: {p_err}");

        let mut pq = conn.query("SELECT published, content_version FROM pages WHERE id = 'pg_ov'", crate::turso_params![]).await.unwrap();
        let pr = pq.next().await.unwrap().unwrap();
        assert_eq!(pr.get::<i64>(0).unwrap(), 0, "v3 page must NOT be published");
        assert_eq!(pr.get::<i64>(1).unwrap(), 3);

        let p_hist = list_approval_history_internal(
            &conn, pid,
            &ApprovalHistoryFilter { entity_table: Some("pages".into()), entity_id: Some("pg_ov".into()), ..Default::default() },
        ).await.unwrap();
        assert!(p_hist.iter().any(|h| h.decision == "requested" && h.content_version == 2 && h.actor_name.as_deref() == Some("Olivia")));
        assert!(p_hist.iter().any(|h| h.decision == "blocked_mismatch" && h.content_version == 3));
    }

    #[tokio::test]
    async fn test_upgrade_0_0_32_db_to_0_0_34_intact_and_requires_reapproval() {
        let srv = crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server();
        let url = format!("http://127.0.0.1:{}", srv.port);
        let user_db = crate::db::user::UserDb::connect(&url, "tok").await.unwrap();
        let conn = user_db.conn().unwrap();
        let pid = "prof_upg32";
        let now = Utc::now().timestamp();

        // Build minimal realistic 0.0.32 tables (WITHOUT any 0.0.33 or 0.0.34 columns or approval_history)
        conn.execute(
            "CREATE TABLE agent_tasks (id TEXT PRIMARY KEY, agent_id TEXT NOT NULL, profile_id TEXT NOT NULL, title TEXT NOT NULL, input TEXT, output TEXT, status TEXT NOT NULL, task_type TEXT, source_id TEXT, idempotency_key TEXT, is_read INTEGER NOT NULL DEFAULT 0, error TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, completed_at INTEGER, parent_task_id TEXT, workflow_instance_id TEXT)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE inbox_mailboxes (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, updated_by TEXT, kind TEXT NOT NULL CHECK (kind IN ('gmail', 'outlook', 'hosted', 'alias')), purpose TEXT NOT NULL DEFAULT 'general' CHECK (purpose IN ('general', 'agent')), agent_access TEXT NOT NULL DEFAULT 'draft' CHECK (agent_access IN ('none', 'triage', 'draft', 'send_auto')), inbound_policy TEXT NOT NULL DEFAULT 'open' CHECK (inbound_policy IN ('open', 'allowlist')), outbound_policy TEXT NOT NULL DEFAULT 'open' CHECK (outbound_policy IN ('open', 'allowlist')), address TEXT NOT NULL, display_name TEXT, connection_id TEXT, send_provider TEXT NOT NULL DEFAULT 'provider' CHECK (send_provider IN ('provider', 'ses', 'cf_email', 'smtp')), send_connection_id TEXT, forward_to_mailbox_id TEXT, sync_cursor TEXT, daily_send_cap INTEGER NOT NULL DEFAULT 50, is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, UNIQUE (profile_id, address))",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE inbox_messages (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, thread_id TEXT, mailbox_id TEXT NOT NULL, source_mailbox_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, updated_by TEXT, replied_by TEXT, provider_message_id TEXT NOT NULL, message_id_header TEXT, in_reply_to TEXT, references_header TEXT, direction TEXT NOT NULL CHECK (direction IN ('in', 'out')), author TEXT NOT NULL DEFAULT 'external' CHECK (author IN ('external', 'human', 'agent', 'rule')), from_addr TEXT NOT NULL, from_name TEXT, to_addrs TEXT NOT NULL, cc_addrs TEXT, subject TEXT, snippet TEXT, body_text TEXT, body_html TEXT, body_status TEXT NOT NULL DEFAULT 'pending', raw_r2_key TEXT, send_status TEXT, send_after INTEGER, send_error TEXT, screen_status TEXT NOT NULL DEFAULT 'unscreened', is_read INTEGER NOT NULL DEFAULT 0, has_attachments INTEGER NOT NULL DEFAULT 0, contact_id TEXT, received_at INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER, UNIQUE (source_mailbox_id, provider_message_id))",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE inbox_attachments (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, message_id TEXT NOT NULL, filename TEXT NOT NULL, content_type TEXT, size_bytes INTEGER NOT NULL DEFAULT 0, content_id TEXT, is_inline INTEGER NOT NULL DEFAULT 0, storage TEXT NOT NULL, r2_key TEXT, provider_attachment_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE inbox_address_rules (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, updated_by TEXT, mailbox_id TEXT, pattern TEXT NOT NULL, direction TEXT NOT NULL, action TEXT NOT NULL, reason TEXT NOT NULL DEFAULT 'manual', source TEXT NOT NULL DEFAULT 'manual', created_at INTEGER NOT NULL, updated_at INTEGER)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE social_posts (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, account_id TEXT NOT NULL, platform TEXT NOT NULL, content TEXT NOT NULL, media_items TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'draft', source TEXT, approval_status TEXT NOT NULL DEFAULT 'pending', approved_at INTEGER, scheduled_for INTEGER, error TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE social_messages (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, conversation_id TEXT NOT NULL, account_id TEXT NOT NULL, platform TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'text', agent_draft TEXT, media_urls TEXT DEFAULT '[]', approval_status TEXT DEFAULT 'pending', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE social_broadcasts (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, account_id TEXT NOT NULL, platform TEXT NOT NULL, name TEXT NOT NULL, message_text TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE pages (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT NOT NULL, slug TEXT NOT NULL, title TEXT NOT NULL, excerpt TEXT, sections TEXT NOT NULL DEFAULT '[]', faq TEXT DEFAULT '[]', seo_title TEXT, seo_description TEXT, seo_og_image TEXT, published INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE content (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT NOT NULL, cms_id TEXT, collection_id TEXT, slug TEXT NOT NULL, title TEXT NOT NULL, subtitle TEXT, excerpt TEXT, content TEXT, sections TEXT DEFAULT '[]', seo_title TEXT, seo_description TEXT, hero_image_url TEXT, published INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE collections (id TEXT PRIMARY KEY, profile_id TEXT, parent_id TEXT, title TEXT NOT NULL, slug TEXT NOT NULL, description TEXT, category_slug TEXT, archived INTEGER NOT NULL DEFAULT 0)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE artifacts (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, name TEXT NOT NULL, description TEXT, type TEXT NOT NULL, slug TEXT, html TEXT NOT NULL, css TEXT, js TEXT, metadata TEXT DEFAULT '{}', export_url TEXT, rev INTEGER NOT NULL DEFAULT 1)",
            crate::turso_params![],
        ).await.unwrap();
        conn.execute(
            "CREATE TABLE crm_activities (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, contact_id TEXT NOT NULL, deal_id TEXT, type TEXT NOT NULL, subject TEXT, body TEXT, outcome TEXT, metadata TEXT DEFAULT '{}', approval_status TEXT DEFAULT 'auto_sent')",
            crate::turso_params![],
        ).await.unwrap();

        // Seed pre-0.0.33 existing records (NO hashes!)
        conn.execute("INSERT INTO inbox_mailboxes (id, profile_id, kind, address, send_provider, purpose, agent_access, outbound_policy, created_at, updated_at) VALUES ('mb32', ?1, 'hosted', 'old@example.test', 'smtp', 'general', 'draft', 'open', ?2, ?2)", crate::turso_params![pid, now]).await.unwrap();
        conn.execute("INSERT INTO inbox_messages (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, has_attachments, updated_by, received_at, created_at, updated_at) VALUES ('msg32_old', ?1, 'mb32', 'mb32', 'p32', 'out', 'agent', 'old@example.test', '[\"bob@example.test\"]', 'Old Draft', 'Legacy body', 'ready', 'draft', 0, 'human', ?2, ?2, ?2)", crate::turso_params![pid, now]).await.unwrap();
        conn.execute("INSERT INTO social_posts VALUES ('sp32_old', ?1, 'acc32', 'twitter', 'Old approved tweet', '[]', 'draft', 'agent', 'approved', ?2, NULL, NULL, ?2, ?2)", crate::turso_params![pid, now]).await.unwrap();
        conn.execute("INSERT INTO pages VALUES ('pg32', ?1, 'u1', 'home', 'Legacy Home', 'Ex', '[]', '[]', NULL, NULL, NULL, 0, 0)", crate::turso_params![pid]).await.unwrap();
        conn.execute("INSERT INTO content VALUES ('ct32', ?1, 'u1', 'blog', NULL, 'old-post', 'Old Post', NULL, NULL, 'Old content', '[]', NULL, NULL, NULL, 1, 0)", crate::turso_params![pid]).await.unwrap();
        conn.execute("INSERT INTO collections VALUES ('col32', ?1, '', 'Guides', 'guides', 'Legacy', 'guides', 0)", crate::turso_params![pid]).await.unwrap();
        conn.execute("INSERT INTO artifacts VALUES ('art32', ?1, 'Old Deck', NULL, 'slides', 'old-deck', '<h1>Old</h1>', NULL, NULL, '{}', NULL, 2)", crate::turso_params![pid]).await.unwrap();
        conn.execute("INSERT INTO crm_activities VALUES ('act32', ?1, 'c1', NULL, 'email', 'Legacy', 'Hi', NULL, '{}', 'pending_approval')", crate::turso_params![pid]).await.unwrap();
        let old_mcp_input = serde_json::json!({ "tool": "page_publish", "args": { "page_id_or_slug": "pg32", "published": true } }).to_string();
        conn.execute("INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type, is_read, created_at, updated_at) VALUES ('mcp32_old', 'mcp', ?1, 'Old publish', ?2, 'awaiting_approval', 'worker_mcp_approval', 0, ?3, ?3)", crate::turso_params![pid, old_mcp_input.clone(), now]).await.unwrap();

        // Upgrade from 0.0.32 -> 0.0.34
        let (added, _) = crate::db::provision::run_versioned_migrations(&user_db, Some("0.0.32")).await.unwrap();
        // 0.0.33 (36 migrations: 5 table/idx + 8 inbox + 7 social_posts + 8 social_messages + 8 social_broadcasts) + 0.0.34 (9 migrations) = 45
        assert_eq!(added, 45, "Expected all 45 migrations (0.0.33 + 0.0.34) to apply, got {added}");

        // Verify ALL existing rows intact and defaulted cleanly
        let mut qm = conn.query("SELECT body_text, content_version, approval_required FROM inbox_messages WHERE id = 'msg32_old'", crate::turso_params![]).await.unwrap();
        let mr = qm.next().await.unwrap().unwrap();
        assert_eq!(mr.get::<String>(0).unwrap(), "Legacy body");
        assert_eq!(mr.get::<i64>(1).unwrap(), 1);
        assert_eq!(mr.get::<i64>(2).unwrap(), 0);

        let mut qc = conn.query("SELECT content, published, content_version FROM content WHERE id = 'ct32'", crate::turso_params![]).await.unwrap();
        let cr = qc.next().await.unwrap().unwrap();
        assert_eq!(cr.get::<String>(0).unwrap(), "Old content");
        assert_eq!(cr.get::<i64>(1).unwrap(), 1);
        assert_eq!(cr.get::<i64>(2).unwrap(), 1);

        // Verify old approved social post WITHOUT hash fails closed & clears approved status
        let sp_err = crate::commands::social::dispatch::publish_social_post_by_id(&conn, pid, "sp32_old")
            .await
            .unwrap_err();
        assert!(sp_err.starts_with(APPROVAL_MISSING_HASH_PREFIX), "expected missing hash, got: {sp_err}");
        let mut qsp = conn.query("SELECT approval_status, approved_at FROM social_posts WHERE id = 'sp32_old'", crate::turso_params![]).await.unwrap();
        let spr = qsp.next().await.unwrap().unwrap();
        assert_eq!(spr.get::<String>(0).unwrap(), "pending");
        assert!(spr.get::<Option<i64>>(1).unwrap().is_none());

        // Verify old agent-authored email draft WITHOUT hash fails closed
        let em_err = crate::commands::inbox::provider::inbox_send_by_id_internal(&conn, pid, "msg32_old", None)
            .await
            .unwrap_err();
        assert!(em_err.starts_with(APPROVAL_MISSING_HASH_PREFIX), "expected missing hash, got: {em_err}");

        // Verify old Worker MCP task WITHOUT hash fails closed
        let alice = ApprovalActor { user_id: Some("u1".into()), name: Some("Alice".into()), email: None };
        let mcp_err = crate::commands::agents::tasks::resolve_worker_mcp_approval_internal_with_actor(
            &conn, pid, "mcp32_old", &old_mcp_input, true, None, &alice,
        ).await.unwrap_err();
        assert!(mcp_err.starts_with(APPROVAL_MISSING_HASH_PREFIX), "expected missing hash, got: {mcp_err}");

        // Verify approval_history table logged all 3 blocked events
        let hist = list_approval_history_internal(&conn, pid, &ApprovalHistoryFilter::default()).await.unwrap();
        assert_eq!(hist.len(), 3, "Expected 3 blocked_mismatch rows from legacy items without hashes");
    }
}

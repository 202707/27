//! intake/mod.rs — Document Intake commands & background orchestration (PO Desk Phase 4)
//! Path: src-tauri/src/commands/shop/intake/mod.rs
//!
//! Commands:
//!   - intake_upload(file_path, kind, force_duplicate?) -> { job_id, intake_id } (<200ms)
//!   - intake_upload_chunk(upload_id, chunk_index, total_chunks, data_b64, filename) -> temp path
//!   - job_cancel(job_id) -> bool
//!   - intake_list(status_filter?, limit?, offset?)
//!   - intake_get(intake_id)
//!   - intake_retry(intake_id) -> { job_id, intake_id }
//!   - intake_update_prepared(intake_id, prepared_json)
//!   - intake_correct_match(intake_id, line_no, item_id, save_mapping?)
//!   - intake_approve(intake_id, post_immediately?) -> { document_id, doc_number, doc_type }
//!   - intake_reject(intake_id, reason)
//!   - intake_fail_stuck_jobs() -> usize (marks rows stuck > 10m in 'extracting' as failed)

pub mod extract;
pub mod gl_suggest;
pub mod jobs;
pub mod matcher;
pub mod policy;
pub mod prepare;

use crate::commands::agents::chat::extract_multimodal_with_profile_ai;
use crate::commands::shop::doc_core::{log_doc_event, next_doc_number};
use crate::commands::shop::intake::extract::{
    check_daily_limit, parse_extracted_json, read_and_prepare_file, ExtractedDoc,
    EXTRACTION_SYSTEM_PROMPT,
};
use crate::commands::shop::intake::gl_suggest::{is_valid_gl_account, record_vendor_gl_rule};
use crate::commands::shop::intake::jobs::{emit_done, emit_error, emit_progress, JobManager};
use crate::commands::shop::intake::matcher::save_learned_sku_mapping;
use crate::commands::shop::intake::prepare::{prepare_intake_doc, PreparedDraft};
use crate::db::turso::{TursoConn, TursoParam};
use crate::AppState;
use base64::Engine;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

fn new_id(prefix: &str) -> String {
    format!("{}_{}", prefix, &Uuid::new_v4().to_string().replace('-', "")[..12])
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IntakeRow {
    pub id: String,
    pub kind: String,
    pub source: String,
    pub media_id: Option<String>,
    pub attachment_id: Option<String>,
    pub source_ref: Option<String>,
    pub content_hash: String,
    pub status: String,
    pub extracted_json: Option<String>,
    pub prepared_json: Option<String>,
    pub warnings_json: String,
    pub party_id: Option<String>,
    pub document_id: Option<String>,
    pub duplicate_of: Option<String>,
    pub policy_decision: Option<String>,
    pub provider: Option<String>,
    pub model: Option<String>,
    pub tokens_in: Option<i64>,
    pub tokens_out: Option<i64>,
    pub cost: f64,
    pub error: Option<String>,
    pub created_by: Option<String>,
    pub reviewed_by: Option<String>,
    pub reviewed_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct IntakeJobStart {
    pub job_id: String,
    pub intake_id: String,
    pub duplicate_warning: Option<String>,
}

async fn fetch_intake_row(conn: &TursoConn, profile_id: &str, id: &str) -> Result<IntakeRow, String> {
    let mut rows = conn
        .query(
            "SELECT id, kind, source, media_id, attachment_id, source_ref, content_hash, status, \
                    extracted_json, prepared_json, warnings_json, party_id, document_id, duplicate_of, \
                    policy_decision, provider, model, tokens_in, tokens_out, cost, error, \
                    created_by, reviewed_by, reviewed_at, created_at, updated_at \
             FROM shop_intake WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
            crate::turso_params![profile_id.to_string(), id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Ok(Some(r)) = rows.next().await {
        Ok(IntakeRow {
            id: r.get(0).unwrap_or_default(),
            kind: r.get(1).unwrap_or_default(),
            source: r.get(2).unwrap_or_default(),
            media_id: r.get(3).ok(),
            attachment_id: r.get(4).ok(),
            source_ref: r.get(5).ok(),
            content_hash: r.get(6).unwrap_or_default(),
            status: r.get(7).unwrap_or_default(),
            extracted_json: r.get(8).ok(),
            prepared_json: r.get(9).ok(),
            warnings_json: r.get(10).unwrap_or_else(|_| "[]".to_string()),
            party_id: r.get(11).ok(),
            document_id: r.get(12).ok(),
            duplicate_of: r.get(13).ok(),
            policy_decision: r.get(14).ok(),
            provider: r.get(15).ok(),
            model: r.get(16).ok(),
            tokens_in: r.get(17).ok(),
            tokens_out: r.get(18).ok(),
            cost: r.get(19).unwrap_or(0.0),
            error: r.get(20).ok(),
            created_by: r.get(21).ok(),
            reviewed_by: r.get(22).ok(),
            reviewed_at: r.get(23).ok(),
            created_at: r.get(24).unwrap_or(0),
            updated_at: r.get(25).unwrap_or(0),
        })
    } else {
        Err("Intake record not found".to_string())
    }
}

/// Cheap boot helper: marks rows stuck in `extracting` > 10 min as `failed` with retry option.
#[tauri::command]
pub async fn intake_fail_stuck_jobs(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<usize, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let cutoff = Utc::now().timestamp() - 600;
    let res = conn
        .execute(
            "UPDATE shop_intake \
             SET status = 'failed', error = 'Extraction interrupted (app closed or timed out). Click Retry.', \
                 updated_at = strftime('%s','now') \
             WHERE profile_id = ?1 AND status = 'extracting' AND updated_at < ?2",
            crate::turso_params![profile_id, cutoff],
        )
        .await
        .map_err(|e| e.to_string())?;
    Ok(res as usize)
}

#[tauri::command]
pub async fn job_cancel(
    job_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    Ok(state.job_manager.cancel(&job_id).await)
}

/// Chunked upload fallback for mobile (256 KB chunks into a temp file on disk).
/// Returns the assembled temp file path once `chunk_index + 1 == total_chunks`.
#[tauri::command]
pub async fn intake_upload_chunk(
    upload_id: String,
    chunk_index: usize,
    total_chunks: usize,
    data_b64: String,
    filename: String,
) -> Result<Option<String>, String> {
    if data_b64.len() > 512 * 1024 {
        return Err("Chunk exceeds max allowed size (256 KB raw)".into());
    }
    let safe_id: String = upload_id.chars().filter(|c| c.is_alphanumeric() || *c == '_' || *c == '-').collect();
    let ext = std::path::Path::new(&filename)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("bin")
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect::<String>();
    let target = std::env::temp_dir().join(format!("bk_intake_{}.{}", safe_id, ext));
    let raw = base64::engine::general_purpose::STANDARD
        .decode(data_b64.trim())
        .map_err(|e| format!("Invalid chunk base64: {}", e))?;

    let target_clone = target.clone();
    tokio::task::spawn_blocking(move || {
        use std::io::Write;
        let mut f = std::fs::OpenOptions::new()
            .create(true)
            .append(chunk_index > 0)
            .write(true)
            .truncate(chunk_index == 0)
            .open(&target_clone)
            .map_err(|e| format!("chunk open: {}", e))?;
        f.write_all(&raw).map_err(|e| format!("chunk write: {}", e))?;
        Ok::<(), String>(())
    })
    .await
    .map_err(|e| e.to_string())??;

    if chunk_index + 1 >= total_chunks {
        Ok(Some(target.to_string_lossy().to_string()))
    } else {
        Ok(None)
    }
}

/// Starts a background document extraction job from a local file path.
/// Returns `{ job_id, intake_id }` in <200ms; progress streams via `job:progress`/`job:done`/`job:error`.
#[tauri::command]
pub async fn intake_upload(
    file_path: String,
    kind: String,
    force_duplicate: Option<bool>,
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<IntakeJobStart, String> {
    if !matches!(kind.as_str(), "customer_po" | "vendor_invoice") {
        return Err("kind must be 'customer_po' or 'vendor_invoice'".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    check_daily_limit(&conn, &profile_id).await?;

    // Quick path check + hash before creating row (CPU work in spawn_blocking)
    let prepared_file = read_and_prepare_file(&file_path).await?;

    // Hash dedupe check
    let mut dup_warning = None;
    let mut dup_id: Option<String> = None;
    if let Ok(mut rows) = conn
        .query(
            "SELECT id FROM shop_intake WHERE profile_id = ?1 AND content_hash = ?2 ORDER BY created_at DESC LIMIT 1",
            crate::turso_params![profile_id.clone(), prepared_file.content_hash.clone()],
        )
        .await
    {
        if let Ok(Some(r)) = rows.next().await {
            let existing_id: String = r.get(0).unwrap_or_default();
            if !force_duplicate.unwrap_or(false) {
                return Err(format!(
                    "Duplicate file already uploaded (intake {}). Pass force_duplicate=true to upload anyway.",
                    existing_id
                ));
            }
            dup_warning = Some(format!("Duplicate of intake {}", existing_id));
            dup_id = Some(existing_id);
        }
    }

    let intake_id = new_id("in");
    let now = Utc::now().timestamp();
    conn.execute(
        "INSERT INTO shop_intake \
         (id, profile_id, kind, source, source_ref, content_hash, status, duplicate_of, created_by, created_at, updated_at) \
         VALUES (?1, ?2, ?3, 'upload', ?4, ?5, 'extracting', ?6, ?7, ?8, ?8)",
        crate::turso_params![
            intake_id.clone(),
            profile_id.clone(),
            kind.clone(),
            file_path.clone(),
            prepared_file.content_hash.clone(),
            dup_id,
            actor_id,
            now
        ],
    )
    .await
    .map_err(|e| format!("insert intake: {}", e))?;

    let (job_id, cancel_flag) = state.job_manager.register("ext").await;
    let jm = state.job_manager.clone();
    let app_bg = app.clone();
    let job_id_bg = job_id.clone();
    let intake_id_bg = intake_id.clone();
    let profile_id_bg = profile_id.clone();
    let kind_bg = kind.clone();
    let conn_bg = conn.clone();

    tokio::spawn(async move {
        let _permit = match jm.extract_sem.clone().acquire_owned().await {
            Ok(p) => p,
            Err(e) => {
                emit_error(&app_bg, &job_id_bg, &format!("Semaphore error: {}", e));
                jm.finish(&job_id_bg).await;
                return;
            }
        };

        if JobManager::is_cancelled(&cancel_flag) {
            let _ = conn_bg.execute(
                "UPDATE shop_intake SET status = 'failed', error = 'Cancelled by user', updated_at = strftime('%s','now') WHERE id = ?1 AND profile_id = ?2",
                crate::turso_params![intake_id_bg.clone(), profile_id_bg.clone()],
            ).await;
            emit_error(&app_bg, &job_id_bg, "Cancelled by user");
            jm.finish(&job_id_bg).await;
            return;
        }

        emit_progress(&app_bg, &job_id_bg, "extracting", 25, "Reading document with AI…");
        let user_prompt = format!(
            "Extract this {} document into ExtractedDoc JSON. Expected kind: '{}'.",
            kind_bg, kind_bg
        );
        let ai_res = extract_multimodal_with_profile_ai(
            &conn_bg,
            &profile_id_bg,
            EXTRACTION_SYSTEM_PROMPT,
            &user_prompt,
            Some(&prepared_file.mime_type),
            Some(&prepared_file.data_base64),
        )
        .await;

        let resp = match ai_res {
            Ok(r) => r,
            Err(e) => {
                let _ = conn_bg.execute(
                    "UPDATE shop_intake SET status = 'failed', error = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![e.clone(), intake_id_bg.clone(), profile_id_bg.clone()],
                ).await;
                emit_error(&app_bg, &job_id_bg, &e);
                jm.finish(&job_id_bg).await;
                return;
            }
        };

        emit_progress(&app_bg, &job_id_bg, "parsing", 60, "Validating arithmetic & matching catalog…");
        let docs = match parse_extracted_json(&resp.text, &kind_bg) {
            Ok(d) => d,
            Err(e) => {
                let _ = conn_bg.execute(
                    "UPDATE shop_intake SET status = 'failed', error = ?1, provider = ?2, model = ?3, updated_at = strftime('%s','now') WHERE id = ?4 AND profile_id = ?5",
                    crate::turso_params![e.clone(), resp.provider, resp.model, intake_id_bg.clone(), profile_id_bg.clone()],
                ).await;
                emit_error(&app_bg, &job_id_bg, &e);
                jm.finish(&job_id_bg).await;
                return;
            }
        };

        // First doc updates the primary intake row; extra docs (multi-invoice PDF) spawn sibling rows!
        let mut created_ids = Vec::new();
        for (idx, doc) in docs.into_iter().enumerate() {
            let cur_id = if idx == 0 {
                intake_id_bg.clone()
            } else {
                let sib_id = new_id("in");
                let now_sib = Utc::now().timestamp();
                let _ = conn_bg.execute(
                    "INSERT INTO shop_intake \
                     (id, profile_id, kind, source, source_ref, content_hash, status, provider, model, created_at, updated_at) \
                     VALUES (?1, ?2, ?3, 'upload', ?4, ?5, 'extracting', ?6, ?7, ?8, ?8)",
                    crate::turso_params![
                        sib_id.clone(),
                        profile_id_bg.clone(),
                        doc.kind.clone(),
                        file_path.clone(),
                        prepared_file.content_hash.clone(),
                        resp.provider.clone(),
                        resp.model.clone(),
                        now_sib
                    ],
                ).await;
                sib_id
            };

            let effective_kind = if matches!(doc.kind.as_str(), "customer_po" | "vendor_invoice") {
                doc.kind.as_str()
            } else {
                kind_bg.as_str()
            };

            match prepare_intake_doc(&conn_bg, &profile_id_bg, &cur_id, effective_kind, &doc).await {
                Ok(prep) => {
                    let ext_json = serde_json::to_string(&doc).unwrap_or_default();
                    let prep_json = serde_json::to_string(&prep.prepared).unwrap_or_default();
                    let warn_json = serde_json::to_string(&prep.warnings).unwrap_or_else(|_| "[]".to_string());
                    let _ = conn_bg.execute(
                        "UPDATE shop_intake SET status = 'review', extracted_json = ?1, prepared_json = ?2, \
                         warnings_json = ?3, party_id = ?4, duplicate_of = COALESCE(?5, duplicate_of), \
                         policy_decision = ?6, provider = ?7, model = ?8, tokens_in = ?9, tokens_out = ?10, \
                         updated_at = strftime('%s','now') WHERE id = ?11 AND profile_id = ?12",
                        crate::turso_params![
                            ext_json,
                            prep_json,
                            warn_json,
                            prep.party_id,
                            prep.duplicate_of,
                            prep.decision.as_str().to_string(),
                            resp.provider.clone(),
                            resp.model.clone(),
                            resp.tokens_in,
                            resp.tokens_out,
                            cur_id.clone(),
                            profile_id_bg.clone()
                        ],
                    ).await;
                    created_ids.push(cur_id);
                }
                Err(e) => {
                    let _ = conn_bg.execute(
                        "UPDATE shop_intake SET status = 'failed', error = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
                        crate::turso_params![e, cur_id.clone(), profile_id_bg.clone()],
                    ).await;
                }
            }
        }

        emit_progress(&app_bg, &job_id_bg, "done", 100, "Ready for review");
        emit_done(&app_bg, &job_id_bg, json!({ "intake_ids": created_ids }));
        jm.finish(&job_id_bg).await;
    });

    Ok(IntakeJobStart {
        job_id,
        intake_id,
        duplicate_warning: dup_warning,
    })
}

/// Helper for agent path (`inventory_receive_purchase_invoice`) when PO Desk flag is enabled.
/// Inserts an intake row from already-extracted structured fields (no silent auto-create of items/vendors).
pub async fn create_intake_from_extracted(
    conn: &TursoConn,
    profile_id: &str,
    kind: &str,
    source: &str,
    media_id: Option<&str>,
    actor_id: Option<&str>,
    doc: &ExtractedDoc,
) -> Result<(String, Value), String> {
    use sha2::{Digest, Sha256};
    let ext_json = serde_json::to_string(doc).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    hasher.update(ext_json.as_bytes());
    let content_hash = hex::encode(hasher.finalize());
    let intake_id = new_id("in");
    let now = Utc::now().timestamp();

    conn.execute(
        "INSERT INTO shop_intake \
         (id, profile_id, kind, source, media_id, content_hash, status, extracted_json, created_by, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'extracted', ?7, ?8, ?9, ?9)",
        crate::turso_params![
            intake_id.clone(),
            profile_id.to_string(),
            kind.to_string(),
            source.to_string(),
            media_id.map(|s| s.to_string()),
            content_hash,
            ext_json,
            actor_id.map(|s| s.to_string()),
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let prep = prepare_intake_doc(conn, profile_id, &intake_id, kind, doc).await?;
    let prep_json = serde_json::to_string(&prep.prepared).unwrap_or_default();
    let warn_json = serde_json::to_string(&prep.warnings).unwrap_or_else(|_| "[]".to_string());

    conn.execute(
        "UPDATE shop_intake SET status = 'review', prepared_json = ?1, warnings_json = ?2, \
         party_id = ?3, duplicate_of = ?4, policy_decision = ?5, updated_at = strftime('%s','now') \
         WHERE id = ?6 AND profile_id = ?7",
        crate::turso_params![
            prep_json,
            warn_json,
            prep.party_id,
            prep.duplicate_of,
            prep.decision.as_str().to_string(),
            intake_id.clone(),
            profile_id.to_string()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok((
        intake_id.clone(),
        json!({
            "intake_id": intake_id,
            "status": "review",
            "policy_decision": prep.decision.as_str(),
            "warnings": prep.warnings,
            "review_route": "/dashboard/shop/intake/",
            "message": "Document queued in PO Desk Intake for human review. No stock or items were auto-created."
        }),
    ))
}

#[tauri::command]
pub async fn intake_list(
    status_filter: Option<String>,
    limit: Option<i64>,
    offset: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<IntakeRow>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let st = status_filter
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "all")
        .map(|s| s.to_string());

    let mut rows = conn
        .query(
            "SELECT id, kind, source, media_id, attachment_id, source_ref, content_hash, status, \
                    extracted_json, prepared_json, warnings_json, party_id, document_id, duplicate_of, \
                    policy_decision, provider, model, tokens_in, tokens_out, cost, error, \
                    created_by, reviewed_by, reviewed_at, created_at, updated_at \
             FROM shop_intake \
             WHERE profile_id = ?1 AND (?2 IS NULL OR status = ?2) \
             ORDER BY created_at DESC LIMIT ?3 OFFSET ?4",
            crate::turso_params![profile_id, st, limit.unwrap_or(50).clamp(1, 200), offset.unwrap_or(0).max(0)],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        out.push(IntakeRow {
            id: r.get(0).unwrap_or_default(),
            kind: r.get(1).unwrap_or_default(),
            source: r.get(2).unwrap_or_default(),
            media_id: r.get(3).ok(),
            attachment_id: r.get(4).ok(),
            source_ref: r.get(5).ok(),
            content_hash: r.get(6).unwrap_or_default(),
            status: r.get(7).unwrap_or_default(),
            extracted_json: r.get(8).ok(),
            prepared_json: r.get(9).ok(),
            warnings_json: r.get(10).unwrap_or_else(|_| "[]".to_string()),
            party_id: r.get(11).ok(),
            document_id: r.get(12).ok(),
            duplicate_of: r.get(13).ok(),
            policy_decision: r.get(14).ok(),
            provider: r.get(15).ok(),
            model: r.get(16).ok(),
            tokens_in: r.get(17).ok(),
            tokens_out: r.get(18).ok(),
            cost: r.get(19).unwrap_or(0.0),
            error: r.get(20).ok(),
            created_by: r.get(21).ok(),
            reviewed_by: r.get(22).ok(),
            reviewed_at: r.get(23).ok(),
            created_at: r.get(24).unwrap_or(0),
            updated_at: r.get(25).unwrap_or(0),
        });
    }
    Ok(out)
}

#[tauri::command]
pub async fn intake_get(
    intake_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<IntakeRow, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    fetch_intake_row(&conn, &profile_id, &intake_id).await
}

#[tauri::command]
pub async fn intake_update_prepared(
    intake_id: String,
    prepared_json: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<IntakeRow, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let parsed: PreparedDraft = serde_json::from_str(&prepared_json)
        .map_err(|e| format!("Invalid prepared_json: {}", e))?;
    let clean = serde_json::to_string(&parsed).map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE shop_intake SET prepared_json = ?1, party_id = ?2, updated_at = strftime('%s','now') \
         WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![clean, parsed.party_id, intake_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;
    fetch_intake_row(&conn, &profile_id, &intake_id).await
}

/// Reviewer fixes a line item match -> saves learned party-SKU mapping so next upload matches exact!
#[tauri::command]
pub async fn intake_correct_match(
    intake_id: String,
    line_no: usize,
    item_id: String,
    save_mapping: Option<bool>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<IntakeRow, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let row = fetch_intake_row(&conn, &profile_id, &intake_id).await?;
    let mut prep: PreparedDraft = serde_json::from_str(row.prepared_json.as_deref().unwrap_or("{}"))
        .map_err(|e| format!("Invalid prepared_json: {}", e))?;

    let item_name: Option<String> = {
        let mut r = conn
            .query(
                "SELECT name FROM shop_items WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
                crate::turso_params![profile_id.clone(), item_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(row)) = r.next().await {
            row.get(0).ok()
        } else {
            return Err("Selected catalog item not found".into());
        }
    };

    let mut mapped_sku = None;
    let mut mapped_desc = None;
    let mut mapped_price = None;
    for l in &mut prep.lines {
        if l.line_no == line_no {
            l.item_id = Some(item_id.clone());
            l.item_name = item_name.clone();
            l.match_type = "manual".to_string();
            l.confidence = 1.0;
            mapped_sku = l.party_sku.clone();
            mapped_desc = Some(l.description.clone());
            mapped_price = Some(l.unit_price);
            break;
        }
    }

    if save_mapping.unwrap_or(true) {
        if let (Some(pid), Some(sku)) = (prep.party_id.as_deref(), mapped_sku.as_deref()) {
            let _ = save_learned_sku_mapping(
                &conn,
                &profile_id,
                &prep.kind,
                pid,
                sku,
                &item_id,
                mapped_desc.as_deref(),
                mapped_price,
            )
            .await;
        }
    }

    let prep_json = serde_json::to_string(&prep).map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE shop_intake SET prepared_json = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
        crate::turso_params![prep_json, intake_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    fetch_intake_row(&conn, &profile_id, &intake_id).await
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApproveIntakeResult {
    pub intake_id: String,
    pub document_id: String,
    pub doc_number: String,
    pub doc_type: String,
}

#[tauri::command]
pub async fn intake_approve(
    intake_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ApproveIntakeResult, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let row = fetch_intake_row(&conn, &profile_id, &intake_id).await?;
    if row.status == "approved" {
        return Err("Intake is already approved".into());
    }
    let prep: PreparedDraft = serde_json::from_str(row.prepared_json.as_deref().unwrap_or("{}"))
        .map_err(|e| format!("Invalid prepared_json: {}", e))?;

    let party_id = prep
        .party_id
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "Select a customer/vendor before approving".to_string())?;

    for l in &prep.lines {
        if l.item_id.as_deref().map(str::trim).unwrap_or("").is_empty() {
            return Err(format!("Line {} ('{}') is still unmatched", l.line_no, l.description));
        }
    }
    for e in &prep.expense_lines {
        let gl = e.gl_account_id.as_deref().unwrap_or("");
        if !is_valid_gl_account(&conn, &profile_id, gl).await {
            return Err(format!("Expense line '{}' requires a valid GL account", e.description));
        }
    }

    let now = Utc::now().timestamp();
    let (doc_type, doc_id, doc_number) = if prep.kind == "customer_po" {
        let num = next_doc_number(&conn, &profile_id, "sales_order").await?;
        let id = new_id("so");
        let mut sub = 0.0;
        let mut tax = 0.0;
        let mut gt = 0.0;
        for l in &prep.lines {
            let txb = l.qty * l.unit_price * (1.0 - l.discount_pct / 100.0);
            let tx = txb * l.tax_rate_pct / 100.0;
            sub += txb;
            tax += tx;
            gt += txb + tx;
        }
        conn.execute(
            "INSERT INTO shop_documents \
             (id, profile_id, user_id, updated_by, doc_type, doc_number, customer_id, \
              customer_po_number, channel, service_mode, status, subtotal, taxable_amt, \
              tax_amount, grand_total, amount_paid, amount_due, source, intake_id, doc_date, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?3, 'sales_order', ?4, ?5, ?6, 'wholesale', 'delivery', 'draft', \
                     ?7, ?7, ?8, ?9, 0, ?9, ?10, ?11, ?12, ?12, ?12)",
            crate::turso_params![
                id.clone(),
                profile_id.clone(),
                actor_id.clone(),
                num.clone(),
                party_id.to_string(),
                prep.customer_po_number.clone().or(prep.doc_number.clone()),
                sub,
                tax,
                gt,
                row.source.clone(),
                intake_id.clone(),
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

        let mut ph = Vec::with_capacity(prep.lines.len());
        let mut params: Vec<TursoParam> = Vec::new();
        for (idx, l) in prep.lines.iter().enumerate() {
            let txb = l.qty * l.unit_price * (1.0 - l.discount_pct / 100.0);
            let tx = txb * l.tax_rate_pct / 100.0;
            ph.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)".to_string());
            params.push(TursoParam::from(new_id("docl")));
            params.push(TursoParam::from(profile_id.clone()));
            params.push(TursoParam::from(id.clone()));
            params.push(TursoParam::from(l.item_id.clone().unwrap_or_default()));
            params.push(TursoParam::from(l.party_sku.clone()));
            params.push(TursoParam::from(l.description.clone()));
            params.push(TursoParam::from(l.qty));
            params.push(TursoParam::from(l.unit_price));
            params.push(TursoParam::from(l.discount_pct));
            params.push(TursoParam::from(txb));
            params.push(TursoParam::from(l.tax_rate_pct));
            params.push(TursoParam::from(tx));
            params.push(TursoParam::from(txb + tx));
            let _ = idx;
        }
        if !ph.is_empty() {
            conn.execute(
                &format!(
                    "INSERT INTO shop_document_lines \
                     (id, profile_id, document_id, item_id, party_sku, description, qty, unit_price, \
                      discount_pct, taxable_amt, tax_rate_pct, tax_amount, line_total) VALUES {}",
                    ph.join(", ")
                ),
                params,
            )
            .await
            .map_err(|e| e.to_string())?;
        }
        ("sales_order".to_string(), id, num)
    } else {
        let num = next_doc_number(&conn, &profile_id, "vendor_bill").await?;
        let id = new_id("vb");
        let mut sub = 0.0;
        let mut tax = 0.0;
        let mut gt = 0.0;
        for l in &prep.lines {
            let txb = l.qty * l.unit_price * (1.0 - l.discount_pct / 100.0);
            let tx = txb * l.tax_rate_pct / 100.0;
            sub += txb;
            tax += tx;
            gt += txb + tx;
        }
        for e in &prep.expense_lines {
            let tx = e.amount * e.tax_rate_pct / 100.0;
            sub += e.amount;
            tax += tx;
            gt += e.amount + tx;
        }
        conn.execute(
            "INSERT INTO shop_documents \
             (id, profile_id, user_id, updated_by, doc_type, doc_number, ref_number, vendor_id, \
              media_id, channel, status, subtotal, taxable_amt, tax_amount, grand_total, \
              amount_paid, amount_due, source, intake_id, doc_date, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?3, 'vendor_bill', ?4, ?5, ?6, ?7, 'dashboard', 'draft', \
                     ?8, ?8, ?9, ?10, 0, ?10, ?11, ?12, ?13, ?13, ?13)",
            crate::turso_params![
                id.clone(),
                profile_id.clone(),
                actor_id.clone(),
                num.clone(),
                prep.doc_number.clone(),
                party_id.to_string(),
                row.media_id.clone(),
                sub,
                tax,
                gt,
                row.source.clone(),
                intake_id.clone(),
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

        if !prep.lines.is_empty() {
            let mut ph = Vec::with_capacity(prep.lines.len());
            let mut params: Vec<TursoParam> = Vec::new();
            for l in &prep.lines {
                let txb = l.qty * l.unit_price * (1.0 - l.discount_pct / 100.0);
                let tx = txb * l.tax_rate_pct / 100.0;
                ph.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)".to_string());
                params.push(TursoParam::from(new_id("docl")));
                params.push(TursoParam::from(profile_id.clone()));
                params.push(TursoParam::from(id.clone()));
                params.push(TursoParam::from(l.item_id.clone().unwrap_or_default()));
                params.push(TursoParam::from(l.party_sku.clone()));
                params.push(TursoParam::from(l.description.clone()));
                params.push(TursoParam::from(l.qty));
                params.push(TursoParam::from(l.unit_price));
                params.push(TursoParam::from(l.discount_pct));
                params.push(TursoParam::from(txb));
                params.push(TursoParam::from(l.tax_rate_pct));
                params.push(TursoParam::from(tx));
                params.push(TursoParam::from(txb + tx));
            }
            conn.execute(
                &format!(
                    "INSERT INTO shop_document_lines \
                     (id, profile_id, document_id, item_id, party_sku, description, qty, unit_price, \
                      discount_pct, taxable_amt, tax_rate_pct, tax_amount, line_total) VALUES {}",
                    ph.join(", ")
                ),
                params,
            )
            .await
            .map_err(|e| e.to_string())?;
        }

        if !prep.expense_lines.is_empty() {
            let mut ph = Vec::with_capacity(prep.expense_lines.len());
            let mut params: Vec<TursoParam> = Vec::new();
            for (idx, e) in prep.expense_lines.iter().enumerate() {
                let tx = e.amount * e.tax_rate_pct / 100.0;
                ph.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)".to_string());
                params.push(TursoParam::from(new_id("exp_l")));
                params.push(TursoParam::from(profile_id.clone()));
                params.push(TursoParam::from(id.clone()));
                params.push(TursoParam::from(e.description.clone()));
                params.push(TursoParam::from(e.gl_account_id.clone()));
                params.push(TursoParam::from(e.gl_source.clone()));
                params.push(TursoParam::from(e.amount));
                params.push(TursoParam::from(e.tax_rate_pct));
                params.push(TursoParam::from(tx));
                params.push(TursoParam::from(e.amount + tx));
                params.push(TursoParam::from(idx as i64));
                if let Some(ref gl) = e.gl_account_id {
                    let _ = record_vendor_gl_rule(&conn, &profile_id, party_id, &e.description, gl).await;
                }
            }
            conn.execute(
                &format!(
                    "INSERT INTO shop_bill_expense_lines \
                     (id, profile_id, document_id, description, gl_account_id, gl_source, \
                      amount, tax_rate_pct, tax_amount, line_total, sort_order) VALUES {}",
                    ph.join(", ")
                ),
                params,
            )
            .await
            .map_err(|e| e.to_string())?;
        }

        ("vendor_bill".to_string(), id, num)
    };

    conn.execute(
        "UPDATE shop_intake SET status = 'approved', document_id = ?1, reviewed_by = ?2, reviewed_at = ?3, updated_at = ?3 \
         WHERE id = ?4 AND profile_id = ?5",
        crate::turso_params![doc_id.clone(), actor_id.clone(), now, intake_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = conn.execute(
        "UPDATE agent_tasks SET status = 'completed', completed_at = ?1, updated_at = ?1 \
         WHERE profile_id = ?2 AND task_type = 'doc_intake' AND source_id = ?3",
        crate::turso_params![now, profile_id.clone(), intake_id.clone()],
    ).await;

    let _ = log_doc_event(
        &conn,
        &profile_id,
        &doc_id,
        "created",
        "user",
        Some(&actor_id),
        None,
        Some(&json!({ "intake_id": intake_id, "doc_number": doc_number }).to_string()),
        Some("Approved from PO Desk Intake"),
    )
    .await;

    Ok(ApproveIntakeResult {
        intake_id,
        document_id: doc_id,
        doc_number,
        doc_type,
    })
}

#[tauri::command]
pub async fn intake_reject(
    intake_id: String,
    reason: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<IntakeRow, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;
    let now = Utc::now().timestamp();

    conn.execute(
        "UPDATE shop_intake SET status = 'rejected', error = ?1, reviewed_by = ?2, reviewed_at = ?3, updated_at = ?3 \
         WHERE id = ?4 AND profile_id = ?5",
        crate::turso_params![reason.trim().to_string(), actor_id, now, intake_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = conn.execute(
        "UPDATE agent_tasks SET status = 'rejected', completed_at = ?1, updated_at = ?1 \
         WHERE profile_id = ?2 AND task_type = 'doc_intake' AND source_id = ?3",
        crate::turso_params![now, profile_id.clone(), intake_id.clone()],
    ).await;

    fetch_intake_row(&conn, &profile_id, &intake_id).await
}

/// Idempotent desktop prepare step for email-sourced `extracted` rows created by the Worker.
#[tauri::command]
pub async fn intake_prepare(
    intake_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<IntakeRow, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let row = fetch_intake_row(&conn, &profile_id, &intake_id).await?;
    if row.status != "extracted" && row.prepared_json.is_some() {
        return Ok(row);
    }
    let raw = row.extracted_json.as_deref().unwrap_or("");
    let docs = parse_extracted_json(raw, &row.kind)?;
    let doc = docs.into_iter().next().ok_or_else(|| "No document found in extracted_json".to_string())?;
    let prep = prepare_intake_doc(&conn, &profile_id, &intake_id, &row.kind, &doc).await?;
    let prep_json = serde_json::to_string(&prep.prepared).unwrap_or_default();
    let warn_json = serde_json::to_string(&prep.warnings).unwrap_or_else(|_| "[]".to_string());
    conn.execute(
        "UPDATE shop_intake SET status = 'review', prepared_json = ?1, warnings_json = ?2, \
         party_id = ?3, duplicate_of = COALESCE(?4, duplicate_of), policy_decision = 'review', \
         updated_at = strftime('%s','now') WHERE id = ?5 AND profile_id = ?6",
        crate::turso_params![prep_json, warn_json, prep.party_id, prep.duplicate_of, intake_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;
    fetch_intake_row(&conn, &profile_id, &intake_id).await
}

/// Desktop fallback (audit D6): creates an intake row referencing an `inbox_attachments` row.
#[tauri::command]
pub async fn intake_from_attachment(
    attachment_id: String,
    kind: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<IntakeRow, String> {
    if !matches!(kind.as_str(), "customer_po" | "vendor_invoice") {
        return Err("kind must be 'customer_po' or 'vendor_invoice'".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor_id = state.get_current_user_id().await;

    let mut rows = conn
        .query(
            "SELECT filename, content_type, r2_key, storage FROM inbox_attachments \
             WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
            crate::turso_params![profile_id.clone(), attachment_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let (filename, r2_key) = if let Ok(Some(r)) = rows.next().await {
        (
            r.get::<String>(0).unwrap_or_else(|_| "attachment".to_string()),
            r.get::<String>(2).ok(),
        )
    } else {
        return Err("Attachment not found in inbox_attachments".into());
    };

    let intake_id = new_id("in");
    let now = Utc::now().timestamp();
    let src_ref = r2_key.unwrap_or_else(|| format!("att:{}", filename));
    use sha2::{Digest, Sha256};
    let mut h = Sha256::new();
    h.update(format!("{}:{}", attachment_id, src_ref).as_bytes());
    let content_hash = hex::encode(h.finalize());

    conn.execute(
        "INSERT INTO shop_intake \
         (id, profile_id, kind, source, attachment_id, source_ref, content_hash, status, \
          policy_decision, created_by, created_at, updated_at) \
         VALUES (?1, ?2, ?3, 'email', ?4, ?5, ?6, 'extracted', 'review', ?7, ?8, ?8)",
        crate::turso_params![
            intake_id.clone(),
            profile_id.clone(),
            kind,
            attachment_id,
            src_ref,
            content_hash,
            actor_id,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    fetch_intake_row(&conn, &profile_id, &intake_id).await
}

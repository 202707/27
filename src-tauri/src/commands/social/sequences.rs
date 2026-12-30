// src-tauri/src/commands/social/sequences.rs
// Visual DM drip sequences, branching steps, opt-out compliance, and broadcast drafts.

use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialSequenceStepRow {
    pub id: String,
    pub sequence_id: String,
    pub step_order: i64,
    pub delay_minutes: i64,
    pub message_text: String,
    pub media_urls: String,
    pub condition_type: Option<String>,
    pub condition_value: Option<String>,
    pub on_condition_true: Option<String>,
    pub on_condition_false: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialSequenceRow {
    pub id: String,
    pub profile_id: String,
    pub account_id: String,
    pub name: String,
    pub description: Option<String>,
    pub platform: String,
    pub status: String,
    pub is_active: bool,
    pub total_enrolled: i64,
    pub total_completed: i64,
    pub total_unsubscribed: i64,
    pub total_replied: i64,
    pub opted_out_count: i64,
    pub steps: Vec<SocialSequenceStepRow>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialSequenceEnrollmentRow {
    pub id: String,
    pub sequence_id: String,
    pub contact_platform_id: String,
    pub contact_username: Option<String>,
    pub contact_display_name: Option<String>,
    pub crm_contact_id: Option<String>,
    pub status: String,
    pub current_step: i64,
    pub opted_out: bool,
    pub opted_out_reason: Option<String>,
    pub opted_out_at: Option<i64>,
    pub enrolled_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialBroadcastRow {
    pub id: String,
    pub profile_id: String,
    pub account_id: String,
    pub name: String,
    pub platform: String,
    pub message_text: String,
    pub status: String,
    pub scheduled_for: Option<i64>,
    pub sent_at: Option<i64>,
    pub recipient_count: i64,
    pub delivered_count: i64,
    pub failed_count: i64,
    pub reply_count: i64,
    pub campaign_id: Option<String>,
    pub crm_group_id: Option<String>,
    pub segment_config: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

fn broadcast_from_row(r: &crate::db::turso::TursoRow) -> SocialBroadcastRow {
    SocialBroadcastRow {
        id: r.get(0).unwrap_or_default(),
        profile_id: r.get(1).unwrap_or_default(),
        account_id: r.get(2).unwrap_or_default(),
        name: r.get(3).unwrap_or_default(),
        platform: r.get(4).unwrap_or_default(),
        message_text: r.get(5).unwrap_or_default(),
        status: r.get(6).unwrap_or_else(|_| "draft".to_string()),
        scheduled_for: r.get::<i64>(7).ok(),
        sent_at: r.get::<i64>(8).ok(),
        recipient_count: r.get(9).unwrap_or(0),
        delivered_count: r.get(10).unwrap_or(0),
        failed_count: r.get(11).unwrap_or(0),
        reply_count: r.get(12).unwrap_or(0),
        campaign_id: r.get::<String>(13).ok(),
        crm_group_id: r.get::<String>(14).ok(),
        segment_config: r.get::<String>(15).ok(),
        created_at: r.get(16).unwrap_or(0),
        updated_at: r.get(17).unwrap_or(0),
    }
}

#[tauri::command]
pub async fn social_list_sequences(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SocialSequenceRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT s.id, s.profile_id, s.account_id, s.name, s.description, s.platform,
                    s.status, s.is_active, s.total_enrolled, s.total_completed,
                    s.total_unsubscribed, s.total_replied,
                    (SELECT COUNT(*) FROM social_sequence_enrollments e WHERE e.sequence_id = s.id AND COALESCE(e.opted_out, 0) = 1),
                    s.created_at, s.updated_at
             FROM social_sequences s
             WHERE s.profile_id = ?1
             ORDER BY s.is_active DESC, s.updated_at DESC",
            crate::turso_params![profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut sequences = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let seq_id = r.get::<String>(0).unwrap_or_default();
        let mut s_rows = conn
            .query(
                "SELECT id, sequence_id, step_order, delay_minutes, message_text, media_urls,
                        condition_type, condition_value, on_condition_true, on_condition_false, created_at
                 FROM social_sequence_steps
                 WHERE sequence_id = ?1 AND profile_id = ?2
                 ORDER BY step_order ASC, created_at ASC",
                crate::turso_params![seq_id.clone(), profile_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        let mut steps = Vec::new();
        while let Some(sr) = s_rows.next().await.map_err(|e| e.to_string())? {
            steps.push(SocialSequenceStepRow {
                id: sr.get(0).unwrap_or_default(),
                sequence_id: sr.get(1).unwrap_or_default(),
                step_order: sr.get(2).unwrap_or(1),
                delay_minutes: sr.get(3).unwrap_or(0),
                message_text: sr.get(4).unwrap_or_default(),
                media_urls: sr.get(5).unwrap_or_else(|_| "[]".to_string()),
                condition_type: sr.get::<String>(6).ok(),
                condition_value: sr.get::<String>(7).ok(),
                on_condition_true: sr.get::<String>(8).ok(),
                on_condition_false: sr.get::<String>(9).ok(),
                created_at: sr.get(10).unwrap_or(0),
            });
        }

        sequences.push(SocialSequenceRow {
            id: seq_id,
            profile_id: r.get(1).unwrap_or_default(),
            account_id: r.get(2).unwrap_or_default(),
            name: r.get(3).unwrap_or_default(),
            description: r.get::<String>(4).ok(),
            platform: r.get(5).unwrap_or_default(),
            status: r.get(6).unwrap_or_else(|_| "draft".to_string()),
            is_active: r.get::<i64>(7).unwrap_or(0) != 0,
            total_enrolled: r.get(8).unwrap_or(0),
            total_completed: r.get(9).unwrap_or(0),
            total_unsubscribed: r.get(10).unwrap_or(0),
            total_replied: r.get(11).unwrap_or(0),
            opted_out_count: r.get(12).unwrap_or(0),
            steps,
            created_at: r.get(13).unwrap_or(0),
            updated_at: r.get(14).unwrap_or(0),
        });
    }

    Ok(sequences)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertSequenceInput {
    pub id: Option<String>,
    pub account_id: String,
    pub name: String,
    pub description: Option<String>,
    pub platform: Option<String>,
}

#[tauri::command]
pub async fn social_upsert_sequence(
    input: UpsertSequenceInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let name = input.name.trim().to_string();
    if name.is_empty() {
        return Err("Sequence name is required.".to_string());
    }
    let mut plat = input.platform.unwrap_or_default().trim().to_lowercase();
    if plat.is_empty() {
        if let Ok(mut ar) = conn
            .query(
                "SELECT platform FROM social_accounts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                crate::turso_params![input.account_id.clone(), profile_id.clone()],
            )
            .await
        {
            if let Ok(Some(r)) = ar.next().await {
                plat = r.get::<String>(0).unwrap_or_else(|_| "instagram".to_string());
            }
        }
    }
    if plat.is_empty() {
        plat = "instagram".to_string();
    }

    let id = input
        .id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| Uuid::new_v4().to_string());

    conn.execute(
        "INSERT INTO social_sequences (
            id, profile_id, account_id, name, description, platform, status, is_active, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'draft', 0, unixepoch(), unixepoch())
         ON CONFLICT(id) DO UPDATE SET
            account_id = excluded.account_id,
            name = excluded.name,
            description = excluded.description,
            platform = excluded.platform,
            updated_at = unixepoch()",
        crate::turso_params![id.clone(), profile_id, input.account_id, name, input.description, plat],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(id)
}

#[tauri::command]
pub async fn social_set_sequence_status(
    id: String,
    status: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let norm = status.trim().to_lowercase();
    if !matches!(norm.as_str(), "draft" | "active" | "paused" | "archived") {
        return Err("Invalid sequence status".to_string());
    }
    let is_active = if norm == "active" { 1i64 } else { 0i64 };
    conn.execute(
        "UPDATE social_sequences
         SET status = ?1,
             is_active = ?2,
             activated_at = CASE WHEN ?2 = 1 AND activated_at IS NULL THEN unixepoch() ELSE activated_at END,
             updated_at = unixepoch()
         WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![norm, is_active, id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn social_delete_sequence(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "DELETE FROM social_sequence_step_analytics WHERE sequence_id = ?1 AND profile_id = ?2",
        crate::turso_params![id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM social_sequence_enrollments WHERE sequence_id = ?1 AND profile_id = ?2",
        crate::turso_params![id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM social_sequence_steps WHERE sequence_id = ?1 AND profile_id = ?2",
        crate::turso_params![id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM social_sequences WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveSequenceStepInput {
    pub id: Option<String>,
    pub sequence_id: String,
    pub step_order: i64,
    pub delay_minutes: Option<i64>,
    pub message_text: String,
    pub condition_type: Option<String>,
    pub condition_value: Option<String>,
    pub on_condition_true: Option<String>,
    pub on_condition_false: Option<String>,
}

#[tauri::command]
pub async fn social_save_sequence_step(
    input: SaveSequenceStepInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if input.message_text.trim().is_empty() {
        return Err("Step message text is required.".to_string());
    }
    let id = input
        .id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| Uuid::new_v4().to_string());
    let cond_type = input.condition_type.filter(|s| !s.trim().is_empty());

    conn.execute(
        "INSERT INTO social_sequence_steps (
            id, sequence_id, profile_id, step_order, delay_minutes, message_text,
            condition_type, condition_value, on_condition_true, on_condition_false, created_at
         ) VALUES (?1, ?2, ?3, ?4, COALESCE(?5, 0), ?6, ?7, ?8, ?9, ?10, unixepoch())
         ON CONFLICT(id) DO UPDATE SET
            step_order = excluded.step_order,
            delay_minutes = excluded.delay_minutes,
            message_text = excluded.message_text,
            condition_type = excluded.condition_type,
            condition_value = excluded.condition_value,
            on_condition_true = excluded.on_condition_true,
            on_condition_false = excluded.on_condition_false",
        crate::turso_params![
            id.clone(),
            input.sequence_id,
            profile_id,
            input.step_order.max(1),
            input.delay_minutes.map(|m| m.max(0)),
            input.message_text.trim().to_string(),
            cond_type,
            input.condition_value,
            input.on_condition_true,
            input.on_condition_false
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(id)
}

#[tauri::command]
pub async fn social_delete_sequence_step(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "DELETE FROM social_sequence_steps WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn social_list_sequence_enrollments(
    sequence_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SocialSequenceEnrollmentRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, sequence_id, contact_platform_id, contact_username, contact_display_name,
                    crm_contact_id, status, current_step, opted_out, opted_out_reason,
                    opted_out_at, enrolled_at
             FROM social_sequence_enrollments
             WHERE sequence_id = ?1 AND profile_id = ?2
             ORDER BY enrolled_at DESC
             LIMIT 100",
            crate::turso_params![sequence_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        out.push(SocialSequenceEnrollmentRow {
            id: r.get(0).unwrap_or_default(),
            sequence_id: r.get(1).unwrap_or_default(),
            contact_platform_id: r.get(2).unwrap_or_default(),
            contact_username: r.get::<String>(3).ok(),
            contact_display_name: r.get::<String>(4).ok(),
            crm_contact_id: r.get::<String>(5).ok(),
            status: r.get(6).unwrap_or_else(|_| "active".to_string()),
            current_step: r.get(7).unwrap_or(1),
            opted_out: r.get::<i64>(8).unwrap_or(0) != 0,
            opted_out_reason: r.get::<String>(9).ok(),
            opted_out_at: r.get::<i64>(10).ok(),
            enrolled_at: r.get(11).unwrap_or(0),
        });
    }
    Ok(out)
}

#[tauri::command]
pub async fn social_opt_out_sequence_enrollment(
    enrollment_id: String,
    reason: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let why = reason
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "admin".to_string());
    conn.execute(
        "UPDATE social_sequence_enrollments
         SET opted_out = 1,
             status = 'opted_out',
             opted_out_at = unixepoch(),
             opted_out_reason = ?1,
             updated_at = unixepoch()
         WHERE id = ?2 AND profile_id = ?3",
        crate::turso_params![why, enrollment_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn social_list_broadcasts(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SocialBroadcastRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, account_id, name, platform, message_text, status,
                    scheduled_for, sent_at, recipient_count, delivered_count, failed_count,
                    reply_count, campaign_id, crm_group_id, segment_config, created_at, updated_at
             FROM social_broadcasts
             WHERE profile_id = ?1
             ORDER BY created_at DESC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        out.push(broadcast_from_row(&r));
    }
    Ok(out)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertBroadcastInput {
    pub id: Option<String>,
    pub account_id: String,
    pub name: String,
    pub platform: Option<String>,
    pub message_text: String,
    pub scheduled_for: Option<i64>,
    pub campaign_id: Option<String>,
    pub crm_group_id: Option<String>,
    pub segment_config: Option<String>,
}

#[tauri::command]
pub async fn social_upsert_broadcast(
    input: UpsertBroadcastInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<SocialBroadcastRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if input.name.trim().is_empty() || input.message_text.trim().is_empty() {
        return Err("Broadcast name and message text are required.".to_string());
    }

    let mut plat = input.platform.unwrap_or_default().trim().to_lowercase();
    if plat.is_empty() {
        if let Ok(mut ar) = conn
            .query(
                "SELECT platform FROM social_accounts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                crate::turso_params![input.account_id.clone(), profile_id.clone()],
            )
            .await
        {
            if let Ok(Some(r)) = ar.next().await {
                plat = r.get::<String>(0).unwrap_or_else(|_| "instagram".to_string());
            }
        }
    }
    if plat.is_empty() {
        plat = "instagram".to_string();
    }

    let id = input
        .id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| Uuid::new_v4().to_string());

    conn.execute(
        "INSERT INTO social_broadcasts (
            id, profile_id, account_id, name, platform, message_text, status,
            scheduled_for, campaign_id, crm_group_id, segment_config, created_at, updated_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'draft', ?7, ?8, ?9, ?10, unixepoch(), unixepoch())
         ON CONFLICT(id) DO UPDATE SET
            account_id = excluded.account_id,
            name = excluded.name,
            platform = excluded.platform,
            message_text = excluded.message_text,
            scheduled_for = excluded.scheduled_for,
            campaign_id = excluded.campaign_id,
            crm_group_id = excluded.crm_group_id,
            segment_config = excluded.segment_config,
            updated_at = unixepoch()",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            input.account_id,
            input.name.trim().to_string(),
            plat,
            input.message_text.trim().to_string(),
            input.scheduled_for,
            input.campaign_id,
            input.crm_group_id,
            input.segment_config
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, account_id, name, platform, message_text, status,
                    scheduled_for, sent_at, recipient_count, delivered_count, failed_count,
                    reply_count, campaign_id, crm_group_id, segment_config, created_at, updated_at
             FROM social_broadcasts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    rows.next()
        .await
        .map_err(|e| e.to_string())?
        .map(|r| broadcast_from_row(&r))
        .ok_or_else(|| "Broadcast saved but could not be reloaded.".to_string())
}

#[tauri::command]
pub async fn social_approve_broadcast(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<SocialBroadcastRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Compute reachable non-opted-out social conversations for this account/platform
    let mut b_rows = conn
        .query(
            "SELECT account_id, platform, COALESCE(scheduled_for, 0), name, message_text, \
                    COALESCE(media_urls, '[]'), crm_group_id, segment_config, \
                    COALESCE(content_version, 1), COALESCE(approval_required, 0), request_sha256 \
             FROM social_broadcasts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let brow = b_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Broadcast not found".to_string())?;
    let account_id = brow.get::<String>(0).unwrap_or_default();
    let platform = brow.get::<String>(1).unwrap_or_default();
    let sched_ts = brow.get::<i64>(2).unwrap_or(0);
    let b_name = brow.get::<String>(3).unwrap_or_default();
    let b_text = brow.get::<String>(4).unwrap_or_default();
    let b_media = brow.get::<String>(5).unwrap_or_else(|_| "[]".into());
    let b_crm_group: Option<String> = brow.get(6).unwrap_or(None);
    let b_segment: Option<String> = brow.get(7).unwrap_or(None);
    let b_ver = brow.get::<i64>(8).unwrap_or(1);
    let b_req_flag = brow.get::<i64>(9).unwrap_or(0);
    let b_req_sha: Option<String> = brow.get(10).unwrap_or(None);

    let actor = state.get_current_approval_actor().await;
    let media_hashes = crate::commands::agents::approval_audit::hash_social_media_strict(Some(b_media.as_str())).await?;
    let (snap_json, cur_sha) = crate::commands::agents::approval_audit::build_social_broadcast_snapshot(
        &account_id,
        &platform,
        &b_name,
        &b_text,
        if sched_ts > 0 { Some(sched_ts) } else { None },
        b_crm_group.as_deref(),
        b_segment.as_deref(),
        media_hashes,
    );
    if b_req_flag == 1 || b_req_sha.is_some() {
        crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
            &conn,
            &profile_id,
            "social_broadcast",
            None,
            "social_broadcasts",
            &id,
            b_req_sha.as_deref(),
            b_ver,
            &cur_sha,
            &snap_json,
            &actor,
            "approve",
            "desktop",
        )
        .await?;
    }
    let approved_hid = crate::commands::agents::approval_audit::record_approval_event(
        &conn,
        &profile_id,
        "social_broadcast",
        None,
        "social_broadcasts",
        &id,
        "approved",
        &actor,
        b_ver,
        &cur_sha,
        &snap_json,
        None,
        "desktop",
    )
    .await?;

    let mut r_rows = conn
        .query(
            "SELECT COUNT(*)
             FROM social_conversations c
             WHERE c.profile_id = ?1
               AND c.account_id = ?2
               AND c.status = 'open'
               AND NOT EXISTS (
                 SELECT 1 FROM social_sequence_enrollments e
                 WHERE e.profile_id = ?1
                   AND COALESCE(e.opted_out, 0) = 1
                   AND e.contact_platform_id = COALESCE(c.participant_platform_id, '')
               )",
            crate::turso_params![profile_id.clone(), account_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    let recipient_count = r_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .map(|r| r.get::<i64>(0).unwrap_or(0))
        .unwrap_or(0);

    let new_status = if sched_ts > chrono::Utc::now().timestamp() {
        "scheduled"
    } else {
        "sent"
    };

    conn.execute(
        "UPDATE social_broadcasts
         SET status = ?1,
             recipient_count = ?2,
             sent_at = CASE WHEN ?1 = 'sent' THEN unixepoch() ELSE sent_at END,
             approval_required = 1,
             approved_sha256 = ?3,
             approved_history_id = ?4,
             approved_by = ?5,
             approved_at = unixepoch(),
             updated_at = unixepoch()
         WHERE id = ?6 AND profile_id = ?7",
        crate::turso_params![
            new_status,
            recipient_count,
            cur_sha,
            approved_hid,
            actor.display_label(),
            id.clone(),
            profile_id.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, account_id, name, platform, message_text, status,
                    scheduled_for, sent_at, recipient_count, delivered_count, failed_count,
                    reply_count, campaign_id, crm_group_id, segment_config, created_at, updated_at
             FROM social_broadcasts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    rows.next()
        .await
        .map_err(|e| e.to_string())?
        .map(|r| broadcast_from_row(&r))
        .ok_or_else(|| "Broadcast updated but could not be reloaded.".to_string())
}

#[tauri::command]
pub async fn social_delete_broadcast(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "DELETE FROM social_broadcasts WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

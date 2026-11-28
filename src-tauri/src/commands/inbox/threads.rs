// src-tauri/src/commands/inbox/threads.rs
//
// Inbox thread commands — email conversation threads with Reply Zero state machine.
//
// Commands:
//   inbox_list_threads  — list threads for a mailbox, with optional state filter
//   inbox_get_thread    — fetch a single thread by id
//   inbox_update_thread — update state, category, labels, assignment, reply tracking
//
// All commands gate on license + active profile.
// Queries are always scoped WHERE profile_id = ?.

use crate::db::turso::TursoParam;
use crate::db::turso::TursoRow;
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Structs ───────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct InboxThread {
    pub id: String,
    pub profile_id: String,
    pub mailbox_id: String,
    pub user_id: Option<String>,
    pub staff_id: Option<String>,
    pub updated_by: Option<String>,
    pub replied_by: Option<String>,
    pub replied_at: Option<i64>,
    pub thread_key: String,
    pub subject: Option<String>,
    pub last_message_at: i64,
    pub message_count: i64,
    pub is_unread: i64,
    pub category: Option<String>,
    pub state: String,
    pub snoozed_until: Option<i64>,
    pub labels_json: String,
    pub linked_entity_type: Option<String>,
    pub linked_entity_id: Option<String>,
    pub agent_summary: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct UpdateThreadData {
    pub state: Option<String>,
    pub category: Option<String>,
    pub is_unread: Option<i64>,
    pub labels_json: Option<String>,
    pub snoozed_until: Option<i64>,
    pub staff_id: Option<String>,
    pub user_id: Option<String>,
    pub updated_by: Option<String>,
    pub replied_by: Option<String>,
    pub replied_at: Option<i64>,
    pub linked_entity_type: Option<String>,
    pub linked_entity_id: Option<String>,
    pub agent_summary: Option<String>,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn row_to_thread(row: &TursoRow) -> InboxThread {
    InboxThread {
        id:                 row.get::<String>(0).unwrap_or_default(),
        profile_id:         row.get::<String>(1).unwrap_or_default(),
        mailbox_id:         row.get::<String>(2).unwrap_or_default(),
        user_id:            row.get::<Option<String>>(3).unwrap_or(None),
        staff_id:           row.get::<Option<String>>(4).unwrap_or(None),
        updated_by:         row.get::<Option<String>>(5).unwrap_or(None),
        replied_by:         row.get::<Option<String>>(6).unwrap_or(None),
        replied_at:         row.get::<Option<i64>>(7).unwrap_or(None),
        thread_key:         row.get::<String>(8).unwrap_or_default(),
        subject:            row.get::<Option<String>>(9).unwrap_or(None),
        last_message_at:    row.get::<i64>(10).unwrap_or(0),
        message_count:      row.get::<i64>(11).unwrap_or(0),
        is_unread:          row.get::<i64>(12).unwrap_or(1),
        category:           row.get::<Option<String>>(13).unwrap_or(None),
        state:              row.get::<String>(14).unwrap_or_else(|_| "none".into()),
        snoozed_until:      row.get::<Option<i64>>(15).unwrap_or(None),
        labels_json:        row.get::<String>(16).unwrap_or_else(|_| "[]".into()),
        linked_entity_type: row.get::<Option<String>>(17).unwrap_or(None),
        linked_entity_id:   row.get::<Option<String>>(18).unwrap_or(None),
        agent_summary:      row.get::<Option<String>>(19).unwrap_or(None),
        created_at:         row.get::<i64>(20).unwrap_or(0),
        updated_at:         row.get::<i64>(21).unwrap_or(0),
    }
}

const SELECT_THREAD: &str =
    "SELECT id, profile_id, mailbox_id, user_id, staff_id, updated_by, replied_by,
            replied_at, thread_key, subject, last_message_at, message_count, is_unread,
            category, state, snoozed_until, labels_json, linked_entity_type,
            linked_entity_id, agent_summary, created_at, updated_at
     FROM inbox_threads";

// ── inbox_list_threads ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_list_threads(
    mailbox_id: Option<String>,
    state_filter: Option<String>,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxThread>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let cap = limit.unwrap_or(50).min(200);

    let sql = format!(
        "{} WHERE profile_id = ?
              AND (? IS NULL OR mailbox_id = ?)
              AND (? IS NULL OR state = ?)
         ORDER BY last_message_at DESC
         LIMIT {}",
        SELECT_THREAD, cap
    );

    let mut rows = conn
        .query(
            &sql,
            crate::turso_params![
                profile_id,
                mailbox_id.clone(),
                mailbox_id,
                state_filter.clone(),
                state_filter
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(row_to_thread(&row));
    }
    Ok(out)
}

// ── inbox_get_thread ──────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_get_thread(
    thread_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxThread, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sql = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_THREAD);
    let mut rows = conn
        .query(&sql, crate::turso_params![thread_id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_thread(&row)),
        _ => Err("Thread not found".into()),
    }
}

// ── inbox_update_thread ───────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_update_thread(
    thread_id: String,
    data: UpdateThreadData,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxThread, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    let mut sets: Vec<&'static str> = Vec::new();
    let mut params: Vec<TursoParam> = Vec::new();

    sets.push("updated_at = ?");
    params.push(now.into());

    if let Some(v) = data.state             { sets.push("state = ?");              params.push(v.into()); }
    if let Some(v) = data.category          { sets.push("category = ?");           params.push(v.into()); }
    if let Some(v) = data.is_unread         { sets.push("is_unread = ?");          params.push(v.into()); }
    if let Some(v) = data.labels_json       { sets.push("labels_json = ?");        params.push(v.into()); }
    if let Some(v) = data.snoozed_until     { sets.push("snoozed_until = ?");      params.push(v.into()); }
    if let Some(v) = data.staff_id          { sets.push("staff_id = ?");           params.push(v.into()); }
    if let Some(v) = data.user_id           { sets.push("user_id = ?");            params.push(v.into()); }
    if let Some(v) = data.updated_by        { sets.push("updated_by = ?");         params.push(v.into()); }
    if let Some(v) = data.replied_by        { sets.push("replied_by = ?");         params.push(v.into()); }
    if let Some(v) = data.replied_at        { sets.push("replied_at = ?");         params.push(v.into()); }
    if let Some(v) = data.linked_entity_type{ sets.push("linked_entity_type = ?"); params.push(v.into()); }
    if let Some(v) = data.linked_entity_id  { sets.push("linked_entity_id = ?");   params.push(v.into()); }
    if let Some(v) = data.agent_summary     { sets.push("agent_summary = ?");      params.push(v.into()); }

    params.push(thread_id.clone().into());
    params.push(profile_id.clone().into());

    let sql = format!(
        "UPDATE inbox_threads SET {} WHERE id = ? AND profile_id = ?",
        sets.join(", ")
    );
    conn.execute(&sql, params).await.map_err(|e| e.to_string())?;

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_THREAD);
    let mut rows = conn
        .query(&sel, crate::turso_params![thread_id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_thread(&row)),
        _ => Err("Thread not found".into()),
    }
}

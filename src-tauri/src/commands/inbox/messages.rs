// src-tauri/src/commands/inbox/messages.rs
//
// Inbox message commands — inbound and outbound messages, drafts, send status.
//
// Commands:
//   inbox_list_messages         — list all messages in a thread ordered by received_at
//   inbox_save_draft            — insert an outbound draft message
//   inbox_update_message_status — update send_status (draft→sending→sent|failed)
//   inbox_approve_draft         — human approves an agent-proposed draft (send_status→'approved')
//   inbox_reject_draft          — human rejects an agent-proposed draft (send_status→'rejected')
//   inbox_schedule_send         — set send_after timestamp (deferred send)
//
// All commands gate on license + active profile.
// Queries are always scoped WHERE profile_id = ?.

use crate::db::turso::TursoRow;
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Structs ───────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct InboxMessage {
    pub id: String,
    pub profile_id: String,
    pub thread_id: Option<String>,
    pub mailbox_id: String,
    pub source_mailbox_id: String,
    pub user_id: Option<String>,
    pub staff_id: Option<String>,
    pub updated_by: Option<String>,
    pub replied_by: Option<String>,
    pub provider_message_id: String,
    pub message_id_header: Option<String>,
    pub in_reply_to: Option<String>,
    pub references_header: Option<String>,
    pub direction: String,
    pub author: String,
    pub from_addr: String,
    pub from_name: Option<String>,
    pub to_addrs: String,
    pub cc_addrs: Option<String>,
    pub subject: Option<String>,
    pub snippet: Option<String>,
    pub body_text: Option<String>,
    pub body_html: Option<String>,
    pub body_status: String,
    pub raw_r2_key: Option<String>,
    pub send_status: Option<String>,
    pub send_after: Option<i64>,
    pub send_error: Option<String>,
    pub screen_status: String,
    pub is_read: i64,
    pub has_attachments: i64,
    pub received_at: i64,
    pub created_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct SaveDraftData {
    pub mailbox_id: String,
    pub to_addrs: String,         // JSON array string e.g. '["user@example.com"]'
    pub cc_addrs: Option<String>,
    pub subject: Option<String>,
    pub body_text: Option<String>,
    pub in_reply_to: Option<String>,
    pub thread_id: Option<String>,
    pub user_id: Option<String>,
    pub staff_id: Option<String>,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn row_to_message(row: &TursoRow) -> InboxMessage {
    InboxMessage {
        id:                    row.get::<String>(0).unwrap_or_default(),
        profile_id:            row.get::<String>(1).unwrap_or_default(),
        thread_id:             row.get::<Option<String>>(2).unwrap_or(None),
        mailbox_id:            row.get::<String>(3).unwrap_or_default(),
        source_mailbox_id:     row.get::<String>(4).unwrap_or_default(),
        user_id:               row.get::<Option<String>>(5).unwrap_or(None),
        staff_id:              row.get::<Option<String>>(6).unwrap_or(None),
        updated_by:            row.get::<Option<String>>(7).unwrap_or(None),
        replied_by:            row.get::<Option<String>>(8).unwrap_or(None),
        provider_message_id:   row.get::<String>(9).unwrap_or_default(),
        message_id_header:     row.get::<Option<String>>(10).unwrap_or(None),
        in_reply_to:           row.get::<Option<String>>(11).unwrap_or(None),
        references_header:     row.get::<Option<String>>(12).unwrap_or(None),
        direction:             row.get::<String>(13).unwrap_or_default(),
        author:                row.get::<String>(14).unwrap_or_else(|_| "external".into()),
        from_addr:             row.get::<String>(15).unwrap_or_default(),
        from_name:             row.get::<Option<String>>(16).unwrap_or(None),
        to_addrs:              row.get::<String>(17).unwrap_or_else(|_| "[]".into()),
        cc_addrs:              row.get::<Option<String>>(18).unwrap_or(None),
        subject:               row.get::<Option<String>>(19).unwrap_or(None),
        snippet:               row.get::<Option<String>>(20).unwrap_or(None),
        body_text:             row.get::<Option<String>>(21).unwrap_or(None),
        body_html:             row.get::<Option<String>>(22).unwrap_or(None),
        body_status:           row.get::<String>(23).unwrap_or_else(|_| "ready".into()),
        raw_r2_key:            row.get::<Option<String>>(24).unwrap_or(None),
        send_status:           row.get::<Option<String>>(25).unwrap_or(None),
        send_after:            row.get::<Option<i64>>(26).unwrap_or(None),
        send_error:            row.get::<Option<String>>(27).unwrap_or(None),
        screen_status:         row.get::<String>(28).unwrap_or_else(|_| "unscreened".into()),
        is_read:               row.get::<i64>(29).unwrap_or(0),
        has_attachments:       row.get::<i64>(30).unwrap_or(0),
        received_at:           row.get::<i64>(31).unwrap_or(0),
        created_at:            row.get::<i64>(32).unwrap_or(0),
    }
}

const SELECT_MESSAGE: &str =
    "SELECT id, profile_id, thread_id, mailbox_id, source_mailbox_id,
            user_id, staff_id, updated_by, replied_by,
            provider_message_id, message_id_header, in_reply_to, references_header,
            direction, author, from_addr, from_name,
            to_addrs, cc_addrs, subject, snippet,
            body_text, body_html, body_status, raw_r2_key,
            send_status, send_after, send_error,
            screen_status, is_read, has_attachments, received_at, created_at
     FROM inbox_messages";

// ── inbox_list_messages ───────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_list_messages(
    thread_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxMessage>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sql = format!(
        "{} WHERE thread_id = ? AND profile_id = ? ORDER BY received_at",
        SELECT_MESSAGE
    );
    let mut rows = conn
        .query(&sql, crate::turso_params![thread_id, profile_id])
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(row_to_message(&row));
    }
    Ok(out)
}

// ── inbox_save_draft ──────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_save_draft(
    data: SaveDraftData,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Look up the from_addr from the mailbox
    let mut mb_rows = conn
        .query(
            "SELECT address FROM inbox_mailboxes WHERE id = ? AND profile_id = ? LIMIT 1",
            crate::turso_params![data.mailbox_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let from_addr = match mb_rows.next().await {
        Ok(Some(row)) => row.get::<String>(0).unwrap_or_default(),
        _ => return Err("Mailbox not found".into()),
    };

    let id = uuid::Uuid::new_v4().to_string();
    let msg_id_header = format!("<{}@businesskit.app>", uuid::Uuid::new_v4());
    let now = Utc::now().timestamp();

    let snippet: String = data
        .body_text
        .as_deref()
        .unwrap_or("")
        .chars()
        .take(100)
        .collect();

    conn.execute(
        "INSERT INTO inbox_messages
         (id, profile_id, thread_id, mailbox_id, source_mailbox_id,
          user_id, staff_id, provider_message_id, message_id_header, in_reply_to,
          direction, author, from_addr, to_addrs, cc_addrs, subject, snippet,
          body_text, body_status, send_status, screen_status,
          is_read, has_attachments, received_at, created_at)
         VALUES
         (?,?,?,?,?,?,?,?,?,?,'out','human',?,?,?,?,?,?,'ready','draft','clean',1,0,?,?)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            data.thread_id,
            data.mailbox_id.clone(),
            data.mailbox_id,
            data.user_id,
            data.staff_id,
            id.clone(),       // provider_message_id = id for drafts
            msg_id_header,
            data.in_reply_to,
            from_addr,
            data.to_addrs,
            data.cc_addrs,
            data.subject,
            snippet,
            data.body_text,
            now,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_MESSAGE);
    let mut rows = conn
        .query(&sel, crate::turso_params![id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Failed to fetch created draft".into()),
    }
}

// ── inbox_update_message_status ───────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_update_message_status(
    message_id: String,
    send_status: String,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    conn.execute(
        "UPDATE inbox_messages SET send_status = ? WHERE id = ? AND profile_id = ?",
        crate::turso_params![send_status, message_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    // bump thread updated_at if the message belongs to one
    let _ = conn
        .execute(
            "UPDATE inbox_threads SET updated_at = ?
             WHERE id = (SELECT thread_id FROM inbox_messages WHERE id = ? LIMIT 1)
               AND profile_id = ?",
            crate::turso_params![now, message_id.clone(), profile_id.clone()],
        )
        .await;

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_MESSAGE);
    let mut rows = conn
        .query(&sel, crate::turso_params![message_id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Message not found".into()),
    }
}

// ── inbox_approve_draft ───────────────────────────────────────────────────────
// Human approves an agent-proposed draft. Sets send_status='approved'.
// The caller (UI) then triggers inbox_send to actually dispatch it.
// Guards: message must be direction='out' AND send_status='draft' AND author='agent'.

#[tauri::command]
pub async fn inbox_approve_draft(
    message_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    let updated = conn
        .execute(
            "UPDATE inbox_messages SET send_status='approved', updated_at=? \
             WHERE id=? AND profile_id=? AND direction='out' AND author='agent' \
             AND send_status IN ('draft','pending_approval')",
            crate::turso_params![now, message_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if updated == 0 {
        return Err("Draft not found or not in an approvable state (must be agent-authored, direction=out, status=draft/pending_approval)".into());
    }

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_MESSAGE);
    let mut rows = conn.query(&sel, crate::turso_params![message_id, profile_id]).await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Failed to fetch approved draft".into()),
    }
}

// ── inbox_reject_draft ────────────────────────────────────────────────────────
// Human rejects an agent-proposed draft. Sets send_status='rejected'.

#[tauri::command]
pub async fn inbox_reject_draft(
    message_id: String,
    reason: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    let err_note = reason.unwrap_or_else(|| "Rejected by human".into());

    let updated = conn
        .execute(
            "UPDATE inbox_messages SET send_status='rejected', send_error=?, updated_at=? \
             WHERE id=? AND profile_id=? AND direction='out' AND author='agent' \
             AND send_status IN ('draft','pending_approval','approved')",
            crate::turso_params![err_note, now, message_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if updated == 0 {
        return Err("Draft not found or not rejectable".into());
    }

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_MESSAGE);
    let mut rows = conn.query(&sel, crate::turso_params![message_id, profile_id]).await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Failed to fetch rejected draft".into()),
    }
}

// ── inbox_schedule_send ───────────────────────────────────────────────────────
// Sets send_after timestamp on a draft for deferred delivery.
// send_status transitions to 'scheduled'. The background scheduler (P2) polls
// for scheduled messages where send_after <= now() and calls inbox_send.

#[tauri::command]
pub async fn inbox_schedule_send(
    message_id: String,
    send_after: i64,  // Unix timestamp (must be in the future)
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    if send_after <= now {
        return Err("send_after must be in the future".into());
    }

    let updated = conn
        .execute(
            "UPDATE inbox_messages SET send_status='scheduled', send_after=?, updated_at=? \
             WHERE id=? AND profile_id=? AND direction='out' \
             AND send_status IN ('draft','approved')",
            crate::turso_params![send_after, now, message_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if updated == 0 {
        return Err("Draft not found or not schedulable (must be direction=out, status=draft/approved)".into());
    }

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_MESSAGE);
    let mut rows = conn.query(&sel, crate::turso_params![message_id, profile_id]).await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Failed to fetch scheduled message".into()),
    }
}

// ── inbox_list_agent_drafts ───────────────────────────────────────────────────
// Lists all outbound messages authored by 'agent' with send_status IN
// ('draft','pending_approval'). Used by the Reply Zero review UI.

#[tauri::command]
pub async fn inbox_list_agent_drafts(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxMessage>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sql = format!(
        "{} WHERE profile_id = ? AND author = 'agent' \
         AND send_status IN ('draft','pending_approval') \
         AND direction = 'out' ORDER BY created_at DESC LIMIT 200",
        SELECT_MESSAGE
    );
    let mut rows = conn
        .query(&sql, crate::turso_params![profile_id])
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(row_to_message(&row));
    }
    Ok(out)
}

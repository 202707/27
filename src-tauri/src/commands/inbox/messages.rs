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
    pub contact_id: Option<String>,
    pub received_at: i64,
    pub created_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct DraftAttachmentInput {
    pub filename: String,
    pub url: String,
    #[serde(alias = "contentType", alias = "mimeType", alias = "mime_type")]
    pub content_type: Option<String>,
    #[serde(alias = "sizeBytes")]
    pub size_bytes: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct SaveDraftData {
    #[serde(alias = "mailboxId")]
    pub mailbox_id: String,
    #[serde(alias = "toAddrs")]
    pub to_addrs: String,         // JSON array string e.g. '["user@example.com"]'
    #[serde(alias = "ccAddrs")]
    pub cc_addrs: Option<String>,
    pub subject: Option<String>,
    #[serde(alias = "bodyText")]
    pub body_text: Option<String>,
    #[serde(alias = "bodyHtml")]
    pub body_html: Option<String>,
    #[serde(alias = "inReplyTo")]
    pub in_reply_to: Option<String>,
    #[serde(alias = "threadId")]
    pub thread_id: Option<String>,
    #[serde(alias = "userId")]
    pub user_id: Option<String>,
    #[serde(alias = "staffId")]
    pub staff_id: Option<String>,
    pub attachments: Option<Vec<DraftAttachmentInput>>,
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
        send_error:            row.get::<Option<String>>(27).unwrap_or(None).filter(|s| !s.starts_with("__dispatching:")),
        screen_status:         row.get::<String>(28).unwrap_or_else(|_| "unscreened".into()),
        is_read:               row.get::<i64>(29).unwrap_or(0),
        has_attachments:       row.get::<i64>(30).unwrap_or(0),
        contact_id:            row.get::<Option<String>>(31).unwrap_or(None),
        received_at:           row.get::<i64>(32).unwrap_or(0),
        created_at:            row.get::<i64>(33).unwrap_or(0),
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
            screen_status, is_read, has_attachments, contact_id, received_at, created_at
     FROM inbox_messages";

// ── inbox_list_messages ───────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_list_messages(
    thread_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxMessage>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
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

async fn insert_draft_attachments(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    message_id: &str,
    user_id: &Option<String>,
    staff_id: &Option<String>,
    atts: &[DraftAttachmentInput],
    now: i64,
) {
    for att in atts {
        let att_id = uuid::Uuid::new_v4().to_string();
        let _ = conn
            .execute(
                "INSERT INTO inbox_attachments
                 (id, profile_id, user_id, staff_id, message_id, filename, content_type,
                  size_bytes, is_inline, storage, r2_key, created_at)
                 VALUES (?,?,?,?,?,?,?,?,0,'r2',?,?)",
                crate::turso_params![
                    att_id,
                    profile_id.to_string(),
                    user_id.clone(),
                    staff_id.clone(),
                    message_id.to_string(),
                    att.filename.clone(),
                    att.content_type
                        .clone()
                        .unwrap_or_else(|| "application/octet-stream".into()),
                    att.size_bytes.unwrap_or(0),
                    att.url.clone(),
                    now
                ],
            )
            .await;
    }
}

// ── inbox_save_draft ──────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_save_draft(
    data: SaveDraftData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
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

    let resolved_thread_id = match data.thread_id.clone().filter(|t| !t.trim().is_empty()) {
        Some(tid) => tid,
        None => {
            let tid = uuid::Uuid::new_v4().to_string();
            let thread_key = format!("local-{}", id);
            conn.execute(
                "INSERT INTO inbox_threads
                 (id, profile_id, mailbox_id, user_id, staff_id, thread_key, subject,
                  last_message_at, message_count, is_unread, state, labels_json, created_at, updated_at)
                 VALUES (?,?,?,?,?,?,?,?,1,0,'none','[\"DRAFT\"]',?,?)",
                crate::turso_params![
                    tid.clone(),
                    profile_id.clone(),
                    data.mailbox_id.clone(),
                    data.user_id.clone(),
                    data.staff_id.clone(),
                    thread_key,
                    data.subject.clone(),
                    now,
                    now,
                    now
                ],
            )
            .await
            .map_err(|e| e.to_string())?;
            tid
        }
    };

    let mut resolved_in_reply_to = data
        .in_reply_to
        .clone()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let mut resolved_references: Option<String> = None;
    let mut resolved_subject = data.subject.clone();

    if let Some(ref tid) = data.thread_id.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        if let Ok(mut prev_rows) = conn
            .query(
                "SELECT message_id_header, references_header FROM inbox_messages
                 WHERE thread_id = ?1 AND profile_id = ?2
                   AND message_id_header IS NOT NULL AND TRIM(message_id_header) != ''
                 ORDER BY received_at DESC LIMIT 1",
                crate::turso_params![tid.to_string(), profile_id.clone()],
            )
            .await
        {
            if let Ok(Some(pr)) = prev_rows.next().await {
                let prev_mid = pr.get::<Option<String>>(0).unwrap_or(None);
                let prev_refs = pr.get::<Option<String>>(1).unwrap_or(None);
                if resolved_in_reply_to.is_none() {
                    resolved_in_reply_to = prev_mid.clone();
                }
                if let Some(ref anchor) = resolved_in_reply_to {
                    let mut chain: Vec<String> = prev_refs
                        .unwrap_or_default()
                        .split_whitespace()
                        .map(|s| s.to_string())
                        .collect();
                    if !chain.iter().any(|x| x == anchor) {
                        chain.push(anchor.clone());
                    }
                    if !chain.is_empty() {
                        resolved_references = Some(chain.join(" "));
                    }
                }
            }
        }
        if let Some(ref subj) = resolved_subject {
            let trimmed = subj.trim();
            if !trimmed.is_empty() && !trimmed.to_ascii_lowercase().starts_with("re:") {
                resolved_subject = Some(format!("Re: {trimmed}"));
            }
        }
    }

    let atts = data.attachments.unwrap_or_default();
    let has_attachments: i64 = if atts.is_empty() { 0 } else { 1 };

    conn.execute(
        "INSERT INTO inbox_messages
         (id, profile_id, thread_id, mailbox_id, source_mailbox_id,
          user_id, staff_id, provider_message_id, message_id_header, in_reply_to, references_header,
          direction, author, from_addr, to_addrs, cc_addrs, subject, snippet,
          body_text, body_html, body_status, send_status, screen_status,
          is_read, has_attachments, received_at, created_at)
         VALUES
         (?,?,?,?,?,?,?,?,?,?,?,'out','human',?,?,?,?,?,?,?,'ready','draft','clean',1,?,?,?)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            Some(resolved_thread_id),
            data.mailbox_id.clone(),
            data.mailbox_id,
            data.user_id.clone(),
            data.staff_id.clone(),
            id.clone(),       // provider_message_id = id for drafts
            msg_id_header,
            resolved_in_reply_to,
            resolved_references,
            from_addr,
            data.to_addrs,
            data.cc_addrs,
            resolved_subject,
            snippet,
            data.body_text,
            data.body_html,
            has_attachments,
            now,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    insert_draft_attachments(
        &conn,
        &profile_id,
        &id,
        &data.user_id,
        &data.staff_id,
        &atts,
        now,
    )
    .await;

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

// ── inbox_update_draft ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_update_draft(
    draft_id: String,
    data: SaveDraftData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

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

    let now = Utc::now().timestamp();
    let snippet: String = data
        .body_text
        .as_deref()
        .unwrap_or("")
        .chars()
        .take(100)
        .collect();
    let atts = data.attachments.unwrap_or_default();
    let has_attachments: i64 = if atts.is_empty() { 0 } else { 1 };

    // Read prior approval state before editing so we can log invalidation and preserve stored origin
    let mut prior_rows = conn
        .query(
            "SELECT COALESCE(content_version, 1), COALESCE(approval_required, 0), approved_sha256, approved_history_id, \
                    mailbox_id, from_addr, to_addrs, cc_addrs, subject, body_text, body_html, COALESCE(author, '') \
             FROM inbox_messages WHERE id = ?1 AND profile_id = ?2 AND direction = 'out' AND send_status = 'draft' LIMIT 1",
            crate::turso_params![draft_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let prior_row = match prior_rows.next().await.map_err(|e| e.to_string())? {
        Some(r) => r,
        None => return Err("Draft not found or already sent".into()),
    };
    let prev_version = prior_row.get::<i64>(0).unwrap_or(1);
    let prev_req_flag = prior_row.get::<i64>(1).unwrap_or(0);
    let prev_approved_sha: Option<String> = prior_row.get(2).unwrap_or(None);
    let prev_approved_hid: Option<String> = prior_row.get(3).unwrap_or(None);
    let prev_author: String = prior_row.get(11).unwrap_or_default();

    let affected = conn
        .execute(
            "UPDATE inbox_messages
             SET mailbox_id = ?, source_mailbox_id = ?, from_addr = ?,
                 to_addrs = ?, cc_addrs = ?, subject = ?, snippet = ?,
                 body_text = ?, body_html = ?, has_attachments = ?,
                 content_version = COALESCE(content_version, 1) + 1,
                 approved_sha256 = NULL, approved_history_id = NULL,
                 approved_by = NULL, approved_at = NULL,
                 updated_by = 'human', updated_at = ?
             WHERE id = ? AND profile_id = ? AND direction = 'out' AND send_status = 'draft'",
            crate::turso_params![
                data.mailbox_id.clone(),
                data.mailbox_id.clone(),
                from_addr.clone(),
                data.to_addrs.clone(),
                data.cc_addrs.clone(),
                data.subject.clone(),
                snippet,
                data.body_text.clone(),
                data.body_html.clone(),
                has_attachments,
                now,
                draft_id.clone(),
                profile_id.clone()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    if affected == 0 {
        return Err("Draft not found or already sent".into());
    }

    let _ = conn
        .execute(
            "DELETE FROM inbox_attachments WHERE message_id = ? AND profile_id = ?",
            crate::turso_params![draft_id.clone(), profile_id.clone()],
        )
        .await;
    insert_draft_attachments(
        &conn,
        &profile_id,
        &draft_id,
        &data.user_id,
        &data.staff_id,
        &atts,
        now,
    )
    .await;

    // Eagerly record invalidation when an approved, approval-gated, or agent-authored draft is edited
    if prev_approved_sha.is_some() || prev_req_flag == 1 || prev_author == "agent" {
        let actor = state.get_current_approval_actor().await;
        let next_ver = prev_version + 1;
        let (snap, sha) = crate::commands::agents::approval_audit::build_email_snapshot_from_db(
            &conn,
            &profile_id,
            &draft_id,
            false,
        )
        .await
        .map(|(_, s, h, _, _, _, _)| (s, h))
        .unwrap_or_else(|_| {
            crate::commands::agents::approval_audit::build_email_snapshot(
                &data.mailbox_id,
                &from_addr,
                &data.to_addrs,
                data.cc_addrs.as_deref(),
                data.subject.as_deref(),
                data.body_text.as_deref(),
                data.body_html.as_deref(),
                None,
                vec![],
            )
        });
        let _ = crate::commands::agents::approval_audit::record_approval_event(
            &conn,
            &profile_id,
            "email_send",
            prev_approved_hid.as_deref(),
            "inbox_messages",
            &draft_id,
            "invalidated",
            &actor,
            next_ver,
            &sha,
            &snap,
            Some("Content edited after approval; new approval required"),
            "desktop",
        )
        .await;
    }

    let _ = conn
        .execute(
            "UPDATE inbox_threads
             SET subject = COALESCE(NULLIF(?, ''), subject), updated_at = ?
             WHERE id = (SELECT thread_id FROM inbox_messages WHERE id = ? LIMIT 1)
               AND profile_id = ? AND labels_json LIKE '%\"DRAFT\"%'",
            crate::turso_params![
                data.subject.unwrap_or_default(),
                now,
                draft_id.clone(),
                profile_id.clone()
            ],
        )
        .await;

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_MESSAGE);
    let mut rows = conn
        .query(&sel, crate::turso_params![draft_id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Failed to fetch updated draft".into()),
    }
}

// ── inbox_update_message_status ───────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_update_message_status(
    message_id: String,
    send_status: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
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
// Human approves an agent-proposed draft (keeping send_status='draft' so CHECK
// stays valid and immediate inbox_send succeeds, while resolving any linked task).

#[tauri::command]
pub async fn inbox_approve_draft(
    message_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sel = format!(
        "{} WHERE id = ?1 AND profile_id = ?2 AND direction = 'out' AND author = 'agent' AND send_status = 'draft' LIMIT 1",
        SELECT_MESSAGE
    );
    let mut rows = conn
        .query(&sel, crate::turso_params![message_id.clone(), profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;
    let msg = match rows.next().await {
        Ok(Some(row)) => row_to_message(&row),
        _ => return Err("Draft not found or not in an approvable state (must be agent-authored outbound draft)".into()),
    };

    let actor = state.get_current_approval_actor().await;
    let actor_label = actor.display_label();
    let (content_version, snapshot_json, sha256, _, _, request_sha, _) =
        crate::commands::agents::approval_audit::build_email_snapshot_from_db(
            &conn,
            &profile_id,
            &message_id,
            false,
        )
        .await?;

    // If a pending approval request already captured a hash, verify content did not change while waiting
    if request_sha.is_some() {
        crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
            &conn,
            &profile_id,
            "email_send",
            None,
            "inbox_messages",
            &message_id,
            request_sha.as_deref(),
            content_version,
            &sha256,
            &snapshot_json,
            &actor,
            "approve",
            "desktop",
        )
        .await?;
    }

    let now = Utc::now().timestamp();
    let hist_id = crate::commands::agents::approval_audit::record_approval_event(
        &conn,
        &profile_id,
        "email_send",
        None,
        "inbox_messages",
        &message_id,
        "approved",
        &actor,
        content_version,
        &sha256,
        &snapshot_json,
        None,
        "desktop",
    )
    .await?;

    let _ = conn
        .execute(
            "UPDATE inbox_messages SET updated_at = ?1, updated_by = ?2, \
             approval_required = 1, approved_sha256 = ?3, approved_history_id = ?4, \
             approved_by = ?2, approved_at = ?1 \
             WHERE id = ?5 AND profile_id = ?6",
            crate::turso_params![now, actor_label, sha256, hist_id, message_id.clone(), profile_id.clone()],
        )
        .await;
    let _ = conn
        .execute(
            "UPDATE agent_tasks SET status = 'approved', is_read = 1, updated_at = ?1 \
             WHERE profile_id = ?2 AND agent_id = 'inbox' AND source_id = ?3 AND status = 'awaiting_approval'",
            crate::turso_params![now, profile_id, message_id],
        )
        .await;

    Ok(msg)
}

/// Delete a single outbound draft row (and its attachments) without touching inbound/sent emails in the thread.
#[tauri::command]
pub async fn inbox_delete_draft(
    draft_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT COALESCE(content_version, 1), COALESCE(approval_required, 0), approved_sha256, \
                    approved_history_id, COALESCE(author, '') \
             FROM inbox_messages \
             WHERE id = ?1 AND profile_id = ?2 AND direction = 'out' AND send_status = 'draft' LIMIT 1",
            crate::turso_params![draft_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let Some(r) = rows.next().await.map_err(|e| e.to_string())? else {
        return Err("Draft not found or already sent".into());
    };
    let ver = r.get::<i64>(0).unwrap_or(1);
    let req_flag = r.get::<i64>(1).unwrap_or(0);
    let approved_sha: Option<String> = r.get(2).unwrap_or(None);
    let approved_hid: Option<String> = r.get(3).unwrap_or(None);
    let author: String = r.get(4).unwrap_or_default();

    if approved_sha.is_some() || req_flag == 1 || author == "agent" {
        let actor = state.get_current_approval_actor().await;
        let (snap, sha) = crate::commands::agents::approval_audit::build_email_snapshot_from_db(
            &conn,
            &profile_id,
            &draft_id,
            false,
        )
        .await
        .map(|(_, s, h, _, _, _, _)| (s, h))
        .unwrap_or_else(|_| {
            let s = serde_json::json!({ "id": draft_id, "deleted": true }).to_string();
            let h = crate::commands::agents::approval_audit::sha256_str_hex(&s);
            (s, h)
        });
        let _ = crate::commands::agents::approval_audit::record_approval_event(
            &conn,
            &profile_id,
            "email_send",
            approved_hid.as_deref(),
            "inbox_messages",
            &draft_id,
            "invalidated",
            &actor,
            ver,
            &sha,
            &snap,
            Some("Draft deleted by user"),
            "desktop",
        )
        .await;
    }

    let _ = conn
        .execute(
            "DELETE FROM inbox_attachments WHERE message_id = ?1 AND profile_id = ?2",
            crate::turso_params![draft_id.clone(), profile_id.clone()],
        )
        .await;
    let deleted = conn
        .execute(
            "DELETE FROM inbox_messages WHERE id = ?1 AND profile_id = ?2 AND direction = 'out' AND send_status = 'draft'",
            crate::turso_params![draft_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let _ = conn
        .execute(
            "UPDATE agent_tasks SET status = 'cancelled', error = 'Draft deleted by user', updated_at = unixepoch() \
             WHERE profile_id = ?1 AND source_id = ?2 AND agent_id = 'inbox' AND status = 'awaiting_approval'",
            crate::turso_params![profile_id, draft_id],
        )
        .await;
    Ok(deleted > 0)
}

// ── inbox_reject_draft ────────────────────────────────────────────────────────
// Human rejects an agent-proposed draft: deletes the rejected draft row (since
// send_status has no 'rejected' enum and 'failed' means delivery failure) and
// records a 14-day cooldown so auto-draft does not immediately recreate it.

#[tauri::command]
pub async fn inbox_reject_draft(
    message_id: String,
    reason: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sel = format!(
        "{} WHERE id = ?1 AND profile_id = ?2 AND direction = 'out' AND author = 'agent' AND send_status = 'draft' LIMIT 1",
        SELECT_MESSAGE
    );
    let mut rows = conn
        .query(&sel, crate::turso_params![message_id.clone(), profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;
    let msg = match rows.next().await {
        Ok(Some(row)) => row_to_message(&row),
        _ => return Err("Draft not found or not rejectable".into()),
    };

    let now = Utc::now().timestamp();
    let err_note = reason.unwrap_or_else(|| "Rejected by human".into());
    let actor = state.get_current_approval_actor().await;

    // Record rejection snapshot before deleting the draft (best-effort if attachment bytes are broken)
    let (ver, snap, sha) = crate::commands::agents::approval_audit::build_email_snapshot_from_db(
        &conn,
        &profile_id,
        &message_id,
        false,
    )
    .await
    .map(|(v, s, h, _, _, _, _)| (v, s, h))
    .unwrap_or_else(|_| {
        let (s, h) = crate::commands::agents::approval_audit::build_email_snapshot(
            &msg.mailbox_id,
            &msg.from_addr,
            &msg.to_addrs,
            msg.cc_addrs.as_deref(),
            msg.subject.as_deref(),
            msg.body_text.as_deref(),
            msg.body_html.as_deref(),
            None,
            vec![],
        );
        (1, s, h)
    });
    let _ = crate::commands::agents::approval_audit::record_approval_event(
        &conn,
        &profile_id,
        "email_send",
        None,
        "inbox_messages",
        &message_id,
        "rejected",
        &actor,
        ver,
        &sha,
        &snap,
        Some(&err_note),
        "desktop",
    )
    .await;

    conn.execute(
        "DELETE FROM inbox_messages WHERE id = ?1 AND profile_id = ?2 AND direction = 'out' AND author = 'agent' AND send_status = 'draft'",
        crate::turso_params![message_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    if let Some(ref tid) = msg.thread_id {
        let _ = crate::commands::agents::tools::crm::record_rejection_cooldown(
            &conn,
            &profile_id,
            &format!("inbox_draft_reject:{tid}"),
            14,
        )
        .await;
    }

    let _ = conn
        .execute(
            "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, updated_at = ?2 \
             WHERE profile_id = ?3 AND agent_id = 'inbox' AND source_id = ?4 AND status = 'awaiting_approval'",
            crate::turso_params![err_note, now, profile_id, message_id],
        )
        .await;

    Ok(msg)
}

// ── inbox_schedule_send ───────────────────────────────────────────────────────
// Sets send_after timestamp on a draft for deferred delivery.
// send_status transitions to 'scheduled'. The background scheduler (P2) polls
// for scheduled messages where send_after <= now() and calls inbox_send.

#[tauri::command]
pub async fn inbox_schedule_send(
    message_id: String,
    send_after: i64,  // Unix timestamp (must be in the future)
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    if send_after <= now {
        return Err("send_after must be in the future".into());
    }

    let updated = conn
        .execute(
            "UPDATE inbox_messages SET send_status='scheduled', send_after=?, updated_by='human', updated_at=? \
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
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxMessage>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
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

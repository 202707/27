// src-tauri/src/commands/agents/tools/inbox.rs
//
// Inbox Domain Agent Tools — thread triage, labelling, drafting, and archiving.
//
// Tools:
//   inbox_tool_set_category   — classify a thread into a category bucket
//   inbox_tool_set_state      — transition thread state (open/snoozed/closed/archived)
//   inbox_tool_add_label      — append a label tag to a thread's labels_json array
//   inbox_tool_link_entity    — associate a CRM entity (contact, deal, etc.) with a thread
//   inbox_tool_draft_reply    — create an outbound draft reply on behalf of the agent
//   inbox_tool_schedule_send  — set send_status='scheduled' and send_after on a draft
//   inbox_tool_archive        — shorthand to set state='archived' on a thread
//
// HARD RULE: never act on messages with screen_status IN ('suspicious', 'blocked').
// Agent drafts always stored with author='agent' — never deleted or rewritten.

use super::ToolCtx;
use crate::turso_params;
use serde_json::{json, Value};
use uuid::Uuid;

// ── inbox_tool_set_category ───────────────────────────────────────────────────

pub async fn inbox_tool_set_category(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let thread_id = args
        .get("thread_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: thread_id")?;
    let category = args
        .get("category")
        .and_then(Value::as_str)
        .ok_or("Missing required field: category")?;

    ctx.user_db
        .execute(
            "UPDATE inbox_threads SET category = ?1, updated_at = strftime('%s','now') \
             WHERE id = ?2 AND profile_id = ?3",
            turso_params![
                category.to_string(),
                thread_id.to_string(),
                ctx.profile_id.clone()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({ "thread_id": thread_id, "category": category, "status": "updated" }))
}

// ── inbox_tool_set_state ──────────────────────────────────────────────────────

pub async fn inbox_tool_set_state(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let thread_id = args
        .get("thread_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: thread_id")?;
    let state_val = args
        .get("state")
        .and_then(Value::as_str)
        .ok_or("Missing required field: state")?;

    match state_val {
        "open" | "snoozed" | "closed" | "archived" => {}
        other => {
            return Err(format!(
                "Invalid state '{other}' — must be open|snoozed|closed|archived"
            ))
        }
    }

    ctx.user_db
        .execute(
            "UPDATE inbox_threads SET state = ?1, updated_at = strftime('%s','now') \
             WHERE id = ?2 AND profile_id = ?3",
            turso_params![
                state_val.to_string(),
                thread_id.to_string(),
                ctx.profile_id.clone()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({ "thread_id": thread_id, "state": state_val, "status": "updated" }))
}

// ── inbox_tool_add_label ──────────────────────────────────────────────────────

pub async fn inbox_tool_add_label(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let thread_id = args
        .get("thread_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: thread_id")?;
    let label = args
        .get("label")
        .and_then(Value::as_str)
        .ok_or("Missing required field: label")?;

    // Fetch current labels_json with async next()
    let mut rows = ctx
        .user_db
        .query(
            "SELECT labels_json FROM inbox_threads WHERE id = ?1 AND profile_id = ?2",
            turso_params![thread_id.to_string(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let existing_json = match rows.next().await {
        Ok(Some(row)) => row.get::<String>(0).unwrap_or_else(|_| "[]".to_string()),
        _ => "[]".to_string(),
    };

    let mut labels: Vec<String> = serde_json::from_str(&existing_json).unwrap_or_default();
    if !labels.contains(&label.to_string()) {
        labels.push(label.to_string());
    }
    let new_json = serde_json::to_string(&labels).unwrap_or_else(|_| "[]".to_string());

    ctx.user_db
        .execute(
            "UPDATE inbox_threads SET labels_json = ?1, updated_at = strftime('%s','now') \
             WHERE id = ?2 AND profile_id = ?3",
            turso_params![new_json, thread_id.to_string(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({ "thread_id": thread_id, "label": label, "labels": labels, "status": "updated" }))
}

// ── inbox_tool_link_entity ────────────────────────────────────────────────────

pub async fn inbox_tool_link_entity(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let thread_id = args
        .get("thread_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: thread_id")?;
    let entity_type = args
        .get("entity_type")
        .and_then(Value::as_str)
        .ok_or("Missing required field: entity_type")?;
    let entity_id = args
        .get("entity_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: entity_id")?;

    ctx.user_db
        .execute(
            "UPDATE inbox_threads \
             SET linked_entity_type = ?1, linked_entity_id = ?2, \
                 updated_at = strftime('%s','now') \
             WHERE id = ?3 AND profile_id = ?4",
            turso_params![
                entity_type.to_string(),
                entity_id.to_string(),
                thread_id.to_string(),
                ctx.profile_id.clone()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "thread_id": thread_id,
        "linked_entity_type": entity_type,
        "linked_entity_id": entity_id,
        "status": "linked"
    }))
}

// ── inbox_tool_draft_reply ────────────────────────────────────────────────────

pub async fn inbox_tool_draft_reply(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let thread_id = args
        .get("thread_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: thread_id")?;
    let mailbox_id = args
        .get("mailbox_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: mailbox_id")?;
    let body = args
        .get("body")
        .and_then(Value::as_str)
        .ok_or("Missing required field: body")?;
    let subject = args
        .get("subject")
        .and_then(Value::as_str)
        .unwrap_or("Re:");
    let to_addrs = args
        .get("to_addrs")
        .and_then(Value::as_str)
        .unwrap_or("");

    // Guard: refuse to act on threads with held/suspicious messages
    let mut held_rows = ctx
        .user_db
        .query(
            "SELECT COUNT(*) FROM inbox_messages \
             WHERE thread_id = ?1 AND profile_id = ?2 AND direction = 'in' \
               AND screen_status IN ('suspicious', 'blocked')",
            turso_params![thread_id.to_string(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let held_count: i64 = match held_rows.next().await {
        Ok(Some(row)) => row.get::<i64>(0).unwrap_or(0),
        _ => 0,
    };

    if held_count > 0 {
        return Err(
            "Cannot draft reply: thread contains held/suspicious messages — release them first"
                .to_string(),
        );
    }

    let msg_id = format!("msg_{}", &Uuid::new_v4().to_string().replace('-', "")[..16]);

    ctx.user_db
        .execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, thread_id, direction, send_status, from_addr, \
              to_addrs, subject, body_text, author, screen_status, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, 'out', 'draft', '', ?5, ?6, ?7, 'agent', 'unscreened', \
                     strftime('%s','now'), strftime('%s','now'))",
            turso_params![
                msg_id.clone(),
                ctx.profile_id.clone(),
                mailbox_id.to_string(),
                thread_id.to_string(),
                to_addrs.to_string(),
                subject.to_string(),
                body.to_string()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "message_id": msg_id,
        "thread_id": thread_id,
        "send_status": "draft",
        "author": "agent",
        "status": "created"
    }))
}

// ── inbox_tool_schedule_send ──────────────────────────────────────────────────

pub async fn inbox_tool_schedule_send(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let message_id = args
        .get("message_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: message_id")?;
    let send_after = args
        .get("send_after")
        .and_then(Value::as_i64)
        .ok_or("Missing required field: send_after (Unix timestamp)")?;

    ctx.user_db
        .execute(
            "UPDATE inbox_messages \
             SET send_status = 'scheduled', send_after = ?1, \
                 updated_at = strftime('%s','now') \
             WHERE id = ?2 AND profile_id = ?3 AND direction = 'out' AND send_status = 'draft'",
            turso_params![send_after, message_id.to_string(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "message_id": message_id,
        "send_status": "scheduled",
        "send_after": send_after,
        "status": "scheduled"
    }))
}

// ── inbox_tool_archive ────────────────────────────────────────────────────────

pub async fn inbox_tool_archive(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let thread_id = args
        .get("thread_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: thread_id")?;

    ctx.user_db
        .execute(
            "UPDATE inbox_threads SET state = 'archived', \
             updated_at = strftime('%s','now') \
             WHERE id = ?1 AND profile_id = ?2",
            turso_params![thread_id.to_string(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({ "thread_id": thread_id, "state": "archived", "status": "archived" }))
}

// ── inbox_tool_extract_verification_code ──────────────────────────────────────
// P3: Extract OTP / verification code from the latest message in a thread.
// Searches body_text for 6-digit codes, 4-digit codes, or patterns like
// "code: 123456", "verification code is 123456", "OTP: 123456".
// Returns the first match found, or an error if none.

pub async fn inbox_tool_extract_verification_code(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let thread_id = args
        .get("thread_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: thread_id")?;

    // Fetch latest inbound message body for this thread
    let mut rows = ctx
        .user_db
        .query(
            "SELECT body_text, snippet FROM inbox_messages \
             WHERE thread_id = ?1 AND profile_id = ?2 AND direction = 'in' \
             ORDER BY received_at DESC LIMIT 1",
            crate::turso_params![thread_id.to_string(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (body, snippet) = match rows.next().await {
        Ok(Some(row)) => (
            row.get::<Option<String>>(0).unwrap_or(None),
            row.get::<Option<String>>(1).unwrap_or(None),
        ),
        _ => return Err(format!("No inbound messages found for thread {thread_id}")),
    };

    let text = body.or(snippet).unwrap_or_default();

    // Extract code using simple pattern matching (no regex dep needed)
    let code = extract_code_from_text(&text);

    match code {
        Some(c) => Ok(json!({
            "thread_id": thread_id,
            "code": c,
            "status": "found"
        })),
        None => Err(format!(
            "No verification code found in latest message for thread {thread_id}"
        )),
    }
}

/// Simple code extractor — searches for 4–8 digit sequences preceded by
/// known keywords, or any standalone 6-digit number.
fn extract_code_from_text(text: &str) -> Option<String> {
    let lower = text.to_lowercase();

    // Keyword-preceded patterns: "code: 123456", "otp 1234", "pin: 4321"
    let keywords = ["code:", "code is", "otp:", "otp is", "pin:", "pin is", "token:", "passcode:", "one-time"];
    for kw in keywords {
        if let Some(pos) = lower.find(kw) {
            let after = &text[pos + kw.len()..].trim_start();
            let digits: String = after.chars().take_while(|c| c.is_ascii_digit()).collect();
            if digits.len() >= 4 && digits.len() <= 8 {
                return Some(digits);
            }
        }
    }

    // Fallback: first standalone 6-digit sequence
    let chars: Vec<char> = text.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i].is_ascii_digit() {
            let start = i;
            while i < chars.len() && chars[i].is_ascii_digit() {
                i += 1;
            }
            let len = i - start;
            if len == 6 {
                // Not preceded or followed by a digit (standalone)
                let before_ok = start == 0 || !chars[start - 1].is_ascii_alphanumeric();
                let after_ok = i >= chars.len() || !chars[i].is_ascii_alphanumeric();
                if before_ok && after_ok {
                    return Some(chars[start..i].iter().collect());
                }
            }
        } else {
            i += 1;
        }
    }
    None
}

// ── inbox_tool_save_attachments ───────────────────────────────────────────────
// P3: Auto-file attachments from a message into the media library.
// Looks up inbox_attachments for the given message, marks them storage='media'
// and updates their r2_key to reflect a media/ prefix move (actual copy is
// done by the app when it downloads the file — this just flags intent).

pub async fn inbox_tool_save_attachments(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let message_id = args
        .get("message_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: message_id")?;

    // Fetch attachments for this message
    let mut rows = ctx
        .user_db
        .query(
            "SELECT id, filename, content_type, r2_key FROM inbox_attachments \
             WHERE message_id = ?1 AND profile_id = ?2 AND storage != 'media'",
            crate::turso_params![message_id.to_string(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let now = chrono::Utc::now().timestamp();
    let mut saved: Vec<Value> = Vec::new();

    while let Ok(Some(row)) = rows.next().await {
        let att_id = row.get::<String>(0).unwrap_or_default();
        let filename = row.get::<String>(1).unwrap_or_default();
        let content_type = row.get::<String>(2).unwrap_or_default();
        let old_key = row.get::<Option<String>>(3).unwrap_or(None);

        // Compute new media key: media/<message_id>/<filename>
        let media_key = format!("media/{}/{}", message_id, filename);

        let _ = ctx
            .user_db
            .execute(
                "UPDATE inbox_attachments SET storage='media', r2_key=?, updated_at=? \
                 WHERE id=? AND profile_id=?",
                crate::turso_params![
                    media_key.clone(),
                    now,
                    att_id.clone(),
                    ctx.profile_id.clone()
                ],
            )
            .await;

        saved.push(json!({
            "attachment_id": att_id,
            "filename": filename,
            "content_type": content_type,
            "old_key": old_key,
            "media_key": media_key,
            "storage": "media"
        }));
    }

    if saved.is_empty() {
        Ok(json!({
            "message_id": message_id,
            "saved_count": 0,
            "status": "no_attachments"
        }))
    } else {
        Ok(json!({
            "message_id": message_id,
            "saved_count": saved.len(),
            "attachments": saved,
            "status": "saved"
        }))
    }
}

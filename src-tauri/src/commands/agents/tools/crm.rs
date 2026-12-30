// src-tauri/src/commands/agents/tools/crm.rs
//
// WHAT:  Transport-agnostic CRM agent tools for BusinessKit (in-app chat, MCP stdio, headless CLI).
// HOW:   Every function accepts `args: Value` and `ctx: &ToolCtx<'_>` (UserDB `&TursoConn` only).
//        Approval-gated writes queue structured proposals in `agent_tasks` (`status = 'awaiting_approval'`)
//        and are executed in Rust via `execute_approved_crm_action` when the human approves.
//        Draft tools save outbound drafts (`send_status = 'draft'`, `author = 'agent'`) into `inbox_messages`
//        and never send mail directly.
// FLOW:  tools/mod.rs -> crm::* -> TursoConn (UserDB, scoped by profile_id).
//        Keep in 1:1 parity with businesskit-agent/src/tools/crm.ts.

use super::ToolCtx;
use crate::db::turso::{TursoConn, TursoParam};
use crate::turso_params;
use serde_json::{json, Value};
use uuid::Uuid;

// ── Shared helpers ────────────────────────────────────────────────────────────

fn now_ts() -> i64 {
    chrono::Utc::now().timestamp()
}

fn new_id(prefix: &str) -> String {
    format!("{}_{}", prefix, &Uuid::new_v4().to_string().replace('-', "")[..12])
}

fn parse_ts_or_date(val: Option<&Value>) -> Option<i64> {
    let v = val?;
    if let Some(n) = v.as_i64() {
        return Some(if n > 20_000_000_000 { n / 1000 } else { n });
    }
    let s = v.as_str()?.trim();
    if s.is_empty() {
        return None;
    }
    if let Ok(n) = s.parse::<i64>() {
        return Some(if n > 20_000_000_000 { n / 1000 } else { n });
    }
    if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(s) {
        return Some(dt.timestamp());
    }
    if let Ok(d) = chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d") {
        return d
            .and_hms_opt(9, 0, 0)
            .map(|ndt| ndt.and_utc().timestamp());
    }
    None
}

/// Resolve a contact ID from an explicit `contact_id` or `email` reference.
async fn resolve_contact_id(
    conn: &TursoConn,
    profile_id: &str,
    contact_ref: &str,
) -> Result<(String, String, Option<String>, Option<String>), String> {
    let r = contact_ref.trim();
    if r.is_empty() {
        return Err("Missing contact identifier".to_string());
    }
    let mut rows = conn
        .query(
            "SELECT id, first_name, last_name, email, company FROM crm_contacts \
             WHERE profile_id = ?1 AND archived = 0 \
               AND (id = ?2 OR LOWER(email) = LOWER(?2)) LIMIT 1",
            turso_params![profile_id, r],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).map_err(|e| e.to_string())?;
        let first: String = row.get(1).unwrap_or_default();
        let last: String = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
        let email: Option<String> = row.get(3).unwrap_or(None);
        let company: Option<String> = row.get(4).unwrap_or(None);
        let full_name = format!("{} {}", first, last).trim().to_string();
        return Ok((id, full_name, email, company));
    }

    // Fallback fuzzy name match if unambiguous
    let like = format!("%{}%", r);
    let mut name_rows = conn
        .query(
            "SELECT id, first_name, last_name, email, company FROM crm_contacts \
             WHERE profile_id = ?1 AND archived = 0 \
               AND (LOWER(first_name || ' ' || COALESCE(last_name,'')) LIKE LOWER(?2) \
                    OR LOWER(first_name) LIKE LOWER(?2)) LIMIT 2",
            turso_params![profile_id, like],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut matches = Vec::new();
    while let Some(row) = name_rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).map_err(|e| e.to_string())?;
        let first: String = row.get(1).unwrap_or_default();
        let last: String = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
        let email: Option<String> = row.get(3).unwrap_or(None);
        let company: Option<String> = row.get(4).unwrap_or(None);
        matches.push((id, format!("{} {}", first, last).trim().to_string(), email, company));
    }
    if matches.len() == 1 {
        Ok(matches.remove(0))
    } else if matches.len() > 1 {
        Err(format!("Multiple contacts matched '{}'; pass exact contact_id or email", r))
    } else {
        Err(format!("Contact not found: {}", r))
    }
}

pub async fn get_crm_config_val(
    conn: &TursoConn,
    profile_id: &str,
    key: &str,
) -> Option<String> {
    let mut rows = conn
        .query(
            "SELECT config_val FROM crm_config WHERE profile_id = ?1 AND config_key = ?2 LIMIT 1",
            turso_params![profile_id, key],
        )
        .await
        .ok()?;
    if let Ok(Some(row)) = rows.next().await {
        return row.get::<String>(0).ok();
    }
    None
}

pub async fn set_crm_config_val(
    conn: &TursoConn,
    profile_id: &str,
    key: &str,
    val: &str,
) -> Result<(), String> {
    let id = new_id("cfg");
    let now = now_ts();
    // Delete-then-insert or ON CONFLICT works cleanly even if unique index is missing on older DBs
    let _ = conn
        .execute(
            "DELETE FROM crm_config WHERE profile_id = ?1 AND config_key = ?2",
            turso_params![profile_id, key],
        )
        .await;
    conn.execute(
        "INSERT INTO crm_config (id, profile_id, config_key, config_val, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5)",
        turso_params![id, profile_id, key, val, now],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Check if an approval signal is currently in rejection cooldown.
pub async fn is_in_rejection_cooldown(
    conn: &TursoConn,
    profile_id: &str,
    cooldown_key: &str,
) -> bool {
    if let Some(raw) = get_crm_config_val(conn, profile_id, "crm.rejected_cooldowns").await {
        if let Ok(map) = serde_json::from_str::<serde_json::Map<String, Value>>(&raw) {
            if let Some(until) = map.get(cooldown_key).and_then(Value::as_i64) {
                return until > now_ts();
            }
        }
    }
    false
}

/// Record a 14-day rejection cooldown for a signal key.
pub async fn record_rejection_cooldown(
    conn: &TursoConn,
    profile_id: &str,
    cooldown_key: &str,
    days: i64,
) -> Result<(), String> {
    let mut map = get_crm_config_val(conn, profile_id, "crm.rejected_cooldowns")
        .await
        .and_then(|s| serde_json::from_str::<serde_json::Map<String, Value>>(&s).ok())
        .unwrap_or_default();

    let now = now_ts();
    // Prune expired entries
    map.retain(|_, v| v.as_i64().unwrap_or(0) > now);
    map.insert(cooldown_key.to_string(), json!(now + days * 86_400));

    let serialized = serde_json::to_string(&map).unwrap_or_else(|_| "{}".to_string());
    set_crm_config_val(conn, profile_id, "crm.rejected_cooldowns", &serialized).await
}

/// Queue an approval-gated CRM proposal in `agent_tasks`.
pub async fn queue_approval_item(
    conn: &TursoConn,
    profile_id: &str,
    tool: &str,
    title: &str,
    args: Value,
    reason: &str,
    sources: Vec<String>,
    source_id: Option<&str>,
    idem_key: Option<&str>,
) -> Result<Value, String> {
    if let Some(k) = idem_key {
        if is_in_rejection_cooldown(conn, profile_id, k).await {
            return Ok(json!({
                "status": "skipped_cooldown",
                "action": tool,
                "title": title,
                "reason": "Previously rejected within cooldown window"
            }));
        }
        // Check if already awaiting approval
        let mut existing = conn
            .query(
                "SELECT id FROM agent_tasks WHERE profile_id = ?1 AND idempotency_key = ?2 \
                 AND status = 'awaiting_approval' LIMIT 1",
                turso_params![profile_id, k],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(row)) = existing.next().await {
            let existing_id: String = row.get(0).unwrap_or_default();
            return Ok(json!({
                "approval_id": existing_id,
                "status": "awaiting_approval",
                "action": tool,
                "title": title,
                "deduped": true
            }));
        }
    }

    let task_id = new_id("apr");
    let now = now_ts();
    let target_state =
        crate::commands::agents::approval_audit::load_crm_target_state(conn, profile_id, tool, &args)
            .await;
    let (snapshot_json, request_sha256) =
        crate::commands::agents::approval_audit::build_crm_proposal_snapshot(
            tool,
            &args,
            target_state.as_ref(),
        );
    let req_actor = crate::commands::agents::approval_audit::ApprovalActor::system("crm_agent");
    let entity_id = source_id.unwrap_or(&task_id);
    let request_history_id = crate::commands::agents::approval_audit::record_approval_event(
        conn,
        profile_id,
        "crm_approval",
        Some(&task_id),
        "crm",
        entity_id,
        "requested",
        &req_actor,
        1,
        &request_sha256,
        &snapshot_json,
        Some(reason),
        "agent",
    )
    .await
    .ok();

    let payload = json!({
        "tool": tool,
        "args": args,
        "reason": reason,
        "sources": sources,
        "cooldown_key": idem_key,
        "content_version": 1,
        "request_sha256": request_sha256,
        "request_history_id": request_history_id,
    });
    let input_str = payload.to_string();

    conn.execute(
        "INSERT OR IGNORE INTO agent_tasks \
         (id, agent_id, profile_id, title, input, status, task_type, source_id, idempotency_key, created_at, updated_at) \
         VALUES (?1, 'crm', ?2, ?3, ?4, 'awaiting_approval', 'crm_approval', ?5, ?6, ?7, ?7)",
        turso_params![
            task_id.clone(),
            profile_id,
            title,
            input_str,
            source_id.map(|s| s.to_string()),
            idem_key.map(|s| s.to_string()),
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({
        "approval_id": task_id,
        "status": "awaiting_approval",
        "action": tool,
        "title": title,
        "reason": reason,
        "sources": sources
    }))
}

async fn load_brand_voice(conn: &TursoConn, profile_id: &str) -> Option<String> {
    let mut voice = None;
    if let Ok(mut rows) = conn
        .query(
            "SELECT brand_voice, about_me, working_style FROM brand_foundation WHERE profile_id = ?1 LIMIT 1",
            turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            let bv: Option<String> = row.get(0).unwrap_or(None);
            let about: Option<String> = row.get(1).unwrap_or(None);
            let style: Option<String> = row.get(2).unwrap_or(None);
            let combined: Vec<String> = [bv, about, style]
                .into_iter()
                .flatten()
                .filter(|s| !s.trim().is_empty())
                .collect();
            if !combined.is_empty() {
                voice = Some(combined.join(" | "));
            }
        }
    }
    voice
}

/// Shared draft saver for `crm_draft_followup` and `crm_draft_payment_chase`.
/// Never sends mail; always inserts `send_status = 'draft'`, `author = 'agent'` in `inbox_messages`.
async fn save_inbox_draft_for_contact(
    conn: &TursoConn,
    profile_id: &str,
    contact_id: &str,
    to_email: &str,
    thread_id_opt: Option<&str>,
    mailbox_id_opt: Option<&str>,
    subject: &str,
    body: &str,
) -> Result<Value, String> {
    if to_email.trim().is_empty() {
        return Err("Contact has no email address — cannot create email draft".to_string());
    }

    // 1. Resolve mailbox
    let (mailbox_id, from_addr) = if let Some(mb) = mailbox_id_opt {
        let mut rows = conn
            .query(
                "SELECT id, address FROM inbox_mailboxes WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                turso_params![mb, profile_id],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
            (r.get::<String>(0).unwrap_or_default(), r.get::<String>(1).unwrap_or_default())
        } else {
            return Err(format!("Mailbox not found: {}", mb));
        }
    } else {
        let mut rows = conn
            .query(
                "SELECT id, address FROM inbox_mailboxes \
                 WHERE profile_id = ?1 AND is_active = 1 \
                 ORDER BY CASE WHEN purpose = 'general' THEN 0 ELSE 1 END, created_at ASC LIMIT 1",
                turso_params![profile_id],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
            (r.get::<String>(0).unwrap_or_default(), r.get::<String>(1).unwrap_or_default())
        } else {
            return Err("No active mailbox configured in Inbox — connect a mailbox first".to_string());
        }
    };

    // 2. Resolve or create thread
    let thread_id = if let Some(tid) = thread_id_opt {
        // Guard against held/suspicious messages
        let mut held = conn
            .query(
                "SELECT COUNT(*) FROM inbox_messages \
                 WHERE thread_id = ?1 AND profile_id = ?2 AND direction = 'in' \
                   AND screen_status IN ('suspicious', 'blocked')",
                turso_params![tid, profile_id],
            )
            .await
            .map_err(|e| e.to_string())?;
        let held_count = held
            .next()
            .await
            .ok()
            .flatten()
            .and_then(|r| r.get::<i64>(0).ok())
            .unwrap_or(0);
        if held_count > 0 {
            return Err("Refusing to draft on thread with suspicious/blocked inbound messages".to_string());
        }
        tid.to_string()
    } else {
        // Look up most recent linked thread
        let mut t_rows = conn
            .query(
                "SELECT id FROM inbox_threads \
                 WHERE profile_id = ?1 AND linked_entity_type = 'contact' AND linked_entity_id = ?2 \
                 ORDER BY last_message_at DESC LIMIT 1",
                turso_params![profile_id, contact_id],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(r) = t_rows.next().await.map_err(|e| e.to_string())? {
            let tid = r.get::<String>(0).unwrap_or_default();
            // Check held guard on discovered thread too
            let mut held = conn
                .query(
                    "SELECT COUNT(*) FROM inbox_messages \
                     WHERE thread_id = ?1 AND profile_id = ?2 AND direction = 'in' \
                       AND screen_status IN ('suspicious', 'blocked')",
                    turso_params![tid.clone(), profile_id],
                )
                .await
                .map_err(|e| e.to_string())?;
            let held_count = held
                .next()
                .await
                .ok()
                .flatten()
                .and_then(|r| r.get::<i64>(0).ok())
                .unwrap_or(0);
            if held_count > 0 {
                return Err("Refusing to draft on thread with suspicious/blocked inbound messages".to_string());
            }
            tid
        } else {
            let new_tid = new_id("th");
            let now = now_ts();
            let thread_key = format!("crm-draft-{}", new_tid);
            conn.execute(
                "INSERT INTO inbox_threads \
                 (id, profile_id, mailbox_id, thread_key, subject, last_message_at, \
                  message_count, is_unread, state, linked_entity_type, linked_entity_id, created_at, updated_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, 0, 'awaiting', 'contact', ?7, ?6, ?6)",
                turso_params![
                    new_tid.clone(),
                    profile_id,
                    mailbox_id.clone(),
                    thread_key,
                    subject,
                    now,
                    contact_id
                ],
            )
            .await
            .map_err(|e| e.to_string())?;
            new_tid
        }
    };

    // 3. Insert draft message (author='agent', send_status='draft')
    let msg_id = new_id("msg");
    let now = now_ts();
    let msg_id_header = format!("<{}@businesskit.app>", Uuid::new_v4());
    let to_addrs_json = serde_json::to_string(&vec![to_email.trim()]).unwrap_or_else(|_| "[]".to_string());
    let snippet: String = body.chars().take(120).collect();

    conn.execute(
        "INSERT INTO inbox_messages \
         (id, profile_id, thread_id, mailbox_id, source_mailbox_id, \
          provider_message_id, message_id_header, direction, author, from_addr, \
          to_addrs, subject, snippet, body_text, body_status, send_status, screen_status, \
          is_read, has_attachments, received_at, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?4, ?1, ?5, 'out', 'agent', ?6, ?7, ?8, ?9, ?10, 'ready', 'draft', 'clean', 1, 0, ?11, ?11)",
        turso_params![
            msg_id.clone(),
            profile_id,
            thread_id.clone(),
            mailbox_id.clone(),
            msg_id_header,
            from_addr,
            to_addrs_json,
            subject,
            snippet,
            body,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({
        "message_id": msg_id,
        "thread_id": thread_id,
        "mailbox_id": mailbox_id,
        "to": to_email.trim(),
        "subject": subject,
        "send_status": "draft",
        "author": "agent",
        "status": "draft_saved"
    }))
}

// ── Existing Tools (maintained + hardened) ────────────────────────────────────

pub async fn contact_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    super::helpers::run_idempotent_write(ctx, "contact_create", &args, || {
        contact_create_impl(args.clone(), ctx)
    })
    .await
}

async fn contact_create_impl(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let name = args
        .get("name")
        .and_then(Value::as_str)
        .ok_or("Missing required field: name")?;
    let email_opt = args
        .get("email")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());
    let phone_opt = args
        .get("phone")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let company_opt = args
        .get("company")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let job_title_opt = args
        .get("job_title")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let notes_opt = args
        .get("notes")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let status = args
        .get("status")
        .and_then(Value::as_str)
        .unwrap_or("lead");
    let source = args
        .get("source")
        .and_then(Value::as_str)
        .unwrap_or("manual");
    let tags = args
        .get("tags")
        .map(|t| t.to_string())
        .unwrap_or_else(|| "[]".to_string());

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    // Check existing by email to avoid colliding on idx_crm_contacts_email_unique
    if let Some(ref em) = email_opt {
        let mut existing = conn
            .query(
                "SELECT id FROM crm_contacts WHERE profile_id = ?1 AND LOWER(email) = LOWER(?2) LIMIT 1",
                turso_params![profile_id, em.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(row) = existing.next().await.map_err(|e| e.to_string())? {
            let existing_id: String = row.get(0).unwrap_or_default();
            return Ok(json!({
                "contact_id": existing_id,
                "name": name,
                "email": em,
                "status": "already_exists"
            }));
        }
    }

    let parts: Vec<&str> = name.split_whitespace().collect();
    let first_name = parts.first().copied().unwrap_or(name);
    let last_name: Option<String> = if parts.len() > 1 {
        Some(parts[1..].join(" "))
    } else {
        None
    };

    let contact_id = new_id("ct");

    conn.execute(
        "INSERT INTO crm_contacts \
         (id, profile_id, first_name, last_name, email, phone, company, job_title, notes, tags, \
          status, outreach_status, source, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 'new', ?12, strftime('%s','now'), strftime('%s','now'))",
        turso_params![
            contact_id.clone(),
            profile_id,
            first_name,
            last_name,
            email_opt.clone(),
            phone_opt.clone(),
            company_opt,
            job_title_opt,
            notes_opt,
            tags,
            status,
            source
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({
        "contact_id": contact_id,
        "name": name,
        "email": email_opt,
        "phone": phone_opt,
        "status": "created"
    }))
}

pub async fn contact_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_id = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let fields = args
        .get("fields")
        .and_then(Value::as_object)
        .ok_or("Missing required field: fields")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    if fields.is_empty() {
        return Ok(json!({ "contact_id": contact_id, "status": "no_changes" }));
    }

    let mut set_clauses = Vec::new();
    let mut params: Vec<TursoParam> = Vec::new();
    let mut idx = 1;

    for (k, v) in fields {
        if v.is_null() {
            continue;
        }
        let val_str = match v {
            Value::String(s) => s.clone(),
            Value::Number(n) => n.to_string(),
            Value::Bool(b) => if *b { "1".into() } else { "0".into() },
            other => other.to_string(),
        };

        match k.as_str() {
            "first_name" | "last_name" | "email" | "phone" | "company" | "job_title"
            | "website" | "bio" | "status" | "outreach_status" | "notes" | "agent_notes"
            | "tags" | "next_action" | "icp_match" | "urgency" | "buying_intent" => {
                set_clauses.push(format!("{} = ?{}", k, idx));
                params.push(TursoParam::Text(val_str));
                idx += 1;
            }
            "lead_score" | "next_follow_up_at" => {
                if let Ok(n) = val_str.parse::<i64>() {
                    set_clauses.push(format!("{} = ?{}", k, idx));
                    params.push(TursoParam::Integer(n));
                    idx += 1;
                }
            }
            _ => {}
        }
    }

    if set_clauses.is_empty() {
        return Err("No valid contact fields provided to update".into());
    }

    set_clauses.push("updated_at = strftime('%s','now')".to_string());

    let sql = format!(
        "UPDATE crm_contacts SET {} WHERE profile_id = ?{} AND (id = ?{} OR LOWER(email) = LOWER(?{}))",
        set_clauses.join(", "),
        idx,
        idx + 1,
        idx + 1
    );
    params.push(TursoParam::Text(profile_id.to_string()));
    params.push(TursoParam::Text(contact_id.to_string()));

    conn.execute(&sql, params).await.map_err(|e| e.to_string())?;

    Ok(json!({ "contact_id": contact_id, "status": "updated" }))
}

// ── Read Tools (no approval) ──────────────────────────────────────────────────

pub async fn crm_search_contacts(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let query_str = args.get("query").and_then(Value::as_str).map(|s| s.trim()).filter(|s| !s.is_empty());
    let email = args.get("email").and_then(Value::as_str).map(|s| s.trim()).filter(|s| !s.is_empty());
    let company = args.get("company").and_then(Value::as_str).map(|s| s.trim()).filter(|s| !s.is_empty());
    let tag = args.get("tag").and_then(Value::as_str).map(|s| s.trim()).filter(|s| !s.is_empty());
    let status = args.get("status").and_then(Value::as_str).map(|s| s.trim()).filter(|s| !s.is_empty());
    let lc_before = parse_ts_or_date(args.get("last_contacted_before"));
    let lc_after = parse_ts_or_date(args.get("last_contacted_after"));
    let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(20).clamp(1, 50);

    let mut conds = vec!["profile_id = ?1".to_string(), "archived = 0".to_string()];
    let mut params: Vec<TursoParam> = vec![TursoParam::Text(profile_id.clone())];
    let mut idx = 2usize;

    if let Some(q) = query_str {
        conds.push(format!(
            "(LOWER(first_name || ' ' || COALESCE(last_name,'')) LIKE LOWER(?{0}) \
              OR LOWER(COALESCE(email,'')) LIKE LOWER(?{0}) \
              OR LOWER(COALESCE(company,'')) LIKE LOWER(?{0}))",
            idx
        ));
        params.push(TursoParam::Text(format!("%{}%", q)));
        idx += 1;
    }
    if let Some(em) = email {
        conds.push(format!("LOWER(COALESCE(email,'')) LIKE LOWER(?{})", idx));
        params.push(TursoParam::Text(format!("%{}%", em)));
        idx += 1;
    }
    if let Some(co) = company {
        conds.push(format!("LOWER(COALESCE(company,'')) LIKE LOWER(?{})", idx));
        params.push(TursoParam::Text(format!("%{}%", co)));
        idx += 1;
    }
    if let Some(t) = tag {
        conds.push(format!("LOWER(tags) LIKE LOWER(?{})", idx));
        params.push(TursoParam::Text(format!("%\"{}%", t)));
        idx += 1;
    }
    if let Some(st) = status {
        conds.push(format!("status = ?{}", idx));
        params.push(TursoParam::Text(st.to_string()));
        idx += 1;
    }
    if let Some(ts) = lc_before {
        conds.push(format!("COALESCE(last_contacted_at, last_activity_at, 0) < ?{}", idx));
        params.push(TursoParam::Integer(ts));
        idx += 1;
    }
    if let Some(ts) = lc_after {
        conds.push(format!("COALESCE(last_contacted_at, last_activity_at, 0) >= ?{}", idx));
        params.push(TursoParam::Integer(ts));
        idx += 1;
    }

    let sql = format!(
        "SELECT id, first_name, last_name, email, phone, company, status, outreach_status, \
                tags, lead_score, last_contacted_at, last_activity_at \
         FROM crm_contacts WHERE {} \
         ORDER BY COALESCE(last_contacted_at, last_activity_at, updated_at) DESC LIMIT ?{}",
        conds.join(" AND "),
        idx
    );
    params.push(TursoParam::Integer(limit));

    let mut rows = conn.query(&sql, params).await.map_err(|e| e.to_string())?;
    let mut results = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let first: String = row.get(1).unwrap_or_default();
        let last: String = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
        results.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "name": format!("{} {}", first, last).trim().to_string(),
            "email": row.get::<Option<String>>(3).unwrap_or(None),
            "phone": row.get::<Option<String>>(4).unwrap_or(None),
            "company": row.get::<Option<String>>(5).unwrap_or(None),
            "status": row.get::<String>(6).unwrap_or_default(),
            "outreach_status": row.get::<String>(7).unwrap_or_default(),
            "tags": row.get::<String>(8).unwrap_or_else(|_| "[]".into()),
            "lead_score": row.get::<i64>(9).unwrap_or(0),
            "last_contacted_at": row.get::<Option<i64>>(10).unwrap_or(None),
            "last_activity_at": row.get::<Option<i64>>(11).unwrap_or(None),
        }));
    }

    Ok(json!({
        "count": results.len(),
        "contacts": results
    }))
}

pub async fn crm_get_contact(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let ref_val = args
        .get("contact_id")
        .or_else(|| args.get("email"))
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id (or email)")?;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let (contact_id, _, _, _) = resolve_contact_id(conn, profile_id, ref_val).await?;

    let mut c_rows = conn
        .query(
            "SELECT id, first_name, last_name, email, phone, company, job_title, website, \
                    status, outreach_status, tags, notes, agent_notes, lead_score, icp_match, \
                    urgency, next_action, next_follow_up_at, last_contacted_at, last_activity_at, \
                    total_spent_cents, total_purchases, created_at \
             FROM crm_contacts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            turso_params![contact_id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let c_row = c_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Contact not found: {}", contact_id))?;

    let first: String = c_row.get(1).unwrap_or_default();
    let last: String = c_row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
    let email_opt: Option<String> = c_row.get(3).unwrap_or(None);

    let contact_json = json!({
        "id": c_row.get::<String>(0).unwrap_or_default(),
        "name": format!("{} {}", first, last).trim().to_string(),
        "email": email_opt,
        "phone": c_row.get::<Option<String>>(4).unwrap_or(None),
        "company": c_row.get::<Option<String>>(5).unwrap_or(None),
        "job_title": c_row.get::<Option<String>>(6).unwrap_or(None),
        "website": c_row.get::<Option<String>>(7).unwrap_or(None),
        "status": c_row.get::<String>(8).unwrap_or_default(),
        "outreach_status": c_row.get::<String>(9).unwrap_or_default(),
        "tags": c_row.get::<String>(10).unwrap_or_else(|_| "[]".into()),
        "notes": c_row.get::<Option<String>>(11).unwrap_or(None),
        "agent_notes": c_row.get::<Option<String>>(12).unwrap_or(None),
        "lead_score": c_row.get::<i64>(13).unwrap_or(0),
        "icp_match": c_row.get::<String>(14).unwrap_or_default(),
        "urgency": c_row.get::<String>(15).unwrap_or_default(),
        "next_action": c_row.get::<Option<String>>(16).unwrap_or(None),
        "next_follow_up_at": c_row.get::<Option<i64>>(17).unwrap_or(None),
        "last_contacted_at": c_row.get::<Option<i64>>(18).unwrap_or(None),
        "last_activity_at": c_row.get::<Option<i64>>(19).unwrap_or(None),
        "total_spent_cents": c_row.get::<i64>(20).unwrap_or(0),
        "total_purchases": c_row.get::<i64>(21).unwrap_or(0),
    });

    // Deals
    let mut deals = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, title, value_cents, currency, stage, probability, expected_close_at \
             FROM crm_deals WHERE profile_id = ?1 AND contact_id = ?2 ORDER BY created_at DESC LIMIT 10",
            turso_params![profile_id, contact_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            deals.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "title": r.get::<String>(1).unwrap_or_default(),
                "value_cents": r.get::<i64>(2).unwrap_or(0),
                "currency": r.get::<String>(3).unwrap_or_else(|_| "usd".into()),
                "stage": r.get::<String>(4).unwrap_or_default(),
                "probability": r.get::<i64>(5).unwrap_or(0),
                "expected_close_at": r.get::<Option<i64>>(6).unwrap_or(None),
            }));
        }
    }

    // Recent activities
    let mut activities = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, type, direction, sender, subject, body, outcome, source_thread_id, occurred_at \
             FROM crm_activities WHERE profile_id = ?1 AND contact_id = ?2 ORDER BY occurred_at DESC LIMIT 15",
            turso_params![profile_id, contact_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            activities.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "type": r.get::<String>(1).unwrap_or_default(),
                "direction": r.get::<String>(2).unwrap_or_default(),
                "author": r.get::<String>(3).unwrap_or_default(),
                "subject": r.get::<Option<String>>(4).unwrap_or(None),
                "summary": r.get::<Option<String>>(5).unwrap_or(None),
                "outcome": r.get::<Option<String>>(6).unwrap_or(None),
                "source_thread_id": r.get::<Option<String>>(7).unwrap_or(None),
                "occurred_at": r.get::<i64>(8).unwrap_or(0),
            }));
        }
    }

    // Notes
    let mut notes = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, deal_id, body, pinned, created_at FROM crm_notes \
             WHERE profile_id = ?1 AND contact_id = ?2 ORDER BY pinned DESC, created_at DESC LIMIT 10",
            turso_params![profile_id, contact_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            notes.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "deal_id": r.get::<Option<String>>(1).unwrap_or(None),
                "body": r.get::<String>(2).unwrap_or_default(),
                "pinned": r.get::<i64>(3).unwrap_or(0) != 0,
                "created_at": r.get::<i64>(4).unwrap_or(0),
            }));
        }
    }

    // Open tasks
    let mut open_tasks = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, title, due_at, priority, status FROM crm_tasks \
             WHERE profile_id = ?1 AND contact_id = ?2 AND status = 'open' ORDER BY due_at ASC LIMIT 10",
            turso_params![profile_id, contact_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            open_tasks.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "title": r.get::<String>(1).unwrap_or_default(),
                "due_at": r.get::<Option<i64>>(2).unwrap_or(None),
                "priority": r.get::<String>(3).unwrap_or_default(),
                "status": r.get::<String>(4).unwrap_or_default(),
            }));
        }
    }

    // Linked shop_customers / shop_vendors
    let mut linked_customer = Value::Null;
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, name, credit_used, total_orders, total_spent FROM shop_customers \
             WHERE profile_id = ?1 AND (contact_id = ?2 OR (?3 IS NOT NULL AND LOWER(email) = LOWER(?3))) LIMIT 1",
            turso_params![profile_id, contact_id.clone(), email_opt.clone()],
        )
        .await
    {
        if let Ok(Some(r)) = rows.next().await {
            linked_customer = json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "name": r.get::<String>(1).unwrap_or_default(),
                "credit_used": r.get::<f64>(2).unwrap_or(0.0),
                "total_orders": r.get::<i64>(3).unwrap_or(0),
                "total_spent": r.get::<f64>(4).unwrap_or(0.0),
            });
        }
    }

    let mut linked_vendor = Value::Null;
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, name, credit_used, payment_terms FROM shop_vendors \
             WHERE profile_id = ?1 AND (contact_id = ?2 OR (?3 IS NOT NULL AND LOWER(email) = LOWER(?3))) LIMIT 1",
            turso_params![profile_id, contact_id.clone(), email_opt.clone()],
        )
        .await
    {
        if let Ok(Some(r)) = rows.next().await {
            linked_vendor = json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "name": r.get::<String>(1).unwrap_or_default(),
                "credit_used": r.get::<f64>(2).unwrap_or(0.0),
                "payment_terms": r.get::<String>(3).unwrap_or_default(),
            });
        }
    }

    // Recent threads (exclude threads with held messages from agent view)
    let mut threads = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT t.id, t.subject, t.state, t.category, t.last_message_at, t.agent_summary \
             FROM inbox_threads t \
             WHERE t.profile_id = ?1 AND t.linked_entity_type = 'contact' AND t.linked_entity_id = ?2 \
               AND NOT EXISTS (SELECT 1 FROM inbox_messages m WHERE m.thread_id = t.id AND m.screen_status IN ('suspicious','blocked')) \
             ORDER BY t.last_message_at DESC LIMIT 8",
            turso_params![profile_id, contact_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            threads.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "subject": r.get::<Option<String>>(1).unwrap_or(None),
                "state": r.get::<String>(2).unwrap_or_default(),
                "category": r.get::<Option<String>>(3).unwrap_or(None),
                "last_message_at": r.get::<i64>(4).unwrap_or(0),
                "agent_summary": r.get::<Option<String>>(5).unwrap_or(None),
            }));
        }
    }

    // Open invoices from crm_invoices
    let mut open_invoices = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, invoice_number, status, total_cents, currency, due_at \
             FROM crm_invoices WHERE profile_id = ?1 AND contact_id = ?2 \
               AND status IN ('draft','sent','viewed','overdue') ORDER BY created_at DESC LIMIT 10",
            turso_params![profile_id, contact_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            open_invoices.push(json!({
                "source": "crm_invoices",
                "id": r.get::<String>(0).unwrap_or_default(),
                "number": r.get::<String>(1).unwrap_or_default(),
                "status": r.get::<String>(2).unwrap_or_default(),
                "total_cents": r.get::<i64>(3).unwrap_or(0),
                "currency": r.get::<String>(4).unwrap_or_else(|_| "usd".into()),
                "due_at": r.get::<Option<i64>>(5).unwrap_or(None),
            }));
        }
    }

    Ok(json!({
        "contact": contact_json,
        "deals": deals,
        "activities": activities,
        "notes": notes,
        "open_tasks": open_tasks,
        "linked_customer": linked_customer,
        "linked_vendor": linked_vendor,
        "recent_threads": threads,
        "open_invoices": open_invoices
    }))
}

pub async fn crm_list_deals(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let contact_id = args.get("contact_id").and_then(Value::as_str).filter(|s| !s.trim().is_empty());
    let stage = args.get("stage").and_then(Value::as_str).filter(|s| !s.trim().is_empty());
    let open_only = args.get("open_only").and_then(Value::as_bool).unwrap_or(false);
    let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(25).clamp(1, 50);

    let mut conds = vec!["d.profile_id = ?1".to_string()];
    let mut params: Vec<TursoParam> = vec![TursoParam::Text(profile_id.clone())];
    let mut idx = 2usize;

    if let Some(cid) = contact_id {
        conds.push(format!("d.contact_id = ?{}", idx));
        params.push(TursoParam::Text(cid.to_string()));
        idx += 1;
    }
    if let Some(st) = stage {
        conds.push(format!("d.stage = ?{}", idx));
        params.push(TursoParam::Text(st.to_string()));
        idx += 1;
    }
    if open_only {
        conds.push("d.stage NOT IN ('won', 'lost')".to_string());
    }

    let sql = format!(
        "SELECT d.id, d.contact_id, d.title, d.value_cents, d.currency, d.stage, \
                d.probability, d.expected_close_at, d.updated_at, \
                c.first_name, c.last_name, c.company \
         FROM crm_deals d \
         LEFT JOIN crm_contacts c ON c.id = d.contact_id AND c.profile_id = d.profile_id \
         WHERE {} ORDER BY d.updated_at DESC LIMIT ?{}",
        conds.join(" AND "),
        idx
    );
    params.push(TursoParam::Integer(limit));

    let mut rows = conn.query(&sql, params).await.map_err(|e| e.to_string())?;
    let mut deals = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let f: String = r.get::<Option<String>>(9).unwrap_or(None).unwrap_or_default();
        let l: String = r.get::<Option<String>>(10).unwrap_or(None).unwrap_or_default();
        deals.push(json!({
            "id": r.get::<String>(0).unwrap_or_default(),
            "contact_id": r.get::<String>(1).unwrap_or_default(),
            "contact_name": format!("{} {}", f, l).trim().to_string(),
            "company": r.get::<Option<String>>(11).unwrap_or(None),
            "title": r.get::<String>(2).unwrap_or_default(),
            "value_cents": r.get::<i64>(3).unwrap_or(0),
            "currency": r.get::<String>(4).unwrap_or_else(|_| "usd".into()),
            "stage": r.get::<String>(5).unwrap_or_default(),
            "probability": r.get::<i64>(6).unwrap_or(0),
            "expected_close_at": r.get::<Option<i64>>(7).unwrap_or(None),
            "updated_at": r.get::<i64>(8).unwrap_or(0),
        }));
    }

    Ok(json!({ "count": deals.len(), "deals": deals }))
}

pub async fn crm_get_deal(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let deal_id = args
        .get("deal_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: deal_id")?;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let mut rows = conn
        .query(
            "SELECT id, contact_id, title, value_cents, currency, stage, probability, \
                    expected_close_at, closed_at, lost_reason, notes, agent_notes, line_items, \
                    created_at, updated_at \
             FROM crm_deals WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            turso_params![deal_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let r = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Deal not found: {}", deal_id))?;

    let contact_id: String = r.get(1).unwrap_or_default();
    let deal = json!({
        "id": r.get::<String>(0).unwrap_or_default(),
        "contact_id": contact_id.clone(),
        "title": r.get::<String>(2).unwrap_or_default(),
        "value_cents": r.get::<i64>(3).unwrap_or(0),
        "currency": r.get::<String>(4).unwrap_or_else(|_| "usd".into()),
        "stage": r.get::<String>(5).unwrap_or_default(),
        "probability": r.get::<i64>(6).unwrap_or(0),
        "expected_close_at": r.get::<Option<i64>>(7).unwrap_or(None),
        "closed_at": r.get::<Option<i64>>(8).unwrap_or(None),
        "lost_reason": r.get::<Option<String>>(9).unwrap_or(None),
        "notes": r.get::<Option<String>>(10).unwrap_or(None),
        "agent_notes": r.get::<Option<String>>(11).unwrap_or(None),
        "line_items": r.get::<String>(12).unwrap_or_else(|_| "[]".into()),
        "created_at": r.get::<i64>(13).unwrap_or(0),
        "updated_at": r.get::<i64>(14).unwrap_or(0),
    });

    let mut activities = Vec::new();
    if let Ok(mut a_rows) = conn
        .query(
            "SELECT id, type, direction, sender, subject, body, occurred_at \
             FROM crm_activities WHERE profile_id = ?1 AND deal_id = ?2 ORDER BY occurred_at DESC LIMIT 10",
            turso_params![profile_id, deal_id],
        )
        .await
    {
        while let Ok(Some(ar)) = a_rows.next().await {
            activities.push(json!({
                "id": ar.get::<String>(0).unwrap_or_default(),
                "type": ar.get::<String>(1).unwrap_or_default(),
                "direction": ar.get::<String>(2).unwrap_or_default(),
                "author": ar.get::<String>(3).unwrap_or_default(),
                "subject": ar.get::<Option<String>>(4).unwrap_or(None),
                "summary": ar.get::<Option<String>>(5).unwrap_or(None),
                "occurred_at": ar.get::<i64>(6).unwrap_or(0),
            }));
        }
    }

    let mut proposals = Vec::new();
    if let Ok(mut p_rows) = conn
        .query(
            "SELECT id, title, status, payment_amount_cents, sent_at, signed_at \
             FROM crm_proposals WHERE profile_id = ?1 AND deal_id = ?2 ORDER BY created_at DESC LIMIT 5",
            turso_params![profile_id, deal_id],
        )
        .await
    {
        while let Ok(Some(pr)) = p_rows.next().await {
            proposals.push(json!({
                "id": pr.get::<String>(0).unwrap_or_default(),
                "title": pr.get::<String>(1).unwrap_or_default(),
                "status": pr.get::<String>(2).unwrap_or_default(),
                "payment_amount_cents": pr.get::<Option<i64>>(3).unwrap_or(None),
                "sent_at": pr.get::<Option<i64>>(4).unwrap_or(None),
                "signed_at": pr.get::<Option<i64>>(5).unwrap_or(None),
            }));
        }
    }

    Ok(json!({
        "deal": deal,
        "activities": activities,
        "proposals": proposals
    }))
}

pub async fn crm_list_tasks(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let status = args.get("status").and_then(Value::as_str).unwrap_or("open");
    let contact_id = args.get("contact_id").and_then(Value::as_str).filter(|s| !s.trim().is_empty());
    let overdue_only = args.get("overdue_only").and_then(Value::as_bool).unwrap_or(false);
    let due_before = parse_ts_or_date(args.get("due_before"));
    let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(25).clamp(1, 50);

    let now = now_ts();
    let mut conds = vec!["t.profile_id = ?1".to_string()];
    let mut params: Vec<TursoParam> = vec![TursoParam::Text(profile_id.clone())];
    let mut idx = 2usize;

    if status != "all" {
        conds.push(format!("t.status = ?{}", idx));
        params.push(TursoParam::Text(status.to_string()));
        idx += 1;
    }
    if let Some(cid) = contact_id {
        conds.push(format!("t.contact_id = ?{}", idx));
        params.push(TursoParam::Text(cid.to_string()));
        idx += 1;
    }
    if overdue_only {
        conds.push(format!("t.due_at IS NOT NULL AND t.due_at < ?{}", idx));
        params.push(TursoParam::Integer(now));
        idx += 1;
    } else if let Some(db) = due_before {
        conds.push(format!("t.due_at IS NOT NULL AND t.due_at <= ?{}", idx));
        params.push(TursoParam::Integer(db));
        idx += 1;
    }

    let sql = format!(
        "SELECT t.id, t.contact_id, t.deal_id, t.title, t.description, t.due_at, t.priority, t.status, \
                c.first_name, c.last_name, c.email \
         FROM crm_tasks t \
         LEFT JOIN crm_contacts c ON c.id = t.contact_id AND c.profile_id = t.profile_id \
         WHERE {} ORDER BY COALESCE(t.due_at, 9999999999) ASC LIMIT ?{}",
        conds.join(" AND "),
        idx
    );
    params.push(TursoParam::Integer(limit));

    let mut rows = conn.query(&sql, params).await.map_err(|e| e.to_string())?;
    let mut tasks = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let f: String = r.get::<Option<String>>(8).unwrap_or(None).unwrap_or_default();
        let l: String = r.get::<Option<String>>(9).unwrap_or(None).unwrap_or_default();
        let due_at = r.get::<Option<i64>>(5).unwrap_or(None);
        tasks.push(json!({
            "id": r.get::<String>(0).unwrap_or_default(),
            "contact_id": r.get::<Option<String>>(1).unwrap_or(None),
            "contact_name": format!("{} {}", f, l).trim().to_string(),
            "contact_email": r.get::<Option<String>>(10).unwrap_or(None),
            "deal_id": r.get::<Option<String>>(2).unwrap_or(None),
            "title": r.get::<String>(3).unwrap_or_default(),
            "description": r.get::<Option<String>>(4).unwrap_or(None),
            "due_at": due_at,
            "is_overdue": due_at.map(|d| d < now).unwrap_or(false),
            "priority": r.get::<String>(6).unwrap_or_default(),
            "status": r.get::<String>(7).unwrap_or_default(),
        }));
    }

    Ok(json!({ "count": tasks.len(), "tasks": tasks }))
}

pub async fn crm_list_stale(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let default_days = get_crm_config_val(conn, profile_id, "crm.stale_days")
        .await
        .and_then(|s| s.parse::<i64>().ok())
        .unwrap_or(14);
    let days = args.get("days").and_then(Value::as_i64).unwrap_or(default_days).max(1);
    let include_deals = args.get("include_deals").and_then(Value::as_bool).unwrap_or(true);
    let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(20).clamp(1, 50);

    let now = now_ts();
    let cutoff = now - days * 86_400;

    let mut stale_contacts = Vec::new();
    let mut c_rows = conn
        .query(
            "SELECT id, first_name, last_name, email, company, status, \
                    COALESCE(last_contacted_at, last_activity_at, updated_at) AS last_ts \
             FROM crm_contacts \
             WHERE profile_id = ?1 AND archived = 0 \
               AND COALESCE(last_contacted_at, last_activity_at, updated_at) < ?2 \
             ORDER BY last_ts ASC LIMIT ?3",
            turso_params![profile_id, cutoff, limit],
        )
        .await
        .map_err(|e| e.to_string())?;

    while let Some(r) = c_rows.next().await.map_err(|e| e.to_string())? {
        let f: String = r.get(1).unwrap_or_default();
        let l: String = r.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
        let last_ts = r.get::<i64>(6).unwrap_or(0);
        stale_contacts.push(json!({
            "id": r.get::<String>(0).unwrap_or_default(),
            "name": format!("{} {}", f, l).trim().to_string(),
            "email": r.get::<Option<String>>(3).unwrap_or(None),
            "company": r.get::<Option<String>>(4).unwrap_or(None),
            "status": r.get::<String>(5).unwrap_or_default(),
            "last_activity_at": last_ts,
            "days_silent": ((now - last_ts).max(0)) / 86_400,
        }));
    }

    let mut stale_deals = Vec::new();
    if include_deals {
        let mut d_rows = conn
            .query(
                "SELECT d.id, d.contact_id, d.title, d.stage, d.value_cents, d.currency, d.updated_at, \
                        c.first_name, c.last_name \
                 FROM crm_deals d \
                 LEFT JOIN crm_contacts c ON c.id = d.contact_id AND c.profile_id = d.profile_id \
                 WHERE d.profile_id = ?1 AND d.stage NOT IN ('won','lost') AND d.updated_at < ?2 \
                 ORDER BY d.updated_at ASC LIMIT ?3",
                turso_params![profile_id, cutoff, limit],
            )
            .await
            .map_err(|e| e.to_string())?;

        while let Some(r) = d_rows.next().await.map_err(|e| e.to_string())? {
            let f: String = r.get::<Option<String>>(7).unwrap_or(None).unwrap_or_default();
            let l: String = r.get::<Option<String>>(8).unwrap_or(None).unwrap_or_default();
            let upd = r.get::<i64>(6).unwrap_or(0);
            stale_deals.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "contact_id": r.get::<String>(1).unwrap_or_default(),
                "contact_name": format!("{} {}", f, l).trim().to_string(),
                "title": r.get::<String>(2).unwrap_or_default(),
                "stage": r.get::<String>(3).unwrap_or_default(),
                "value_cents": r.get::<i64>(4).unwrap_or(0),
                "currency": r.get::<String>(5).unwrap_or_else(|_| "usd".into()),
                "days_silent": ((now - upd).max(0)) / 86_400,
            }));
        }
    }

    Ok(json!({
        "threshold_days": days,
        "stale_contacts": stale_contacts,
        "stale_deals": stale_deals
    }))
}

pub async fn crm_get_client_billing(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let ref_val = args
        .get("contact_id")
        .or_else(|| args.get("email"))
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id (or email)")?;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let now = now_ts();

    let (contact_id, contact_name, email_opt, _) = resolve_contact_id(conn, profile_id, ref_val).await?;

    // 1. CRM invoices
    let mut crm_invoices = Vec::new();
    let mut unpaid_cents = 0i64;
    let mut paid_cents = 0i64;
    let mut overdue_count = 0i64;

    if let Ok(mut rows) = conn
        .query(
            "SELECT id, invoice_number, status, total_cents, currency, issued_at, due_at, paid_at \
             FROM crm_invoices WHERE profile_id = ?1 AND contact_id = ?2 ORDER BY created_at DESC LIMIT 25",
            turso_params![profile_id, contact_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            let status: String = r.get(2).unwrap_or_default();
            let total_cents = r.get::<i64>(3).unwrap_or(0);
            let due_at = r.get::<Option<i64>>(6).unwrap_or(None);
            let paid_at = r.get::<Option<i64>>(7).unwrap_or(None);
            let is_paid = status == "paid" || paid_at.is_some();
            let is_void = matches!(status.as_str(), "cancelled" | "refunded" | "draft");
            let is_overdue = !is_paid && !is_void && (status == "overdue" || due_at.map(|d| d < now).unwrap_or(false));
            if is_paid {
                paid_cents += total_cents;
            } else if !is_void {
                unpaid_cents += total_cents;
            }
            if is_overdue {
                overdue_count += 1;
            }
            crm_invoices.push(json!({
                "source": "crm_invoices",
                "id": r.get::<String>(0).unwrap_or_default(),
                "number": r.get::<String>(1).unwrap_or_default(),
                "status": if is_overdue { "overdue" } else { status.as_str() },
                "total_cents": total_cents,
                "currency": r.get::<String>(4).unwrap_or_else(|_| "usd".into()),
                "due_at": due_at,
                "paid_at": paid_at,
            }));
        }
    }

    // 2. CRM proposals
    let mut proposals = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, title, status, payment_amount_cents, payment_currency, sent_at, signed_at, paid_at \
             FROM crm_proposals WHERE profile_id = ?1 AND contact_id = ?2 ORDER BY created_at DESC LIMIT 15",
            turso_params![profile_id, contact_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            proposals.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "title": r.get::<String>(1).unwrap_or_default(),
                "status": r.get::<String>(2).unwrap_or_default(),
                "payment_amount_cents": r.get::<Option<i64>>(3).unwrap_or(None),
                "currency": r.get::<Option<String>>(4).unwrap_or(None),
                "sent_at": r.get::<Option<i64>>(5).unwrap_or(None),
                "signed_at": r.get::<Option<i64>>(6).unwrap_or(None),
                "paid_at": r.get::<Option<i64>>(7).unwrap_or(None),
            }));
        }
    }

    // 3. Linked shop_documents via shop_customers
    let mut shop_docs = Vec::new();
    let mut shop_unpaid_amount = 0.0_f64;
    let mut shop_paid_amount = 0.0_f64;

    if let Ok(mut cust_rows) = conn
        .query(
            "SELECT id FROM shop_customers \
             WHERE profile_id = ?1 AND (contact_id = ?2 OR (?3 IS NOT NULL AND LOWER(email) = LOWER(?3))) LIMIT 1",
            turso_params![profile_id, contact_id.clone(), email_opt],
        )
        .await
    {
        if let Ok(Some(cr)) = cust_rows.next().await {
            let cust_id: String = cr.get(0).unwrap_or_default();
            if let Ok(mut d_rows) = conn
                .query(
                    "SELECT id, doc_type, doc_number, status, currency, grand_total, amount_paid, amount_due, doc_date, due_date \
                     FROM shop_documents WHERE profile_id = ?1 AND customer_id = ?2 \
                       AND doc_type IN ('invoice','sales_order','estimate') \
                     ORDER BY doc_date DESC LIMIT 25",
                    turso_params![profile_id, cust_id],
                )
                .await
            {
                while let Ok(Some(r)) = d_rows.next().await {
                    let st: String = r.get(3).unwrap_or_default();
                    let due = r.get::<f64>(7).unwrap_or(0.0);
                    let paid = r.get::<f64>(6).unwrap_or(0.0);
                    if !matches!(st.as_str(), "cancelled" | "void") {
                        shop_paid_amount += paid;
                        shop_unpaid_amount += due;
                    }
                    shop_docs.push(json!({
                        "source": "shop_documents",
                        "id": r.get::<String>(0).unwrap_or_default(),
                        "doc_type": r.get::<String>(1).unwrap_or_default(),
                        "number": r.get::<String>(2).unwrap_or_default(),
                        "status": st,
                        "currency": r.get::<String>(4).unwrap_or_else(|_| "INR".into()),
                        "grand_total": r.get::<f64>(5).unwrap_or(0.0),
                        "amount_paid": paid,
                        "amount_due": due,
                        "doc_date": r.get::<i64>(8).unwrap_or(0),
                        "due_date": r.get::<Option<i64>>(9).unwrap_or(None),
                    }));
                }
            }
        }
    }

    Ok(json!({
        "contact_id": contact_id,
        "contact_name": contact_name,
        "crm_invoices": crm_invoices,
        "crm_proposals": proposals,
        "shop_documents": shop_docs,
        "summary": {
            "crm_paid_cents": paid_cents,
            "crm_unpaid_cents": unpaid_cents,
            "crm_overdue_count": overdue_count,
            "shop_paid_amount": shop_paid_amount,
            "shop_unpaid_amount": shop_unpaid_amount
        }
    }))
}

// ── Low-risk Write Tools (no approval, attributed author='agent') ─────────────

pub async fn crm_log_activity(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_ref = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let (contact_id, _, _, _) = resolve_contact_id(conn, profile_id, contact_ref).await?;

    let deal_id = args.get("deal_id").and_then(Value::as_str).map(|s| s.to_string());
    let activity_type = args.get("activity_type").and_then(Value::as_str).unwrap_or("note");
    let direction = args.get("direction").and_then(Value::as_str).unwrap_or("outbound");
    let subject = args.get("subject").and_then(Value::as_str).map(|s| s.to_string());
    let body = args
        .get("summary")
        .or_else(|| args.get("body"))
        .and_then(Value::as_str)
        .map(|s| s.chars().take(1000).collect::<String>());
    let outcome = args.get("outcome").and_then(Value::as_str).map(|s| s.to_string());
    let source_thread_id = args.get("source_thread_id").and_then(Value::as_str).map(|s| s.to_string());
    let idempotency_key = args.get("idempotency_key").and_then(Value::as_str).map(|s| s.to_string());
    let now = now_ts();
    let act_id = new_id("act");

    let meta = json!({
        "author": "agent",
        "source_thread_id": source_thread_id
    })
    .to_string();

    conn.execute(
        "INSERT OR IGNORE INTO crm_activities \
         (id, profile_id, contact_id, deal_id, type, direction, sender, subject, body, outcome, \
          metadata, approval_status, occurred_at, created_at, idempotency_key, source_thread_id) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'agent', ?7, ?8, ?9, ?10, 'auto_sent', ?11, ?11, ?12, ?13)",
        turso_params![
            act_id.clone(),
            profile_id,
            contact_id.clone(),
            deal_id,
            activity_type,
            direction,
            subject,
            body,
            outcome,
            meta,
            now,
            idempotency_key,
            source_thread_id
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let touch_contacted = matches!(activity_type, "email" | "call" | "dm" | "meeting");
    if touch_contacted {
        let _ = conn
            .execute(
                "UPDATE crm_contacts SET last_activity_at = ?1, last_contacted_at = ?1, updated_at = ?1 \
                 WHERE id = ?2 AND profile_id = ?3",
                turso_params![now, contact_id.clone(), profile_id],
            )
            .await;
    } else {
        let _ = conn
            .execute(
                "UPDATE crm_contacts SET last_activity_at = ?1, updated_at = ?1 WHERE id = ?2 AND profile_id = ?3",
                turso_params![now, contact_id.clone(), profile_id],
            )
            .await;
    }

    Ok(json!({
        "activity_id": act_id,
        "contact_id": contact_id,
        "type": activity_type,
        "author": "agent",
        "status": "logged"
    }))
}

pub async fn crm_add_note(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_ref = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let body = args
        .get("body")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: body")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let (contact_id, _, _, _) = resolve_contact_id(conn, profile_id, contact_ref).await?;

    let deal_id = args.get("deal_id").and_then(Value::as_str).map(|s| s.to_string());
    let pinned = if args.get("pinned").and_then(Value::as_bool).unwrap_or(false) { 1i64 } else { 0i64 };
    let idempotency_key = args.get("idempotency_key").and_then(Value::as_str).map(|s| s.to_string());
    let note_id = new_id("note");
    let now = now_ts();

    conn.execute(
        "INSERT OR IGNORE INTO crm_notes \
         (id, profile_id, contact_id, deal_id, body, pinned, idempotency_key, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)",
        turso_params![
            note_id.clone(),
            profile_id,
            contact_id.clone(),
            deal_id,
            body,
            pinned,
            idempotency_key,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({
        "note_id": note_id,
        "contact_id": contact_id,
        "author": "agent",
        "status": "created"
    }))
}

pub async fn crm_create_task(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let title = args
        .get("title")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: title")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let contact_id = if let Some(cref) = args.get("contact_id").and_then(Value::as_str).filter(|s| !s.trim().is_empty()) {
        Some(resolve_contact_id(conn, profile_id, cref).await?.0)
    } else {
        None
    };
    let deal_id = args.get("deal_id").and_then(Value::as_str).map(|s| s.to_string());
    let description = args.get("description").and_then(Value::as_str).map(|s| s.to_string());
    let due_at = parse_ts_or_date(args.get("due_at"));
    let priority = match args.get("priority").and_then(Value::as_str).unwrap_or("medium") {
        "low" => "low",
        "high" => "high",
        _ => "medium",
    };
    let idempotency_key = args.get("idempotency_key").and_then(Value::as_str).map(|s| s.to_string());

    let task_id = new_id("tsk");
    let now = now_ts();

    conn.execute(
        "INSERT OR IGNORE INTO crm_tasks \
         (id, profile_id, contact_id, deal_id, title, description, due_at, priority, status, idempotency_key, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'open', ?9, ?10, ?10)",
        turso_params![
            task_id.clone(),
            profile_id,
            contact_id.clone(),
            deal_id,
            title,
            description,
            due_at,
            priority,
            idempotency_key,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({
        "task_id": task_id,
        "contact_id": contact_id,
        "title": title,
        "due_at": due_at,
        "priority": priority,
        "author": "agent",
        "status": "created"
    }))
}

pub async fn crm_add_tag(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_ref = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let tag = args
        .get("tag")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: tag")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let (contact_id, _, _, _) = resolve_contact_id(conn, profile_id, contact_ref).await?;

    let mut rows = conn
        .query(
            "SELECT tags FROM crm_contacts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            turso_params![contact_id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let existing_str = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .and_then(|r| r.get::<String>(0).ok())
        .unwrap_or_else(|| "[]".to_string());

    let mut tags: Vec<String> = serde_json::from_str(&existing_str).unwrap_or_default();
    if !tags.iter().any(|t| t.eq_ignore_ascii_case(tag)) {
        tags.push(tag.to_string());
    }
    let updated_json = serde_json::to_string(&tags).unwrap_or_else(|_| "[]".to_string());

    conn.execute(
        "UPDATE crm_contacts SET tags = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
        turso_params![updated_json, now_ts(), contact_id.clone(), profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({
        "contact_id": contact_id,
        "tag": tag,
        "tags": tags,
        "status": "updated"
    }))
}

// ── Approval-Gated Write Tools ────────────────────────────────────────────────

pub async fn crm_create_contact_from_mail(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let email = args
        .get("email")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: email")?;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    // If contact already exists, return immediately without proposing
    let mut existing = conn
        .query(
            "SELECT id FROM crm_contacts WHERE profile_id = ?1 AND LOWER(email) = LOWER(?2) LIMIT 1",
            turso_params![profile_id, email.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Some(r) = existing.next().await.map_err(|e| e.to_string())? {
        return Ok(json!({
            "contact_id": r.get::<String>(0).unwrap_or_default(),
            "email": email,
            "status": "already_exists"
        }));
    }

    let name = args
        .get("name")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .unwrap_or(email.as_str());
    let thread_id = args.get("thread_id").and_then(Value::as_str);
    let reason = args
        .get("reason")
        .and_then(Value::as_str)
        .unwrap_or("New sender spotted in Inbox email");
    let sources: Vec<String> = args
        .get("sources")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
        .unwrap_or_else(|| {
            thread_id
                .map(|t| vec![format!("thread:{}", t)])
                .unwrap_or_default()
        });

    let title = format!("New contact: {} ({})", name, email);
    let idem = format!("new_contact:{}:{}", profile_id, email);
    queue_approval_item(
        conn,
        profile_id,
        "crm_create_contact_from_mail",
        &title,
        args.clone(),
        reason,
        sources,
        thread_id,
        Some(&idem),
    )
    .await
}

pub async fn crm_propose_deal(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_ref = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let title = args
        .get("title")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: title")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let (contact_id, contact_name, _, _) = resolve_contact_id(conn, profile_id, contact_ref).await?;

    let mut clean_args = args.clone();
    if let Some(obj) = clean_args.as_object_mut() {
        obj.insert("contact_id".to_string(), json!(contact_id.clone()));
    }

    let reason = args
        .get("reason")
        .and_then(Value::as_str)
        .unwrap_or("Deal signal detected");
    let sources: Vec<String> = args
        .get("sources")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
        .unwrap_or_default();

    let apr_title = format!("Create deal \"{}\" for {}", title, contact_name);
    let idem = format!("propose_deal:{}:{}:{}", profile_id, contact_id, title.to_lowercase());
    queue_approval_item(
        conn,
        profile_id,
        "crm_propose_deal",
        &apr_title,
        clean_args,
        reason,
        sources,
        Some(&contact_id),
        Some(&idem),
    )
    .await
}

pub async fn crm_update_deal_stage(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let deal_id = args
        .get("deal_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: deal_id")?;
    let stage = args
        .get("stage")
        .and_then(Value::as_str)
        .ok_or("Missing required field: stage")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let mut rows = conn
        .query(
            "SELECT title, stage FROM crm_deals WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            turso_params![deal_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Deal not found: {}", deal_id))?;
    let deal_title: String = r.get(0).unwrap_or_default();
    let old_stage: String = r.get(1).unwrap_or_default();

    let reason = args
        .get("reason")
        .and_then(Value::as_str)
        .unwrap_or("Pipeline stage update proposed by agent");
    let sources: Vec<String> = args
        .get("sources")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
        .unwrap_or_default();

    let apr_title = format!("Move deal \"{}\" ({} -> {})", deal_title, old_stage, stage);
    let idem = format!("deal_stage:{}:{}:{}", profile_id, deal_id, stage);
    queue_approval_item(
        conn,
        profile_id,
        "crm_update_deal_stage",
        &apr_title,
        args.clone(),
        reason,
        sources,
        Some(deal_id),
        Some(&idem),
    )
    .await
}

pub async fn crm_merge_contacts(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let primary_ref = args
        .get("primary_contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: primary_contact_id")?;
    let dup_ref = args
        .get("duplicate_contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: duplicate_contact_id")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let (primary_id, primary_name, _, _) = resolve_contact_id(conn, profile_id, primary_ref).await?;
    let (dup_id, dup_name, _, _) = resolve_contact_id(conn, profile_id, dup_ref).await?;
    if primary_id == dup_id {
        return Err("Cannot merge a contact with itself".to_string());
    }

    let mut clean_args = args.clone();
    if let Some(obj) = clean_args.as_object_mut() {
        obj.insert("primary_contact_id".to_string(), json!(primary_id.clone()));
        obj.insert("duplicate_contact_id".to_string(), json!(dup_id.clone()));
    }

    let reason = args
        .get("reason")
        .and_then(Value::as_str)
        .unwrap_or("Duplicate contact merge proposed");
    let sources: Vec<String> = args
        .get("sources")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
        .unwrap_or_default();

    let apr_title = format!("Merge contact \"{}\" into \"{}\"", dup_name, primary_name);
    let idem = format!("merge:{}:{}:{}", profile_id, primary_id, dup_id);
    queue_approval_item(
        conn,
        profile_id,
        "crm_merge_contacts",
        &apr_title,
        clean_args,
        reason,
        sources,
        Some(&primary_id),
        Some(&idem),
    )
    .await
}

pub async fn crm_create_proposal_draft(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_ref = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let title = args
        .get("title")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: title")?;
    let body = args
        .get("body")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: body")?;

    let _ = body;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let (contact_id, contact_name, _, _) = resolve_contact_id(conn, profile_id, contact_ref).await?;

    let mut clean_args = args.clone();
    if let Some(obj) = clean_args.as_object_mut() {
        obj.insert("contact_id".to_string(), json!(contact_id.clone()));
    }

    let reason = args
        .get("reason")
        .and_then(Value::as_str)
        .unwrap_or("Proposal draft prepared for review");
    let sources: Vec<String> = args
        .get("sources")
        .and_then(Value::as_array)
        .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
        .unwrap_or_default();

    let apr_title = format!("Create proposal draft \"{}\" for {}", title, contact_name);
    let idem = args
        .get("idempotency_key")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|k| format!("proposal_draft:{}:{}", profile_id, k))
        .unwrap_or_else(|| format!("proposal_draft:{}:{}:{}", profile_id, contact_id, title.to_lowercase()));
    queue_approval_item(
        conn,
        profile_id,
        "crm_create_proposal_draft",
        &apr_title,
        clean_args,
        reason,
        sources,
        Some(&contact_id),
        Some(&idem),
    )
    .await
}

/// Execute an approved CRM proposal action directly in Rust.
pub async fn execute_approved_crm_action(
    conn: &TursoConn,
    profile_id: &str,
    tool: &str,
    args: &Value,
) -> Result<Value, String> {
    let now = now_ts();
    match tool {
        "crm_create_contact_from_mail" => {
            let email = args
                .get("email")
                .and_then(Value::as_str)
                .map(|s| s.trim().to_lowercase())
                .filter(|s| !s.is_empty())
                .ok_or("Missing email in approval payload")?;
            let name = args
                .get("name")
                .and_then(Value::as_str)
                .map(|s| s.trim())
                .filter(|s| !s.is_empty())
                .unwrap_or(email.as_str());
            let company = args.get("company").and_then(Value::as_str).map(|s| s.to_string());
            let thread_id = args.get("thread_id").and_then(Value::as_str);

            // Check existing
            let mut ex = conn
                .query(
                    "SELECT id FROM crm_contacts WHERE profile_id = ?1 AND LOWER(email) = LOWER(?2) LIMIT 1",
                    turso_params![profile_id, email.clone()],
                )
                .await
                .map_err(|e| e.to_string())?;
            let contact_id = if let Some(r) = ex.next().await.map_err(|e| e.to_string())? {
                r.get::<String>(0).unwrap_or_default()
            } else {
                let parts: Vec<&str> = name.split_whitespace().collect();
                let first_name = parts.first().copied().unwrap_or(name);
                let last_name: Option<String> = if parts.len() > 1 { Some(parts[1..].join(" ")) } else { None };
                let cid = new_id("ct");
                conn.execute(
                    "INSERT INTO crm_contacts \
                     (id, profile_id, first_name, last_name, email, company, status, outreach_status, \
                      source, source_id, last_contacted_at, last_activity_at, created_at, updated_at) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'lead', 'new', 'email', ?7, ?8, ?8, ?8, ?8)",
                    turso_params![
                        cid.clone(),
                        profile_id,
                        first_name,
                        last_name,
                        email.clone(),
                        company,
                        thread_id.map(|s| s.to_string()),
                        now
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;
                cid
            };

            if let Some(tid) = thread_id {
                let _ = conn
                    .execute(
                        "UPDATE inbox_threads SET linked_entity_type = 'contact', linked_entity_id = ?1, updated_at = ?2 \
                         WHERE id = ?3 AND profile_id = ?4",
                        turso_params![contact_id.clone(), now, tid, profile_id],
                    )
                    .await;
            }

            Ok(json!({ "contact_id": contact_id, "email": email, "status": "created" }))
        }
        "crm_propose_deal" => {
            let contact_id = args.get("contact_id").and_then(Value::as_str).ok_or("Missing contact_id")?;
            let title = args.get("title").and_then(Value::as_str).ok_or("Missing title")?;
            let value_cents = args.get("value_cents").and_then(Value::as_i64).unwrap_or(0);
            let currency = args.get("currency").and_then(Value::as_str).unwrap_or("usd");
            let stage = args.get("stage").and_then(Value::as_str).unwrap_or("new");
            let expected_close_at = parse_ts_or_date(args.get("expected_close_at"));
            let notes = args.get("notes").and_then(Value::as_str).map(|s| s.to_string());
            let deal_id = new_id("deal");

            conn.execute(
                "INSERT INTO crm_deals \
                 (id, profile_id, contact_id, title, value_cents, currency, stage, probability, \
                  expected_close_at, agent_notes, created_at, updated_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 25, ?8, ?9, ?10, ?10)",
                turso_params![
                    deal_id.clone(),
                    profile_id,
                    contact_id,
                    title,
                    value_cents,
                    currency,
                    stage,
                    expected_close_at,
                    notes,
                    now
                ],
            )
            .await
            .map_err(|e| e.to_string())?;

            Ok(json!({ "deal_id": deal_id, "title": title, "status": "created" }))
        }
        "crm_update_deal_stage" => {
            let deal_id = args.get("deal_id").and_then(Value::as_str).ok_or("Missing deal_id")?;
            let stage = args.get("stage").and_then(Value::as_str).ok_or("Missing stage")?;
            let lost_reason = args.get("lost_reason").and_then(Value::as_str).map(|s| s.to_string());
            let closed_at: Option<i64> = if stage == "won" || stage == "lost" { Some(now) } else { None };

            conn.execute(
                "UPDATE crm_deals SET stage = ?1, lost_reason = COALESCE(?2, lost_reason), \
                 closed_at = COALESCE(?3, closed_at), updated_at = ?4 WHERE id = ?5 AND profile_id = ?6",
                turso_params![stage, lost_reason, closed_at, now, deal_id, profile_id],
            )
            .await
            .map_err(|e| e.to_string())?;

            Ok(json!({ "deal_id": deal_id, "stage": stage, "status": "updated" }))
        }
        "crm_merge_contacts" => {
            let primary_id = args.get("primary_contact_id").and_then(Value::as_str).ok_or("Missing primary_contact_id")?;
            let dup_id = args.get("duplicate_contact_id").and_then(Value::as_str).ok_or("Missing duplicate_contact_id")?;
            for table in &["crm_deals", "crm_activities", "crm_tasks", "crm_notes", "crm_proposals", "crm_invoices"] {
                let sql = format!("UPDATE {} SET contact_id = ?1 WHERE profile_id = ?2 AND contact_id = ?3", table);
                let _ = conn.execute(&sql, turso_params![primary_id, profile_id, dup_id]).await;
            }
            let _ = conn
                .execute(
                    "UPDATE inbox_threads SET linked_entity_id = ?1 WHERE profile_id = ?2 AND linked_entity_type = 'contact' AND linked_entity_id = ?3",
                    turso_params![primary_id, profile_id, dup_id],
                )
                .await;
            conn.execute(
                "UPDATE crm_contacts SET archived = 1, archived_at = ?1, merged_into = ?2, merged_at = ?1, updated_at = ?1 \
                 WHERE id = ?3 AND profile_id = ?4",
                turso_params![now, primary_id, dup_id, profile_id],
            )
            .await
            .map_err(|e| e.to_string())?;

            Ok(json!({ "primary_contact_id": primary_id, "merged_contact_id": dup_id, "status": "merged" }))
        }
        "crm_create_proposal_draft" => {
            let contact_id = args.get("contact_id").and_then(Value::as_str).ok_or("Missing contact_id")?;
            let deal_id = args.get("deal_id").and_then(Value::as_str).map(|s| s.to_string());
            let title = args.get("title").and_then(Value::as_str).ok_or("Missing title")?;
            let body = args.get("body").and_then(Value::as_str).ok_or("Missing body")?;
            let excerpt = args.get("excerpt").and_then(Value::as_str).map(|s| s.to_string());
            let amount_cents = args.get("payment_amount_cents").and_then(Value::as_i64);
            let currency = args.get("currency").and_then(Value::as_str).unwrap_or("usd");
            let expires_days = args.get("expires_days").and_then(Value::as_i64).unwrap_or(14);

            let prop_id = new_id("prop");
            let slug = format!("prop-{}", &Uuid::new_v4().to_string().replace('-', "")[..10]);
            conn.execute(
                "INSERT INTO crm_proposals \
                 (id, profile_id, contact_id, deal_id, title, body, excerpt, public_slug, status, \
                  expires_at, payment_amount_cents, payment_currency, ai_generated, created_at, updated_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'draft', ?9, ?10, ?11, 1, ?12, ?12)",
                turso_params![
                    prop_id.clone(),
                    profile_id,
                    contact_id,
                    deal_id,
                    title,
                    body,
                    excerpt,
                    slug.clone(),
                    now + expires_days * 86_400,
                    amount_cents,
                    currency,
                    now
                ],
            )
            .await
            .map_err(|e| e.to_string())?;

            Ok(json!({ "proposal_id": prop_id, "public_slug": slug, "status": "draft_created" }))
        }
        other => Err(format!("Unsupported approval action: {}", other)),
    }
}

// ── Draft Tools (never send, always save draft) ───────────────────────────────

pub async fn crm_draft_followup(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_ref = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let (contact_id, contact_name, email_opt, company_opt) =
        resolve_contact_id(conn, profile_id, contact_ref).await?;
    let to_email = email_opt.ok_or("Contact does not have an email address")?;

    let thread_id = args.get("thread_id").and_then(Value::as_str);
    let mailbox_id = args.get("mailbox_id").and_then(Value::as_str);
    let voice = load_brand_voice(conn, profile_id).await;

    let subject = args
        .get("subject")
        .and_then(Value::as_str)
        .map(|s| s.to_string())
        .unwrap_or_else(|| format!("Following up — {}", contact_name));

    let body = if let Some(b) = args.get("body").and_then(Value::as_str).filter(|s| !s.trim().is_empty()) {
        b.to_string()
    } else {
        let goal = args
            .get("goal")
            .or_else(|| args.get("context"))
            .and_then(Value::as_str)
            .unwrap_or("checking in on our next steps");
        let co_part = company_opt
            .as_deref()
            .map(|c| format!(" ({})", c))
            .unwrap_or_default();
        format!(
            "Hi {}{},\n\nJust following up regarding {}.\n\nLet me know what works best for you this week.\n\nBest,",
            contact_name, co_part, goal
        )
    };

    let mut res = save_inbox_draft_for_contact(
        conn,
        profile_id,
        &contact_id,
        &to_email,
        thread_id,
        mailbox_id,
        &subject,
        &body,
    )
    .await?;

    if let Some(obj) = res.as_object_mut() {
        obj.insert("contact_id".to_string(), json!(contact_id));
        obj.insert("brand_voice_used".to_string(), json!(voice));
    }
    Ok(res)
}

pub async fn crm_draft_payment_chase(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_ref = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let now = now_ts();

    let (contact_id, contact_name, email_opt, _) =
        resolve_contact_id(conn, profile_id, contact_ref).await?;
    let to_email = email_opt.ok_or("Contact does not have an email address")?;

    let invoice_id_opt = args.get("invoice_id").and_then(Value::as_str);

    // Look up unpaid/overdue invoice from crm_invoices or shop_documents
    let mut inv_number = String::new();
    let mut amount_display = String::new();
    let mut days_past_due = 0i64;

    if let Ok(mut rows) = conn
        .query(
            "SELECT id, invoice_number, total_cents, currency, due_at FROM crm_invoices \
             WHERE profile_id = ?1 AND contact_id = ?2 \
               AND (?3 IS NULL OR id = ?3 OR invoice_number = ?3) \
               AND status IN ('sent','viewed','overdue') AND paid_at IS NULL \
             ORDER BY COALESCE(due_at, created_at) ASC LIMIT 1",
            turso_params![profile_id, contact_id.clone(), invoice_id_opt.map(|s| s.to_string())],
        )
        .await
    {
        if let Ok(Some(r)) = rows.next().await {
            inv_number = r.get::<String>(1).unwrap_or_default();
            let cents = r.get::<i64>(2).unwrap_or(0);
            let cur = r.get::<String>(3).unwrap_or_else(|_| "usd".into()).to_uppercase();
            let due_at = r.get::<Option<i64>>(4).unwrap_or(None);
            amount_display = format!("{} {:.2}", cur, (cents as f64) / 100.0);
            if let Some(d) = due_at {
                days_past_due = ((now - d).max(0)) / 86_400;
            }
        }
    }

    if inv_number.is_empty() {
        // Fallback to shop_documents linked via shop_customers
        if let Ok(mut rows) = conn
            .query(
                "SELECT d.doc_number, d.amount_due, d.currency, d.due_date \
                 FROM shop_documents d \
                 JOIN shop_customers c ON c.id = d.customer_id AND c.profile_id = d.profile_id \
                 WHERE d.profile_id = ?1 AND (c.contact_id = ?2 OR LOWER(c.email) = LOWER(?3)) \
                   AND d.doc_type = 'invoice' AND d.amount_due > 0 AND d.status NOT IN ('paid','cancelled','void') \
                   AND (?4 IS NULL OR d.id = ?4 OR d.doc_number = ?4) \
                 ORDER BY d.doc_date ASC LIMIT 1",
                turso_params![
                    profile_id,
                    contact_id.clone(),
                    to_email.clone(),
                    invoice_id_opt.map(|s| s.to_string())
                ],
            )
            .await
        {
            if let Ok(Some(r)) = rows.next().await {
                inv_number = r.get::<String>(0).unwrap_or_default();
                let due_amt = r.get::<f64>(1).unwrap_or(0.0);
                let cur = r.get::<String>(2).unwrap_or_else(|_| "INR".into()).to_uppercase();
                let due_ts = r.get::<Option<i64>>(3).unwrap_or(None);
                amount_display = format!("{} {:.2}", cur, due_amt);
                if let Some(d) = due_ts {
                    days_past_due = ((now - d).max(0)) / 86_400;
                }
            }
        }
    }

    if inv_number.is_empty() {
        return Err("No unpaid invoice found for this contact".to_string());
    }

    let voice = load_brand_voice(conn, profile_id).await;
    let subject = args
        .get("subject")
        .and_then(Value::as_str)
        .map(|s| s.to_string())
        .unwrap_or_else(|| format!("Reminder: Invoice {} ({})", inv_number, amount_display));

    let body = if let Some(b) = args.get("body").and_then(Value::as_str).filter(|s| !s.trim().is_empty()) {
        b.to_string()
    } else if days_past_due > 0 {
        format!(
            "Hi {},\n\nFriendly reminder that invoice {} for {} is {} day(s) past due.\n\nCould you let us know when payment is scheduled or if anything is needed from our side?\n\nThanks,",
            contact_name, inv_number, amount_display, days_past_due
        )
    } else {
        format!(
            "Hi {},\n\nChecking in on invoice {} for {}. Let us know if you need a fresh copy or payment link.\n\nThanks,",
            contact_name, inv_number, amount_display
        )
    };

    let thread_id = args.get("thread_id").and_then(Value::as_str);
    let mailbox_id = args.get("mailbox_id").and_then(Value::as_str);
    let mut res = save_inbox_draft_for_contact(
        conn,
        profile_id,
        &contact_id,
        &to_email,
        thread_id,
        mailbox_id,
        &subject,
        &body,
    )
    .await?;

    if let Some(obj) = res.as_object_mut() {
        obj.insert("invoice_number".to_string(), json!(inv_number));
        obj.insert("amount".to_string(), json!(amount_display));
        obj.insert("days_past_due".to_string(), json!(days_past_due));
        obj.insert("brand_voice_used".to_string(), json!(voice));
    }
    Ok(res)
}

// ── Config Tools ──────────────────────────────────────────────────────────────

pub async fn crm_list_stages(_args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let mut rows = conn
        .query(
            "SELECT pipeline_stages FROM settings WHERE profile_id = ?1 LIMIT 1",
            turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let stages_str = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .and_then(|r| r.get::<Option<String>>(0).ok().flatten())
        .unwrap_or_else(|| r#"["new","contacted","proposal","negotiation","won","lost"]"#.to_string());

    let stages: Vec<String> = serde_json::from_str(&stages_str).unwrap_or_else(|_| {
        vec!["new", "contacted", "proposal", "negotiation", "won", "lost"]
            .into_iter()
            .map(String::from)
            .collect()
    });
    Ok(json!({ "stages": stages }))
}

pub async fn crm_set_stages(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let raw = args
        .get("stages")
        .and_then(Value::as_array)
        .ok_or("Missing required field: stages (array of strings)")?;
    let stages: Vec<String> = raw
        .iter()
        .filter_map(|v| v.as_str().map(|s| s.trim().to_string()))
        .filter(|s| !s.is_empty())
        .collect();
    if stages.is_empty() {
        return Err("stages must contain at least one stage name".to_string());
    }

    let stages_json = serde_json::to_string(&stages).map_err(|e| e.to_string())?;
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let sid = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT OR IGNORE INTO settings (id, profile_id, timezone, language, theme, updated_at) \
         VALUES (?1, ?2, 'UTC', 'en', 'system', strftime('%s','now'))",
        turso_params![sid, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE settings SET pipeline_stages = ?1, updated_at = strftime('%s','now') WHERE profile_id = ?2",
        turso_params![stages_json, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({ "stages": stages, "status": "updated" }))
}

pub async fn crm_create_group(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let name = args
        .get("name")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: name")?;
    let icon = args.get("icon").and_then(Value::as_str).map(|s| s.to_string());
    let color = args.get("color").and_then(Value::as_str).map(|s| s.to_string());

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let mut ex = conn
        .query(
            "SELECT id FROM crm_groups WHERE profile_id = ?1 AND LOWER(name) = LOWER(?2) LIMIT 1",
            turso_params![profile_id, name],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Some(r) = ex.next().await.map_err(|e| e.to_string())? {
        return Ok(json!({
            "group_id": r.get::<String>(0).unwrap_or_default(),
            "name": name,
            "status": "already_exists"
        }));
    }

    let group_id = new_id("grp");
    conn.execute(
        "INSERT INTO crm_groups (id, profile_id, name, icon, color, contact_count, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, 0, strftime('%s','now'))",
        turso_params![group_id.clone(), profile_id, name, icon, color],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({ "group_id": group_id, "name": name, "status": "created" }))
}

pub async fn crm_add_to_group(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let contact_ref = args
        .get("contact_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: contact_id")?;
    let group_ref = args
        .get("group_id")
        .or_else(|| args.get("group_name"))
        .and_then(Value::as_str)
        .ok_or("Missing required field: group_id or group_name")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let (contact_id, _, _, _) = resolve_contact_id(conn, profile_id, contact_ref).await?;

    let mut g_rows = conn
        .query(
            "SELECT id, name FROM crm_groups WHERE profile_id = ?1 AND (id = ?2 OR LOWER(name) = LOWER(?2)) LIMIT 1",
            turso_params![profile_id, group_ref],
        )
        .await
        .map_err(|e| e.to_string())?;
    let gr = g_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Group not found: {}", group_ref))?;
    let group_id: String = gr.get(0).unwrap_or_default();
    let group_name: String = gr.get(1).unwrap_or_default();

    conn.execute(
        "INSERT OR IGNORE INTO crm_contact_groups (contact_id, group_id, added_at) VALUES (?1, ?2, strftime('%s','now'))",
        turso_params![contact_id.clone(), group_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Sync contact.groups JSON array and group.contact_count
    if let Ok(mut crows) = conn
        .query(
            "SELECT groups FROM crm_contacts WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            turso_params![contact_id.clone(), profile_id],
        )
        .await
    {
        if let Ok(Some(cr)) = crows.next().await {
            let mut arr: Vec<String> = cr
                .get::<String>(0)
                .ok()
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_default();
            if !arr.contains(&group_id) {
                arr.push(group_id.clone());
                let j = serde_json::to_string(&arr).unwrap_or_else(|_| "[]".into());
                let _ = conn
                    .execute(
                        "UPDATE crm_contacts SET groups = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
                        turso_params![j, contact_id.clone(), profile_id],
                    )
                    .await;
            }
        }
    }

    let _ = conn
        .execute(
            "UPDATE crm_groups SET contact_count = (SELECT COUNT(*) FROM crm_contact_groups WHERE group_id = ?1) WHERE id = ?1",
            turso_params![group_id.clone()],
        )
        .await;

    Ok(json!({
        "contact_id": contact_id,
        "group_id": group_id,
        "group_name": group_name,
        "status": "added"
    }))
}

pub async fn crm_create_template(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let name = args
        .get("name")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: name")?;
    let body = args
        .get("body")
        .and_then(Value::as_str)
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: body")?;
    let template_type = args
        .get("template_type")
        .and_then(Value::as_str)
        .unwrap_or("email");
    let subject = args.get("subject").and_then(Value::as_str).map(|s| s.to_string());
    let platform = args.get("platform").and_then(Value::as_str).map(|s| s.to_string());
    let tags = args
        .get("tags")
        .map(|t| t.to_string())
        .unwrap_or_else(|| "[]".to_string());

    let tpl_id = new_id("tpl");
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let now = now_ts();

    conn.execute(
        "INSERT INTO crm_templates (id, profile_id, name, type, subject, body, platform, tags, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)",
        turso_params![
            tpl_id.clone(),
            profile_id,
            name,
            template_type,
            subject,
            body,
            platform,
            tags,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(json!({
        "template_id": tpl_id,
        "name": name,
        "template_type": template_type,
        "status": "created"
    }))
}

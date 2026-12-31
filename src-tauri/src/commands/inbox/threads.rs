// src-tauri/src/commands/inbox/threads.rs
//
// Inbox thread commands — email conversation threads with Reply Zero state machine.
//
// Commands:
//   inbox_list_threads  — list threads for a mailbox, enriched with sender/participant/CRM info
//   inbox_get_thread    — fetch a single thread by id
//   inbox_update_thread — update state, category, labels, assignment, reply tracking
//
// All commands gate on license + active profile.
// Queries are always scoped WHERE profile_id = ?.

use crate::db::turso::{TursoConn, TursoParam, TursoRow};
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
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
    // Enriched fields from latest messages & CRM contacts
    pub sender_name: Option<String>,
    pub sender_email: Option<String>,
    pub sender_avatar_url: Option<String>,
    pub latest_snippet: Option<String>,
    pub latest_screen_status: Option<String>,
    pub latest_send_status: Option<String>,
    pub participant_emails: Vec<String>,
    pub crm_contact_id: Option<String>,
    pub crm_contact_name: Option<String>,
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
        id:                   row.get::<String>(0).unwrap_or_default(),
        profile_id:           row.get::<String>(1).unwrap_or_default(),
        mailbox_id:           row.get::<String>(2).unwrap_or_default(),
        user_id:              row.get::<Option<String>>(3).unwrap_or(None),
        staff_id:             row.get::<Option<String>>(4).unwrap_or(None),
        updated_by:           row.get::<Option<String>>(5).unwrap_or(None),
        replied_by:           row.get::<Option<String>>(6).unwrap_or(None),
        replied_at:           row.get::<Option<i64>>(7).unwrap_or(None),
        thread_key:           row.get::<String>(8).unwrap_or_default(),
        subject:              row.get::<Option<String>>(9).unwrap_or(None),
        last_message_at:      row.get::<i64>(10).unwrap_or(0),
        message_count:        row.get::<i64>(11).unwrap_or(0),
        is_unread:            row.get::<i64>(12).unwrap_or(1),
        category:             row.get::<Option<String>>(13).unwrap_or(None),
        state:                row.get::<String>(14).unwrap_or_else(|_| "none".into()),
        snoozed_until:        row.get::<Option<i64>>(15).unwrap_or(None),
        labels_json:          row.get::<String>(16).unwrap_or_else(|_| "[]".into()),
        linked_entity_type:   row.get::<Option<String>>(17).unwrap_or(None),
        linked_entity_id:     row.get::<Option<String>>(18).unwrap_or(None),
        agent_summary:        row.get::<Option<String>>(19).unwrap_or(None),
        created_at:           row.get::<i64>(20).unwrap_or(0),
        updated_at:           row.get::<i64>(21).unwrap_or(0),
        sender_name:          None,
        sender_email:         None,
        sender_avatar_url:    None,
        latest_snippet:       None,
        latest_screen_status: None,
        latest_send_status:   None,
        participant_emails:   Vec::new(),
        crm_contact_id:       None,
        crm_contact_name:     None,
    }
}

const SELECT_THREAD: &str =
    "SELECT id, profile_id, mailbox_id, user_id, staff_id, updated_by, replied_by,
            replied_at, thread_key, subject, last_message_at, message_count, is_unread,
            category, state, snoozed_until, labels_json, linked_entity_type,
            linked_entity_id, agent_summary, created_at, updated_at
     FROM inbox_threads";

fn extract_email_addr(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    if let (Some(start), Some(end)) = (trimmed.rfind('<'), trimmed.rfind('>')) {
        if end > start + 1 {
            let inner = trimmed[start + 1..end].trim().to_lowercase();
            if inner.contains('@') {
                return Some(inner);
            }
        }
    }
    let clean = trimmed
        .trim_matches(|c: char| c == '"' || c == '\'' || c == '<' || c == '>')
        .trim()
        .to_lowercase();
    if clean.contains('@') && !clean.contains(' ') {
        Some(clean)
    } else {
        clean
            .split_whitespace()
            .find(|tok| tok.contains('@'))
            .map(|tok| tok.trim_matches(|c: char| "<>\"',;".contains(c)).to_lowercase())
    }
}

fn extract_display_name(raw: &str, explicit_name: Option<&str>) -> Option<String> {
    if let Some(n) = explicit_name.map(str::trim).filter(|s| !s.is_empty() && !s.contains('@')) {
        return Some(n.trim_matches('"').trim().to_string());
    }
    if let Some(idx) = raw.rfind('<') {
        let prefix = raw[..idx].trim().trim_matches('"').trim_matches('\'').trim();
        if !prefix.is_empty() {
            return Some(prefix.to_string());
        }
    }
    if let Some(n) = explicit_name.map(str::trim).filter(|s| !s.is_empty()) {
        return Some(n.trim_matches('"').trim().to_string());
    }
    None
}

fn extract_emails_from_json_or_raw(raw: &str) -> Vec<String> {
    let t = raw.trim();
    if t.is_empty() {
        return Vec::new();
    }
    if t.starts_with('[') {
        if let Ok(arr) = serde_json::from_str::<Vec<String>>(t) {
            return arr
                .into_iter()
                .filter_map(|item| extract_email_addr(&item))
                .collect();
        }
    }
    t.split(',')
        .filter_map(extract_email_addr)
        .collect()
}

#[derive(Clone)]
struct CrmContactBrief {
    id: String,
    full_name: String,
    email: String,
    avatar_url: Option<String>,
}

async fn enrich_threads(conn: &TursoConn, profile_id: &str, threads: &mut [InboxThread]) {
    if threads.is_empty() {
        return;
    }

    // 1. Load own mailbox addresses so outbound messages can resolve peer emails cleanly
    let mut self_addrs: HashMap<String, String> = HashMap::new();
    if let Ok(mut mb_rows) = conn
        .query(
            "SELECT id, LOWER(address) FROM inbox_mailboxes WHERE profile_id = ?1",
            crate::turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(r)) = mb_rows.next().await {
            let id = r.get::<String>(0).unwrap_or_default();
            let addr = r.get::<String>(1).unwrap_or_default();
            if !id.is_empty() && !addr.is_empty() {
                self_addrs.insert(id, addr);
            }
        }
    }

    // 2. Load CRM contacts (id, name, email, avatar_url)
    let mut crm_by_id: HashMap<String, CrmContactBrief> = HashMap::new();
    let mut crm_by_email: HashMap<String, CrmContactBrief> = HashMap::new();
    if let Ok(mut c_rows) = conn
        .query(
            "SELECT id, first_name, last_name, LOWER(COALESCE(email, '')), avatar_url
             FROM crm_contacts
             WHERE profile_id = ?1 AND archived = 0",
            crate::turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(r)) = c_rows.next().await {
            let id = r.get::<String>(0).unwrap_or_default();
            let first = r.get::<String>(1).unwrap_or_default();
            let last = r.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
            let email = r.get::<String>(3).unwrap_or_default().trim().to_lowercase();
            let avatar = r.get::<Option<String>>(4).unwrap_or(None).filter(|s| !s.trim().is_empty());
            let full_name = format!("{} {}", first.trim(), last.trim()).trim().to_string();
            let brief = CrmContactBrief {
                id: id.clone(),
                full_name: if full_name.is_empty() { email.clone() } else { full_name },
                email: email.clone(),
                avatar_url: avatar,
            };
            if !email.is_empty() {
                crm_by_email.insert(email, brief.clone());
            }
            if !id.is_empty() {
                crm_by_id.insert(id, brief);
            }
        }
    }

    // 3. Batch-fetch messages for the listed threads ordered newest-first
    let placeholders: Vec<String> = (0..threads.len()).map(|i| format!("?{}", i + 2)).collect();
    let msg_sql = format!(
        "SELECT thread_id, direction, from_addr, from_name, to_addrs, snippet, screen_status, send_status
         FROM inbox_messages
         WHERE profile_id = ?1 AND thread_id IN ({})
         ORDER BY received_at DESC",
        placeholders.join(", ")
    );
    let mut msg_params: Vec<TursoParam> = Vec::with_capacity(threads.len() + 1);
    msg_params.push(profile_id.to_string().into());
    for th in threads.iter() {
        msg_params.push(th.id.clone().into());
    }

    #[derive(Default)]
    struct MsgAgg {
        latest_set: bool,
        latest_snippet: Option<String>,
        latest_screen_status: Option<String>,
        latest_send_status: Option<String>,
        has_sent: bool,
        has_draft: bool,
        fallback_name: Option<String>,
        fallback_email: Option<String>,
        inbound_name: Option<String>,
        inbound_email: Option<String>,
        participants: Vec<String>,
        seen_participants: HashSet<String>,
    }

    let mut thread_mailbox: HashMap<String, String> = HashMap::new();
    for th in threads.iter() {
        thread_mailbox.insert(th.id.clone(), th.mailbox_id.clone());
    }

    let mut agg_map: HashMap<String, MsgAgg> = HashMap::new();
    if let Ok(mut m_rows) = conn.query(&msg_sql, msg_params).await {
        while let Ok(Some(r)) = m_rows.next().await {
            let tid = match r.get::<Option<String>>(0).unwrap_or(None) {
                Some(t) if !t.is_empty() => t,
                _ => continue,
            };
            let direction = r.get::<String>(1).unwrap_or_default();
            let from_addr = r.get::<String>(2).unwrap_or_default();
            let from_name = r.get::<Option<String>>(3).unwrap_or(None);
            let to_addrs = r.get::<String>(4).unwrap_or_default();
            let snippet = r.get::<Option<String>>(5).unwrap_or(None).filter(|s| !s.trim().is_empty());
            let screen_status = r.get::<Option<String>>(6).unwrap_or(None);
            let send_status = r.get::<Option<String>>(7).unwrap_or(None);

            let own_addr = thread_mailbox
                .get(&tid)
                .and_then(|mid| self_addrs.get(mid))
                .map(String::as_str)
                .unwrap_or("");

            let agg = agg_map.entry(tid).or_default();

            if !agg.latest_set {
                agg.latest_set = true;
                agg.latest_snippet = snippet;
                agg.latest_screen_status = screen_status;
                agg.latest_send_status = send_status.clone();
            }
            if direction == "out" && send_status.as_deref() == Some("sent") {
                agg.has_sent = true;
            }
            if direction == "out" && send_status.as_deref() == Some("draft") {
                agg.has_draft = true;
            }

            let parsed_from_email = extract_email_addr(&from_addr);
            let parsed_from_name = extract_display_name(&from_addr, from_name.as_deref());
            let parsed_to_emails = extract_emails_from_json_or_raw(&to_addrs);

            if direction == "in" && agg.inbound_email.is_none() {
                agg.inbound_email = parsed_from_email.clone();
                agg.inbound_name = parsed_from_name.clone();
            }

            if agg.fallback_email.is_none() {
                if direction == "out" {
                    agg.fallback_email = parsed_to_emails
                        .iter()
                        .find(|e| e.as_str() != own_addr)
                        .cloned()
                        .or_else(|| parsed_from_email.clone());
                    if direction == "out" {
                        agg.fallback_name = agg.fallback_email.clone();
                    }
                } else {
                    agg.fallback_email = parsed_from_email.clone();
                    agg.fallback_name = parsed_from_name.clone();
                }
            }

            if let Some(ref e) = parsed_from_email {
                if e.as_str() != own_addr && agg.seen_participants.insert(e.clone()) {
                    agg.participants.push(e.clone());
                }
            }
            for e in parsed_to_emails {
                if e.as_str() != own_addr && agg.seen_participants.insert(e.clone()) {
                    agg.participants.push(e);
                }
            }
        }
    }

    // 4. Merge aggregated data and CRM contacts onto each InboxThread
    for th in threads.iter_mut() {
        if let Some(agg) = agg_map.remove(&th.id) {
            th.latest_snippet = agg.latest_snippet;
            th.latest_screen_status = agg.latest_screen_status;
            th.latest_send_status = agg.latest_send_status;
            th.sender_email = agg.inbound_email.or(agg.fallback_email);
            th.sender_name = agg.inbound_name.or(agg.fallback_name);
            th.participant_emails = agg.participants;
            if agg.has_sent {
                let mut labels: Vec<String> = serde_json::from_str(&th.labels_json).unwrap_or_default();
                if !labels.iter().any(|l| l.eq_ignore_ascii_case("SENT")) {
                    labels.push("SENT".to_string());
                    th.labels_json = serde_json::to_string(&labels).unwrap_or_else(|_| th.labels_json.clone());
                }
            }
            if agg.has_draft {
                let mut labels: Vec<String> = serde_json::from_str(&th.labels_json).unwrap_or_default();
                if !labels.iter().any(|l| l.eq_ignore_ascii_case("DRAFT")) {
                    labels.push("DRAFT".to_string());
                    th.labels_json = serde_json::to_string(&labels).unwrap_or_else(|_| th.labels_json.clone());
                }
            }
        }

        // Match CRM contact: explicit thread link first, then sender_email, then participants
        let matched_crm = th
            .linked_entity_id
            .as_ref()
            .filter(|_| th.linked_entity_type.as_deref() == Some("contact"))
            .and_then(|cid| crm_by_id.get(cid))
            .or_else(|| th.sender_email.as_ref().and_then(|e| crm_by_email.get(e)))
            .or_else(|| {
                th.participant_emails
                    .iter()
                    .find_map(|e| crm_by_email.get(e))
            });

        if let Some(crm) = matched_crm {
            th.crm_contact_id = Some(crm.id.clone());
            th.crm_contact_name = Some(crm.full_name.clone());
            th.sender_avatar_url = crm.avatar_url.clone();
            if th.sender_name.as_deref().map(str::trim).unwrap_or("").is_empty() {
                th.sender_name = Some(crm.full_name.clone());
            }
            if th.sender_email.is_none() && !crm.email.is_empty() {
                th.sender_email = Some(crm.email.clone());
            }
        }
    }
}

async fn backfill_orphan_outbound_threads(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) {
    let mut rows = match conn
        .query(
            "SELECT id, mailbox_id, user_id, staff_id, replied_by, subject, send_status, received_at
             FROM inbox_messages
             WHERE profile_id = ?1
               AND (thread_id IS NULL OR thread_id = '')
               AND direction = 'out'
               AND send_status IN ('sent', 'draft', 'scheduled')
             ORDER BY received_at DESC
             LIMIT 50",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        Ok(r) => r,
        Err(_) => return,
    };

    while let Ok(Some(r)) = rows.next().await {
        let msg_id = r.get::<String>(0).unwrap_or_default();
        let mb_id = r.get::<String>(1).unwrap_or_default();
        if msg_id.is_empty() || mb_id.is_empty() {
            continue;
        }
        let user_id = r.get::<Option<String>>(2).unwrap_or(None);
        let staff_id = r.get::<Option<String>>(3).unwrap_or(None);
        let replied_by = r.get::<Option<String>>(4).unwrap_or(None);
        let subject = r.get::<Option<String>>(5).unwrap_or(None);
        let send_status = r.get::<Option<String>>(6).unwrap_or(None);
        let received_at = r.get::<i64>(7).unwrap_or_else(|_| Utc::now().timestamp());

        let is_sent = send_status.as_deref() == Some("sent");
        let tid = uuid::Uuid::new_v4().to_string();
        let thread_key = format!("local-{}", msg_id);
        let state = if is_sent { "awaiting" } else { "none" };
        let labels_json = if is_sent { "[\"SENT\"]" } else { "[\"DRAFT\"]" };
        let replied_at = if is_sent { Some(received_at) } else { None };

        if conn
            .execute(
                "INSERT INTO inbox_threads
                 (id, profile_id, mailbox_id, user_id, staff_id, replied_by, replied_at,
                  thread_key, subject, last_message_at, message_count, is_unread, state,
                  labels_json, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 1, 0, ?11, ?12, ?10, ?10)",
                crate::turso_params![
                    tid.clone(),
                    profile_id.to_string(),
                    mb_id,
                    user_id,
                    staff_id,
                    replied_by,
                    replied_at,
                    thread_key,
                    subject,
                    received_at,
                    state,
                    labels_json
                ],
            )
            .await
            .is_ok()
        {
            let _ = conn
                .execute(
                    "UPDATE inbox_messages SET thread_id = ?1 WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![tid, msg_id, profile_id.to_string()],
                )
                .await;
        }
    }
}

// ── inbox_list_threads ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_list_threads(
    mailbox_id: Option<String>,
    state_filter: Option<String>,
    limit: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxThread>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    backfill_orphan_outbound_threads(&conn, &profile_id).await;

    let cap = limit.unwrap_or(50).min(200);

    let sql = format!(
        "{} WHERE profile_id = ?
              AND (? IS NULL OR mailbox_id = ?)
              AND (? IS NULL OR state = ?)
         ORDER BY
           CASE WHEN EXISTS (
             SELECT 1 FROM inbox_messages dm
             WHERE dm.thread_id = inbox_threads.id
               AND dm.profile_id = inbox_threads.profile_id
               AND dm.direction = 'out'
               AND dm.send_status = 'draft'
           ) THEN 0 ELSE 1 END ASC,
           last_message_at DESC
         LIMIT {}",
        SELECT_THREAD, cap
    );

    let mut rows = conn
        .query(
            &sql,
            crate::turso_params![
                profile_id.clone(),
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

    enrich_threads(&conn, &profile_id, &mut out).await;
    Ok(out)
}

// ── inbox_get_thread ──────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_get_thread(
    thread_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxThread, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sql = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_THREAD);
    let mut rows = conn
        .query(&sql, crate::turso_params![thread_id, profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;
    let mut thread = match rows.next().await {
        Ok(Some(row)) => row_to_thread(&row),
        _ => return Err("Thread not found".into()),
    };

    enrich_threads(&conn, &profile_id, std::slice::from_mut(&mut thread)).await;
    Ok(thread)
}

// ── inbox_update_thread ───────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_update_thread(
    thread_id: String,
    data: UpdateThreadData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxThread, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    let prev_labels: Option<String> = if data.labels_json.is_some() {
        if let Ok(mut r) = conn
            .query(
                "SELECT COALESCE(labels_json, '[]') FROM inbox_threads WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                crate::turso_params![thread_id.clone(), profile_id.clone()],
            )
            .await
        {
            if let Ok(Some(row)) = r.next().await {
                row.get::<String>(0).ok()
            } else {
                None
            }
        } else {
            None
        }
    } else {
        None
    };
    let mut sets: Vec<&'static str> = Vec::new();
    let mut params: Vec<TursoParam> = Vec::new();

    sets.push("updated_at = ?");
    params.push(now.into());

    let next_labels_for_sync = data.labels_json.clone();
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

    if let Some(ref prev) = prev_labels {
        let had_inbox = serde_json::from_str::<Vec<String>>(prev)
            .unwrap_or_default()
            .iter()
            .any(|l| l.eq_ignore_ascii_case("INBOX"));
        if let Some(ref next_json) = next_labels_for_sync {
            let has_inbox = serde_json::from_str::<Vec<String>>(next_json)
                .unwrap_or_default()
                .iter()
                .any(|l| l.eq_ignore_ascii_case("INBOX"));
            if had_inbox != has_inbox {
                let _ = super::provider::propagate_thread_inbox_label_remote(
                    &conn,
                    &profile_id,
                    &thread_id,
                    !has_inbox,
                )
                .await;
            }
        }
    }

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_THREAD);
    let mut rows = conn
        .query(&sel, crate::turso_params![thread_id, profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;
    let mut thread = match rows.next().await {
        Ok(Some(row)) => row_to_thread(&row),
        _ => return Err("Thread not found".into()),
    };
    enrich_threads(&conn, &profile_id, std::slice::from_mut(&mut thread)).await;
    Ok(thread)
}

// src-tauri/src/commands/crm_agent.rs
//
// WHAT:  CRM Agent engine & Tauri IPC commands — Inbox-to-CRM capture, proactive jobs,
//        unified approval queue, Today payload, meeting notes parser, and CRM config.
// HOW:   Operates strictly on active profile's UserDB (&TursoConn). Zero Central DB calls.
//        Respects Inbox screen_status (skips suspicious/blocked), never stores raw email bodies,
//        never sends mail directly (drafts only), and queues risky writes as approvals in agent_tasks.
// FLOW:  inbox_sync_mailbox / app-open timer / CRM UI -> crm_agent::* -> TursoConn -> JSON IPC.

use crate::commands::agents::tools::crm::{
    crm_draft_followup, crm_draft_payment_chase, execute_approved_crm_action, get_crm_config_val,
    queue_approval_item, record_rejection_cooldown, set_crm_config_val,
};
use crate::commands::agents::tools::ToolCtx;
use crate::db::turso::{TursoConn, TursoParam};
use crate::turso_params;
use crate::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

fn now_ts() -> i64 {
    chrono::Utc::now().timestamp()
}

fn new_id(prefix: &str) -> String {
    format!("{}_{}", prefix, &Uuid::new_v4().to_string().replace('-', "")[..12])
}

// ── IPC Response Types ────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrmActivityItem {
    pub id: String,
    pub profile_id: String,
    pub contact_id: String,
    pub contact_name: Option<String>,
    pub deal_id: Option<String>,
    pub activity_type: String,
    pub direction: String,
    pub author: String,
    pub subject: Option<String>,
    pub summary: Option<String>,
    pub outcome: Option<String>,
    pub source_thread_id: Option<String>,
    pub approval_status: Option<String>,
    pub occurred_at: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrmTaskItem {
    pub id: String,
    pub profile_id: String,
    pub contact_id: Option<String>,
    pub contact_name: Option<String>,
    pub contact_email: Option<String>,
    pub deal_id: Option<String>,
    pub title: String,
    pub description: Option<String>,
    pub due_at: Option<i64>,
    pub is_overdue: bool,
    pub priority: String,
    pub status: String,
    pub completed_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrmNoteItem {
    pub id: String,
    pub profile_id: String,
    pub contact_id: String,
    pub deal_id: Option<String>,
    pub body: String,
    pub pinned: bool,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrmApprovalItem {
    pub id: String,
    pub source_kind: String, // "agent_task" | "crm_activity"
    pub action: String,
    pub title: String,
    pub reason: String,
    pub sources: Vec<String>,
    pub payload: Value,
    pub status: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuietItem {
    pub kind: String, // "contact" | "deal"
    pub id: String,
    pub contact_id: String,
    pub title: String,
    pub subtitle: Option<String>,
    pub days_silent: i64,
    pub last_activity_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnpaidInvoiceItem {
    pub source: String, // "crm_invoices" | "shop_documents"
    pub id: String,
    pub invoice_number: String,
    pub contact_id: Option<String>,
    pub contact_name: String,
    pub contact_email: Option<String>,
    pub amount_display: String,
    pub amount_cents: i64,
    pub currency: String,
    pub status: String,
    pub due_at: Option<i64>,
    pub days_past_due: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentDraftSummary {
    pub message_id: String,
    pub thread_id: Option<String>,
    pub mailbox_id: String,
    pub to_addrs: String,
    pub subject: Option<String>,
    pub snippet: Option<String>,
    pub created_at: i64,
}

pub(crate) async fn is_opt_in_enabled(
    conn: &TursoConn,
    profile_id: &str,
    config_key: &str,
) -> bool {
    get_crm_config_val(conn, profile_id, config_key)
        .await
        .map(|s| {
            let v = s.trim();
            v == "true" || v == "1"
        })
        .unwrap_or(false)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrmConfigPayload {
    pub stale_days: i64,
    pub jobs_enabled: bool,
    pub proactive_enabled: bool,
    pub digest_day: i64, // 0=Sun..6=Sat, default 1 (Mon)
    pub last_run_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrmTodayPayload {
    pub due_followups: Vec<CrmTaskItem>,
    pub gone_quiet: Vec<QuietItem>,
    pub proposed_deals: Vec<CrmApprovalItem>,
    pub unpaid_invoices: Vec<UnpaidInvoiceItem>,
    pub pending_approvals: Vec<CrmApprovalItem>,
    pub agent_drafts: Vec<AgentDraftSummary>,
    pub config: CrmConfigPayload,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CaptureSummary {
    pub scanned: i64,
    pub activities_logged: i64,
    pub new_contact_proposals: i64,
    pub deal_proposals: i64,
    pub briefs_created: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JobRunSummary {
    pub job: String,
    pub findings_count: i64,
    pub capture: CaptureSummary,
    pub drafts_created: i64,
    pub tasks_created: i64,
    pub digest_created: bool,
    pub ran_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MeetingNotesResult {
    pub activity_id: String,
    pub note_id: String,
    pub tasks_created: i64,
    pub summary: String,
}

// ── Config Helpers ────────────────────────────────────────────────────────────

pub async fn load_crm_config(conn: &TursoConn, profile_id: &str) -> CrmConfigPayload {
    let stale_days = get_crm_config_val(conn, profile_id, "crm.stale_days")
        .await
        .and_then(|s| s.parse::<i64>().ok())
        .unwrap_or(14)
        .max(1);
    let jobs_enabled = get_crm_config_val(conn, profile_id, "crm.jobs_enabled")
        .await
        .map(|s| s != "false" && s != "0")
        .unwrap_or(true);
    let proactive_enabled = is_opt_in_enabled(conn, profile_id, "crm.proactive_enabled").await;
    let digest_day = get_crm_config_val(conn, profile_id, "crm.digest_day")
        .await
        .and_then(|s| s.parse::<i64>().ok())
        .unwrap_or(1)
        .clamp(0, 6);
    let last_run_at = get_crm_config_val(conn, profile_id, "crm.last_run_at")
        .await
        .and_then(|s| s.parse::<i64>().ok());

    CrmConfigPayload {
        stale_days,
        jobs_enabled,
        proactive_enabled,
        digest_day,
        last_run_at,
    }
}

// ── Inbox-to-CRM Capture ──────────────────────────────────────────────────────

fn is_freemail_domain(domain: &str) -> bool {
    matches!(
        domain,
        "gmail.com"
            | "googlemail.com"
            | "yahoo.com"
            | "outlook.com"
            | "hotmail.com"
            | "live.com"
            | "icloud.com"
            | "me.com"
            | "proton.me"
            | "protonmail.com"
            | "aol.com"
    )
}

fn is_noise_category(cat: Option<&str>) -> bool {
    matches!(
        cat.map(|c| c.trim().to_ascii_lowercase()).as_deref(),
        Some("promotion")
            | Some("promotions")
            | Some("update")
            | Some("updates")
            | Some("forum")
            | Some("forums")
            | Some("social")
            | Some("notification")
            | Some("notifications")
            | Some("newsletter")
            | Some("marketing")
            | Some("cold_email")
            | Some("spam")
            | Some("trash")
            | Some("junk")
            | Some("banking")
            | Some("bank")
            | Some("finance")
            | Some("receipt")
            | Some("receipts")
            | Some("alert")
            | Some("alerts")
            | Some("security")
            | Some("otp")
            | Some("verification")
            | Some("automated")
            | Some("system")
    )
}

fn is_non_primary_labels(labels_json: Option<&str>) -> bool {
    let raw = labels_json.unwrap_or("").trim();
    if raw.is_empty() {
        return false;
    }
    let upper = raw.to_ascii_uppercase();
    if upper.contains("CATEGORY_PROMOTIONS")
        || upper.contains("CATEGORY_UPDATES")
        || upper.contains("CATEGORY_FORUMS")
        || upper.contains("CATEGORY_SOCIAL")
        || upper.contains("SPAM")
        || upper.contains("TRASH")
        || upper.contains("JUNK")
    {
        return true;
    }
    // If an explicit CATEGORY_* label is set and it is not Primary/Personal, skip it
    if upper.contains("CATEGORY_")
        && !upper.contains("CATEGORY_PERSONAL")
        && !upper.contains("CATEGORY_PRIMARY")
    {
        return true;
    }
    false
}

fn is_automated_or_banking_signal(peer_email: &str, subject: &str, snippet: &str) -> bool {
    let combined = format!("{subject} {snippet}");
    // Pass empty labels_json so outbound ["SENT"] threads aren't blocked by should_skip_llm_prefilter's SENT label check.
    if crate::commands::inbox::provider::should_skip_llm_prefilter(
        peer_email,
        &combined,
        "",
        false,
        "clean",
    ) {
        return true;
    }

    let local = peer_email
        .trim()
        .to_ascii_lowercase()
        .split('@')
        .next()
        .unwrap_or("")
        .to_string();
    if local.contains("do_not_reply")
        || local.contains("donot-reply")
        || local.starts_with("alerts")
        || local.starts_with("alert@")
        || local == "alert"
        || local.starts_with("security")
        || local.starts_with("otp")
        || local.starts_with("verify")
        || local.starts_with("verification")
        || local.starts_with("statement")
        || local.starts_with("banking")
        || local == "bank"
        || local == "update"
    {
        return true;
    }

    let text_l = combined.to_ascii_lowercase();
    text_l.contains("one-time password")
        || text_l.contains("verification code")
        || text_l.contains("security alert")
        || text_l.contains("transaction alert")
        || text_l.contains("bank alert")
        || text_l.contains("account statement")
        || text_l.contains("your otp is")
        || text_l.contains("do not share this otp")
}

/// Only Primary/personal correspondence should be processed by CRM capture;
/// Promotions, Updates, Forums, Social, Notifications, and Banking alerts are skipped.
pub(crate) fn should_skip_crm_capture_message(
    category: Option<&str>,
    labels_json: Option<&str>,
    peer_email: &str,
    subject: &str,
    snippet: &str,
) -> bool {
    is_noise_category(category)
        || is_non_primary_labels(labels_json)
        || is_automated_or_banking_signal(peer_email, subject, snippet)
}

fn extract_first_email(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    if trimmed.starts_with('[') {
        if let Ok(arr) = serde_json::from_str::<Vec<String>>(trimmed) {
            for item in arr {
                if let Some(em) = extract_first_email(&item) {
                    return Some(em);
                }
            }
        }
    }
    // Handle "Name <email@domain.com>"
    if let (Some(l), Some(r)) = (trimmed.find('<'), trimmed.find('>')) {
        if r > l {
            let inner = trimmed[l + 1..r].trim().to_lowercase();
            if inner.contains('@') {
                return Some(inner);
            }
        }
    }
    let clean = trimmed.trim_matches('"').trim_matches('\'').to_lowercase();
    if clean.contains('@') && !clean.contains(' ') {
        Some(clean)
    } else {
        None
    }
}

fn detect_deal_signal(subject: &str, snippet: &str) -> Option<&'static str> {
    let combined = format!("{} {}", subject, snippet).to_lowercase();
    let signals = [
        ("budget", "Email mentions budget"),
        ("proposal", "Email requests or discusses a proposal"),
        ("quote", "Email asks for a quote or pricing"),
        ("pricing", "Email asks about pricing"),
        ("retainer", "Email mentions a retainer"),
        ("ready to start", "Sender indicated readiness to start"),
        ("ready to move forward", "Sender indicated readiness to move forward"),
        ("contract", "Email discusses contract terms"),
        ("scope of work", "Email discusses scope of work"),
    ];
    for (kw, reason) in signals {
        if combined.contains(kw) {
            return Some(reason);
        }
    }
    None
}

static CAPTURE_WATERMARKS: std::sync::OnceLock<
    tokio::sync::RwLock<std::collections::HashMap<String, String>>,
> = std::sync::OnceLock::new();

fn capture_watermarks(
) -> &'static tokio::sync::RwLock<std::collections::HashMap<String, String>> {
    CAPTURE_WATERMARKS.get_or_init(|| tokio::sync::RwLock::new(std::collections::HashMap::new()))
}

/// Captures recently synced Inbox messages into CRM activities, thread links,
/// new-contact proposals, contact briefs, and deal-signal proposals.
pub async fn capture_inbox_messages_to_crm(
    conn: &TursoConn,
    profile_id: &str,
) -> Result<CaptureSummary, String> {
    let proactive = is_opt_in_enabled(conn, profile_id, "crm.proactive_enabled").await;
    capture_inbox_messages_to_crm_opts(conn, profile_id, proactive).await
}

async fn capture_inbox_messages_to_crm_opts(
    conn: &TursoConn,
    profile_id: &str,
    allow_unsolicited_proposals: bool,
) -> Result<CaptureSummary, String> {
    let wm_now = {
        let mut w_rows = conn
            .query(
                "SELECT \
                   (SELECT COALESCE(MAX(created_at), 0) FROM inbox_messages WHERE profile_id = ?1), \
                   (SELECT COUNT(*) FROM inbox_messages WHERE profile_id = ?1), \
                   (SELECT COUNT(*) FROM crm_contacts WHERE profile_id = ?1 AND archived = 0)",
                turso_params![profile_id],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(r) = w_rows.next().await.map_err(|e| e.to_string())? {
            format!(
                "{}:{}:{}:{}",
                r.get::<i64>(0).unwrap_or(0),
                r.get::<i64>(1).unwrap_or(0),
                r.get::<i64>(2).unwrap_or(0),
                if allow_unsolicited_proposals { 1 } else { 0 }
            )
        } else {
            String::new()
        }
    };

    if !wm_now.is_empty() {
        let ram_hit = capture_watermarks()
            .read()
            .await
            .get(profile_id)
            .map(|s| s == &wm_now)
            .unwrap_or(false);
        let unchanged = if ram_hit {
            true
        } else {
            let db_wm = get_crm_config_val(conn, profile_id, "crm.capture_watermark")
                .await
                .unwrap_or_default();
            if db_wm == wm_now {
                capture_watermarks()
                    .write()
                    .await
                    .insert(profile_id.to_string(), wm_now.clone());
                true
            } else {
                false
            }
        };
        if unchanged {
            return Ok(CaptureSummary {
                scanned: 0,
                activities_logged: 0,
                new_contact_proposals: 0,
                deal_proposals: 0,
                briefs_created: 0,
            });
        }
    }

    struct CandidateMsg {
        msg_id: String,
        thread_id_opt: Option<String>,
        direction_raw: String,
        msg_author: String,
        from_addr: String,
        from_name: Option<String>,
        to_addrs: String,
        subject: String,
        snippet: String,
        received_at: i64,
        category: Option<String>,
        labels_json: Option<String>,
        linked_type: Option<String>,
        linked_id: Option<String>,
    }

    let mut rows = conn
        .query(
            "SELECT m.id, m.thread_id, m.direction, m.author, m.from_addr, m.from_name, m.to_addrs, \
                    m.subject, m.snippet, m.received_at, t.category, t.labels_json, t.linked_entity_type, t.linked_entity_id \
             FROM inbox_messages m \
             LEFT JOIN inbox_threads t ON t.id = m.thread_id AND t.profile_id = m.profile_id \
             WHERE m.profile_id = ?1 \
               AND m.body_status IN ('ready', 'truncated') \
               AND m.screen_status NOT IN ('suspicious', 'blocked') \
               AND COALESCE(m.send_status, 'sent') <> 'draft' \
             ORDER BY m.received_at DESC LIMIT 60",
            turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut summary = CaptureSummary {
        scanned: 0,
        activities_logged: 0,
        new_contact_proposals: 0,
        deal_proposals: 0,
        briefs_created: 0,
    };

    let mut candidates = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        candidates.push(CandidateMsg {
            msg_id: r.get(0).unwrap_or_default(),
            thread_id_opt: r.get(1).unwrap_or(None),
            direction_raw: r.get(2).unwrap_or_else(|_| "in".into()),
            msg_author: r.get(3).unwrap_or_else(|_| "external".into()),
            from_addr: r.get(4).unwrap_or_default(),
            from_name: r.get(5).unwrap_or(None),
            to_addrs: r.get(6).unwrap_or_else(|_| "[]".into()),
            subject: r.get::<Option<String>>(7).unwrap_or(None).unwrap_or_default(),
            snippet: r.get::<Option<String>>(8).unwrap_or(None).unwrap_or_default(),
            received_at: r.get::<i64>(9).unwrap_or_else(|_| now_ts()),
            category: r.get(10).unwrap_or(None),
            labels_json: r.get(11).unwrap_or(None),
            linked_type: r.get(12).unwrap_or(None),
            linked_id: r.get(13).unwrap_or(None),
        });
    }
    summary.scanned = candidates.len() as i64;
    if candidates.is_empty() {
        return Ok(summary);
    }

    // Batch-load all lookup sets in parallel to avoid N+1 HTTP round-trips across 60 messages.
    let mail_prefix = format!("mail:{}:%", profile_id);
    let (
        activities_res,
        contacts_res,
        customers_res,
        vendors_res,
        cooldowns_raw,
        approvals_res,
    ) = tokio::join!(
        conn.query(
            "SELECT idempotency_key FROM crm_activities WHERE idempotency_key LIKE ?1",
            turso_params![mail_prefix],
        ),
        conn.query(
            "SELECT id, LOWER(email) FROM crm_contacts WHERE profile_id = ?1 AND archived = 0 AND email IS NOT NULL AND email <> ''",
            turso_params![profile_id],
        ),
        conn.query(
            "SELECT id, contact_id, LOWER(email) FROM shop_customers WHERE profile_id = ?1 AND email IS NOT NULL AND email <> ''",
            turso_params![profile_id],
        ),
        conn.query(
            "SELECT id, contact_id, LOWER(email) FROM shop_vendors WHERE profile_id = ?1 AND email IS NOT NULL AND email <> ''",
            turso_params![profile_id],
        ),
        get_crm_config_val(conn, profile_id, "crm.rejected_cooldowns"),
        conn.query(
            "SELECT idempotency_key FROM agent_tasks WHERE profile_id = ?1 AND status = 'awaiting_approval' AND idempotency_key IS NOT NULL",
            turso_params![profile_id],
        ),
    );

    let mut captured_idem_keys = std::collections::HashSet::<String>::new();
    if let Ok(mut ar) = activities_res {
        while let Ok(Some(row)) = ar.next().await {
            if let Ok(Some(k)) = row.get::<Option<String>>(0) {
                if !k.is_empty() {
                    captured_idem_keys.insert(k);
                }
            }
        }
    }

    let mut contacts_by_email = std::collections::HashMap::<String, String>::new();
    let mut contacts_by_domain = std::collections::HashMap::<String, String>::new();
    if let Ok(mut cr) = contacts_res {
        while let Ok(Some(row)) = cr.next().await {
            let cid: String = row.get(0).unwrap_or_default();
            let em: String = row.get(1).unwrap_or_default();
            if cid.is_empty() || em.is_empty() {
                continue;
            }
            contacts_by_email.entry(em.clone()).or_insert_with(|| cid.clone());
            if let Some((_, domain)) = em.split_once('@') {
                if !is_freemail_domain(domain) {
                    contacts_by_domain.entry(domain.to_string()).or_insert(cid);
                }
            }
        }
    }

    let mut customers_by_email = std::collections::HashMap::<String, (String, Option<String>)>::new();
    if let Ok(mut cur) = customers_res {
        while let Ok(Some(row)) = cur.next().await {
            let cust_id: String = row.get(0).unwrap_or_default();
            let crm_cid: Option<String> = row.get(1).unwrap_or(None);
            let em: String = row.get(2).unwrap_or_default();
            if !cust_id.is_empty() && !em.is_empty() {
                customers_by_email.entry(em).or_insert((cust_id, crm_cid));
            }
        }
    }

    let mut vendors_by_email = std::collections::HashMap::<String, (String, Option<String>)>::new();
    if let Ok(mut vr) = vendors_res {
        while let Ok(Some(row)) = vr.next().await {
            let vend_id: String = row.get(0).unwrap_or_default();
            let crm_cid: Option<String> = row.get(1).unwrap_or(None);
            let em: String = row.get(2).unwrap_or_default();
            if !vend_id.is_empty() && !em.is_empty() {
                vendors_by_email.entry(em).or_insert((vend_id, crm_cid));
            }
        }
    }

    let now = now_ts();
    let mut active_cooldowns = std::collections::HashSet::<String>::new();
    if let Some(raw) = cooldowns_raw {
        if let Ok(map) = serde_json::from_str::<serde_json::Map<String, Value>>(&raw) {
            for (k, v) in map {
                if v.as_i64().unwrap_or(0) > now {
                    active_cooldowns.insert(k);
                }
            }
        }
    }

    let mut awaiting_approval_keys = std::collections::HashSet::<String>::new();
    if let Ok(mut apr) = approvals_res {
        while let Ok(Some(row)) = apr.next().await {
            if let Ok(Some(k)) = row.get::<Option<String>>(0) {
                if !k.is_empty() {
                    awaiting_approval_keys.insert(k);
                }
            }
        }
    }

    let mut linked_threads_updated = std::collections::HashSet::<String>::new();

    for cand in candidates {
        let msg_id = cand.msg_id;
        let thread_id_opt = cand.thread_id_opt;
        let direction_raw = cand.direction_raw;
        let msg_author = cand.msg_author;
        let from_addr = cand.from_addr;
        let from_name = cand.from_name;
        let to_addrs = cand.to_addrs;
        let subject = cand.subject;
        let snippet = cand.snippet;
        let received_at = cand.received_at;
        let category = cand.category;
        let labels_json = cand.labels_json;
        let linked_type = cand.linked_type;
        let linked_id = cand.linked_id;

        let is_inbound = direction_raw == "in";
        let peer_email = if is_inbound {
            extract_first_email(&from_addr)
        } else {
            extract_first_email(&to_addrs)
        };
        let Some(email) = peer_email else { continue };

        let tid_str = thread_id_opt.clone().unwrap_or_else(|| msg_id.clone());
        let idem_key = format!("mail:{}:{}:{}", profile_id, tid_str, msg_id);

        if captured_idem_keys.contains(&idem_key) {
            continue;
        }

        // Only process Primary emails in CRM (skip Promotions, Updates, Forums, Social, Notifications, Banking)
        if should_skip_crm_capture_message(
            category.as_deref(),
            labels_json.as_deref(),
            &email,
            &subject,
            &snippet,
        ) {
            continue;
        }

        // 1. Exact email match in crm_contacts
        let mut matched_contact_id: Option<String> = contacts_by_email.get(&email).cloned();

        // 2. shop_customers / shop_vendors link (do not copy into crm_contacts unless already linked)
        if matched_contact_id.is_none() {
            if let Some((cid, crm_cid)) = customers_by_email.get(&email) {
                if let Some(c) = crm_cid.as_ref().filter(|s| !s.is_empty()) {
                    matched_contact_id = Some(c.clone());
                } else if let Some(ref tid) = thread_id_opt {
                    if linked_id.is_none() && linked_threads_updated.insert(tid.clone()) {
                        let _ = conn
                            .execute(
                                "UPDATE inbox_threads SET linked_entity_type = 'customer', linked_entity_id = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                                turso_params![cid.clone(), now_ts(), tid.clone(), profile_id],
                            )
                            .await;
                    }
                }
            }
        }

        if matched_contact_id.is_none() {
            if let Some((vid, crm_cid)) = vendors_by_email.get(&email) {
                if let Some(c) = crm_cid.as_ref().filter(|s| !s.is_empty()) {
                    matched_contact_id = Some(c.clone());
                } else if let Some(ref tid) = thread_id_opt {
                    if linked_id.is_none() && linked_threads_updated.insert(tid.clone()) {
                        let _ = conn
                            .execute(
                                "UPDATE inbox_threads SET linked_entity_type = 'vendor', linked_entity_id = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                                turso_params![vid.clone(), now_ts(), tid.clone(), profile_id],
                            )
                            .await;
                    }
                }
            }
        }

        // 3. Same-domain company match (non-freemail)
        if matched_contact_id.is_none() {
            if let Some((_, domain)) = email.split_once('@') {
                if !is_freemail_domain(domain) {
                    if let Some(cid) = contacts_by_domain.get(domain) {
                        matched_contact_id = Some(cid.clone());
                    }
                }
            }
        }

        if let Some(contact_id) = matched_contact_id {
            // Link message and thread to CRM contact if unlinked
            let _ = conn
                .execute(
                    "UPDATE inbox_messages SET contact_id = ?1 WHERE id = ?2 AND profile_id = ?3 AND (contact_id IS NULL OR contact_id = '')",
                    turso_params![contact_id.clone(), msg_id.clone(), profile_id],
                )
                .await;
            if let Some(ref tid) = thread_id_opt {
                if (linked_id.is_none() || linked_type.as_deref() != Some("contact"))
                    && linked_threads_updated.insert(tid.clone())
                {
                    let _ = conn
                        .execute(
                            "UPDATE inbox_threads SET linked_entity_type = 'contact', linked_entity_id = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                            turso_params![contact_id.clone(), now_ts(), tid.clone(), profile_id],
                        )
                        .await;
                }
            }

            // Write idempotent crm_activities row (summary + thread link only, no raw body)
            let act_id = new_id("act");
            let crm_direction = if is_inbound { "inbound" } else { "outbound" };
            let crm_sender = if is_inbound {
                "external"
            } else if msg_author == "agent" {
                "agent"
            } else if msg_author == "rule" {
                "rule"
            } else {
                "you"
            };
            let short_summary: String = snippet.chars().take(240).collect();
            let meta = json!({
                "source_thread_id": tid_str,
                "source_message_id": msg_id,
                "author": crm_sender
            })
            .to_string();

            let inserted = conn
                .execute(
                    "INSERT OR IGNORE INTO crm_activities \
                     (id, profile_id, contact_id, type, direction, sender, subject, body, \
                      metadata, approval_status, occurred_at, created_at, idempotency_key, source_thread_id) \
                     VALUES (?1, ?2, ?3, 'email', ?4, ?5, ?6, ?7, ?8, 'auto_sent', ?9, ?10, ?11, ?12)",
                    turso_params![
                        act_id,
                        profile_id,
                        contact_id.clone(),
                        crm_direction,
                        crm_sender,
                        subject.clone(),
                        short_summary,
                        meta,
                        received_at,
                        now_ts(),
                        idem_key.clone(),
                        tid_str.clone()
                    ],
                )
                .await
                .unwrap_or(0);

            captured_idem_keys.insert(idem_key);

            if inserted > 0 {
                summary.activities_logged += 1;
                let _ = conn
                    .execute(
                        "UPDATE crm_contacts \
                         SET last_contacted_at = MAX(COALESCE(last_contacted_at, 0), ?1), \
                             last_activity_at = MAX(COALESCE(last_activity_at, 0), ?1), \
                             updated_at = ?2 \
                         WHERE id = ?3 AND profile_id = ?4",
                        turso_params![received_at, now_ts(), contact_id.clone(), profile_id],
                    )
                    .await;
            }

            // Deal signal check on inbound messages (opt-in proactive or explicit job run)
            if is_inbound && allow_unsolicited_proposals {
                if let Some(signal_reason) = detect_deal_signal(&subject, &snippet) {
                    let deal_idem = format!("deal_sig:{}:{}", profile_id, tid_str);
                    if !active_cooldowns.contains(&deal_idem) && !awaiting_approval_keys.contains(&deal_idem) {
                        let mut open_deals = conn
                            .query(
                                "SELECT COUNT(*) FROM crm_deals WHERE profile_id = ?1 AND contact_id = ?2 AND stage NOT IN ('won','lost')",
                                turso_params![profile_id, contact_id.clone()],
                            )
                            .await
                            .ok();
                        let has_open_deal = match open_deals.as_mut() {
                            Some(rows) => rows
                                .next()
                                .await
                                .ok()
                                .flatten()
                                .and_then(|r| r.get::<i64>(0).ok())
                                .unwrap_or(0)
                                > 0,
                            None => false,
                        };
                        if !has_open_deal {
                            let deal_title = if subject.trim().is_empty() {
                                "New opportunity from email".to_string()
                            } else {
                                format!("Opportunity: {}", subject.trim().chars().take(60).collect::<String>())
                            };
                            let res = queue_approval_item(
                                conn,
                                profile_id,
                                "crm_propose_deal",
                                &format!("Propose deal \"{}\"", deal_title),
                                json!({
                                    "contact_id": contact_id.clone(),
                                    "title": deal_title,
                                    "stage": "new",
                                    "notes": snippet.chars().take(200).collect::<String>(),
                                }),
                                signal_reason,
                                vec![format!("thread:{}", tid_str), format!("msg:{}", msg_id)],
                                Some(&tid_str),
                                Some(&deal_idem),
                            )
                            .await;
                            awaiting_approval_keys.insert(deal_idem);
                            if let Ok(v) = res {
                                if v.get("deduped").is_none() && v.get("status").and_then(Value::as_str) == Some("awaiting_approval") {
                                    summary.deal_proposals += 1;
                                }
                            }
                        }
                    }
                }
            }

            // New contact brief if contact has no brief note yet
            let brief_idem = format!("brief:{}:{}", profile_id, contact_id);
            let brief_body = format!(
                "Contact brief: Email activity on \"{}\" — {}",
                if subject.trim().is_empty() { "(no subject)" } else { subject.trim() },
                snippet.chars().take(180).collect::<String>()
            );
            let brief_inserted = conn
                .execute(
                    "INSERT OR IGNORE INTO crm_notes (id, profile_id, contact_id, body, pinned, idempotency_key, created_at, updated_at) \
                     VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6, ?6)",
                    turso_params![new_id("note"), profile_id, contact_id, brief_body, brief_idem, now_ts()],
                )
                .await
                .unwrap_or(0);
            if brief_inserted > 0 {
                summary.briefs_created += 1;
            }
        } else if is_inbound && allow_unsolicited_proposals {
            // 4. Unknown inbound Primary sender -> propose "New contact?" approval item (opt-in proactive or explicit run)
            let apr_idem = format!("new_contact:{}:{}", profile_id, email);
            if !active_cooldowns.contains(&apr_idem) && !awaiting_approval_keys.contains(&apr_idem) {
                let sender_name = from_name
                    .as_deref()
                    .map(|s| s.trim())
                    .filter(|s| !s.is_empty())
                    .unwrap_or(email.as_str());
                let company_guess = email
                    .split_once('@')
                    .map(|(_, d)| d)
                    .filter(|d| !is_freemail_domain(d))
                    .map(|d| d.split('.').next().unwrap_or(d).to_string());
                let res = queue_approval_item(
                    conn,
                    profile_id,
                    "crm_create_contact_from_mail",
                    &format!("New contact? {} ({})", sender_name, email),
                    json!({
                        "email": email,
                        "name": sender_name,
                        "company": company_guess,
                        "thread_id": tid_str.clone(),
                    }),
                    &format!(
                        "Inbound email \"{}\" — {}",
                        if subject.trim().is_empty() { "(no subject)" } else { subject.trim() },
                        snippet.chars().take(120).collect::<String>()
                    ),
                    vec![format!("thread:{}", tid_str), format!("msg:{}", msg_id)],
                    Some(&tid_str),
                    Some(&apr_idem),
                )
                .await;
                awaiting_approval_keys.insert(apr_idem);
                if let Ok(v) = res {
                    if v.get("deduped").is_none() && v.get("status").and_then(Value::as_str) == Some("awaiting_approval") {
                        summary.new_contact_proposals += 1;
                    }
                }
            }
        }
    }

    if !wm_now.is_empty() {
        capture_watermarks()
            .write()
            .await
            .insert(profile_id.to_string(), wm_now.clone());
        let _ = set_crm_config_val(conn, profile_id, "crm.capture_watermark", &wm_now).await;
    }

    Ok(summary)
}

// ── Proactive Jobs ────────────────────────────────────────────────────────────

async fn run_crm_job_internal_opts(
    conn: &TursoConn,
    profile_id: &str,
    job_name: &str,
    write_last_run_at: bool,
    force_proactive: bool,
) -> Result<JobRunSummary, String> {
    let now = now_ts();
    let cfg = load_crm_config(conn, profile_id).await;
    let proactive = force_proactive || cfg.proactive_enabled;
    let capture = capture_inbox_messages_to_crm_opts(conn, profile_id, proactive).await?;
    let mut drafts_created = 0i64;
    let mut tasks_created = 0i64;
    let mut digest_created = false;

    if !proactive && job_name != "weekly_digest" {
        return Ok(JobRunSummary {
            job: if job_name.is_empty() { "capture_only".into() } else { job_name.into() },
            findings_count: capture.activities_logged,
            capture,
            drafts_created: 0,
            tasks_created: 0,
            digest_created: false,
            ran_at: now,
        });
    }

    let ctx = ToolCtx {
        user_db: conn,
        profile_id: profile_id.to_string(),
        agent_user_id: "crm-agent".to_string(),
        agent_name: "CRM Agent".to_string(),
        media_attachment_id: None,
        media_attachment_url: None,
    };

    let run_all = job_name == "all" || job_name.is_empty();

    // 1. Follow-ups due -> draft nudges for due/overdue tasks with contact email
    if run_all || job_name == "followups_due" {
        let end_of_today = now + 86_400;
        let mut t_rows = conn
            .query(
                "SELECT t.id, t.contact_id, t.title \
                 FROM crm_tasks t \
                 JOIN crm_contacts c ON c.id = t.contact_id AND c.profile_id = t.profile_id \
                 WHERE t.profile_id = ?1 AND t.status = 'open' \
                   AND t.due_at IS NOT NULL AND t.due_at <= ?2 \
                   AND c.email IS NOT NULL AND c.email <> '' \
                 ORDER BY t.due_at ASC LIMIT 10",
                turso_params![profile_id, end_of_today],
            )
            .await
            .map_err(|e| e.to_string())?;

        while let Some(r) = t_rows.next().await.map_err(|e| e.to_string())? {
            let task_id: String = r.get(0).unwrap_or_default();
            let contact_id: String = r.get(1).unwrap_or_default();
            let task_title: String = r.get(2).unwrap_or_default();
            let day_bucket = now / 86_400;
            let draft_key = format!("crm.drafted_task.{}.{}", task_id, day_bucket);
            if get_crm_config_val(conn, profile_id, &draft_key).await.is_some() {
                continue;
            }
            if crm_draft_followup(
                json!({
                    "contact_id": contact_id,
                    "goal": task_title
                }),
                &ctx,
            )
            .await
            .is_ok()
            {
                let _ = set_crm_config_val(conn, profile_id, &draft_key, "1").await;
                drafts_created += 1;
            }
        }
    }

    // 2. Gone quiet -> create follow-up task for silent active contacts/deals
    if run_all || job_name == "gone_quiet" {
        let cutoff = now - cfg.stale_days * 86_400;
        let week_bucket = now / (7 * 86_400);
        let mut q_rows = conn
            .query(
                "SELECT id, first_name, last_name, COALESCE(last_contacted_at, last_activity_at, updated_at) AS last_ts \
                 FROM crm_contacts \
                 WHERE profile_id = ?1 AND archived = 0 \
                   AND COALESCE(last_contacted_at, last_activity_at) IS NOT NULL \
                   AND COALESCE(last_contacted_at, last_activity_at) < ?2 \
                 ORDER BY last_ts ASC LIMIT 10",
                turso_params![profile_id, cutoff],
            )
            .await
            .map_err(|e| e.to_string())?;

        while let Some(r) = q_rows.next().await.map_err(|e| e.to_string())? {
            let cid: String = r.get(0).unwrap_or_default();
            let first: String = r.get(1).unwrap_or_default();
            let last: String = r.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
            let last_ts: i64 = r.get(3).unwrap_or(0);
            let days = ((now - last_ts).max(0)) / 86_400;
            let idem = format!("quiet:{}:{}", cid, week_bucket);
            let title = format!("Check in with {} ({}d quiet)", format!("{} {}", first, last).trim(), days);
            let n = conn
                .execute(
                    "INSERT OR IGNORE INTO crm_tasks \
                     (id, profile_id, contact_id, title, description, due_at, priority, status, idempotency_key, created_at, updated_at) \
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'medium', 'open', ?7, ?8, ?8)",
                    turso_params![
                        new_id("tsk"),
                        profile_id,
                        cid,
                        title,
                        format!("No activity for {} days (threshold {} days).", days, cfg.stale_days),
                        now + 86_400,
                        idem,
                        now
                    ],
                )
                .await
                .unwrap_or(0);
            if n > 0 {
                tasks_created += 1;
            }
        }
    }

    // 3. Payment chase -> draft reminder for past-due unpaid invoices
    if run_all || job_name == "payment_chase" {
        let mut inv_rows = conn
            .query(
                "SELECT i.id, i.contact_id, i.invoice_number \
                 FROM crm_invoices i \
                 JOIN crm_contacts c ON c.id = i.contact_id AND c.profile_id = i.profile_id \
                 WHERE i.profile_id = ?1 AND i.paid_at IS NULL \
                   AND i.status IN ('sent','viewed','overdue') \
                   AND i.due_at IS NOT NULL AND i.due_at < ?2 \
                   AND c.email IS NOT NULL AND c.email <> '' \
                 ORDER BY i.due_at ASC LIMIT 10",
                turso_params![profile_id, now],
            )
            .await
            .map_err(|e| e.to_string())?;

        while let Some(r) = inv_rows.next().await.map_err(|e| e.to_string())? {
            let inv_id: String = r.get(0).unwrap_or_default();
            let cid: String = r.get(1).unwrap_or_default();
            let week_bucket = now / (7 * 86_400);
            let chase_key = format!("crm.chased_inv.{}.{}", inv_id, week_bucket);
            if get_crm_config_val(conn, profile_id, &chase_key).await.is_some() {
                continue;
            }
            if crm_draft_payment_chase(
                json!({ "contact_id": cid, "invoice_id": inv_id }),
                &ctx,
            )
            .await
            .is_ok()
            {
                let _ = set_crm_config_val(conn, profile_id, &chase_key, "1").await;
                drafts_created += 1;
            }
        }
    }

    // 4. Repeat-client cue -> recently won deals / paid invoices
    if run_all || job_name == "repeat_client_cue" {
        let recent_cutoff = now - 30 * 86_400;
        let mut won_rows = conn
            .query(
                "SELECT d.id, d.contact_id, d.title, d.value_cents, d.currency \
                 FROM crm_deals d \
                 WHERE d.profile_id = ?1 AND d.stage = 'won' \
                   AND COALESCE(d.closed_at, d.updated_at) >= ?2 LIMIT 10",
                turso_params![profile_id, recent_cutoff],
            )
            .await
            .map_err(|e| e.to_string())?;

        while let Some(r) = won_rows.next().await.map_err(|e| e.to_string())? {
            let deal_id: String = r.get(0).unwrap_or_default();
            let cid: String = r.get(1).unwrap_or_default();
            let title: String = r.get(2).unwrap_or_default();
            let val_cents: i64 = r.get(3).unwrap_or(0);
            let cur: String = r.get::<String>(4).unwrap_or_else(|_| "usd".into()).to_uppercase();
            let idem = format!("repeat_cue:{}", deal_id);
            let task_title = format!(
                "Repeat-client cue: last closed \"{}\" ({} {:.2})",
                title,
                cur,
                (val_cents as f64) / 100.0
            );
            let n = conn
                .execute(
                    "INSERT OR IGNORE INTO crm_tasks \
                     (id, profile_id, contact_id, deal_id, title, description, due_at, priority, status, idempotency_key, created_at, updated_at) \
                     VALUES (?1, ?2, ?3, ?4, ?5, 'Suggest a repeat-engagement check-in draft.', ?6, 'low', 'open', ?7, ?8, ?8)",
                    turso_params![new_id("tsk"), profile_id, cid, deal_id, task_title, now + 7 * 86_400, idem, now],
                )
                .await
                .unwrap_or(0);
            if n > 0 {
                tasks_created += 1;
            }
        }
    }

    // 5. Weekly pipeline digest (only if explicitly requested or digest day reached)
    let findings_total = capture.activities_logged
        + capture.new_contact_proposals
        + capture.deal_proposals
        + drafts_created
        + tasks_created;

    if job_name == "weekly_digest" || (run_all && findings_total > 0) {
        let week_bucket = now / (7 * 86_400);
        let digest_idem = format!("crm_digest:{}:{}", profile_id, week_bucket);
        let open_approvals = list_approvals_internal(conn, profile_id).await.unwrap_or_default();
        let unpaid = load_unpaid_invoices(conn, profile_id).await.unwrap_or_default();
        if !open_approvals.is_empty() || !unpaid.is_empty() || findings_total > 0 {
            let out_json = json!({
                "pending_approvals": open_approvals.len(),
                "unpaid_invoices": unpaid.len(),
                "activities_captured": capture.activities_logged,
                "drafts_created": drafts_created,
                "tasks_created": tasks_created,
            })
            .to_string();
            let n = conn
                .execute(
                    "INSERT OR IGNORE INTO agent_tasks \
                     (id, agent_id, profile_id, title, output, status, task_type, idempotency_key, created_at, updated_at) \
                     VALUES (?1, 'crm', ?2, 'Weekly CRM Pipeline Digest', ?3, 'completed', 'crm_weekly_digest', ?4, ?5, ?5)",
                    turso_params![new_id("dig"), profile_id, out_json, digest_idem, now],
                )
                .await
                .unwrap_or(0);
            digest_created = n > 0;
        }
    }

    if write_last_run_at {
        let _ = set_crm_config_val(conn, profile_id, "crm.last_run_at", &now.to_string()).await;
    }

    Ok(JobRunSummary {
        job: if job_name.is_empty() { "all".into() } else { job_name.into() },
        findings_count: findings_total,
        capture,
        drafts_created,
        tasks_created,
        digest_created,
        ran_at: now,
    })
}

pub async fn run_crm_job_internal(
    conn: &TursoConn,
    profile_id: &str,
    job_name: &str,
) -> Result<JobRunSummary, String> {
    run_crm_job_internal_opts(conn, profile_id, job_name, true, true).await
}

/// Atomically claims a timed background job lease in `crm_config` using `idx_crm_config_profile_key`
/// (`UNIQUE(profile_id, config_key)`) + conditional `UPDATE ... RETURNING`.
/// Ensures at most one device runs the interval window when multiple devices are open.
static IN_MEM_INTERVAL_LEASES: std::sync::OnceLock<
    tokio::sync::RwLock<std::collections::HashMap<(String, String), i64>>,
> = std::sync::OnceLock::new();

static BG_DOMAIN_IDLE_CACHE: std::sync::OnceLock<
    tokio::sync::RwLock<std::collections::HashMap<(String, String), i64>>,
> = std::sync::OnceLock::new();

fn in_mem_interval_leases(
) -> &'static tokio::sync::RwLock<std::collections::HashMap<(String, String), i64>> {
    IN_MEM_INTERVAL_LEASES.get_or_init(|| tokio::sync::RwLock::new(std::collections::HashMap::new()))
}

fn bg_domain_idle_cache(
) -> &'static tokio::sync::RwLock<std::collections::HashMap<(String, String), i64>> {
    BG_DOMAIN_IDLE_CACHE.get_or_init(|| tokio::sync::RwLock::new(std::collections::HashMap::new()))
}

pub(crate) async fn is_bg_domain_idle_cached(profile_id: &str, domain: &str, now: i64) -> bool {
    let key = (profile_id.to_string(), domain.to_string());
    if let Some(&skip_until) = bg_domain_idle_cache().read().await.get(&key) {
        if now < skip_until {
            return true;
        }
    }
    false
}

pub(crate) async fn mark_bg_domain_idle(profile_id: &str, domain: &str, now: i64, ttl_secs: i64) {
    let key = (profile_id.to_string(), domain.to_string());
    bg_domain_idle_cache()
        .write()
        .await
        .insert(key, now + ttl_secs);
}

pub(crate) async fn try_claim_interval_lease(
    conn: &TursoConn,
    profile_id: &str,
    config_key: &str,
    min_interval_secs: i64,
    now: i64,
) -> bool {
    let interval = min_interval_secs.max(1);
    let lease_key = (profile_id.to_string(), config_key.to_string());
    {
        if let Some(&cached_ts) = in_mem_interval_leases().read().await.get(&lease_key) {
            if now >= cached_ts && now - cached_ts < interval {
                return false;
            }
        }
    }

    let cutoff = now - interval;
    let existing_val: Option<i64> = match conn
        .query(
            "SELECT COALESCE(CAST(config_val AS INTEGER), 0) FROM crm_config \
             WHERE profile_id = ?1 AND config_key = ?2 LIMIT 1",
            turso_params![profile_id.to_string(), config_key.to_string()],
        )
        .await
    {
        Ok(mut rows) => rows.next().await.ok().flatten().and_then(|r| r.get::<i64>(0).ok()),
        Err(_) => return false,
    };

    if let Some(prev_ts) = existing_val {
        if prev_ts > cutoff {
            in_mem_interval_leases()
                .write()
                .await
                .insert(lease_key, prev_ts);
            return false;
        }
    } else {
        let row_id = format!("{profile_id}:{config_key}");
        let _ = conn
            .execute(
                "INSERT OR IGNORE INTO crm_config (id, profile_id, config_key, config_val, updated_at) \
                 VALUES (?1, ?2, ?3, '0', 0)",
                turso_params![row_id, profile_id.to_string(), config_key.to_string()],
            )
            .await;
    }

    match conn
        .query(
            "UPDATE crm_config SET config_val = ?1, updated_at = ?1 \
             WHERE profile_id = ?2 AND config_key = ?3 \
               AND COALESCE(CAST(config_val AS INTEGER), 0) <= ?4 \
             RETURNING config_key",
            turso_params![
                now.to_string(),
                profile_id.to_string(),
                config_key.to_string(),
                cutoff
            ],
        )
        .await
    {
        Ok(mut rows) => {
            let claimed = rows.next().await.ok().flatten().is_some();
            if claimed {
                in_mem_interval_leases()
                    .write()
                    .await
                    .insert(lease_key, now);
            }
            claimed
        }
        Err(_) => false,
    }
}

async fn has_crm_background_work(conn: &TursoConn, profile_id: &str) -> bool {
    match conn
        .query(
            "SELECT 1 WHERE \
             EXISTS (SELECT 1 FROM crm_contacts WHERE profile_id = ?1) \
             OR EXISTS (SELECT 1 FROM crm_deals WHERE profile_id = ?1) \
             OR EXISTS (SELECT 1 FROM crm_tasks WHERE profile_id = ?1 AND status = 'open') \
             OR EXISTS (SELECT 1 FROM crm_invoices WHERE profile_id = ?1 AND paid_at IS NULL) \
             OR EXISTS (SELECT 1 FROM inbox_threads WHERE profile_id = ?1)",
            turso_params![profile_id.to_string()],
        )
        .await
    {
        Ok(mut rows) => rows.next().await.ok().flatten().is_some(),
        Err(_) => false,
    }
}

/// App-open periodic tick: silent unless jobs are enabled, data exists, and 15+ minutes elapsed.
pub async fn tick_crm_jobs_if_due(conn: &TursoConn, profile_id: &str) {
    let now = now_ts();
    if is_bg_domain_idle_cached(profile_id, "crm", now).await {
        return;
    }
    let cfg = load_crm_config(conn, profile_id).await;
    if !cfg.jobs_enabled || !has_crm_background_work(conn, profile_id).await {
        mark_bg_domain_idle(profile_id, "crm", now, 900).await;
        return;
    }
    if !try_claim_interval_lease(conn, profile_id, "crm.last_run_at", 900, now).await {
        return;
    }
    let _ = run_crm_job_internal_opts(conn, profile_id, "all", false, cfg.proactive_enabled).await;
}

// ── Internal Query Builders ───────────────────────────────────────────────────

async fn list_approvals_internal(
    conn: &TursoConn,
    profile_id: &str,
) -> Result<Vec<CrmApprovalItem>, String> {
    let mut items = Vec::new();

    // 1. agent_tasks awaiting approval
    let mut rows = conn
        .query(
            "SELECT id, title, input, status, created_at FROM agent_tasks \
             WHERE profile_id = ?1 AND agent_id = 'crm' AND status = 'awaiting_approval' \
             ORDER BY created_at DESC LIMIT 50",
            turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = r.get(0).unwrap_or_default();
        let title: String = r.get(1).unwrap_or_default();
        let input_str: String = r.get::<Option<String>>(2).unwrap_or(None).unwrap_or_else(|| "{}".into());
        let status: String = r.get(3).unwrap_or_default();
        let created_at: i64 = r.get(4).unwrap_or(0);
        let parsed: Value = serde_json::from_str(&input_str).unwrap_or_else(|_| json!({}));
        let action = parsed.get("tool").and_then(Value::as_str).unwrap_or("crm_action").to_string();
        let reason = parsed.get("reason").and_then(Value::as_str).unwrap_or("").to_string();
        let sources: Vec<String> = parsed
            .get("sources")
            .and_then(Value::as_array)
            .map(|a| a.iter().filter_map(|v| v.as_str().map(String::from)).collect())
            .unwrap_or_default();
        let args = parsed.get("args").cloned().unwrap_or_else(|| json!({}));

        items.push(CrmApprovalItem {
            id,
            source_kind: "agent_task".into(),
            action,
            title,
            reason,
            sources,
            payload: args,
            status,
            created_at,
        });
    }

    // 2. Legacy crm_activities pending_approval
    if let Ok(mut a_rows) = conn
        .query(
            "SELECT a.id, a.type, a.subject, a.body, a.source_thread_id, a.created_at, c.first_name, c.last_name \
             FROM crm_activities a \
             LEFT JOIN crm_contacts c ON c.id = a.contact_id AND c.profile_id = a.profile_id \
             WHERE a.profile_id = ?1 AND a.approval_status = 'pending_approval' \
             ORDER BY a.created_at DESC LIMIT 25",
            turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(r)) = a_rows.next().await {
            let id: String = r.get(0).unwrap_or_default();
            let typ: String = r.get(1).unwrap_or_default();
            let subj: String = r.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
            let body: String = r.get::<Option<String>>(3).unwrap_or(None).unwrap_or_default();
            let tid: Option<String> = r.get(4).unwrap_or(None);
            let created_at: i64 = r.get(5).unwrap_or(0);
            let f: String = r.get::<Option<String>>(6).unwrap_or(None).unwrap_or_default();
            let l: String = r.get::<Option<String>>(7).unwrap_or(None).unwrap_or_default();
            let cname = format!("{} {}", f, l).trim().to_string();

            items.push(CrmApprovalItem {
                id,
                source_kind: "crm_activity".into(),
                action: format!("activity:{}", typ),
                title: format!("{} ({})", if subj.is_empty() { typ.clone() } else { subj }, cname),
                reason: body.chars().take(160).collect(),
                sources: tid.map(|t| vec![format!("thread:{}", t)]).unwrap_or_default(),
                payload: json!({}),
                status: "awaiting_approval".into(),
                created_at,
            });
        }
    }

    Ok(items)
}

async fn load_unpaid_invoices(
    conn: &TursoConn,
    profile_id: &str,
) -> Result<Vec<UnpaidInvoiceItem>, String> {
    let now = now_ts();
    let mut out = Vec::new();

    if let Ok(mut rows) = conn
        .query(
            "SELECT i.id, i.invoice_number, i.contact_id, i.client_name, i.client_email, \
                    i.total_cents, i.currency, i.status, i.due_at, c.first_name, c.last_name, c.email \
             FROM crm_invoices i \
             LEFT JOIN crm_contacts c ON c.id = i.contact_id AND c.profile_id = i.profile_id \
             WHERE i.profile_id = ?1 AND i.paid_at IS NULL \
               AND i.status IN ('sent','viewed','overdue') \
             ORDER BY COALESCE(i.due_at, i.created_at) ASC LIMIT 30",
            turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            let cents: i64 = r.get(5).unwrap_or(0);
            let cur: String = r.get::<String>(6).unwrap_or_else(|_| "usd".into()).to_uppercase();
            let status: String = r.get(7).unwrap_or_default();
            let due_at: Option<i64> = r.get(8).unwrap_or(None);
            let f: String = r.get::<Option<String>>(9).unwrap_or(None).unwrap_or_default();
            let l: String = r.get::<Option<String>>(10).unwrap_or(None).unwrap_or_default();
            let cname = r
                .get::<Option<String>>(3)
                .unwrap_or(None)
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| format!("{} {}", f, l).trim().to_string());
            let cemail = r.get::<Option<String>>(4).unwrap_or(None).or_else(|| r.get::<Option<String>>(11).unwrap_or(None));
            let past_due = due_at.map(|d| if d < now { (now - d) / 86_400 } else { 0 }).unwrap_or(0);

            out.push(UnpaidInvoiceItem {
                source: "crm_invoices".into(),
                id: r.get(0).unwrap_or_default(),
                invoice_number: r.get(1).unwrap_or_default(),
                contact_id: r.get(2).unwrap_or(None),
                contact_name: if cname.is_empty() { "Client".into() } else { cname },
                contact_email: cemail,
                amount_display: format!("{} {:.2}", cur, (cents as f64) / 100.0),
                amount_cents: cents,
                currency: cur,
                status: if past_due > 0 { "overdue".into() } else { status },
                due_at,
                days_past_due: past_due,
            });
        }
    }

    if let Ok(mut s_rows) = conn
        .query(
            "SELECT d.id, d.doc_number, c.contact_id, c.name, c.email, d.amount_due, d.currency, d.status, d.due_date \
             FROM shop_documents d \
             LEFT JOIN shop_customers c ON c.id = d.customer_id AND c.profile_id = d.profile_id \
             WHERE d.profile_id = ?1 AND d.doc_type = 'invoice' AND d.amount_due > 0 \
               AND d.status NOT IN ('paid','cancelled','void','draft') \
             ORDER BY COALESCE(d.due_date, d.doc_date) ASC LIMIT 30",
            turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(r)) = s_rows.next().await {
            let amt_due: f64 = r.get(5).unwrap_or(0.0);
            let cur: String = r.get::<String>(6).unwrap_or_else(|_| "INR".into()).to_uppercase();
            let status: String = r.get(7).unwrap_or_default();
            let due_at: Option<i64> = r.get(8).unwrap_or(None);
            let past_due = due_at.map(|d| if d < now { (now - d) / 86_400 } else { 0 }).unwrap_or(0);

            out.push(UnpaidInvoiceItem {
                source: "shop_documents".into(),
                id: r.get(0).unwrap_or_default(),
                invoice_number: r.get(1).unwrap_or_default(),
                contact_id: r.get(2).unwrap_or(None),
                contact_name: r.get::<Option<String>>(3).unwrap_or(None).unwrap_or_else(|| "Customer".into()),
                contact_email: r.get(4).unwrap_or(None),
                amount_display: format!("{} {:.2}", cur, amt_due),
                amount_cents: (amt_due * 100.0).round() as i64,
                currency: cur,
                status: if past_due > 0 { "overdue".into() } else { status },
                due_at,
                days_past_due: past_due,
            });
        }
    }

    Ok(out)
}

// ── Tauri IPC Commands ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn crm_list_activities(
    contact_id: Option<String>,
    limit: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CrmActivityItem>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let lim = limit.unwrap_or(50).clamp(1, 200);

    let mut rows = conn
        .query(
            "SELECT a.id, a.profile_id, a.contact_id, c.first_name, c.last_name, a.deal_id, \
                    a.type, a.direction, a.sender, a.subject, a.body, a.outcome, \
                    a.source_thread_id, a.approval_status, a.occurred_at, a.created_at \
             FROM crm_activities a \
             LEFT JOIN crm_contacts c ON c.id = a.contact_id AND c.profile_id = a.profile_id \
             WHERE a.profile_id = ?1 AND (?2 IS NULL OR a.contact_id = ?2) \
             ORDER BY a.occurred_at DESC LIMIT ?3",
            turso_params![profile_id, contact_id, lim],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let f: String = r.get::<Option<String>>(3).unwrap_or(None).unwrap_or_default();
        let l: String = r.get::<Option<String>>(4).unwrap_or(None).unwrap_or_default();
        let cname = format!("{} {}", f, l).trim().to_string();
        out.push(CrmActivityItem {
            id: r.get(0).unwrap_or_default(),
            profile_id: r.get(1).unwrap_or_default(),
            contact_id: r.get(2).unwrap_or_default(),
            contact_name: if cname.is_empty() { None } else { Some(cname) },
            deal_id: r.get(5).unwrap_or(None),
            activity_type: r.get(6).unwrap_or_default(),
            direction: r.get(7).unwrap_or_default(),
            author: r.get(8).unwrap_or_else(|_| "you".into()),
            subject: r.get(9).unwrap_or(None),
            summary: r.get(10).unwrap_or(None),
            outcome: r.get(11).unwrap_or(None),
            source_thread_id: r.get(12).unwrap_or(None),
            approval_status: r.get(13).unwrap_or(None),
            occurred_at: r.get(14).unwrap_or(0),
            created_at: r.get(15).unwrap_or(0),
        });
    }
    Ok(out)
}

#[tauri::command]
pub async fn crm_list_tasks(
    status: Option<String>,
    contact_id: Option<String>,
    overdue_only: Option<bool>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CrmTaskItem>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = now_ts();
    let overdue = overdue_only.unwrap_or(false);

    let mut rows = conn
        .query(
            "SELECT t.id, t.profile_id, t.contact_id, c.first_name, c.last_name, c.email, \
                    t.deal_id, t.title, t.description, t.due_at, t.priority, t.status, \
                    t.completed_at, t.created_at, t.updated_at \
             FROM crm_tasks t \
             LEFT JOIN crm_contacts c ON c.id = t.contact_id AND c.profile_id = t.profile_id \
             WHERE t.profile_id = ?1 \
               AND (?2 IS NULL OR t.status = ?2) \
               AND (?3 IS NULL OR t.contact_id = ?3) \
               AND (?4 = 0 OR (t.due_at IS NOT NULL AND t.due_at < ?5)) \
             ORDER BY COALESCE(t.due_at, 9999999999) ASC LIMIT 100",
            turso_params![profile_id, status, contact_id, if overdue { 1i64 } else { 0i64 }, now],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let f: String = r.get::<Option<String>>(3).unwrap_or(None).unwrap_or_default();
        let l: String = r.get::<Option<String>>(4).unwrap_or(None).unwrap_or_default();
        let cname = format!("{} {}", f, l).trim().to_string();
        let due_at: Option<i64> = r.get(9).unwrap_or(None);
        out.push(CrmTaskItem {
            id: r.get(0).unwrap_or_default(),
            profile_id: r.get(1).unwrap_or_default(),
            contact_id: r.get(2).unwrap_or(None),
            contact_name: if cname.is_empty() { None } else { Some(cname) },
            contact_email: r.get(5).unwrap_or(None),
            deal_id: r.get(6).unwrap_or(None),
            title: r.get(7).unwrap_or_default(),
            description: r.get(8).unwrap_or(None),
            due_at,
            is_overdue: due_at.map(|d| d < now).unwrap_or(false),
            priority: r.get(10).unwrap_or_else(|_| "medium".into()),
            status: r.get(11).unwrap_or_else(|_| "open".into()),
            completed_at: r.get(12).unwrap_or(None),
            created_at: r.get(13).unwrap_or(0),
            updated_at: r.get(14).unwrap_or(0),
        });
    }
    Ok(out)
}

#[tauri::command]
pub async fn crm_update_task(
    task_id: String,
    status: Option<String>,
    title: Option<String>,
    priority: Option<String>,
    due_at: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = now_ts();

    let mut sets = vec!["updated_at = ?1".to_string()];
    let mut params: Vec<TursoParam> = vec![TursoParam::Integer(now)];
    let mut idx = 2usize;

    if let Some(st) = status {
        sets.push(format!("status = ?{}", idx));
        params.push(TursoParam::Text(st.clone()));
        idx += 1;
        if st == "done" {
            sets.push(format!("completed_at = ?{}", idx));
            params.push(TursoParam::Integer(now));
            idx += 1;
        }
    }
    if let Some(t) = title {
        sets.push(format!("title = ?{}", idx));
        params.push(TursoParam::Text(t));
        idx += 1;
    }
    if let Some(p) = priority {
        sets.push(format!("priority = ?{}", idx));
        params.push(TursoParam::Text(p));
        idx += 1;
    }
    if let Some(d) = due_at {
        sets.push(format!("due_at = ?{}", idx));
        params.push(TursoParam::Integer(d));
        idx += 1;
    }

    let sql = format!(
        "UPDATE crm_tasks SET {} WHERE id = ?{} AND profile_id = ?{}",
        sets.join(", "),
        idx,
        idx + 1
    );
    params.push(TursoParam::Text(task_id));
    params.push(TursoParam::Text(profile_id));

    conn.execute(&sql, params).await.map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn crm_list_notes(
    contact_id: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CrmNoteItem>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, contact_id, deal_id, body, pinned, created_at, updated_at \
             FROM crm_notes WHERE profile_id = ?1 AND (?2 IS NULL OR contact_id = ?2) \
             ORDER BY pinned DESC, created_at DESC LIMIT 100",
            turso_params![profile_id, contact_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        out.push(CrmNoteItem {
            id: r.get(0).unwrap_or_default(),
            profile_id: r.get(1).unwrap_or_default(),
            contact_id: r.get(2).unwrap_or_default(),
            deal_id: r.get(3).unwrap_or(None),
            body: r.get(4).unwrap_or_default(),
            pinned: r.get::<i64>(5).unwrap_or(0) != 0,
            created_at: r.get(6).unwrap_or(0),
            updated_at: r.get(7).unwrap_or(0),
        });
    }
    Ok(out)
}

#[tauri::command]
pub async fn crm_list_approvals(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CrmApprovalItem>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    list_approvals_internal(&conn, &profile_id).await
}

pub(crate) async fn resolve_crm_approval_internal(
    conn: &TursoConn,
    profile_id: &str,
    approval_id: &str,
    approve: bool,
    reason: Option<String>,
) -> Result<Value, String> {
    let default_actor = crate::commands::agents::approval_audit::ApprovalActor::system("local");
    resolve_crm_approval_internal_with_actor(conn, profile_id, approval_id, approve, reason, &default_actor).await
}

pub(crate) async fn resolve_crm_approval_internal_with_actor(
    conn: &TursoConn,
    profile_id: &str,
    approval_id: &str,
    approve: bool,
    reason: Option<String>,
    actor: &crate::commands::agents::approval_audit::ApprovalActor,
) -> Result<Value, String> {
    let now = now_ts();

    // Check agent_tasks first
    let mut rows = conn
        .query(
            "SELECT id, input, idempotency_key, source_id FROM agent_tasks \
             WHERE id = ?1 AND profile_id = ?2 AND agent_id = 'crm' AND status = 'awaiting_approval' LIMIT 1",
            turso_params![approval_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let input_str: String = r.get::<Option<String>>(1).unwrap_or(None).unwrap_or_else(|| "{}".into());
        let idem_opt: Option<String> = r.get(2).unwrap_or(None);
        let source_id_opt: Option<String> = r.get(3).unwrap_or(None);
        let parsed: Value = serde_json::from_str(&input_str).unwrap_or_else(|_| json!({}));
        let tool = parsed.get("tool").and_then(Value::as_str).unwrap_or("");
        let args = parsed.get("args").cloned().unwrap_or_else(|| json!({}));
        let expected_sha = parsed.get("request_sha256").and_then(Value::as_str);
        let entity_id = source_id_opt.as_deref().unwrap_or(approval_id);
        let cooldown_key = parsed
            .get("cooldown_key")
            .and_then(Value::as_str)
            .map(String::from)
            .or(idem_opt);

        let target_state =
            crate::commands::agents::approval_audit::load_crm_target_state(conn, profile_id, tool, &args)
                .await;
        let (snap_json, cur_sha) =
            crate::commands::agents::approval_audit::build_crm_proposal_snapshot(
                tool,
                &args,
                target_state.as_ref(),
            );

        if approve {
            crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
                conn,
                profile_id,
                "crm_approval",
                Some(approval_id),
                "crm",
                entity_id,
                expected_sha,
                1,
                &cur_sha,
                &snap_json,
                actor,
                "approve",
                "desktop",
            )
            .await?;
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                "crm_approval",
                Some(approval_id),
                "crm",
                entity_id,
                "approved",
                actor,
                1,
                &cur_sha,
                &snap_json,
                None,
                "desktop",
            )
            .await;
            let exec_res = execute_approved_crm_action(conn, profile_id, tool, &args).await?;
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                "crm_approval",
                Some(approval_id),
                "crm",
                entity_id,
                "executed",
                actor,
                1,
                &cur_sha,
                &snap_json,
                None,
                "desktop",
            )
            .await;
            conn.execute(
                "UPDATE agent_tasks SET status = 'approved', output = ?1, is_read = 1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                turso_params![exec_res.to_string(), now, approval_id.to_string(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
            return Ok(json!({ "status": "approved", "result": exec_res, "approved_by": actor.display_label() }));
        } else {
            let rej_reason = reason.unwrap_or_else(|| "Rejected by human".into());
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                "crm_approval",
                Some(approval_id),
                "crm",
                entity_id,
                "rejected",
                actor,
                1,
                &cur_sha,
                &snap_json,
                Some(&rej_reason),
                "desktop",
            )
            .await;
            if let Some(ck) = cooldown_key {
                let _ = record_rejection_cooldown(conn, profile_id, &ck, 14).await;
            }
            conn.execute(
                "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                turso_params![rej_reason, now, approval_id.to_string(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
            return Ok(json!({ "status": "rejected" }));
        }
    }

    // Fallback: crm_activities pending_approval
    let (act_ver, act_snap, act_sha, act_req_sha) =
        crate::commands::agents::approval_audit::build_crm_activity_snapshot_from_db(
            conn,
            profile_id,
            approval_id,
        )
        .await?;
    if approve && act_req_sha.is_some() {
        crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
            conn,
            profile_id,
            "crm_activity",
            None,
            "crm_activities",
            approval_id,
            act_req_sha.as_deref(),
            act_ver,
            &act_sha,
            &act_snap,
            actor,
            "approve",
            "desktop",
        )
        .await?;
    }
    let new_status = if approve { "approved" } else { "rejected" };
    let hist_id = crate::commands::agents::approval_audit::record_approval_event(
        conn,
        profile_id,
        "crm_activity",
        None,
        "crm_activities",
        approval_id,
        new_status,
        actor,
        act_ver,
        &act_sha,
        &act_snap,
        reason.as_deref(),
        "desktop",
    )
    .await?;
    let updated = conn
        .execute(
            "UPDATE crm_activities \
             SET approval_status = ?1, \
                 approved_at = CASE WHEN ?1 = 'approved' THEN ?2 ELSE approved_at END, \
                 approved_by = CASE WHEN ?1 = 'approved' THEN ?3 ELSE approved_by END, \
                 approved_sha256 = CASE WHEN ?1 = 'approved' THEN ?4 ELSE approved_sha256 END, \
                 approved_history_id = CASE WHEN ?1 = 'approved' THEN ?5 ELSE approved_history_id END \
             WHERE id = ?6 AND profile_id = ?7 AND approval_status = 'pending_approval'",
            turso_params![
                new_status,
                now,
                actor.display_label(),
                act_sha,
                hist_id,
                approval_id.to_string(),
                profile_id.to_string()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    if updated == 0 {
        return Err("Approval item not found or already resolved".into());
    }

    Ok(json!({ "status": new_status, "approved_by": actor.display_label(), "content_version": act_ver }))
}

pub(crate) async fn reject_all_crm_approvals_internal(
    conn: &TursoConn,
    profile_id: &str,
    reason: &str,
) -> Result<u64, String> {
    let now = now_ts();
    let mut rows = conn
        .query(
            "SELECT input, idempotency_key FROM agent_tasks \
             WHERE profile_id = ?1 AND agent_id = 'crm' AND status = 'awaiting_approval'",
            turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut cooldown_keys = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let input_str: String = r.get::<Option<String>>(0).unwrap_or(None).unwrap_or_else(|| "{}".into());
        let idem_opt: Option<String> = r.get(1).unwrap_or(None);
        let parsed: Value = serde_json::from_str(&input_str).unwrap_or_else(|_| json!({}));
        let ck = parsed
            .get("cooldown_key")
            .and_then(Value::as_str)
            .map(String::from)
            .or(idem_opt);
        if let Some(key) = ck.filter(|s| !s.is_empty()) {
            cooldown_keys.push(key);
        }
    }

    if !cooldown_keys.is_empty() {
        let mut map = get_crm_config_val(conn, profile_id, "crm.rejected_cooldowns")
            .await
            .and_then(|s| serde_json::from_str::<serde_json::Map<String, Value>>(&s).ok())
            .unwrap_or_default();
        map.retain(|_, v| v.as_i64().unwrap_or(0) > now);
        let exp = now + 14 * 86_400;
        for ck in cooldown_keys {
            map.insert(ck, json!(exp));
        }
        let serialized = serde_json::to_string(&map).unwrap_or_else(|_| "{}".to_string());
        let _ = set_crm_config_val(conn, profile_id, "crm.rejected_cooldowns", &serialized).await;
    }

    let task_count = conn
        .execute(
            "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, completed_at = ?2, updated_at = ?2 \
             WHERE profile_id = ?3 AND agent_id = 'crm' AND status = 'awaiting_approval'",
            turso_params![reason.to_string(), now, profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let activity_count = conn
        .execute(
            "UPDATE crm_activities SET approval_status = 'rejected' \
             WHERE profile_id = ?1 AND approval_status = 'pending_approval'",
            turso_params![profile_id.to_string()],
        )
        .await
        .unwrap_or(0);

    Ok(task_count + activity_count)
}

#[tauri::command]
pub async fn crm_resolve_approval(
    approval_id: String,
    approve: bool,
    reason: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    resolve_crm_approval_internal(&conn, &profile_id, &approval_id, approve, reason).await
}

#[tauri::command]
pub async fn crm_get_today(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<CrmTodayPayload, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = now_ts();
    let cfg = load_crm_config(&conn, &profile_id).await;

    // 1. Due / overdue follow-up tasks (due within next 24h)
    let mut due_followups = Vec::new();
    let end_today = now + 86_400;
    if let Ok(mut rows) = conn
        .query(
            "SELECT t.id, t.profile_id, t.contact_id, c.first_name, c.last_name, c.email, \
                    t.deal_id, t.title, t.description, t.due_at, t.priority, t.status, \
                    t.completed_at, t.created_at, t.updated_at \
             FROM crm_tasks t \
             LEFT JOIN crm_contacts c ON c.id = t.contact_id AND c.profile_id = t.profile_id \
             WHERE t.profile_id = ?1 AND t.status = 'open' \
               AND (t.due_at IS NULL OR t.due_at <= ?2) \
             ORDER BY COALESCE(t.due_at, 9999999999) ASC LIMIT 25",
            turso_params![profile_id.clone(), end_today],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            let f: String = r.get::<Option<String>>(3).unwrap_or(None).unwrap_or_default();
            let l: String = r.get::<Option<String>>(4).unwrap_or(None).unwrap_or_default();
            let cname = format!("{} {}", f, l).trim().to_string();
            let due_at: Option<i64> = r.get(9).unwrap_or(None);
            due_followups.push(CrmTaskItem {
                id: r.get(0).unwrap_or_default(),
                profile_id: r.get(1).unwrap_or_default(),
                contact_id: r.get(2).unwrap_or(None),
                contact_name: if cname.is_empty() { None } else { Some(cname) },
                contact_email: r.get(5).unwrap_or(None),
                deal_id: r.get(6).unwrap_or(None),
                title: r.get(7).unwrap_or_default(),
                description: r.get(8).unwrap_or(None),
                due_at,
                is_overdue: due_at.map(|d| d < now).unwrap_or(false),
                priority: r.get(10).unwrap_or_else(|_| "medium".into()),
                status: r.get(11).unwrap_or_else(|_| "open".into()),
                completed_at: r.get(12).unwrap_or(None),
                created_at: r.get(13).unwrap_or(0),
                updated_at: r.get(14).unwrap_or(0),
            });
        }
    }

    // 2. Gone quiet contacts + open deals
    let mut gone_quiet = Vec::new();
    let cutoff = now - cfg.stale_days * 86_400;
    if let Ok(mut c_rows) = conn
        .query(
            "SELECT id, first_name, last_name, company, COALESCE(last_contacted_at, last_activity_at, updated_at) AS last_ts \
             FROM crm_contacts WHERE profile_id = ?1 AND archived = 0 \
               AND COALESCE(last_contacted_at, last_activity_at, updated_at) < ?2 \
             ORDER BY last_ts ASC LIMIT 12",
            turso_params![profile_id.clone(), cutoff],
        )
        .await
    {
        while let Ok(Some(r)) = c_rows.next().await {
            let f: String = r.get(1).unwrap_or_default();
            let l: String = r.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
            let last_ts: i64 = r.get(4).unwrap_or(0);
            let id: String = r.get(0).unwrap_or_default();
            gone_quiet.push(QuietItem {
                kind: "contact".into(),
                id: id.clone(),
                contact_id: id,
                title: format!("{} {}", f, l).trim().to_string(),
                subtitle: r.get(3).unwrap_or(None),
                days_silent: ((now - last_ts).max(0)) / 86_400,
                last_activity_at: last_ts,
            });
        }
    }
    if let Ok(mut d_rows) = conn
        .query(
            "SELECT d.id, d.contact_id, d.title, d.stage, d.updated_at \
             FROM crm_deals d WHERE d.profile_id = ?1 AND d.stage NOT IN ('won','lost') AND d.updated_at < ?2 \
             ORDER BY d.updated_at ASC LIMIT 12",
            turso_params![profile_id.clone(), cutoff],
        )
        .await
    {
        while let Ok(Some(r)) = d_rows.next().await {
            let upd: i64 = r.get(4).unwrap_or(0);
            gone_quiet.push(QuietItem {
                kind: "deal".into(),
                id: r.get(0).unwrap_or_default(),
                contact_id: r.get(1).unwrap_or_default(),
                title: r.get(2).unwrap_or_default(),
                subtitle: r.get(3).unwrap_or(None),
                days_silent: ((now - upd).max(0)) / 86_400,
                last_activity_at: upd,
            });
        }
    }

    // 3. Approvals + Proposed deals slice
    let pending_approvals = list_approvals_internal(&conn, &profile_id).await.unwrap_or_default();
    let proposed_deals: Vec<CrmApprovalItem> = pending_approvals
        .iter()
        .filter(|a| {
            matches!(
                a.action.as_str(),
                "crm_propose_deal" | "crm_update_deal_stage" | "crm_create_proposal_draft"
            )
        })
        .cloned()
        .collect();

    // 4. Unpaid / overdue invoices
    let unpaid_invoices = load_unpaid_invoices(&conn, &profile_id).await.unwrap_or_default();

    // 5. Agent-authored drafts awaiting human send in Inbox
    let mut agent_drafts = Vec::new();
    if let Ok(mut dr_rows) = conn
        .query(
            "SELECT id, thread_id, mailbox_id, to_addrs, subject, snippet, created_at \
             FROM inbox_messages \
             WHERE profile_id = ?1 AND direction = 'out' AND author = 'agent' AND send_status = 'draft' \
             ORDER BY created_at DESC LIMIT 20",
            turso_params![profile_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = dr_rows.next().await {
            agent_drafts.push(AgentDraftSummary {
                message_id: r.get(0).unwrap_or_default(),
                thread_id: r.get(1).unwrap_or(None),
                mailbox_id: r.get(2).unwrap_or_default(),
                to_addrs: r.get(3).unwrap_or_else(|_| "[]".into()),
                subject: r.get(4).unwrap_or(None),
                snippet: r.get(5).unwrap_or(None),
                created_at: r.get(6).unwrap_or(0),
            });
        }
    }

    Ok(CrmTodayPayload {
        due_followups,
        gone_quiet,
        proposed_deals,
        unpaid_invoices,
        pending_approvals,
        agent_drafts,
        config: cfg,
    })
}

#[tauri::command]
pub async fn crm_log_meeting_notes(
    contact_id: String,
    deal_id: Option<String>,
    title: Option<String>,
    notes_text: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<MeetingNotesResult, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = now_ts();

    let clean_notes = notes_text.trim();
    if clean_notes.is_empty() {
        return Err("Meeting notes cannot be empty".into());
    }

    let subject = title
        .as_deref()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .unwrap_or("Meeting Notes")
        .to_string();

    // Extract bullet/action lines into follow-up tasks
    let mut action_lines: Vec<String> = Vec::new();
    let mut summary_lines: Vec<String> = Vec::new();
    for line in clean_notes.lines() {
        let l = line.trim();
        if l.is_empty() {
            continue;
        }
        let lower = l.to_lowercase();
        let is_action = lower.starts_with("- [ ]")
            || lower.starts_with("todo:")
            || lower.starts_with("action:")
            || lower.starts_with("follow up:")
            || lower.starts_with("follow-up:")
            || lower.starts_with("next step:")
            || lower.contains("will send")
            || lower.contains("need to ");
        if is_action && action_lines.len() < 8 {
            let clean_task = l
                .trim_start_matches("- [ ]")
                .trim_start_matches('-')
                .trim_start_matches('*')
                .trim();
            if !clean_task.is_empty() {
                action_lines.push(clean_task.to_string());
            }
        } else if summary_lines.len() < 5 {
            summary_lines.push(l.to_string());
        }
    }

    let summary = if summary_lines.is_empty() {
        clean_notes.chars().take(280).collect::<String>()
    } else {
        summary_lines.join(" ").chars().take(280).collect::<String>()
    };

    let act_id = new_id("act");
    conn.execute(
        "INSERT INTO crm_activities \
         (id, profile_id, contact_id, deal_id, type, direction, sender, subject, body, approval_status, occurred_at, created_at) \
         VALUES (?1, ?2, ?3, ?4, 'meeting', 'outbound', 'you', ?5, ?6, 'auto_sent', ?7, ?7)",
        turso_params![act_id.clone(), profile_id.clone(), contact_id.clone(), deal_id.clone(), subject.clone(), summary.clone(), now],
    )
    .await
    .map_err(|e| e.to_string())?;

    let note_id = new_id("note");
    let note_body = format!("{}\n\n{}", subject, clean_notes);
    conn.execute(
        "INSERT INTO crm_notes (id, profile_id, contact_id, deal_id, body, pinned, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?6)",
        turso_params![note_id.clone(), profile_id.clone(), contact_id.clone(), deal_id.clone(), note_body, now],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut tasks_created = 0i64;
    for action in action_lines {
        let n = conn
            .execute(
                "INSERT INTO crm_tasks (id, profile_id, contact_id, deal_id, title, due_at, priority, status, created_at, updated_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'medium', 'open', ?7, ?7)",
                turso_params![new_id("tsk"), profile_id.clone(), contact_id.clone(), deal_id.clone(), action, now + 2 * 86_400, now],
            )
            .await
            .unwrap_or(0);
        if n > 0 {
            tasks_created += 1;
        }
    }

    let _ = conn
        .execute(
            "UPDATE crm_contacts SET last_contacted_at = ?1, last_activity_at = ?1, updated_at = ?1 WHERE id = ?2 AND profile_id = ?3",
            turso_params![now, contact_id, profile_id],
        )
        .await;

    Ok(MeetingNotesResult {
        activity_id: act_id,
        note_id,
        tasks_created,
        summary,
    })
}

#[tauri::command]
pub async fn crm_run_job_now(
    job: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<JobRunSummary, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let job_name = job.unwrap_or_else(|| "all".into());
    run_crm_job_internal(&conn, &profile_id, &job_name).await
}

#[tauri::command]
pub async fn crm_get_config(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<CrmConfigPayload, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    Ok(load_crm_config(&conn, &profile_id).await)
}

#[tauri::command]
pub async fn crm_set_config(
    stale_days: Option<i64>,
    jobs_enabled: Option<bool>,
    digest_day: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<CrmConfigPayload, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if let Some(d) = stale_days {
        set_crm_config_val(&conn, &profile_id, "crm.stale_days", &d.max(1).to_string()).await?;
    }
    if let Some(en) = jobs_enabled {
        set_crm_config_val(&conn, &profile_id, "crm.jobs_enabled", if en { "true" } else { "false" }).await?;
    }
    if let Some(day) = digest_day {
        set_crm_config_val(&conn, &profile_id, "crm.digest_day", &day.clamp(0, 6).to_string()).await?;
    }

    Ok(load_crm_config(&conn, &profile_id).await)
}

#[cfg(test)]
mod tests {
    use super::should_skip_crm_capture_message;

    #[test]
    fn test_crm_capture_processes_only_primary_emails() {
        // Primary / client / outbound SENT should be processed
        assert!(!should_skip_crm_capture_message(
            None,
            Some("[\"INBOX\",\"CATEGORY_PERSONAL\"]"),
            "alex@acme.com",
            "Re: Consulting proposal",
            "Can we jump on a call tomorrow?",
        ));
        assert!(!should_skip_crm_capture_message(
            Some("client"),
            Some("[\"SENT\"]"),
            "alex@acme.com",
            "Invoice #104",
            "Attached is your invoice.",
        ));

        // Promotions, Updates, Forums, Social categories & Gmail labels -> skipped
        assert!(should_skip_crm_capture_message(
            Some("promotions"),
            Some("[\"INBOX\",\"CATEGORY_PROMOTIONS\"]"),
            "offers@store.com",
            "50% off today",
            "Limited offer",
        ));
        assert!(should_skip_crm_capture_message(
            None,
            Some("[\"INBOX\",\"CATEGORY_UPDATES\"]"),
            "team@service.com",
            "Account update",
            "Your settings changed",
        ));
        assert!(should_skip_crm_capture_message(
            Some("forums"),
            Some("[\"INBOX\",\"CATEGORY_FORUMS\"]"),
            "digest@forum.org",
            "Weekly thread",
            "New replies",
        ));
        assert!(should_skip_crm_capture_message(
            Some("social"),
            Some("[\"INBOX\",\"CATEGORY_SOCIAL\"]"),
            "notify@social.com",
            "New follower",
            "Check profile",
        ));

        // Banking & automated notification senders -> skipped even without labels
        assert!(should_skip_crm_capture_message(
            None,
            Some("[\"INBOX\",\"CATEGORY_PERSONAL\"]"),
            "alerts@hdfcbank.net",
            "Transaction alert",
            "Rs. 5000 debited",
        ));
        assert!(should_skip_crm_capture_message(
            Some("notifications"),
            None,
            "noreply@company.com",
            "Your OTP is 492811",
            "Verification code",
        ));
    }

    #[tokio::test]
    async fn test_crm_capture_watermark_and_interval_lease_in_mem_e2e() {
        use super::{capture_inbox_messages_to_crm, try_claim_interval_lease};
        use crate::commands::agents::tools::inbox::contract_tests::{
            setup_provisioned_conn, start_sqlite_pipeline_server,
        };
        use crate::turso_params;

        let srv = start_sqlite_pipeline_server();
        let conn = setup_provisioned_conn(&srv).await;
        let pid = "prof_crm_wm_e2e";
        let now = chrono::Utc::now().timestamp();

        conn.execute(
            "INSERT INTO inbox_mailboxes (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, address, send_provider, daily_send_cap, is_active, created_at, updated_at)
             VALUES ('mb_crm', ?1, 'hosted', 'general', 'draft', 'open', 'open', 'me@biz.com', 'cf_email', 50, 1, ?2, ?2)",
            turso_params![pid.to_string(), now],
        )
        .await
        .unwrap();

        conn.execute(
            "INSERT INTO inbox_threads (id, profile_id, mailbox_id, thread_key, subject, category, state, labels_json, is_unread, last_message_at, created_at, updated_at)
             VALUES ('th_c1', ?1, 'mb_crm', 'k1', 'Q4 Proposal', 'lead', 'needs_reply', '[\"INBOX\",\"CATEGORY_PRIMARY\"]', 1, ?2, ?2, ?2)",
            turso_params![pid.to_string(), now - 60],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_messages (id, profile_id, thread_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, snippet, body_text, body_status, screen_status, is_read, received_at, created_at)
             VALUES ('m_c1', ?1, 'th_c1', 'mb_crm', 'mb_crm', 'pm1', 'in', 'external', 'alice@client.com', '[\"me@biz.com\"]', 'Q4 Proposal', 'Please send pricing', 'Please send pricing', 'ready', 'clean', 0, ?2, ?2)",
            turso_params![pid.to_string(), now - 60],
        )
        .await
        .unwrap();

        conn.execute(
            "INSERT INTO inbox_threads (id, profile_id, mailbox_id, thread_key, subject, category, state, labels_json, is_unread, last_message_at, created_at, updated_at)
             VALUES ('th_c2', ?1, 'mb_crm', 'k2', 'Flash Sale', 'promotions', 'done', '[\"INBOX\",\"CATEGORY_PROMOTIONS\"]', 1, ?2, ?2, ?2)",
            turso_params![pid.to_string(), now - 30],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_messages (id, profile_id, thread_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, snippet, body_text, body_status, screen_status, is_read, received_at, created_at)
             VALUES ('m_c2', ?1, 'th_c2', 'mb_crm', 'mb_crm', 'pm2', 'in', 'external', 'deals@promo.com', '[\"me@biz.com\"]', 'Flash Sale', 'Save 50%', 'Save 50%', 'ready', 'clean', 0, ?2, ?2)",
            turso_params![pid.to_string(), now - 30],
        )
        .await
        .unwrap();

        // Default (crm.proactive_enabled = false): links existing contacts without unsolicited "New contact?" spam
        let s_default = capture_inbox_messages_to_crm(&conn, pid).await.unwrap();
        assert_eq!(s_default.scanned, 2);
        assert_eq!(s_default.new_contact_proposals, 0);

        // Opt-in / Automation mode (crm.proactive_enabled = true): creates 1 Primary contact proposal
        super::set_crm_config_val(&conn, pid, "crm.proactive_enabled", "true")
            .await
            .unwrap();
        let s1 = capture_inbox_messages_to_crm(&conn, pid).await.unwrap();
        assert_eq!(s1.scanned, 2);
        assert_eq!(s1.new_contact_proposals, 1);

        // Repeat call with no new messages must short-circuit via watermark (0 scanned)
        let s2 = capture_inbox_messages_to_crm(&conn, pid).await.unwrap();
        assert_eq!(s2.scanned, 0);
        assert_eq!(s2.new_contact_proposals, 0);

        // New Primary inbound email invalidates watermark automatically
        conn.execute(
            "INSERT INTO inbox_threads (id, profile_id, mailbox_id, thread_key, subject, category, state, labels_json, is_unread, last_message_at, created_at, updated_at)
             VALUES ('th_c3', ?1, 'mb_crm', 'k3', 'New Inquiry', 'lead', 'needs_reply', '[\"INBOX\",\"CATEGORY_PRIMARY\"]', 1, ?2, ?2, ?2)",
            turso_params![pid.to_string(), now - 10],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_messages (id, profile_id, thread_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, snippet, body_text, body_status, screen_status, is_read, received_at, created_at)
             VALUES ('m_c3', ?1, 'th_c3', 'mb_crm', 'mb_crm', 'pm3', 'in', 'external', 'bob@acme.com', '[\"me@biz.com\"]', 'New Inquiry', 'Need a quote', 'Need a quote', 'ready', 'clean', 0, ?2, ?2)",
            turso_params![pid.to_string(), now - 10],
        )
        .await
        .unwrap();

        let s3 = capture_inbox_messages_to_crm(&conn, pid).await.unwrap();
        assert_eq!(s3.scanned, 3);
        assert_eq!(s3.new_contact_proposals, 1);

        // In-memory + DB interval lease prevents double-run within 900s
        assert!(try_claim_interval_lease(&conn, pid, "crm.last_run_at", 900, now).await);
        assert!(!try_claim_interval_lease(&conn, pid, "crm.last_run_at", 900, now + 10).await);
    }
}

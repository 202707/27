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
    is_in_rejection_cooldown, queue_approval_item, record_rejection_cooldown, set_crm_config_val,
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

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CrmConfigPayload {
    pub stale_days: i64,
    pub jobs_enabled: bool,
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
        cat.map(|c| c.trim().to_lowercase()).as_deref(),
        Some("newsletter") | Some("notification") | Some("marketing") | Some("cold_email") | Some("spam")
    )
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

/// Captures recently synced Inbox messages into CRM activities, thread links,
/// new-contact proposals, contact briefs, and deal-signal proposals.
pub async fn capture_inbox_messages_to_crm(
    conn: &TursoConn,
    profile_id: &str,
) -> Result<CaptureSummary, String> {
    let mut rows = conn
        .query(
            "SELECT m.id, m.thread_id, m.direction, m.author, m.from_addr, m.from_name, m.to_addrs, \
                    m.subject, m.snippet, m.received_at, t.category, t.linked_entity_type, t.linked_entity_id \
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

    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        summary.scanned += 1;
        let msg_id: String = r.get(0).unwrap_or_default();
        let thread_id_opt: Option<String> = r.get(1).unwrap_or(None);
        let direction_raw: String = r.get(2).unwrap_or_else(|_| "in".into());
        let msg_author: String = r.get(3).unwrap_or_else(|_| "external".into());
        let from_addr: String = r.get(4).unwrap_or_default();
        let from_name: Option<String> = r.get(5).unwrap_or(None);
        let to_addrs: String = r.get(6).unwrap_or_else(|_| "[]".into());
        let subject: String = r.get::<Option<String>>(7).unwrap_or(None).unwrap_or_default();
        let snippet: String = r.get::<Option<String>>(8).unwrap_or(None).unwrap_or_default();
        let received_at: i64 = r.get::<i64>(9).unwrap_or_else(|_| now_ts());
        let category: Option<String> = r.get(10).unwrap_or(None);
        let linked_type: Option<String> = r.get(11).unwrap_or(None);
        let linked_id: Option<String> = r.get(12).unwrap_or(None);

        let is_inbound = direction_raw == "in";
        let peer_email = if is_inbound {
            extract_first_email(&from_addr)
        } else {
            extract_first_email(&to_addrs)
        };
        let Some(email) = peer_email else { continue };

        let tid_str = thread_id_opt.clone().unwrap_or_else(|| msg_id.clone());
        let idem_key = format!("mail:{}:{}:{}", profile_id, tid_str, msg_id);

        // Skip if already captured
        let mut already = conn
            .query(
                "SELECT id FROM crm_activities WHERE idempotency_key = ?1 LIMIT 1",
                turso_params![idem_key.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if already.next().await.map_err(|e| e.to_string())?.is_some() {
            continue;
        }

        // 1. Exact email match in crm_contacts
        let mut matched_contact_id: Option<String> = None;
        if let Ok(mut c_rows) = conn
            .query(
                "SELECT id FROM crm_contacts WHERE profile_id = ?1 AND archived = 0 AND LOWER(email) = LOWER(?2) LIMIT 1",
                turso_params![profile_id, email.clone()],
            )
            .await
        {
            if let Ok(Some(cr)) = c_rows.next().await {
                matched_contact_id = Some(cr.get::<String>(0).unwrap_or_default());
            }
        }

        // 2. shop_customers / shop_vendors link (do not copy into crm_contacts unless already linked)
        if matched_contact_id.is_none() {
            if let Ok(mut cust_rows) = conn
                .query(
                    "SELECT id, contact_id FROM shop_customers WHERE profile_id = ?1 AND LOWER(email) = LOWER(?2) LIMIT 1",
                    turso_params![profile_id, email.clone()],
                )
                .await
            {
                if let Ok(Some(cr)) = cust_rows.next().await {
                    let cid: String = cr.get(0).unwrap_or_default();
                    let crm_cid: Option<String> = cr.get(1).unwrap_or(None);
                    if let Some(c) = crm_cid.filter(|s| !s.is_empty()) {
                        matched_contact_id = Some(c);
                    } else if let Some(ref tid) = thread_id_opt {
                        if linked_id.is_none() {
                            let _ = conn
                                .execute(
                                    "UPDATE inbox_threads SET linked_entity_type = 'customer', linked_entity_id = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                                    turso_params![cid, now_ts(), tid.clone(), profile_id],
                                )
                                .await;
                        }
                    }
                }
            }
        }

        if matched_contact_id.is_none() {
            if let Ok(mut vend_rows) = conn
                .query(
                    "SELECT id, contact_id FROM shop_vendors WHERE profile_id = ?1 AND LOWER(email) = LOWER(?2) LIMIT 1",
                    turso_params![profile_id, email.clone()],
                )
                .await
            {
                if let Ok(Some(vr)) = vend_rows.next().await {
                    let vid: String = vr.get(0).unwrap_or_default();
                    let crm_cid: Option<String> = vr.get(1).unwrap_or(None);
                    if let Some(c) = crm_cid.filter(|s| !s.is_empty()) {
                        matched_contact_id = Some(c);
                    } else if let Some(ref tid) = thread_id_opt {
                        if linked_id.is_none() {
                            let _ = conn
                                .execute(
                                    "UPDATE inbox_threads SET linked_entity_type = 'vendor', linked_entity_id = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                                    turso_params![vid, now_ts(), tid.clone(), profile_id],
                                )
                                .await;
                        }
                    }
                }
            }
        }

        // 3. Same-domain company match (non-freemail)
        if matched_contact_id.is_none() {
            if let Some((_, domain)) = email.split_once('@') {
                if !is_freemail_domain(domain) {
                    let pattern = format!("%@{}", domain);
                    if let Ok(mut d_rows) = conn
                        .query(
                            "SELECT id FROM crm_contacts WHERE profile_id = ?1 AND archived = 0 AND LOWER(email) LIKE LOWER(?2) LIMIT 1",
                            turso_params![profile_id, pattern],
                        )
                        .await
                    {
                        if let Ok(Some(dr)) = d_rows.next().await {
                            matched_contact_id = Some(dr.get::<String>(0).unwrap_or_default());
                        }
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
                if linked_id.is_none() || linked_type.as_deref() != Some("contact") {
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
                        idem_key,
                        tid_str.clone()
                    ],
                )
                .await
                .unwrap_or(0);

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

            // Deal signal check on inbound messages
            if is_inbound {
                if let Some(signal_reason) = detect_deal_signal(&subject, &snippet) {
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
                            Some(&format!("deal_sig:{}:{}", profile_id, tid_str)),
                        )
                        .await;
                        if let Ok(v) = res {
                            if v.get("deduped").is_none() && v.get("status").and_then(Value::as_str) == Some("awaiting_approval") {
                                summary.deal_proposals += 1;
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
        } else if is_inbound && !is_noise_category(category.as_deref()) {
            // 4. Unknown inbound non-noise sender -> propose "New contact?" approval item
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
            let apr_idem = format!("new_contact:{}:{}", profile_id, email);
            if !is_in_rejection_cooldown(conn, profile_id, &apr_idem).await {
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
                if let Ok(v) = res {
                    if v.get("deduped").is_none() && v.get("status").and_then(Value::as_str) == Some("awaiting_approval") {
                        summary.new_contact_proposals += 1;
                    }
                }
            }
        }
    }

    Ok(summary)
}

// ── Proactive Jobs ────────────────────────────────────────────────────────────

pub async fn run_crm_job_internal(
    conn: &TursoConn,
    profile_id: &str,
    job_name: &str,
) -> Result<JobRunSummary, String> {
    let now = now_ts();
    let cfg = load_crm_config(conn, profile_id).await;
    let capture = capture_inbox_messages_to_crm(conn, profile_id).await?;
    let mut drafts_created = 0i64;
    let mut tasks_created = 0i64;
    let mut digest_created = false;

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

    let _ = set_crm_config_val(conn, profile_id, "crm.last_run_at", &now.to_string()).await;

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

/// Atomically claims a timed background job lease in `crm_config` using `idx_crm_config_profile_key`
/// (`UNIQUE(profile_id, config_key)`) + conditional `UPDATE ... RETURNING`.
/// Ensures at most one device runs the interval window when multiple devices are open.
pub(crate) async fn try_claim_interval_lease(
    conn: &TursoConn,
    profile_id: &str,
    config_key: &str,
    min_interval_secs: i64,
    now: i64,
) -> bool {
    let row_id = format!("{profile_id}:{config_key}");
    let _ = conn
        .execute(
            "INSERT OR IGNORE INTO crm_config (id, profile_id, config_key, config_val, updated_at) \
             VALUES (?1, ?2, ?3, '0', 0)",
            turso_params![row_id, profile_id.to_string(), config_key.to_string()],
        )
        .await;

    let cutoff = now - min_interval_secs.max(1);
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
        Ok(mut rows) => rows.next().await.ok().flatten().is_some(),
        Err(_) => false,
    }
}

/// App-open periodic tick: silent unless jobs are enabled and 15+ minutes elapsed.
pub async fn tick_crm_jobs_if_due(conn: &TursoConn, profile_id: &str) {
    let cfg = load_crm_config(conn, profile_id).await;
    if !cfg.jobs_enabled {
        return;
    }
    let now = now_ts();
    if !try_claim_interval_lease(conn, profile_id, "crm.last_run_at", 900, now).await {
        return;
    }
    let _ = run_crm_job_internal(conn, profile_id, "all").await;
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
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CrmActivityItem>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CrmTaskItem>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CrmNoteItem>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CrmApprovalItem>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    let now = now_ts();

    // Check agent_tasks first
    let mut rows = conn
        .query(
            "SELECT id, input, idempotency_key FROM agent_tasks \
             WHERE id = ?1 AND profile_id = ?2 AND agent_id = 'crm' AND status = 'awaiting_approval' LIMIT 1",
            turso_params![approval_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let input_str: String = r.get::<Option<String>>(1).unwrap_or(None).unwrap_or_else(|| "{}".into());
        let idem_opt: Option<String> = r.get(2).unwrap_or(None);
        let parsed: Value = serde_json::from_str(&input_str).unwrap_or_else(|_| json!({}));
        let tool = parsed.get("tool").and_then(Value::as_str).unwrap_or("");
        let args = parsed.get("args").cloned().unwrap_or_else(|| json!({}));
        let cooldown_key = parsed
            .get("cooldown_key")
            .and_then(Value::as_str)
            .map(String::from)
            .or(idem_opt);

        if approve {
            let exec_res = execute_approved_crm_action(conn, profile_id, tool, &args).await?;
            conn.execute(
                "UPDATE agent_tasks SET status = 'approved', output = ?1, is_read = 1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                turso_params![exec_res.to_string(), now, approval_id.to_string(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
            return Ok(json!({ "status": "approved", "result": exec_res }));
        } else {
            if let Some(ck) = cooldown_key {
                let _ = record_rejection_cooldown(conn, profile_id, &ck, 14).await;
            }
            conn.execute(
                "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                turso_params![reason.unwrap_or_else(|| "Rejected by human".into()), now, approval_id.to_string(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
            return Ok(json!({ "status": "rejected" }));
        }
    }

    // Fallback: crm_activities pending_approval
    let new_status = if approve { "approved" } else { "rejected" };
    let updated = conn
        .execute(
            "UPDATE crm_activities SET approval_status = ?1, approved_at = CASE WHEN ?1 = 'approved' THEN ?2 ELSE approved_at END \
             WHERE id = ?3 AND profile_id = ?4 AND approval_status = 'pending_approval'",
            turso_params![new_status, now, approval_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if updated == 0 {
        return Err("Approval item not found or already resolved".into());
    }

    Ok(json!({ "status": new_status }))
}

#[tauri::command]
pub async fn crm_resolve_approval(
    approval_id: String,
    approve: bool,
    reason: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<Value, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    resolve_crm_approval_internal(&conn, &profile_id, &approval_id, approve, reason).await
}

#[tauri::command]
pub async fn crm_get_today(
    state: State<'_, Arc<AppState>>,
) -> Result<CrmTodayPayload, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<MeetingNotesResult, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<JobRunSummary, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let job_name = job.unwrap_or_else(|| "all".into());
    run_crm_job_internal(&conn, &profile_id, &job_name).await
}

#[tauri::command]
pub async fn crm_get_config(
    state: State<'_, Arc<AppState>>,
) -> Result<CrmConfigPayload, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    Ok(load_crm_config(&conn, &profile_id).await)
}

#[tauri::command]
pub async fn crm_set_config(
    stale_days: Option<i64>,
    jobs_enabled: Option<bool>,
    digest_day: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<CrmConfigPayload, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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

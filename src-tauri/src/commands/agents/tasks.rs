// src-tauri/src/commands/agents/tasks.rs
//
// WHAT:  AI agent definitions and task/workflow runs management.
// HOW:   Reads/writes `agents` (agent/automation specs) and `agent_tasks` (queued runs & approvals) in UserDB.

use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentRow {
    pub id: String,
    pub profile_id: String,
    pub name: String,
    pub description: Option<String>,
    pub role: Option<String>,
    pub domain: String,
    pub mode: String, // chat | cli
    pub provider: String,
    pub model: String,
    pub system_prompt: Option<String>,
    pub user_prompt: Option<String>,
    pub temperature: f64,
    pub allowed_tools: String,
    pub approval_mode: String, // auto | ask | always_ask
    pub max_steps: i64,
    pub handoff_targets: String,
    pub flow_steps: Option<String>,
    pub trigger_type: String,
    pub schedule_cron: Option<String>,
    pub schedule_tz: String,
    pub trigger_config: String,
    pub workflow_name: Option<String>,
    pub is_active: bool,
    pub is_archived: bool,
    pub total_runs: i64,
    pub total_tokens: i64,
    pub total_cost: f64,
    pub last_run_at: Option<i64>,
    pub next_run_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AgentTaskRow {
    pub id: String,
    pub agent_id: String,
    pub profile_id: String,
    pub parent_task_id: Option<String>,
    pub workflow_instance_id: Option<String>,
    pub wait_event_type: Option<String>,
    pub title: String,
    pub input: Option<String>,
    pub output: Option<String>,
    pub status: String, // pending | running | completed | failed | awaiting_approval | approved | rejected
    pub task_type: Option<String>,
    pub source_id: Option<String>,
    pub provider_used: Option<String>,
    pub model_used: Option<String>,
    pub tokens_in: Option<i64>,
    pub tokens_out: Option<i64>,
    pub cost: f64,
    pub is_read: bool,
    pub error: Option<String>,
    pub started_at: Option<i64>,
    pub completed_at: Option<i64>,
    pub next_run_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateTaskData {
    pub agent_id: String,
    pub title: String,
    pub input: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentNotificationItem {
    pub id: String,
    pub source_kind: String, // "agent_task" | "crm_activity"
    pub agent_id: String,
    pub title: String,
    pub status: String,
    pub task_type: Option<String>,
    pub action: Option<String>,
    pub reason: Option<String>,
    pub sources: Vec<String>,
    pub payload: serde_json::Value,
    pub is_read: bool,
    pub error: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentNotificationsSummary {
    pub unread_count: i64,
    pub pending_approvals_count: i64,
    pub items: Vec<AgentNotificationItem>,
}

// ── Row extractors ────────────────────────────────────────────────────────────

fn agent_from_row(row: &crate::db::turso::TursoRow) -> Result<AgentRow, String> {
    Ok(AgentRow {
        id: row.get(0).map_err(|e| e.to_string())?,
        profile_id: row.get(1).map_err(|e| e.to_string())?,
        name: row.get(2).map_err(|e| e.to_string())?,
        description: row.get(3).unwrap_or(None),
        role: row.get(4).map_err(|e| e.to_string())?,
        domain: row.get::<String>(5).unwrap_or_else(|_| "all".into()),
        mode: row.get::<String>(6).unwrap_or_else(|_| "chat".into()),
        provider: row.get::<String>(7).unwrap_or_else(|_| "openrouter".into()),
        model: row.get(8).map_err(|e| e.to_string())?,
        system_prompt: row.get(9).map_err(|e| e.to_string())?,
        user_prompt: row.get(10).unwrap_or(None),
        temperature: row.get::<f64>(11).unwrap_or(0.7),
        allowed_tools: row.get::<String>(12).unwrap_or_else(|_| "[]".into()),
        approval_mode: row.get::<String>(13).unwrap_or_else(|_| "ask".into()),
        max_steps: row.get::<i64>(14).unwrap_or(10),
        handoff_targets: row.get::<String>(15).unwrap_or_else(|_| "[]".into()),
        flow_steps: row.get(16).unwrap_or(None),
        trigger_type: row.get::<String>(17).unwrap_or_else(|_| "manual".into()),
        schedule_cron: row.get(18).unwrap_or(None),
        schedule_tz: row.get::<String>(19).unwrap_or_else(|_| "UTC".into()),
        trigger_config: row.get::<String>(20).unwrap_or_else(|_| "{}".into()),
        workflow_name: row.get(21).unwrap_or(None),
        is_active: row.get::<i64>(22).unwrap_or(1) != 0,
        is_archived: row.get::<i64>(23).unwrap_or(0) != 0,
        total_runs: row.get::<i64>(24).unwrap_or(0),
        total_tokens: row.get::<i64>(25).unwrap_or(0),
        total_cost: row.get::<f64>(26).unwrap_or(0.0),
        last_run_at: row.get(27).unwrap_or(None),
        next_run_at: row.get(28).unwrap_or(None),
        created_at: row.get::<i64>(29).unwrap_or(0),
        updated_at: row.get::<i64>(30).unwrap_or(0),
    })
}

fn task_from_row(row: &crate::db::turso::TursoRow) -> Result<AgentTaskRow, String> {
    Ok(AgentTaskRow {
        id: row.get(0).map_err(|e| e.to_string())?,
        agent_id: row.get(1).map_err(|e| e.to_string())?,
        profile_id: row.get(2).map_err(|e| e.to_string())?,
        parent_task_id: row.get(3).unwrap_or(None),
        workflow_instance_id: row.get(4).unwrap_or(None),
        wait_event_type: row.get(5).unwrap_or(None),
        title: row.get(6).map_err(|e| e.to_string())?,
        input: row.get(7).map_err(|e| e.to_string())?,
        output: row.get(8).map_err(|e| e.to_string())?,
        status: row.get(9).map_err(|e| e.to_string())?,
        task_type: row.get(10).unwrap_or(None),
        source_id: row.get(11).unwrap_or(None),
        provider_used: row.get(12).unwrap_or(None),
        model_used: row.get(13).map_err(|e| e.to_string())?,
        tokens_in: row.get(14).map_err(|e| e.to_string())?,
        tokens_out: row.get(15).map_err(|e| e.to_string())?,
        cost: row.get::<f64>(16).unwrap_or(0.0),
        is_read: row.get::<i64>(17).unwrap_or(0) != 0,
        error: row.get(18).map_err(|e| e.to_string())?,
        started_at: row.get(19).unwrap_or(None),
        completed_at: row.get(20).unwrap_or(None),
        next_run_at: row.get(21).unwrap_or(None),
        created_at: row.get::<i64>(22).unwrap_or(0),
        updated_at: row.get::<i64>(23).unwrap_or(0),
    })
}

// ── Commands ──────────────────────────────────────────────────────────────────

const AGENT_SELECT_COLS: &str = "id, profile_id, name, description, role, domain, mode, provider, \
    model, system_prompt, user_prompt, temperature, allowed_tools, approval_mode, max_steps, \
    handoff_targets, flow_steps, trigger_type, schedule_cron, schedule_tz, trigger_config, \
    workflow_name, is_active, is_archived, total_runs, total_tokens, total_cost, last_run_at, \
    next_run_at, created_at, updated_at";

const TASK_SELECT_COLS: &str = "id, agent_id, profile_id, parent_task_id, workflow_instance_id, \
    wait_event_type, title, input, output, status, task_type, source_id, provider_used, \
    model_used, tokens_in, tokens_out, cost, is_read, error, started_at, completed_at, \
    next_run_at, created_at, updated_at";

#[tauri::command]
pub async fn list_agents(
    include_archived: Option<bool>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<AgentRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let inc_arch = include_archived.unwrap_or(false);

    let mut rows = conn
        .query(
            &format!(
                "SELECT {} FROM agents WHERE profile_id = ?1 AND (?2 = 1 OR is_archived = 0) ORDER BY name ASC",
                AGENT_SELECT_COLS
            ),
            crate::turso_params![profile_id, if inc_arch { 1 } else { 0 }],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(agent_from_row(&row)?);
    }
    Ok(items)
}

#[tauri::command]
pub async fn create_agent(
    name: String,
    description: Option<String>,
    role: Option<String>,
    model: String,
    system_prompt: Option<String>,
    user_prompt: Option<String>,
    mode: Option<String>,
    domain: Option<String>,
    provider: Option<String>,
    allowed_tools: Option<String>,
    approval_mode: Option<String>,
    max_steps: Option<i64>,
    handoff_targets: Option<String>,
    flow_steps: Option<String>,
    trigger_type: Option<String>,
    schedule_cron: Option<String>,
    schedule_tz: Option<String>,
    trigger_config: Option<String>,
    workflow_name: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();
    let norm_mode = match mode.as_deref() {
        Some("cli") => "cli",
        _ => "chat",
    };

    conn.execute(
        "INSERT INTO agents (id, profile_id, name, description, role, domain, mode, provider, model, \
          system_prompt, user_prompt, temperature, allowed_tools, approval_mode, max_steps, \
          handoff_targets, flow_steps, trigger_type, schedule_cron, schedule_tz, trigger_config, \
          workflow_name, is_active, is_archived, created_at, updated_at) \
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,0.7,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,1,0,unixepoch(),unixepoch())",
        crate::turso_params![
            id.clone(),
            profile_id,
            name,
            description,
            role,
            domain.unwrap_or_else(|| "all".into()),
            norm_mode.to_string(),
            provider.unwrap_or_else(|| "openrouter".into()),
            model,
            system_prompt,
            user_prompt,
            allowed_tools.unwrap_or_else(|| "[]".into()),
            approval_mode.unwrap_or_else(|| "ask".into()),
            max_steps.unwrap_or(10),
            handoff_targets.unwrap_or_else(|| "[]".into()),
            flow_steps,
            trigger_type.unwrap_or_else(|| "manual".into()),
            schedule_cron,
            schedule_tz.unwrap_or_else(|| "UTC".into()),
            trigger_config.unwrap_or_else(|| "{}".into()),
            workflow_name
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            &format!("SELECT {} FROM agents WHERE id = ?1", AGENT_SELECT_COLS),
            crate::turso_params![id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        agent_from_row(&row)
    } else {
        Err("Agent insert failed".to_string())
    }
}

#[tauri::command]
pub async fn list_agent_tasks(
    agent_id: Option<String>,
    status: Option<String>,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<AgentTaskRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            &format!(
                "SELECT {} FROM agent_tasks \
                 WHERE profile_id = ?1 \
                   AND (?2 IS NULL OR agent_id = ?2) \
                   AND (?3 IS NULL OR status = ?3) \
                 ORDER BY created_at DESC LIMIT ?4",
                TASK_SELECT_COLS
            ),
            crate::turso_params![profile_id, agent_id, status, limit.unwrap_or(50)],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(task_from_row(&row)?);
    }
    Ok(items)
}

#[tauri::command]
pub async fn create_agent_task(
    data: CreateTaskData,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentTaskRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO agent_tasks
           (id, agent_id, profile_id, title, input, status, created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,'pending', unixepoch(), unixepoch())",
        crate::turso_params![
            id.clone(),
            data.agent_id,
            profile_id,
            data.title,
            data.input
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            &format!("SELECT {} FROM agent_tasks WHERE id = ?1", TASK_SELECT_COLS),
            crate::turso_params![id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        task_from_row(&row)
    } else {
        Err("Task insert failed".to_string())
    }
}

#[tauri::command]
pub async fn update_task_result(
    task_id: String,
    status: String,
    output: Option<String>,
    provider_used: Option<String>,
    model_used: Option<String>,
    tokens_in: Option<i64>,
    tokens_out: Option<i64>,
    cost: Option<f64>,
    error: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE agent_tasks SET
           status        = ?1,
           output        = COALESCE(?2, output),
           provider_used = COALESCE(?3, provider_used),
           model_used    = COALESCE(?4, model_used),
           tokens_in     = COALESCE(?5, tokens_in),
           tokens_out    = COALESCE(?6, tokens_out),
           cost          = COALESCE(?7, cost),
           error         = COALESCE(?8, error),
           is_read       = CASE WHEN ?1 = 'awaiting_approval' THEN 0 ELSE is_read END,
           updated_at    = unixepoch()
         WHERE id = ?9 AND profile_id = ?10",
        crate::turso_params![
            status.clone(),
            output,
            provider_used,
            model_used,
            tokens_in,
            tokens_out,
            cost,
            error,
            task_id.clone(),
            profile_id.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Roll up lifetime run/token/cost totals onto the parent agent definition row if present
    let delta_tokens = tokens_in.unwrap_or(0) + tokens_out.unwrap_or(0);
    let delta_cost = cost.unwrap_or(0.0);
    let delta_runs: i64 = if status == "completed" || status == "failed" { 1 } else { 0 };
    if delta_runs > 0 || delta_tokens > 0 || delta_cost > 0.0 {
        let _ = conn
            .execute(
                "UPDATE agents SET
                   total_runs   = total_runs + ?1,
                   total_tokens = total_tokens + ?2,
                   total_cost   = total_cost + ?3,
                   last_run_at  = CASE WHEN ?1 > 0 THEN unixepoch() ELSE last_run_at END,
                   updated_at   = unixepoch()
                 WHERE profile_id = ?4
                   AND id = (SELECT agent_id FROM agent_tasks WHERE id = ?5 LIMIT 1)",
                crate::turso_params![delta_runs, delta_tokens, delta_cost, profile_id, task_id],
            )
            .await;
    }

    Ok(())
}

/// Unified list of actionable agent approvals and run notifications from `agent_tasks`
/// (plus any legacy `crm_activities` pending approvals).
#[tauri::command]
pub async fn list_agent_notifications(
    filter: Option<String>,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentNotificationsSummary, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut items: Vec<AgentNotificationItem> = Vec::new();
    let max_rows = limit.unwrap_or(100).clamp(1, 200);
    let f = filter.unwrap_or_else(|| "all".into()).to_lowercase();

    let status_clause = match f.as_str() {
        "approvals" | "awaiting_approval" => "AND status = 'awaiting_approval'",
        "unread" => "AND (is_read = 0 OR status = 'awaiting_approval') AND status IN ('awaiting_approval', 'completed', 'failed')",
        "completed" => "AND status IN ('completed', 'approved')",
        "failed" => "AND status IN ('failed', 'rejected')",
        _ => "AND status IN ('awaiting_approval', 'completed', 'failed', 'approved', 'rejected')",
    };

    let sql = format!(
        "SELECT id, agent_id, title, status, task_type, input, is_read, error, created_at, updated_at \
         FROM agent_tasks \
         WHERE profile_id = ?1 {} \
         ORDER BY CASE WHEN status = 'awaiting_approval' THEN 0 ELSE 1 END, created_at DESC \
         LIMIT ?2",
        status_clause
    );

    let mut rows = conn
        .query(&sql, crate::turso_params![profile_id.clone(), max_rows])
        .await
        .map_err(|e| e.to_string())?;

    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = r.get(0).unwrap_or_default();
        let agent_id: String = r.get(1).unwrap_or_default();
        let title: String = r.get(2).unwrap_or_default();
        let status: String = r.get(3).unwrap_or_default();
        let task_type: Option<String> = r.get(4).unwrap_or(None);
        let input_str: String = r.get::<Option<String>>(5).unwrap_or(None).unwrap_or_else(|| "{}".into());
        let is_read = r.get::<i64>(6).unwrap_or(0) != 0 && status != "awaiting_approval";
        let error: Option<String> = r.get(7).unwrap_or(None);
        let created_at: i64 = r.get(8).unwrap_or(0);
        let updated_at: i64 = r.get(9).unwrap_or(0);

        let parsed: serde_json::Value =
            serde_json::from_str(&input_str).unwrap_or_else(|_| serde_json::json!({}));
        let action = parsed.get("tool").and_then(serde_json::Value::as_str).map(String::from);
        let reason = parsed.get("reason").and_then(serde_json::Value::as_str).map(String::from);
        let sources: Vec<String> = parsed
            .get("sources")
            .and_then(serde_json::Value::as_array)
            .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
            .unwrap_or_default();
        let payload = parsed.get("args").cloned().unwrap_or(parsed);

        items.push(AgentNotificationItem {
            id,
            source_kind: "agent_task".into(),
            agent_id,
            title,
            status,
            task_type,
            action,
            reason,
            sources,
            payload,
            is_read,
            error,
            created_at,
            updated_at,
        });
    }

    // Legacy crm_activities awaiting approval (kept in sync with CRM Today)
    if f == "all" || f == "approvals" || f == "awaiting_approval" || f == "unread" {
        if let Ok(mut a_rows) = conn
            .query(
                "SELECT a.id, a.type, a.subject, a.body, a.source_thread_id, a.created_at, c.first_name, c.last_name \
                 FROM crm_activities a \
                 LEFT JOIN crm_contacts c ON c.id = a.contact_id AND c.profile_id = a.profile_id \
                 WHERE a.profile_id = ?1 AND a.approval_status = 'pending_approval' \
                 ORDER BY a.created_at DESC LIMIT 25",
                crate::turso_params![profile_id.clone()],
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
                let fn_s: String = r.get::<Option<String>>(6).unwrap_or(None).unwrap_or_default();
                let ln_s: String = r.get::<Option<String>>(7).unwrap_or(None).unwrap_or_default();
                let contact_name = format!("{} {}", fn_s, ln_s).trim().to_string();

                items.push(AgentNotificationItem {
                    id,
                    source_kind: "crm_activity".into(),
                    agent_id: "crm".into(),
                    title: if !subj.is_empty() {
                        subj
                    } else if !contact_name.is_empty() {
                        format!("CRM {} for {}", typ, contact_name)
                    } else {
                        format!("CRM {} awaiting approval", typ)
                    },
                    status: "awaiting_approval".into(),
                    task_type: Some(typ.clone()),
                    action: Some(format!("crm_{}", typ)),
                    reason: if body.is_empty() { None } else { Some(body) },
                    sources: tid.into_iter().map(|t| format!("inbox:{}", t)).collect(),
                    payload: serde_json::json!({}),
                    is_read: false,
                    error: None,
                    created_at,
                    updated_at: created_at,
                });
            }
        }
    }

    // Exact global counts regardless of active filter/limit
    let mut unread_count: i64 = 0;
    let mut pending_approvals_count: i64 = 0;
    if let Ok(mut cnt_rows) = conn
        .query(
            "SELECT \
               COALESCE(SUM(CASE WHEN status = 'awaiting_approval' THEN 1 ELSE 0 END), 0), \
               COALESCE(SUM(CASE WHEN status = 'awaiting_approval' OR (is_read = 0 AND status IN ('completed', 'failed')) THEN 1 ELSE 0 END), 0) \
             FROM agent_tasks WHERE profile_id = ?1",
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(r)) = cnt_rows.next().await {
            pending_approvals_count = r.get(0).unwrap_or(0);
            unread_count = r.get(1).unwrap_or(0);
        }
    }

    if let Ok(mut act_cnt) = conn
        .query(
            "SELECT COUNT(*) FROM crm_activities WHERE profile_id = ?1 AND approval_status = 'pending_approval'",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(r)) = act_cnt.next().await {
            let legacy_cnt: i64 = r.get(0).unwrap_or(0);
            pending_approvals_count += legacy_cnt;
            unread_count += legacy_cnt;
        }
    }

    Ok(AgentNotificationsSummary {
        unread_count,
        pending_approvals_count,
        items,
    })
}

#[tauri::command]
pub async fn mark_agent_notification_read(
    notification_id: Option<String>,
    mark_all: Option<bool>,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if mark_all.unwrap_or(false) {
        conn.execute(
            "UPDATE agent_tasks SET is_read = 1, updated_at = unixepoch() \
             WHERE profile_id = ?1 AND is_read = 0 AND status != 'awaiting_approval'",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    } else if let Some(nid) = notification_id {
        conn.execute(
            "UPDATE agent_tasks SET is_read = 1, updated_at = unixepoch() \
             WHERE id = ?1 AND profile_id = ?2",
            crate::turso_params![nid, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub async fn resolve_agent_approval(
    approval_id: String,
    approve: bool,
    reason: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;

    let inbox_res = {
        let conn = db.conn().map_err(|e| e.to_string())?;

        // Route CRM agent_tasks & crm_activities through the CRM executor + cooldown helper first
        if let Ok(val) = crate::commands::crm_agent::resolve_crm_approval_internal(
            &conn,
            &profile_id,
            &approval_id,
            approve,
            reason.clone(),
        )
        .await
        {
            return Ok(val);
        }

        // Route Inbox agent_tasks through the Inbox executor + cooldown helper
        match crate::commands::inbox::agent::resolve_inbox_approval_internal(
            &conn,
            &profile_id,
            &approval_id,
            approve,
            reason.clone(),
        )
        .await
        {
            Ok(val) => Some(val),
            Err(_) => {
                if let Ok(sval) = crate::commands::social::agent::resolve_social_approval_internal(
                    &conn,
                    &profile_id,
                    &approval_id,
                    approve,
                    reason.clone(),
                )
                .await
                {
                    return Ok(sval);
                }
                None
            }
        }
    };

    if let Some(val) = inbox_res {
        if approve
            && val
                .get("result")
                .and_then(|v| v.get("ready_to_send"))
                .and_then(serde_json::Value::as_bool)
                .unwrap_or(false)
        {
            if let Some(msg_id) = val["result"]["message_id"].as_str() {
                let sent = crate::commands::inbox::inbox_send(msg_id.to_string(), state).await?;
                return Ok(serde_json::json!({
                    "status": "approved_and_sent",
                    "approval_id": approval_id,
                    "message": sent
                }));
            }
        }
        return Ok(val);
    }

    let conn = db.conn().map_err(|e| e.to_string())?;

    // Generic non-CRM agent_tasks approval fallback
    let new_status = if approve { "approved" } else { "rejected" };
    let err_msg = if approve {
        None
    } else {
        Some(reason.unwrap_or_else(|| "Rejected by human".into()))
    };

    let updated = conn
        .execute(
            "UPDATE agent_tasks SET status = ?1, error = COALESCE(?2, error), is_read = 1, updated_at = unixepoch() \
             WHERE id = ?3 AND profile_id = ?4 AND status = 'awaiting_approval'",
            crate::turso_params![new_status, err_msg, approval_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if updated == 0 {
        return Err("Approval item not found or already resolved".into());
    }

    Ok(serde_json::json!({ "status": new_status }))
}

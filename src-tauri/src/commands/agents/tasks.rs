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
    pub is_published: bool,
    pub is_archived: bool,
    pub is_bot: bool,
    pub memory: Option<String>,
    pub cms_id: Option<String>,
    pub cms_slug: Option<String>,
    pub image_url: Option<String>,
    pub slug: Option<String>,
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
    pub output: Option<String>,
    pub sources: Vec<String>,
    pub payload: serde_json::Value,
    pub is_read: bool,
    pub error: Option<String>,
    pub content_version: Option<i64>,
    pub approved_by: Option<String>,
    pub short_sha256: Option<String>,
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

pub(crate) fn agent_from_row(row: &crate::db::turso::TursoRow) -> Result<AgentRow, String> {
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
        is_published: row.get::<i64>(23).unwrap_or(0) != 0,
        is_archived: row.get::<i64>(24).unwrap_or(0) != 0,
        is_bot: row.get::<i64>(25).unwrap_or(0) != 0,
        memory: row.get(26).unwrap_or(None),
        cms_id: row.get(27).unwrap_or(None),
        cms_slug: row.get(28).unwrap_or(None),
        image_url: row.get(29).unwrap_or(None),
        slug: row.get(30).unwrap_or(None),
        total_runs: row.get::<i64>(31).unwrap_or(0),
        total_tokens: row.get::<i64>(32).unwrap_or(0),
        total_cost: row.get::<f64>(33).unwrap_or(0.0),
        last_run_at: row.get(34).unwrap_or(None),
        next_run_at: row.get(35).unwrap_or(None),
        created_at: row.get::<i64>(36).unwrap_or(0),
        updated_at: row.get::<i64>(37).unwrap_or(0),
    })
}

pub(crate) fn task_from_row(row: &crate::db::turso::TursoRow) -> Result<AgentTaskRow, String> {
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

pub(crate) const AGENT_SELECT_COLS: &str = "id, profile_id, name, description, role, domain, mode, provider, \
    model, system_prompt, user_prompt, temperature, allowed_tools, approval_mode, max_steps, \
    handoff_targets, flow_steps, trigger_type, schedule_cron, schedule_tz, trigger_config, \
    workflow_name, is_active, COALESCE(is_published, 0), is_archived, COALESCE(is_bot, 0), \
    memory, cms_id, cms_slug, image_url, slug, total_runs, total_tokens, total_cost, \
    last_run_at, next_run_at, created_at, updated_at";

/// Formats `AGENT_SELECT_COLS` with a table alias without breaking inner `COALESCE(col, 0)` commas.
pub(crate) fn agent_select_cols_for_alias(alias: &str) -> String {
    let mut cols = Vec::new();
    let mut start = 0usize;
    let mut depth = 0i32;
    for (idx, ch) in AGENT_SELECT_COLS.char_indices() {
        match ch {
            '(' => depth += 1,
            ')' => depth -= 1,
            ',' if depth == 0 => {
                cols.push(AGENT_SELECT_COLS[start..idx].trim());
                start = idx + 1;
            }
            _ => {}
        }
    }
    cols.push(AGENT_SELECT_COLS[start..].trim());
    cols.into_iter()
        .map(|col| {
            if let Some(rest) = col.strip_prefix("COALESCE(") {
                format!("COALESCE({alias}.{rest}")
            } else {
                format!("{alias}.{col}")
            }
        })
        .collect::<Vec<_>>()
        .join(", ")
}

const TASK_SELECT_COLS: &str = "id, agent_id, profile_id, parent_task_id, workflow_instance_id, \
    wait_event_type, title, input, output, status, task_type, source_id, provider_used, \
    model_used, tokens_in, tokens_out, cost, is_read, error, started_at, completed_at, \
    next_run_at, created_at, updated_at";

/// Ensures bot & publication columns exist on `agents` and `agent_chat_sessions` for drifted UserDBs.
/// Runs separate `pragma_table_info` checks and logs any unexpected `ALTER TABLE` error.
pub(crate) async fn ensure_agents_bot_schema(conn: &crate::db::turso::TursoConn) {
    let mut existing_agents = std::collections::HashSet::new();
    let mut agents_pragma_ok = false;
    match conn
        .query("SELECT name FROM pragma_table_info('agents')", crate::turso_params![])
        .await
    {
        Ok(mut rows) => {
            agents_pragma_ok = true;
            while let Ok(Some(row)) = rows.next().await {
                if let Ok(col) = row.get::<String>(0) {
                    existing_agents.insert(col.to_lowercase());
                }
            }
        }
        Err(e) => {
            log::warn!("[bots] pragma_table_info('agents') failed: {}", e);
        }
    }

    let mut agents_just_recreated = false;
    if agents_pragma_ok
        && (existing_agents.is_empty() || crate::db::provision::is_legacy_agents(&existing_agents))
    {
        if !existing_agents.is_empty() {
            if let Err(e) = conn
                .execute("DROP TABLE IF EXISTS agents", crate::turso_params![])
                .await
            {
                log::warn!("[bots] failed to drop legacy agents table: {}", e);
            }
        }
        for sql in [
            crate::db::schema::agents::AGENTS_CREATE_SQL,
            crate::db::schema::agents::AGENTS_IDX_PROFILE_SQL,
            crate::db::schema::agents::AGENTS_IDX_SCHEDULE_SQL,
        ] {
            if let Err(e) = conn.execute(sql, crate::turso_params![]).await {
                log::warn!("[bots] ensure agents table SQL error: {}", e);
            } else {
                agents_just_recreated = true;
            }
        }
    }

    if !agents_just_recreated {
        let agent_alters: &[(&str, &str)] = &[
            ("is_bot", "ALTER TABLE agents ADD COLUMN is_bot INTEGER NOT NULL DEFAULT 0"),
            ("is_published", "ALTER TABLE agents ADD COLUMN is_published INTEGER NOT NULL DEFAULT 0"),
            ("memory", "ALTER TABLE agents ADD COLUMN memory TEXT"),
            ("cms_id", "ALTER TABLE agents ADD COLUMN cms_id TEXT"),
            ("cms_slug", "ALTER TABLE agents ADD COLUMN cms_slug TEXT"),
            ("image_url", "ALTER TABLE agents ADD COLUMN image_url TEXT"),
            ("slug", "ALTER TABLE agents ADD COLUMN slug TEXT"),
        ];
        for (col, sql) in agent_alters {
            if !existing_agents.contains(*col) {
                if let Err(e) = conn.execute(sql, crate::turso_params![]).await {
                    let msg = e.to_string();
                    if !msg.to_lowercase().contains("duplicate column") {
                        log::warn!("[bots] ensure column agents.{} error: {}", col, msg);
                    }
                }
            }
        }
    }

    async fn ensure_table_columns(
        conn: &crate::db::turso::TursoConn,
        table: &str,
        alters: &[(&str, &str)],
    ) {
        let mut existing = std::collections::HashSet::new();
        let pragma_sql = format!("SELECT name FROM pragma_table_info('{table}')");
        let Ok(mut rows) = conn.query(&pragma_sql, crate::turso_params![]).await else {
            return;
        };
        while let Ok(Some(row)) = rows.next().await {
            if let Ok(col) = row.get::<String>(0) {
                existing.insert(col.to_lowercase());
            }
        }
        if existing.is_empty() {
            return;
        }
        for (col, sql) in alters {
            if !existing.contains(*col) {
                if let Err(e) = conn.execute(sql, crate::turso_params![]).await {
                    let msg = e.to_string();
                    if !msg.to_lowercase().contains("duplicate column") {
                        log::warn!("[bots] ensure column {table}.{col} error: {msg}");
                    }
                }
            }
        }
    }

    ensure_table_columns(
        conn,
        "agent_chat_sessions",
        &[
            ("agent_id", "ALTER TABLE agent_chat_sessions ADD COLUMN agent_id TEXT"),
            ("group_id", "ALTER TABLE agent_chat_sessions ADD COLUMN group_id TEXT"),
            ("summary", "ALTER TABLE agent_chat_sessions ADD COLUMN summary TEXT"),
        ],
    )
    .await;

    ensure_table_columns(
        conn,
        "agent_chat_messages",
        &[
            ("sender_agent_id", "ALTER TABLE agent_chat_messages ADD COLUMN sender_agent_id TEXT"),
            ("sender_name", "ALTER TABLE agent_chat_messages ADD COLUMN sender_name TEXT"),
            ("metadata_json", "ALTER TABLE agent_chat_messages ADD COLUMN metadata_json TEXT"),
        ],
    )
    .await;

    for sql in [
        crate::db::schema::agents::AGENT_CHAT_SESSIONS_IDX_GROUP_SQL,
        crate::db::schema::agents::BOT_GROUPS_CREATE_SQL,
        crate::db::schema::agents::BOT_GROUPS_IDX_PROFILE_SQL,
        crate::db::schema::agents::AGENT_TASKS_IDX_IDEM_SQL,
    ] {
        let _ = conn.execute(sql, crate::turso_params![]).await;
    }
}

#[tauri::command]
pub async fn list_agents(
    include_archived: Option<bool>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<AgentRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    ensure_agents_bot_schema(&conn).await;
    let inc_arch = include_archived.unwrap_or(false);

    let mut rows = conn
        .query(
            &format!(
                "SELECT {} FROM agents WHERE profile_id = ?1 AND COALESCE(is_bot, 0) = 0 AND (?2 = 1 OR is_archived = 0) ORDER BY name ASC",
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
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    ensure_agents_bot_schema(&conn).await;
    let id = Uuid::new_v4().to_string();
    let norm_mode = match mode.as_deref() {
        Some("cli") => "cli",
        _ => "chat",
    };
    let is_automation = flow_steps.as_ref().map(|s| !s.trim().is_empty()).unwrap_or(false);
    let initial_active: i64 = if is_automation { 0 } else { 1 };
    let resolved_tz = match schedule_tz {
        Some(ref s) if !s.trim().is_empty() => s.trim().to_string(),
        _ => crate::commands::agents::automations::resolve_profile_timezone(&conn, &profile_id).await,
    };

    conn.execute(
        "INSERT INTO agents (id, profile_id, name, description, role, domain, mode, provider, model, \
          system_prompt, user_prompt, temperature, allowed_tools, approval_mode, max_steps, \
          handoff_targets, flow_steps, trigger_type, schedule_cron, schedule_tz, trigger_config, \
          workflow_name, is_active, is_archived, created_at, updated_at) \
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,0.7,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,0,unixepoch(),unixepoch())",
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
            resolved_tz,
            trigger_config.unwrap_or_else(|| "{}".into()),
            workflow_name,
            initial_active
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
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<AgentTaskRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            &format!(
                "SELECT {} FROM agent_tasks \
                 WHERE profile_id = ?1 \
                   AND COALESCE(task_type, '') != 'idempotency_fence' \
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
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentTaskRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    ensure_agents_bot_schema(&conn).await;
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

/// Recomputes `agents.total_runs`, `agents.total_tokens`, `agents.total_cost`, and `agents.last_run_at`
/// across both `agent_tasks` (automations & task runs) and `agent_chat_sessions` (bots chat/CLI/PTY).
pub(crate) async fn rollup_agent_totals(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    agent_id: &str,
) {
    let aid = agent_id.trim();
    if aid.is_empty() {
        return;
    }
    let _ = conn
        .execute(
            "UPDATE agents SET \
               total_runs = COALESCE((SELECT COUNT(*) FROM agent_tasks WHERE profile_id = ?1 AND agent_id = ?2 AND COALESCE(task_type, '') NOT IN ('bot_delegation', 'bot_routine', 'idempotency_fence') AND status IN ('completed', 'failed')), 0) \
                          + COALESCE((SELECT COALESCE(SUM(message_count), 0) FROM agent_chat_sessions WHERE profile_id = ?1 AND agent_id = ?2), 0), \
               total_tokens = COALESCE((SELECT COALESCE(SUM(COALESCE(tokens_in, 0) + COALESCE(tokens_out, 0)), 0) FROM agent_tasks WHERE profile_id = ?1 AND agent_id = ?2 AND COALESCE(task_type, '') NOT IN ('bot_delegation', 'bot_routine', 'idempotency_fence') AND status IN ('completed', 'failed')), 0) \
                            + COALESCE((SELECT COALESCE(SUM(COALESCE(total_tokens, 0)), 0) FROM agent_chat_sessions WHERE profile_id = ?1 AND agent_id = ?2), 0), \
               total_cost = COALESCE((SELECT COALESCE(SUM(COALESCE(cost, 0.0)), 0.0) FROM agent_tasks WHERE profile_id = ?1 AND agent_id = ?2 AND COALESCE(task_type, '') NOT IN ('bot_delegation', 'bot_routine', 'idempotency_fence') AND status IN ('completed', 'failed')), 0.0) \
                          + COALESCE((SELECT COALESCE(SUM(COALESCE(total_cost, 0.0)), 0.0) FROM agent_chat_sessions WHERE profile_id = ?1 AND agent_id = ?2), 0.0), \
               last_run_at = NULLIF(MAX( \
                 COALESCE(last_run_at, 0), \
                 COALESCE((SELECT MAX(completed_at) FROM agent_tasks WHERE profile_id = ?1 AND agent_id = ?2 AND COALESCE(task_type, '') != 'idempotency_fence' AND status IN ('completed', 'failed')), 0), \
                 COALESCE((SELECT MAX(updated_at) FROM agent_chat_sessions WHERE profile_id = ?1 AND agent_id = ?2 AND message_count > 0), 0) \
               ), 0), \
               updated_at = unixepoch() \
             WHERE profile_id = ?1 AND id = ?2",
            crate::turso_params![profile_id.to_string(), aid.to_string()],
        )
        .await;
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
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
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
    if status == "completed" || status == "failed" || delta_tokens > 0 || delta_cost > 0.0 {
        if let Ok(mut a_rows) = conn
            .query(
                "SELECT agent_id FROM agent_tasks WHERE id = ?1 LIMIT 1",
                crate::turso_params![task_id],
            )
            .await
        {
            if let Ok(Some(a_row)) = a_rows.next().await {
                if let Ok(aid) = a_row.get::<String>(0) {
                    rollup_agent_totals(&conn, &profile_id, &aid).await;
                }
            }
        }
        let _ = crate::commands::agents::analytics::aggregate_agent_analytics(&conn, &profile_id).await;
    }

    Ok(())
}

/// Unified list of actionable agent approvals and run notifications from `agent_tasks`
/// (plus any legacy `crm_activities` pending approvals).
#[tauri::command]
pub async fn list_agent_notifications(
    filter: Option<String>,
    limit: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentNotificationsSummary, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    prune_expired_agent_tasks_if_due(&conn, &profile_id).await;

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
        "SELECT id, agent_id, title, status, task_type, input, output, is_read, error, created_at, updated_at \
         FROM agent_tasks \
         WHERE profile_id = ?1 AND COALESCE(task_type, '') != 'idempotency_fence' {} \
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
        let output: Option<String> = r
            .get::<Option<String>>(6)
            .unwrap_or(None)
            .filter(|s| !s.trim().is_empty());
        let is_read = r.get::<i64>(7).unwrap_or(0) != 0 && status != "awaiting_approval";
        let error: Option<String> = r.get(8).unwrap_or(None);
        let created_at: i64 = r.get(9).unwrap_or(0);
        let updated_at: i64 = r.get(10).unwrap_or(0);

        let parsed: serde_json::Value =
            serde_json::from_str(&input_str).unwrap_or_else(|_| serde_json::json!({}));
        let action = parsed.get("tool").and_then(serde_json::Value::as_str).map(String::from);
        let reason = parsed.get("reason").and_then(serde_json::Value::as_str).map(String::from);
        let sources: Vec<String> = parsed
            .get("sources")
            .and_then(serde_json::Value::as_array)
            .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect())
            .unwrap_or_default();
        let content_version = parsed.get("content_version").and_then(serde_json::Value::as_i64);
        let short_sha256 = parsed
            .get("request_sha256")
            .or_else(|| parsed.get("approved_sha256"))
            .and_then(serde_json::Value::as_str)
            .map(|s| s.chars().take(8).collect());
        let approved_by = output
            .as_deref()
            .and_then(|o| serde_json::from_str::<serde_json::Value>(o).ok())
            .and_then(|v| v.get("approved_by").and_then(serde_json::Value::as_str).map(String::from));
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
            output,
            sources,
            payload,
            is_read,
            error,
            content_version,
            approved_by,
            short_sha256,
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
                    output: None,
                    sources: tid.into_iter().map(|t| format!("inbox:{}", t)).collect(),
                    payload: serde_json::json!({}),
                    is_read: false,
                    error: None,
                    content_version: Some(1),
                    approved_by: None,
                    short_sha256: None,
                    created_at,
                    updated_at: created_at,
                });
            }
        }
    }

    // Pending agent-authored outbound email drafts (`inbox_messages`) that don't already have an awaiting `agent_tasks` row
    // so Agents > Approvals matches the topbar Bell > Inbox tab.
    if f == "all" || f == "approvals" || f == "awaiting_approval" || f == "unread" {
        if let Ok(mut d_rows) = conn
            .query(
                "SELECT m.id, m.thread_id, m.to_addrs, m.subject, m.snippet, \
                        COALESCE(m.content_version, 1), m.approved_by, m.request_sha256, m.approved_sha256, \
                        m.created_at, t.subject, t.agent_summary \
                 FROM inbox_messages m \
                 LEFT JOIN inbox_threads t ON t.id = m.thread_id \
                 WHERE m.profile_id = ?1 AND m.direction = 'out' AND m.author = 'agent' \
                   AND m.send_status = 'draft' \
                   AND COALESCE(LOWER(t.category), '') NOT IN ('newsletter', 'promotions', 'social', 'cold_email', 'spam', 'notifications') \
                   AND UPPER(COALESCE(t.labels_json, '')) NOT LIKE '%CATEGORY_PROMOTIONS%' \
                   AND UPPER(COALESCE(t.labels_json, '')) NOT LIKE '%CATEGORY_SOCIAL%' \
                   AND UPPER(COALESCE(t.labels_json, '')) NOT LIKE '%SPAM%' \
                   AND UPPER(COALESCE(t.labels_json, '')) NOT LIKE '%TRASH%' \
                   AND NOT EXISTS ( \
                       SELECT 1 FROM agent_tasks at \
                       WHERE at.profile_id = m.profile_id AND at.agent_id = 'inbox' \
                         AND at.status = 'awaiting_approval' AND at.source_id = m.id \
                   ) \
                 ORDER BY m.created_at DESC LIMIT 50",
                crate::turso_params![profile_id.clone()],
            )
            .await
        {
            while let Ok(Some(r)) = d_rows.next().await {
                let id: String = r.get(0).unwrap_or_default();
                let thread_id: Option<String> = r.get(1).unwrap_or(None);
                let to_raw: String = r.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
                let subj: Option<String> = r.get::<Option<String>>(3).unwrap_or(None).filter(|s| !s.trim().is_empty());
                let snippet: Option<String> = r.get::<Option<String>>(4).unwrap_or(None).filter(|s| !s.trim().is_empty());
                let content_version: i64 = r.get(5).unwrap_or(1);
                let approved_by: Option<String> = r.get(6).unwrap_or(None);
                let req_sha: Option<String> = r.get(7).unwrap_or(None);
                let app_sha: Option<String> = r.get(8).unwrap_or(None);
                let created_at: i64 = r.get(9).unwrap_or(0);
                let thread_subj: Option<String> = r.get::<Option<String>>(10).unwrap_or(None).filter(|s| !s.trim().is_empty());
                let agent_summary: Option<String> = r.get::<Option<String>>(11).unwrap_or(None).filter(|s| !s.trim().is_empty());

                let to_display = serde_json::from_str::<Vec<String>>(&to_raw)
                    .ok()
                    .filter(|v| !v.is_empty())
                    .map(|v| v.join(", "))
                    .unwrap_or_else(|| to_raw.clone());
                let mut reason_parts = Vec::new();
                if !to_display.trim().is_empty() {
                    reason_parts.push(format!("To: {}", to_display));
                }
                if let Some(s) = snippet.or(agent_summary) {
                    reason_parts.push(s);
                }

                items.push(AgentNotificationItem {
                    id: id.clone(),
                    source_kind: "inbox_draft".into(),
                    agent_id: "inbox".into(),
                    title: subj.or(thread_subj).unwrap_or_else(|| "(AI Draft)".into()),
                    status: "awaiting_approval".into(),
                    task_type: Some("inbox_draft".into()),
                    action: Some("inbox_send_draft".into()),
                    reason: if reason_parts.is_empty() { None } else { Some(reason_parts.join(" · ")) },
                    output: None,
                    sources: thread_id.clone().into_iter().map(|t| format!("inbox:{}", t)).collect(),
                    payload: serde_json::json!({
                        "message_id": id,
                        "thread_id": thread_id,
                        "to_addrs": to_raw,
                    }),
                    is_read: false,
                    error: None,
                    content_version: Some(content_version),
                    approved_by,
                    short_sha256: req_sha.or(app_sha).map(|s| s.chars().take(8).collect()),
                    created_at,
                    updated_at: created_at,
                });
            }
        }
    }

    items.sort_by(|a, b| {
        let a_wait = if a.status == "awaiting_approval" { 0 } else { 1 };
        let b_wait = if b.status == "awaiting_approval" { 0 } else { 1 };
        a_wait.cmp(&b_wait).then_with(|| b.created_at.cmp(&a.created_at))
    });

    // Exact global counts regardless of active filter/limit
    let mut unread_count: i64 = 0;
    let mut pending_approvals_count: i64 = 0;
    if let Ok(mut cnt_rows) = conn
        .query(
            "SELECT \
               COALESCE(SUM(CASE WHEN status = 'awaiting_approval' THEN 1 ELSE 0 END), 0), \
               COALESCE(SUM(CASE WHEN status = 'awaiting_approval' OR (is_read = 0 AND status IN ('completed', 'failed')) THEN 1 ELSE 0 END), 0) \
             FROM agent_tasks WHERE profile_id = ?1 AND COALESCE(task_type, '') != 'idempotency_fence'",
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
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(r)) = act_cnt.next().await {
            let legacy_cnt: i64 = r.get(0).unwrap_or(0);
            pending_approvals_count += legacy_cnt;
            unread_count += legacy_cnt;
        }
    }

    if let Ok(mut draft_cnt) = conn
        .query(
            "SELECT COUNT(*) \
             FROM inbox_messages m \
             LEFT JOIN inbox_threads t ON t.id = m.thread_id \
             WHERE m.profile_id = ?1 AND m.direction = 'out' AND m.author = 'agent' \
               AND m.send_status = 'draft' \
               AND COALESCE(LOWER(t.category), '') NOT IN ('newsletter', 'promotions', 'social', 'cold_email', 'spam', 'notifications') \
               AND UPPER(COALESCE(t.labels_json, '')) NOT LIKE '%CATEGORY_PROMOTIONS%' \
               AND UPPER(COALESCE(t.labels_json, '')) NOT LIKE '%CATEGORY_SOCIAL%' \
               AND UPPER(COALESCE(t.labels_json, '')) NOT LIKE '%SPAM%' \
               AND UPPER(COALESCE(t.labels_json, '')) NOT LIKE '%TRASH%' \
               AND NOT EXISTS ( \
                   SELECT 1 FROM agent_tasks at \
                   WHERE at.profile_id = m.profile_id AND at.agent_id = 'inbox' \
                     AND at.status = 'awaiting_approval' AND at.source_id = m.id \
               )",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(r)) = draft_cnt.next().await {
            let cnt: i64 = r.get(0).unwrap_or(0);
            pending_approvals_count += cnt;
            unread_count += cnt;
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
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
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
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;

    let actor = state.get_current_approval_actor().await;
    let inbox_res = {
        let conn = db.conn().map_err(|e| e.to_string())?;

        // Route CRM agent_tasks & crm_activities through the CRM executor + cooldown helper first
        match crate::commands::crm_agent::resolve_crm_approval_internal_with_actor(
            &conn,
            &profile_id,
            &approval_id,
            approve,
            reason.clone(),
            &actor,
        )
        .await
        {
            Ok(val) => return Ok(val),
            Err(e) if e.starts_with(crate::commands::agents::approval_audit::APPROVAL_CONTENT_CHANGED_PREFIX)
                || e.starts_with(crate::commands::agents::approval_audit::APPROVAL_MISSING_HASH_PREFIX) =>
            {
                return Err(e);
            }
            Err(_) => {}
        }

        // Route Artifacts publish approvals (`agent_id == 'artifacts'`)
        match crate::commands::agents::tools::artifacts::resolve_artifact_approval_internal_with_actor(
            &conn,
            &profile_id,
            &approval_id,
            approve,
            reason.clone(),
            &actor,
        )
        .await
        {
            Ok(val) => return Ok(val),
            Err(e) if e.starts_with(crate::commands::agents::approval_audit::APPROVAL_CONTENT_CHANGED_PREFIX)
                || e.starts_with(crate::commands::agents::approval_audit::APPROVAL_MISSING_HASH_PREFIX)
                || e.starts_with(crate::commands::agents::approval_audit::APPROVAL_MEDIA_UNAVAILABLE_PREFIX) =>
            {
                return Err(e);
            }
            Err(_) => {}
        }

        // Route Inbox agent_tasks through the Inbox executor + cooldown helper
        match crate::commands::inbox::agent::resolve_inbox_approval_internal_with_actor(
            &conn,
            &profile_id,
            &approval_id,
            approve,
            reason.clone(),
            &actor,
        )
        .await
        {
            Ok(val) => Some(val),
            Err(e) if e.starts_with(crate::commands::agents::approval_audit::APPROVAL_CONTENT_CHANGED_PREFIX)
                || e.starts_with(crate::commands::agents::approval_audit::APPROVAL_MISSING_HASH_PREFIX)
                || e.starts_with(crate::commands::agents::approval_audit::APPROVAL_ATTACHMENT_UNAVAILABLE_PREFIX) =>
            {
                return Err(e);
            }
            Err(_) => {
                match crate::commands::social::agent::resolve_social_approval_internal_with_actor(
                    &conn,
                    &profile_id,
                    &approval_id,
                    approve,
                    reason.clone(),
                    &actor,
                )
                .await
                {
                    Ok(sval) => return Ok(sval),
                    Err(e) if e.starts_with(crate::commands::agents::approval_audit::APPROVAL_CONTENT_CHANGED_PREFIX)
                        || e.starts_with(crate::commands::agents::approval_audit::APPROVAL_MISSING_HASH_PREFIX)
                        || e.starts_with(crate::commands::agents::approval_audit::APPROVAL_MEDIA_UNAVAILABLE_PREFIX) =>
                    {
                        return Err(e);
                    }
                    Err(_) => None,
                }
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
                let sent = crate::commands::inbox::inbox_send(msg_id.to_string(), window.clone(), state).await?;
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

    // Route Bot inline approvals (`task_type == 'bot_approval'`) and Worker approvals (`automation*`)
    if let Ok(mut wf_rows) = conn
        .query(
            "SELECT agent_id, workflow_instance_id, task_type, input FROM agent_tasks
             WHERE id = ?1 AND profile_id = ?2 AND status = 'awaiting_approval' LIMIT 1",
            crate::turso_params![approval_id.clone(), profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(r)) = wf_rows.next().await {
            let bot_or_agent_id: String = r.get(0).unwrap_or_default();
            let wf_id: Option<String> = r.get(1).unwrap_or(None);
            let task_type: Option<String> = r.get(2).unwrap_or(None);
            let input_raw: String = r.get::<Option<String>>(3).unwrap_or(None).unwrap_or_else(|| "{}".into());

            if task_type.as_deref() == Some("worker_mcp_approval") {
                return resolve_worker_mcp_approval_internal_with_actor(
                    &conn,
                    &profile_id,
                    &approval_id,
                    &input_raw,
                    approve,
                    reason,
                    &actor,
                )
                .await;
            }

            if task_type.as_deref() == Some("bot_approval") {
                return resolve_bot_approval_internal_with_actor(
                    &conn,
                    &profile_id,
                    &approval_id,
                    &bot_or_agent_id,
                    &input_raw,
                    approve,
                    reason,
                    &actor,
                )
                .await;
            }

            let is_automation_approval = matches!(
                task_type.as_deref(),
                Some("automation") | Some("automation_approval")
            );
            if is_automation_approval {
                if let Some(local_res) = crate::commands::agents::local_runner::resolve_local_flow_approval(
                    &conn,
                    &profile_id,
                    &approval_id,
                    approve,
                    reason.clone(),
                )
                .await?
                {
                    return Ok(local_res);
                }
                if let Some(instance_id) = wf_id.filter(|s| !s.trim().is_empty()) {
                    if let Some(worker_res) =
                        crate::commands::agents::automations::notify_worker_approval(
                            state.inner(),
                            &profile_id,
                            &instance_id,
                            approve,
                            reason.clone(),
                        )
                        .await?
                    {
                        return Ok(worker_res);
                    }
                }
            }
        }
    }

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

async fn post_bot_approval_followup(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    session_id: &str,
    bot_id: &str,
    bot_name: &str,
    approval_id: &str,
    status_label: &str,
    content: &str,
    content_version: Option<i64>,
    short_sha256: Option<&str>,
    approved_by: Option<&str>,
) {
    let sid = session_id.trim();
    if sid.is_empty() {
        return;
    }
    let msg_id = format!("msg_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let mut meta_obj = serde_json::json!({
        "kind": "bot_approval_followup",
        "approval_id": approval_id,
        "status": status_label,
    });
    if let Some(obj) = meta_obj.as_object_mut() {
        if let Some(v) = content_version {
            obj.insert("content_version".to_string(), serde_json::json!(v));
        }
        if let Some(h) = short_sha256.filter(|s| !s.is_empty()) {
            obj.insert("short_sha256".to_string(), serde_json::json!(h));
        }
        if let Some(a) = approved_by.filter(|s| !s.is_empty()) {
            obj.insert("approved_by".to_string(), serde_json::json!(a));
        }
    }
    let meta = meta_obj.to_string();
    let preview: String = if content.chars().count() > 120 {
        format!("{}...", content.chars().take(117).collect::<String>())
    } else {
        content.to_string()
    };
    let ins = conn
        .execute(
            "INSERT INTO agent_chat_messages \
             (id, session_id, role, content, sender_agent_id, sender_name, metadata_json, created_at) \
             VALUES (?1, ?2, 'assistant', ?3, ?4, ?5, ?6, unixepoch())",
            crate::turso_params![
                msg_id,
                sid.to_string(),
                content.to_string(),
                bot_id.to_string(),
                bot_name.to_string(),
                meta
            ],
        )
        .await;
    if ins.is_ok() {
        let _ = conn
            .execute(
                "UPDATE agent_chat_sessions SET \
                 message_count = message_count + 1, last_message_preview = ?1, updated_at = unixepoch() \
                 WHERE id = ?2 AND (profile_id = ?3 OR profile_id = '' OR profile_id IS NULL)",
                crate::turso_params![preview, sid.to_string(), profile_id.to_string()],
            )
            .await;
    }
}

#[cfg(test)]
pub(crate) async fn resolve_worker_mcp_approval_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    approval_id: &str,
    input_raw: &str,
    approve: bool,
    reason: Option<String>,
) -> Result<serde_json::Value, String> {
    let default_actor = crate::commands::agents::approval_audit::ApprovalActor::system("local");
    resolve_worker_mcp_approval_internal_with_actor(
        conn,
        profile_id,
        approval_id,
        input_raw,
        approve,
        reason,
        &default_actor,
    )
    .await
}

pub(crate) async fn resolve_worker_mcp_approval_internal_with_actor(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    approval_id: &str,
    input_raw: &str,
    approve: bool,
    reason: Option<String>,
    actor: &crate::commands::agents::approval_audit::ApprovalActor,
) -> Result<serde_json::Value, String> {
    let parsed: serde_json::Value =
        serde_json::from_str(input_raw).unwrap_or_else(|_| serde_json::json!({}));
    let tool_name = parsed
        .get("tool")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    let tool_args = parsed
        .get("args")
        .cloned()
        .unwrap_or_else(|| serde_json::json!({}));
    let expected_sha = parsed
        .get("request_sha256")
        .and_then(serde_json::Value::as_str);

    if !approve {
        let err_msg = reason.unwrap_or_else(|| "Rejected by human".into());
        let affected = conn
            .execute(
                "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, completed_at = unixepoch(), updated_at = unixepoch() \
                 WHERE id = ?2 AND profile_id = ?3 AND task_type = 'worker_mcp_approval' AND status = 'awaiting_approval'",
                crate::turso_params![err_msg.clone(), approval_id.to_string(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if affected == 0 {
            return Err("Worker MCP approval already resolved or not awaiting_approval".into());
        }
        if let Ok((atype, etable, eid, ver, snap, sha)) =
            crate::commands::agents::approval_audit::build_worker_mcp_target_snapshot(
                conn, profile_id, &tool_name, &tool_args,
            )
            .await
        {
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                atype,
                Some(approval_id),
                etable,
                &eid,
                "rejected",
                actor,
                ver,
                &sha,
                &snap,
                Some(&err_msg),
                "worker_mcp",
            )
            .await;
        }
        return Ok(serde_json::json!({ "status": "rejected", "approval_id": approval_id }));
    }

    // Only allow the expected gated Worker MCP tools
    if !matches!(
        tool_name.as_str(),
        "content_delete" | "collection_delete" | "content_update" | "page_publish"
    ) {
        return Err(format!(
            "Unsupported or disallowed tool '{}' in worker_mcp_approval",
            tool_name
        ));
    }

    // Verify target snapshot SHA-256 BEFORE claiming/executing (missing hash requires re-approval)
    let (approval_type, entity_table, entity_id, content_version, snapshot_json, cur_sha) =
        crate::commands::agents::approval_audit::build_worker_mcp_target_snapshot(
            conn, profile_id, &tool_name, &tool_args,
        )
        .await?;
    crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
        conn,
        profile_id,
        approval_type,
        Some(approval_id),
        entity_table,
        &entity_id,
        expected_sha,
        content_version,
        &cur_sha,
        &snapshot_json,
        actor,
        "approve",
        "worker_mcp",
    )
    .await?;

    // Atomic compare-and-set claim so concurrent/double Approve executes at most once
    let claimed = conn
        .execute(
            "UPDATE agent_tasks SET status = 'running', is_read = 1, updated_at = unixepoch() \
             WHERE id = ?1 AND profile_id = ?2 AND task_type = 'worker_mcp_approval' AND status = 'awaiting_approval'",
            crate::turso_params![approval_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if claimed == 0 {
        return Err("Worker MCP approval already resolved or in progress".into());
    }

    let _ = crate::commands::agents::approval_audit::record_approval_event(
        conn,
        profile_id,
        approval_type,
        Some(approval_id),
        entity_table,
        &entity_id,
        "approved",
        actor,
        content_version,
        &cur_sha,
        &snapshot_json,
        None,
        "worker_mcp",
    )
    .await;

    let ctx = crate::commands::agents::tools::ToolCtx {
        user_db: conn,
        profile_id: profile_id.to_string(),
        agent_user_id: "worker_mcp".to_string(),
        agent_name: "Worker MCP".to_string(),
        media_attachment_id: None,
        media_attachment_url: None,
    };

    match crate::commands::agents::tools::execute(&tool_name, tool_args, &ctx).await {
        Ok(val) => {
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                approval_type,
                Some(approval_id),
                entity_table,
                &entity_id,
                "executed",
                actor,
                content_version,
                &cur_sha,
                &snapshot_json,
                None,
                "worker_mcp",
            )
            .await;
            let _ = conn
                .execute(
                    "UPDATE agent_tasks SET status = 'completed', output = ?1, is_read = 1, completed_at = unixepoch(), updated_at = unixepoch() \
                     WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![
                        val.to_string(),
                        approval_id.to_string(),
                        profile_id.to_string()
                    ],
                )
                .await;
            Ok(serde_json::json!({
                "status": "completed",
                "approval_id": approval_id,
                "tool": tool_name,
                "approved_by": actor.display_label(),
                "content_version": content_version,
                "result": val
            }))
        }
        Err(err) => {
            let _ = conn
                .execute(
                    "UPDATE agent_tasks SET status = 'failed', error = ?1, is_read = 1, completed_at = unixepoch(), updated_at = unixepoch() \
                     WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![err.clone(), approval_id.to_string(), profile_id.to_string()],
                )
                .await;
            Err(err)
        }
    }
}

#[cfg(test)]
pub(crate) async fn resolve_bot_approval_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    approval_id: &str,
    bot_id: &str,
    input_raw: &str,
    approve: bool,
    reason: Option<String>,
) -> Result<serde_json::Value, String> {
    let default_actor = crate::commands::agents::approval_audit::ApprovalActor::system("local");
    resolve_bot_approval_internal_with_actor(
        conn,
        profile_id,
        approval_id,
        bot_id,
        input_raw,
        approve,
        reason,
        &default_actor,
    )
    .await
}

pub(crate) async fn resolve_bot_approval_internal_with_actor(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    approval_id: &str,
    bot_id: &str,
    input_raw: &str,
    approve: bool,
    reason: Option<String>,
    actor: &crate::commands::agents::approval_audit::ApprovalActor,
) -> Result<serde_json::Value, String> {
    let parsed: serde_json::Value =
        serde_json::from_str(input_raw).unwrap_or_else(|_| serde_json::json!({}));
    let tool_name = parsed
        .get("tool")
        .and_then(serde_json::Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    let tool_args = parsed
        .get("args")
        .cloned()
        .unwrap_or_else(|| serde_json::json!({}));
    let expected_sha = parsed
        .get("request_sha256")
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let actor_label = actor.display_label();
    let origin_session_id = parsed
        .get("session_id")
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let bot_session_id = parsed
        .get("bot_session_id")
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);

    let mut bot_name = parsed
        .get("bot_name")
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("Bot")
        .to_string();
    if let Ok(mut b_rows) = conn
        .query(
            "SELECT name FROM agents WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![bot_id.to_string(), profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(br)) = b_rows.next().await {
            if let Ok(n) = br.get::<String>(0) {
                if !n.trim().is_empty() {
                    bot_name = n;
                }
            }
        }
    }

    if !approve {
        let err_msg = reason.unwrap_or_else(|| "Rejected by human".into());
        let (rej_ver, rej_sha_opt) = if !tool_name.is_empty() {
            match crate::commands::agents::approval_audit::build_bot_tool_snapshot(
                conn, profile_id, &tool_name, &tool_args,
            )
            .await
            {
                Ok((app_type, entity_table, entity_id, ver, snap, sha)) => {
                    let short = sha.chars().take(8).collect::<String>();
                    let _ = crate::commands::agents::approval_audit::record_approval_event(
                        conn,
                        profile_id,
                        app_type,
                        Some(approval_id),
                        entity_table,
                        &entity_id,
                        "rejected",
                        actor,
                        ver,
                        &sha,
                        &snap,
                        Some(&err_msg),
                        "bot",
                    )
                    .await;
                    (Some(ver), Some(short))
                }
                Err(_) => {
                    let (snap, sha) = crate::commands::agents::approval_audit::build_crm_proposal_snapshot(
                        &tool_name,
                        &tool_args,
                        None,
                    );
                    let short = sha.chars().take(8).collect::<String>();
                    let _ = crate::commands::agents::approval_audit::record_approval_event(
                        conn,
                        profile_id,
                        "bot_tool",
                        Some(approval_id),
                        "bot_tools",
                        &tool_name,
                        "rejected",
                        actor,
                        1,
                        &sha,
                        &snap,
                        Some(&err_msg),
                        "bot",
                    )
                    .await;
                    (Some(1), Some(short))
                }
            }
        } else {
            (None, None)
        };
        conn.execute(
            "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, completed_at = unixepoch(), updated_at = unixepoch() \
             WHERE id = ?2 AND profile_id = ?3 AND status = 'awaiting_approval'",
            crate::turso_params![err_msg.clone(), approval_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

        let msg_text = format!(
            "Rejected: `{}` was declined ({}).",
            if tool_name.is_empty() { "action" } else { &tool_name },
            err_msg
        );
        if let Some(ref osid) = origin_session_id {
            post_bot_approval_followup(
                conn,
                profile_id,
                osid,
                bot_id,
                &bot_name,
                approval_id,
                "rejected",
                &msg_text,
                rej_ver,
                rej_sha_opt.as_deref(),
                Some(&actor_label),
            )
            .await;
        }
        if let Some(ref bsid) = bot_session_id {
            if origin_session_id.as_deref() != Some(bsid.as_str()) {
                post_bot_approval_followup(
                    conn,
                    profile_id,
                    bsid,
                    bot_id,
                    &bot_name,
                    approval_id,
                    "rejected",
                    &msg_text,
                    rej_ver,
                    rej_sha_opt.as_deref(),
                    Some(&actor_label),
                )
                .await;
            }
        }
        return Ok(serde_json::json!({
            "status": "rejected",
            "approval_id": approval_id,
            "content_version": rej_ver,
            "short_sha256": rej_sha_opt,
            "approved_by": actor_label
        }));
    }

    if tool_name.is_empty() {
        return Err("Bot approval payload missing tool name".into());
    }

    // Verify target snapshot SHA-256 BEFORE claiming/executing (fails closed if mutated or missing hash)
    let (approval_type, entity_table, entity_id, content_version, snapshot_json, cur_sha) =
        crate::commands::agents::approval_audit::build_bot_tool_snapshot(
            conn, profile_id, &tool_name, &tool_args,
        )
        .await?;
    let short_sha = cur_sha.chars().take(8).collect::<String>();
    crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
        conn,
        profile_id,
        approval_type,
        Some(approval_id),
        entity_table,
        &entity_id,
        expected_sha,
        content_version,
        &cur_sha,
        &snapshot_json,
        actor,
        "approve",
        "bot",
    )
    .await?;

    // Atomic compare-and-set claim so double-click Approve executes at most once
    let claimed = conn
        .execute(
            "UPDATE agent_tasks SET status = 'running', is_read = 1, updated_at = unixepoch() \
             WHERE id = ?1 AND profile_id = ?2 AND task_type = 'bot_approval' AND status = 'awaiting_approval'",
            crate::turso_params![approval_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if claimed == 0 {
        return Err("Bot approval already resolved or in progress".into());
    }

    let _ = crate::commands::agents::approval_audit::record_approval_event(
        conn,
        profile_id,
        approval_type,
        Some(approval_id),
        entity_table,
        &entity_id,
        "approved",
        actor,
        content_version,
        &cur_sha,
        &snapshot_json,
        reason.as_deref(),
        "bot",
    )
    .await;

    let ctx = crate::commands::agents::tools::ToolCtx {
        user_db: conn,
        profile_id: profile_id.to_string(),
        agent_user_id: bot_id.to_string(),
        agent_name: bot_name.clone(),
        media_attachment_id: None,
        media_attachment_url: None,
    };

    match crate::commands::agents::tools::execute(&tool_name, tool_args, &ctx).await {
        Ok(val) => {
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                approval_type,
                Some(approval_id),
                entity_table,
                &entity_id,
                "executed",
                actor,
                content_version,
                &cur_sha,
                &snapshot_json,
                Some(&format!("Executed bot tool '{tool_name}'")),
                "bot",
            )
            .await;

            let _ = conn
                .execute(
                    "UPDATE agent_tasks SET status = 'completed', output = ?1, is_read = 1, completed_at = unixepoch(), updated_at = unixepoch() \
                     WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![val.to_string(), approval_id.to_string(), profile_id.to_string()],
                )
                .await;

            // Close parent bot_delegation task if no other awaiting_approval children remain
            let _ = conn
                .execute(
                    "UPDATE agent_tasks \
                     SET status = 'completed', completed_at = COALESCE(completed_at, unixepoch()), updated_at = unixepoch() \
                     WHERE id = (SELECT parent_task_id FROM agent_tasks WHERE id = ?1 AND profile_id = ?2) \
                       AND profile_id = ?2 AND task_type = 'bot_delegation' AND status = 'awaiting_approval' \
                       AND NOT EXISTS ( \
                         SELECT 1 FROM agent_tasks c \
                         WHERE c.parent_task_id = agent_tasks.id AND c.profile_id = ?2 AND c.status = 'awaiting_approval' \
                       )",
                    crate::turso_params![approval_id.to_string(), profile_id.to_string()],
                )
                .await;

            let summary_hint = val
                .get("message")
                .or_else(|| val.get("status"))
                .and_then(serde_json::Value::as_str)
                .map(|s| format!(" — {s}"))
                .unwrap_or_default();
            let msg_text = format!("Approved: `{tool_name}` completed{summary_hint}.");

            if let Some(ref osid) = origin_session_id {
                post_bot_approval_followup(
                    conn,
                    profile_id,
                    osid,
                    bot_id,
                    &bot_name,
                    approval_id,
                    "approved",
                    &msg_text,
                    Some(content_version),
                    Some(&short_sha),
                    Some(&actor_label),
                )
                .await;
            }
            if let Some(ref bsid) = bot_session_id {
                if origin_session_id.as_deref() != Some(bsid.as_str()) {
                    post_bot_approval_followup(
                        conn,
                        profile_id,
                        bsid,
                        bot_id,
                        &bot_name,
                        approval_id,
                        "approved",
                        &msg_text,
                        Some(content_version),
                        Some(&short_sha),
                        Some(&actor_label),
                    )
                    .await;
                }
            }

            Ok(serde_json::json!({
                "status": "approved",
                "approval_id": approval_id,
                "content_version": content_version,
                "short_sha256": short_sha,
                "approved_by": actor_label,
                "result": val
            }))
        }
        Err(e) => {
            let _ = conn
                .execute(
                    "UPDATE agent_tasks SET status = 'failed', error = ?1, is_read = 1, completed_at = unixepoch(), updated_at = unixepoch() \
                     WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![e.clone(), approval_id.to_string(), profile_id.to_string()],
                )
                .await;

            let msg_text = format!("Approval failed for `{tool_name}`: {e}");
            if let Some(ref osid) = origin_session_id {
                post_bot_approval_followup(
                    conn,
                    profile_id,
                    osid,
                    bot_id,
                    &bot_name,
                    approval_id,
                    "failed",
                    &msg_text,
                    Some(content_version),
                    Some(&short_sha),
                    Some(&actor_label),
                )
                .await;
            }
            Err(e)
        }
    }
}

async fn reject_single_non_crm_approval(
    state: &Arc<AppState>,
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    approval_id: &str,
    reason: &str,
) -> Result<(), String> {
    if crate::commands::agents::tools::artifacts::resolve_artifact_approval_internal(
        conn,
        profile_id,
        approval_id,
        false,
        Some(reason.to_string()),
    )
    .await
    .is_ok()
    {
        return Ok(());
    }

    if crate::commands::inbox::agent::resolve_inbox_approval_internal(
        conn,
        profile_id,
        approval_id,
        false,
        Some(reason.to_string()),
    )
    .await
    .is_ok()
    {
        return Ok(());
    }

    if crate::commands::social::agent::resolve_social_approval_internal(
        conn,
        profile_id,
        approval_id,
        false,
        Some(reason.to_string()),
    )
    .await
    .is_ok()
    {
        return Ok(());
    }

    if let Ok(mut wf_rows) = conn
        .query(
            "SELECT workflow_instance_id, task_type FROM agent_tasks \
             WHERE id = ?1 AND profile_id = ?2 AND status = 'awaiting_approval' LIMIT 1",
            crate::turso_params![approval_id.to_string(), profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(r)) = wf_rows.next().await {
            let wf_id: Option<String> = r.get(0).unwrap_or(None);
            let task_type: Option<String> = r.get(1).unwrap_or(None);
            if matches!(task_type.as_deref(), Some("bot_approval") | Some("worker_mcp_approval")) {
                conn.execute(
                    "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, completed_at = unixepoch(), updated_at = unixepoch() \
                     WHERE id = ?2 AND profile_id = ?3 AND status = 'awaiting_approval'",
                    crate::turso_params![reason.to_string(), approval_id.to_string(), profile_id.to_string()],
                )
                .await
                .map_err(|e| e.to_string())?;
                return Ok(());
            }
            if matches!(task_type.as_deref(), Some("automation") | Some("automation_approval")) {
                if crate::commands::agents::local_runner::resolve_local_flow_approval(
                    conn,
                    profile_id,
                    approval_id,
                    false,
                    Some(reason.to_string()),
                )
                .await?
                .is_some()
                {
                    return Ok(());
                }
                if let Some(instance_id) = wf_id.filter(|s| !s.trim().is_empty()) {
                    if crate::commands::agents::automations::notify_worker_approval(
                        state,
                        profile_id,
                        &instance_id,
                        false,
                        Some(reason.to_string()),
                    )
                    .await?
                    .is_some()
                    {
                        return Ok(());
                    }
                }
            }
        }
    }

    conn.execute(
        "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, completed_at = unixepoch(), updated_at = unixepoch() \
         WHERE id = ?2 AND profile_id = ?3 AND status = 'awaiting_approval'",
        crate::turso_params![reason.to_string(), approval_id.to_string(), profile_id.to_string()],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn reject_all_agent_approvals(
    reason: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let err_msg = reason.unwrap_or_else(|| "Rejected by human (Reject all)".into());

    let mut rejected_count = crate::commands::crm_agent::reject_all_crm_approvals_internal(
        &conn,
        &profile_id,
        &err_msg,
    )
    .await?;

    let mut remaining_ids = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id FROM agent_tasks WHERE profile_id = ?1 AND status = 'awaiting_approval' ORDER BY created_at DESC LIMIT 200",
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            if let Ok(id) = r.get::<String>(0) {
                if !id.is_empty() {
                    remaining_ids.push(id);
                }
            }
        }
    }

    for id in remaining_ids {
        if reject_single_non_crm_approval(state.inner(), &conn, &profile_id, &id, &err_msg)
            .await
            .is_ok()
        {
            rejected_count += 1;
        }
    }

    Ok(serde_json::json!({
        "status": "rejected",
        "rejected_count": rejected_count,
    }))
}

const AGENT_TASKS_RETENTION_SECS: i64 = 120 * 86_400;
const AGENT_TASKS_PRUNE_INTERVAL_SECS: i64 = 86_400;
static AGENT_TASKS_LAST_PRUNED_AT: std::sync::OnceLock<std::sync::Mutex<std::collections::HashMap<String, i64>>> =
    std::sync::OnceLock::new();

/// Deletes terminal `agent_tasks` rows older than 120 days in a single SQL `DELETE` statement,
/// plus stale ephemeral daily/weekly/scan marker keys in `crm_config`.
/// Pending/active rows (`awaiting_approval`, `pending`, `running`, `delayed`) are never pruned.
pub(crate) async fn prune_expired_agent_tasks(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    now: i64,
) -> u64 {
    let cutoff = now - AGENT_TASKS_RETENTION_SECS;
    let deleted = conn
        .execute(
            "DELETE FROM agent_tasks \
             WHERE profile_id = ?1 \
               AND status IN ('completed', 'approved', 'rejected', 'failed') \
               AND COALESCE(completed_at, updated_at, created_at) < ?2",
            crate::turso_params![profile_id.to_string(), cutoff],
        )
        .await
        .unwrap_or(0);

    let cut_7d = now - 7 * 86_400;
    let cut_30d = now - 30 * 86_400;
    let cut_90d = now - 90 * 86_400;
    let _ = conn
        .execute(
            "DELETE FROM crm_config \
             WHERE profile_id = ?1 AND updated_at > 0 AND ( \
               (config_key LIKE 'crm.drafted_task.%' AND updated_at < ?2) \
               OR (config_key LIKE 'crm.chased_inv.%' AND updated_at < ?3) \
               OR (config_key LIKE 'inbox.llm_usage:%' AND updated_at < ?3) \
               OR (config_key LIKE 'inbox.xdom_scanned:%' AND updated_at < ?4) \
             )",
            crate::turso_params![profile_id.to_string(), cut_7d, cut_30d, cut_90d],
        )
        .await;

    deleted
}

/// Runs the single-call 120-day batch cleanup at most once every 24h per profile (in-memory guard).
pub(crate) async fn prune_expired_agent_tasks_if_due(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) {
    let now = chrono::Utc::now().timestamp();
    let map = AGENT_TASKS_LAST_PRUNED_AT.get_or_init(|| std::sync::Mutex::new(std::collections::HashMap::new()));
    let should_run = match map.lock() {
        Ok(mut guard) => {
            let last = guard.get(profile_id).copied().unwrap_or(0);
            if now - last >= AGENT_TASKS_PRUNE_INTERVAL_SECS {
                guard.insert(profile_id.to_string(), now);
                true
            } else {
                false
            }
        }
        Err(_) => false,
    };
    if should_run {
        let _ = prune_expired_agent_tasks(conn, profile_id, now).await;
    }
}

#[cfg(test)]
mod tests {
    use super::{prune_expired_agent_tasks, AGENT_TASKS_RETENTION_SECS};
    use crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server;
    use crate::db::schema::agents::AGENT_TASKS_CREATE_SQL;
    use crate::db::turso::TursoConn;

    #[tokio::test]
    async fn test_prune_expired_agent_tasks_deletes_terminal_older_than_120d_in_one_call() {
        let srv = start_sqlite_pipeline_server();
        let conn = TursoConn::new(&format!("http://127.0.0.1:{}", srv.port), "test");
        conn.execute(AGENT_TASKS_CREATE_SQL, crate::turso_params![]).await.unwrap();
        conn.execute(
            "CREATE TABLE IF NOT EXISTS crm_config (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, config_key TEXT NOT NULL, config_val TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL DEFAULT 0)",
            crate::turso_params![],
        )
        .await
        .unwrap();

        let now = 1_800_000_000i64;
        let old_121d = now - AGENT_TASKS_RETENTION_SECS - 86_400;
        let fresh_119d = now - AGENT_TASKS_RETENTION_SECS + 86_400;
        let pid = "prof_prune";

        let cfg_seed = [
            ("cfg_old_draft", "crm.drafted_task.t1.100", now - 8 * 86_400),
            ("cfg_fresh_draft", "crm.drafted_task.t2.200", now - 2 * 86_400),
            ("cfg_old_chase", "crm.chased_inv.i1.10", now - 31 * 86_400),
            ("cfg_old_llm", "inbox.llm_usage:2026-01-01", now - 31 * 86_400),
            ("cfg_old_xdom", "inbox.xdom_scanned:th1", now - 91 * 86_400),
            ("cfg_keep_wm", "crm.capture_watermark", now - 91 * 86_400),
        ];
        for (id, key, ts) in cfg_seed {
            conn.execute(
                "INSERT INTO crm_config (id, profile_id, config_key, config_val, updated_at) VALUES (?1, ?2, ?3, '1', ?4)",
                crate::turso_params![id.to_string(), pid.to_string(), key.to_string(), ts],
            )
            .await
            .unwrap();
        }

        let seed = [
            ("t_comp_old", pid, "completed", old_121d),
            ("t_appr_old", pid, "approved", old_121d),
            ("t_rej_old", pid, "rejected", old_121d),
            ("t_fail_old", pid, "failed", old_121d),
            ("t_comp_fresh", pid, "completed", fresh_119d),
            ("t_wait_old", pid, "awaiting_approval", old_121d),
            ("t_run_old", pid, "running", old_121d),
            ("t_other_prof", "other_prof", "completed", old_121d),
        ];

        for (id, p, status, ts) in seed {
            conn.execute(
                "INSERT INTO agent_tasks (id, agent_id, profile_id, title, status, completed_at, created_at, updated_at) \
                 VALUES (?1, 'crm', ?2, ?1, ?3, ?4, ?4, ?4)",
                crate::turso_params![id.to_string(), p.to_string(), status.to_string(), ts],
            )
            .await
            .unwrap();
        }

        let deleted = prune_expired_agent_tasks(&conn, pid, now).await;
        assert_eq!(deleted, 4);

        let mut rows = conn
            .query("SELECT id FROM agent_tasks ORDER BY id ASC", crate::turso_params![])
            .await
            .unwrap();
        let mut remaining = Vec::new();
        while let Ok(Some(r)) = rows.next().await {
            remaining.push(r.get::<String>(0).unwrap());
        }
        assert_eq!(
            remaining,
            vec!["t_comp_fresh", "t_other_prof", "t_run_old", "t_wait_old"]
        );

        let mut cfg_rows = conn
            .query("SELECT config_key FROM crm_config ORDER BY config_key ASC", crate::turso_params![])
            .await
            .unwrap();
        let mut cfg_remaining = Vec::new();
        while let Ok(Some(r)) = cfg_rows.next().await {
            cfg_remaining.push(r.get::<String>(0).unwrap());
        }
        assert_eq!(
            cfg_remaining,
            vec!["crm.capture_watermark", "crm.drafted_task.t2.200"]
        );
    }

    #[tokio::test]
    async fn test_worker_mcp_approval_executes_once_and_reject_does_nothing() {
        use super::resolve_worker_mcp_approval_internal;
        let srv = crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server();
        let conn = crate::db::turso::TursoConn::new(&format!("http://127.0.0.1:{}", srv.port), "tok");
        conn.execute(crate::db::schema::agents::AGENT_TASKS_CREATE_SQL, crate::turso_params![])
            .await
            .unwrap();
        for stmt in crate::db::provision::SCHEMA_SQL {
            let s = stmt.trim();
            if s.starts_with("CREATE TABLE") || s.starts_with("CREATE INDEX") || s.starts_with("CREATE UNIQUE") {
                conn.execute(s, crate::turso_params![]).await.unwrap();
            }
        }
        for stmt in crate::db::schema::content::SCHEMA_SQL {
            let s = stmt.trim();
            if s.starts_with("CREATE TABLE") || s.starts_with("CREATE INDEX") || s.starts_with("CREATE UNIQUE") {
                let _ = conn.execute(s, crate::turso_params![]).await;
            }
        }
        let pid = "prof_wmcp";
        conn.execute(
            "INSERT INTO cms (id, profile_id, title, slug, category_id) VALUES ('cms_b', ?1, 'Blog', 'blog', 'cat_35')",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO collections (id, profile_id, category_id, title, slug) VALUES ('col_1', ?1, 'cat_35', 'Guide', 'guide')",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO content (id, profile_id, user_id, cms_id, category_id, collection_id, title, slug, content, published, archived) VALUES ('post_keep', ?1, 'u_owner', 'cms_b', 'cat_35', 'col_1', 'Keep Me', 'keep-me', '<p>hi</p>', 0, 0), ('post_del', ?1, 'u_owner', 'cms_b', 'cat_35', 'col_1', 'Delete Me', 'delete-me', '<p>bye</p>', 0, 0)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();

        // 1. Reject content_delete -> post_keep stays untouched & task marked rejected
        let reject_input = serde_json::json!({
            "tool": "content_delete",
            "args": { "content_id_or_slug": "post_keep", "content_type": "blog" }
        })
        .to_string();
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type) VALUES ('apr_rej', 'worker_mcp', ?1, 'Approve delete', ?2, 'awaiting_approval', 'worker_mcp_approval')",
            crate::turso_params![pid, reject_input.clone()],
        )
        .await
        .unwrap();
        let rej = resolve_worker_mcp_approval_internal(&conn, pid, "apr_rej", &reject_input, false, Some("No".into()))
            .await
            .unwrap();
        assert_eq!(rej["status"], "rejected");
        let mut r = conn
            .query("SELECT id FROM content WHERE id = 'post_keep' AND archived = 0", crate::turso_params![])
            .await
            .unwrap();
        assert!(r.next().await.unwrap().is_some(), "rejected delete must leave row untouched");

        // 2. Approve publishing content_update -> published becomes 1, second approve fails
        let pub_args = serde_json::json!({ "content_id_or_slug": "post_keep", "content_type": "blog", "published": true });
        let (_, _, _, pub_ver, _, pub_sha) = crate::commands::agents::approval_audit::build_worker_mcp_target_snapshot(&conn, pid, "content_update", &pub_args).await.unwrap();
        let pub_input = serde_json::json!({
            "tool": "content_update",
            "args": pub_args,
            "content_version": pub_ver,
            "request_sha256": pub_sha
        })
        .to_string();
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type) VALUES ('apr_pub', 'worker_mcp', ?1, 'Approve publish', ?2, 'awaiting_approval', 'worker_mcp_approval')",
            crate::turso_params![pid, pub_input.clone()],
        )
        .await
        .unwrap();
        let pub_res = resolve_worker_mcp_approval_internal(&conn, pid, "apr_pub", &pub_input, true, None)
            .await
            .unwrap();
        assert_eq!(pub_res["status"], "completed");
        let mut pr = conn
            .query("SELECT published FROM content WHERE id = 'post_keep'", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(pr.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 1);
        assert!(
            resolve_worker_mcp_approval_internal(&conn, pid, "apr_pub", &pub_input, true, None)
                .await
                .is_err(),
            "double-approve must be rejected"
        );

        // 3. Approve content_delete -> deletes post_del once, second approve fails
        let del_args = serde_json::json!({ "content_id_or_slug": "post_del", "content_type": "blog" });
        let (_, _, _, del_ver, _, del_sha) = crate::commands::agents::approval_audit::build_worker_mcp_target_snapshot(&conn, pid, "content_delete", &del_args).await.unwrap();
        let del_input = serde_json::json!({
            "tool": "content_delete",
            "args": del_args,
            "content_version": del_ver,
            "request_sha256": del_sha
        })
        .to_string();
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type) VALUES ('apr_del', 'worker_mcp', ?1, 'Approve delete', ?2, 'awaiting_approval', 'worker_mcp_approval')",
            crate::turso_params![pid, del_input.clone()],
        )
        .await
        .unwrap();
        let del_res = resolve_worker_mcp_approval_internal(&conn, pid, "apr_del", &del_input, true, None)
            .await
            .unwrap();
        assert_eq!(del_res["status"], "completed");
        let mut dr = conn
            .query("SELECT COUNT(*) FROM content WHERE id = 'post_del' AND archived = 0", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(dr.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 0);
        assert!(
            resolve_worker_mcp_approval_internal(&conn, pid, "apr_del", &del_input, true, None)
                .await
                .is_err()
        );

        // 4. Approve collection_delete -> soft-archives col_1 once
        let col_args = serde_json::json!({ "collection_id_or_slug": "col_1", "content_type": "blog", "force": true });
        let (_, _, _, col_ver, _, col_sha) = crate::commands::agents::approval_audit::build_worker_mcp_target_snapshot(&conn, pid, "collection_delete", &col_args).await.unwrap();
        let col_input = serde_json::json!({
            "tool": "collection_delete",
            "args": col_args,
            "content_version": col_ver,
            "request_sha256": col_sha
        })
        .to_string();
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type) VALUES ('apr_col', 'worker_mcp', ?1, 'Approve col delete', ?2, 'awaiting_approval', 'worker_mcp_approval')",
            crate::turso_params![pid, col_input.clone()],
        )
        .await
        .unwrap();
        let col_res = resolve_worker_mcp_approval_internal(&conn, pid, "apr_col", &col_input, true, None)
            .await
            .unwrap();
        assert_eq!(col_res["status"], "completed");
        let mut cr = conn
            .query("SELECT COUNT(*) FROM collections WHERE id = 'col_1' AND COALESCE(archived, 0) = 0", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(cr.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 0);

        // 5. page_publish: reject leaves page unpublished; approve publishes once; double-approve fails
        for stmt in crate::db::schema::pages::SCHEMA_SQL {
            let s = stmt.trim();
            if s.starts_with("CREATE TABLE") || s.starts_with("CREATE INDEX") || s.starts_with("CREATE UNIQUE") {
                let _ = conn.execute(s, crate::turso_params![]).await;
            }
        }
        conn.execute(
            "INSERT INTO pages (id, profile_id, user_id, slug, title, published, archived) VALUES ('pg_1', ?1, 'u_owner', 'launch', 'Launch', 0, 0)",
            crate::turso_params![pid],
        )
        .await
        .unwrap();
        let pg_args = serde_json::json!({ "page_id_or_slug": "pg_1", "published": true });
        let (_, _, _, pg_ver, _, pg_sha) = crate::commands::agents::approval_audit::build_worker_mcp_target_snapshot(&conn, pid, "page_publish", &pg_args).await.unwrap();
        let pg_input = serde_json::json!({
            "tool": "page_publish",
            "args": pg_args,
            "content_version": pg_ver,
            "request_sha256": pg_sha
        })
        .to_string();
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type) VALUES ('apr_pg_rej', 'worker_mcp', ?1, 'Approve page publish', ?2, 'awaiting_approval', 'worker_mcp_approval')",
            crate::turso_params![pid, pg_input.clone()],
        )
        .await
        .unwrap();
        let pg_rej = resolve_worker_mcp_approval_internal(&conn, pid, "apr_pg_rej", &pg_input, false, Some("Not ready".into()))
            .await
            .unwrap();
        assert_eq!(pg_rej["status"], "rejected");
        let mut pgr = conn
            .query("SELECT published FROM pages WHERE id = 'pg_1'", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(pgr.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 0);

        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, input, status, task_type) VALUES ('apr_pg_ok', 'worker_mcp', ?1, 'Approve page publish', ?2, 'awaiting_approval', 'worker_mcp_approval')",
            crate::turso_params![pid, pg_input.clone()],
        )
        .await
        .unwrap();
        let pg_ok = resolve_worker_mcp_approval_internal(&conn, pid, "apr_pg_ok", &pg_input, true, None)
            .await
            .unwrap();
        assert_eq!(pg_ok["status"], "completed");
        let mut pgr2 = conn
            .query("SELECT published FROM pages WHERE id = 'pg_1'", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(pgr2.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 1);
        assert!(
            resolve_worker_mcp_approval_internal(&conn, pid, "apr_pg_ok", &pg_input, true, None)
                .await
                .is_err(),
            "double-approve on page_publish must be rejected"
        );
    }
}

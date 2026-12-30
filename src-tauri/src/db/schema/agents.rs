// src-tauri/src/db/schema/agents.rs
use super::Migration;

// ─────────────────────────────────────────────────────────────────────────────
// Autonomous Agent & Chat Schema — UserDB tables
// ─────────────────────────────────────────────────────────────────────────────

pub const AGENTS_CREATE_SQL: &str = r#"CREATE TABLE IF NOT EXISTS agents (
    id              TEXT PRIMARY KEY,
    profile_id      TEXT NOT NULL,
    name            TEXT NOT NULL,
    description     TEXT,
    role            TEXT,
    domain          TEXT NOT NULL DEFAULT 'all',
    mode            TEXT NOT NULL DEFAULT 'chat',
    provider        TEXT NOT NULL DEFAULT 'openrouter',
    model           TEXT NOT NULL DEFAULT 'gpt-4o',
    system_prompt   TEXT,
    user_prompt     TEXT,
    temperature     REAL NOT NULL DEFAULT 0.7,
    allowed_tools   TEXT NOT NULL DEFAULT '[]',
    approval_mode   TEXT NOT NULL DEFAULT 'ask',
    max_steps       INTEGER NOT NULL DEFAULT 10,
    handoff_targets TEXT NOT NULL DEFAULT '[]',
    flow_steps      TEXT,
    trigger_type    TEXT NOT NULL DEFAULT 'manual',
    schedule_cron   TEXT,
    schedule_tz     TEXT NOT NULL DEFAULT 'UTC',
    trigger_config  TEXT NOT NULL DEFAULT '{}',
    workflow_name   TEXT,
    is_active       INTEGER NOT NULL DEFAULT 1,
    is_published    INTEGER NOT NULL DEFAULT 0,
    is_archived     INTEGER NOT NULL DEFAULT 0,
    is_bot          INTEGER NOT NULL DEFAULT 0,
    memory          TEXT,
    cms_id          TEXT,
    cms_slug        TEXT,
    image_url       TEXT,
    slug            TEXT,
    total_runs      INTEGER NOT NULL DEFAULT 0,
    total_tokens    INTEGER NOT NULL DEFAULT 0,
    total_cost      REAL NOT NULL DEFAULT 0.0,
    last_run_at     INTEGER,
    next_run_at     INTEGER,
    created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#;

pub const AGENTS_IDX_PROFILE_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_agents_profile ON agents (profile_id, is_archived, name)";

pub const AGENTS_IDX_SCHEDULE_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_agents_schedule ON agents (is_active, is_archived, trigger_type, next_run_at)";

pub const AGENT_TASKS_CREATE_SQL: &str = r#"CREATE TABLE IF NOT EXISTS agent_tasks (
    id                   TEXT PRIMARY KEY,
    agent_id             TEXT NOT NULL,
    profile_id           TEXT NOT NULL,
    parent_task_id       TEXT,
    workflow_instance_id TEXT,
    wait_event_type      TEXT,
    title                TEXT NOT NULL,
    input                TEXT,
    output               TEXT,
    status               TEXT NOT NULL DEFAULT 'pending',
    task_type            TEXT,
    source_id            TEXT,
    idempotency_key      TEXT,
    provider_used        TEXT,
    model_used           TEXT,
    tokens_in            INTEGER,
    tokens_out           INTEGER,
    cost                 REAL NOT NULL DEFAULT 0.0,
    is_read              INTEGER NOT NULL DEFAULT 0,
    error                TEXT,
    started_at           INTEGER,
    completed_at         INTEGER,
    next_run_at          INTEGER,
    created_at           INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at           INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#;

pub const AGENT_TASKS_IDX_PROFILE_STATUS_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_agent_tasks_profile_status ON agent_tasks (profile_id, status, created_at DESC)";
pub const AGENT_TASKS_IDX_AGENT_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_agent_tasks_agent ON agent_tasks (profile_id, agent_id, status)";
pub const AGENT_TASKS_IDX_UNREAD_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_agent_tasks_unread ON agent_tasks (profile_id, is_read, status, created_at DESC)";
pub const AGENT_TASKS_IDX_WF_INSTANCE_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_agent_tasks_wf_instance ON agent_tasks (workflow_instance_id)";
pub const AGENT_TASKS_IDX_PARENT_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_agent_tasks_parent ON agent_tasks (parent_task_id)";
pub const AGENT_TASKS_IDX_IDEM_SQL: &str =
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_tasks_idem ON agent_tasks (idempotency_key) WHERE idempotency_key IS NOT NULL";

pub const APPROVAL_HISTORY_CREATE_SQL: &str = r#"CREATE TABLE IF NOT EXISTS approval_history (
    id              TEXT PRIMARY KEY,
    profile_id      TEXT NOT NULL,
    approval_type   TEXT NOT NULL,
    source_task_id  TEXT,
    entity_table    TEXT NOT NULL,
    entity_id       TEXT NOT NULL,
    decision        TEXT NOT NULL CHECK (decision IN ('requested', 'approved', 'rejected', 'invalidated', 'executed', 'blocked_mismatch')),
    actor_user_id   TEXT,
    actor_name      TEXT,
    actor_email     TEXT,
    decided_at      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    content_version INTEGER NOT NULL DEFAULT 1,
    content_sha256  TEXT NOT NULL,
    snapshot_json   TEXT NOT NULL,
    reason          TEXT,
    source_channel  TEXT NOT NULL DEFAULT 'desktop',
    created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#;

pub const APPROVAL_HISTORY_IDX_PROFILE_TIME_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_approval_history_profile_time ON approval_history (profile_id, decided_at DESC)";
pub const APPROVAL_HISTORY_IDX_ENTITY_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_approval_history_entity ON approval_history (profile_id, entity_table, entity_id, content_version DESC)";
pub const APPROVAL_HISTORY_IDX_TASK_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_approval_history_task ON approval_history (profile_id, source_task_id)";
pub const APPROVAL_HISTORY_IDX_TYPE_TIME_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_approval_history_type_time ON approval_history (profile_id, approval_type, decided_at DESC)";

pub const AGENT_CHAT_SESSIONS_IDX_GROUP_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_agent_chat_sessions_group ON agent_chat_sessions (profile_id, group_id, updated_at DESC)";

pub const BOT_GROUPS_CREATE_SQL: &str = r#"CREATE TABLE IF NOT EXISTS bot_groups (
    id              TEXT PRIMARY KEY,
    profile_id      TEXT NOT NULL,
    name            TEXT NOT NULL,
    slug            TEXT NOT NULL,
    description     TEXT,
    member_ids      TEXT NOT NULL DEFAULT '[]',
    lead_agent_id   TEXT,
    routing_mode    TEXT NOT NULL DEFAULT 'mentions_or_lead',
    max_auto_turns  INTEGER NOT NULL DEFAULT 6,
    is_archived     INTEGER NOT NULL DEFAULT 0,
    created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#;

pub const BOT_GROUPS_IDX_PROFILE_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_bot_groups_profile ON bot_groups (profile_id, is_archived, updated_at DESC)";

pub const SCHEMA_SQL: &[&str] = &[
    // ── agent_analytics (1 row per profile - AI Agent & Autonomous System usage) ──
    r#"CREATE TABLE IF NOT EXISTS agent_analytics (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT NOT NULL UNIQUE,
    
    total_sessions INTEGER NOT NULL DEFAULT 0,
    total_messages INTEGER NOT NULL DEFAULT 0,
    total_user_messages INTEGER NOT NULL DEFAULT 0,
    total_assistant_messages INTEGER NOT NULL DEFAULT 0,
    total_tool_calls INTEGER NOT NULL DEFAULT 0,
    
    total_prompt_tokens INTEGER NOT NULL DEFAULT 0,
    total_completion_tokens INTEGER NOT NULL DEFAULT 0,
    total_reasoning_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens INTEGER NOT NULL DEFAULT 0,
    total_cost REAL NOT NULL DEFAULT 0.0,
    
    sessions_7d TEXT NOT NULL DEFAULT '[]',
    sessions_30d TEXT NOT NULL DEFAULT '[]',
    sessions_12m TEXT NOT NULL DEFAULT '[]',
    sessions_lifetime TEXT NOT NULL DEFAULT '{}',
    
    cost_7d TEXT NOT NULL DEFAULT '[]',
    cost_30d TEXT NOT NULL DEFAULT '[]',
    cost_12m TEXT NOT NULL DEFAULT '[]',
    cost_lifetime TEXT NOT NULL DEFAULT '{}',
    
    tokens_7d TEXT NOT NULL DEFAULT '[]',
    tokens_30d TEXT NOT NULL DEFAULT '[]',
    tokens_12m TEXT NOT NULL DEFAULT '[]',
    tokens_lifetime TEXT NOT NULL DEFAULT '{}',

    tool_calls_7d TEXT NOT NULL DEFAULT '[]',
    tool_calls_30d TEXT NOT NULL DEFAULT '[]',
    tool_calls_12m TEXT NOT NULL DEFAULT '[]',
    tool_calls_lifetime TEXT NOT NULL DEFAULT '{}',
    
    model_breakdown TEXT NOT NULL DEFAULT '{}',
    provider_breakdown TEXT NOT NULL DEFAULT '{}',
    tool_breakdown TEXT NOT NULL DEFAULT '{}',
    staff_breakdown TEXT NOT NULL DEFAULT '{}',
    
    last_aggregated_at INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_analytics_profile_id ON agent_analytics (profile_id)"#,
    // ── agent_chat_sessions ───────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS agent_chat_sessions (
    id                   TEXT PRIMARY KEY,
    profile_id           TEXT NOT NULL,
    user_id              TEXT,
    staff_id             TEXT,
    agent_id             TEXT,
    group_id             TEXT,
    title                TEXT,
    summary              TEXT,
    model                TEXT,
    provider             TEXT,
    mode                 TEXT NOT NULL DEFAULT 'hosted',
    domain               TEXT,
    cli_resume_ref       TEXT,
    total_tokens         INTEGER NOT NULL DEFAULT 0,
    prompt_tokens        INTEGER NOT NULL DEFAULT 0,
    completion_tokens    INTEGER NOT NULL DEFAULT 0,
    reasoning_tokens     INTEGER NOT NULL DEFAULT 0,
    prompt_cost          REAL NOT NULL DEFAULT 0.0,
    completion_cost      REAL NOT NULL DEFAULT 0.0,
    reasoning_cost       REAL NOT NULL DEFAULT 0.0,
    total_cost           REAL NOT NULL DEFAULT 0.0,
    message_count        INTEGER NOT NULL DEFAULT 0,
    tool_call_count      INTEGER NOT NULL DEFAULT 0,
    last_message_preview TEXT,
    is_pinned            INTEGER NOT NULL DEFAULT 0,
    is_saved             INTEGER NOT NULL DEFAULT 0,
    created_at           INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at           INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_chat_sessions_profile ON agent_chat_sessions (profile_id, updated_at DESC)"#,
    AGENT_CHAT_SESSIONS_IDX_GROUP_SQL,
    // ── agent_chat_messages ───────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS agent_chat_messages (
    id              TEXT PRIMARY KEY,
    session_id      TEXT NOT NULL,
    role            TEXT NOT NULL,
    content         TEXT NOT NULL,
    tool_calls_json TEXT,
    sender_agent_id TEXT,
    sender_name     TEXT,
    metadata_json   TEXT,
    created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_chat_messages_session ON agent_chat_messages (session_id, created_at ASC)"#,
    // ── bot_groups ────────────────────────────────────────────────────────────
    BOT_GROUPS_CREATE_SQL,
    BOT_GROUPS_IDX_PROFILE_SQL,
    // ── agent_commands ────────────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS agent_commands (
    id              TEXT PRIMARY KEY,
    profile_id      TEXT NOT NULL,
    name            TEXT NOT NULL,
    slash           TEXT NOT NULL,
    description     TEXT,
    prompt_template TEXT,
    domain_tags     TEXT NOT NULL DEFAULT '[]',
    cms_id          TEXT,
    cms_slug        TEXT,
    required_tools  TEXT NOT NULL DEFAULT '[]',
    is_builtin      INTEGER NOT NULL DEFAULT 0,
    created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_commands_profile ON agent_commands (profile_id, is_builtin, slash)"#,
    // ── brand_foundation ──────────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS brand_foundation (
    profile_id     TEXT PRIMARY KEY,
    about_me       TEXT,
    brand_voice    TEXT,
    working_style  TEXT,
    business_goals TEXT,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    // ── agents ────────────────────────────────────────────────────────────────
    // Agent & automation definitions shared between desktop UI and cloud (Cloudflare Workflows).
    AGENTS_CREATE_SQL,
    AGENTS_IDX_PROFILE_SQL,
    AGENTS_IDX_SCHEDULE_SQL,
    // ── agent_tasks ───────────────────────────────────────────────────────────
    // Stores scheduled/queued agent runs, Cloudflare Workflow instances, handoff chains,
    // and CRM/Inbox human-in-the-loop approval gates.
    // agent_id may reference an `agents.id` or a logical agent identifier such as 'crm'.
    // status: 'pending' | 'running' | 'completed' | 'failed' | 'awaiting_approval' | 'approved' | 'rejected'
    AGENT_TASKS_CREATE_SQL,
    AGENT_TASKS_IDX_PROFILE_STATUS_SQL,
    AGENT_TASKS_IDX_AGENT_SQL,
    AGENT_TASKS_IDX_UNREAD_SQL,
    AGENT_TASKS_IDX_WF_INSTANCE_SQL,
    AGENT_TASKS_IDX_PARENT_SQL,
    AGENT_TASKS_IDX_IDEM_SQL,
    // ── approval_history (append-only audit log, decoupled from 120d agent_tasks prune) ──
    APPROVAL_HISTORY_CREATE_SQL,
    APPROVAL_HISTORY_IDX_PROFILE_TIME_SQL,
    APPROVAL_HISTORY_IDX_ENTITY_SQL,
    APPROVAL_HISTORY_IDX_TASK_SQL,
    APPROVAL_HISTORY_IDX_TYPE_TIME_SQL,
];

pub const MIGRATIONS_SQL: &[Migration] = &[];

// src-tauri/src/db/schema/agents.rs
use super::Migration;

// ─────────────────────────────────────────────────────────────────────────────
// Agent Infrastructure Schema — UserDB tables
// Provisioned via provision.ts → provisionUserDatabase()
//
// Tables:
//   agents               — full agent config (Paperclip-inspired)
//   agent_skills         — live instruction skills, editable from dashboard
//   agent_memory         — rolling session log (dual-write: Turso + memory.md)
//   agent_notes          — user notepad: capture → agent processes later
//   agent_files          — files given to/by agents (like Claude Projects > Files)
//   agent_tasks          — user-assigned or agent-scheduled tasks
//   agent_reports        — append-only generated reports (safe, no loss)
//   agent_kb             — Karpathy wiki: LLM-maintained knowledge base
//   agent_conversations  — future agentic chat (schema only)
// ─────────────────────────────────────────────────────────────────────────────

pub const SCHEMA_SQL: &[&str] = &[
    r#"CREATE TABLE IF NOT EXISTS agents (
    id                     TEXT PRIMARY KEY,
    profile_id             TEXT NOT NULL,

    -- Identity
    agent_type             TEXT NOT NULL,
    display_name           TEXT NOT NULL,
    title                  TEXT,
    reports_to             TEXT,
    -- agent_type of manager. cmo/coo/cbo → 'ceo'
    avatar_emoji           TEXT NOT NULL DEFAULT '🤖',
    capabilities           TEXT,
    instructions           TEXT,
    -- Custom instructions / personality override

    -- Adapter
    adapter_type           TEXT NOT NULL DEFAULT 'claude-code-local',
    -- 'claude-code-local' | 'claude-api' | 'openai' | 'gemini'
    model                  TEXT NOT NULL DEFAULT 'claude-sonnet-4-6',
    thinking_effort        TEXT NOT NULL DEFAULT 'auto',
    -- 'auto' | 'low' | 'medium' | 'high'

    -- Run config
    max_turns_per_run      INTEGER NOT NULL DEFAULT 50,
    timeout_sec            INTEGER NOT NULL DEFAULT 0,
    interrupt_grace_sec    INTEGER NOT NULL DEFAULT 15,
    enable_chrome          INTEGER NOT NULL DEFAULT 0,
    skip_permissions       INTEGER NOT NULL DEFAULT 1,
    extra_args             TEXT,
    env_vars               TEXT NOT NULL DEFAULT '{}',

    -- Run policy
    heartbeat_enabled      INTEGER NOT NULL DEFAULT 0,
    heartbeat_interval_sec INTEGER NOT NULL DEFAULT 3600,

    -- Permissions
    can_create_agents      INTEGER NOT NULL DEFAULT 0,
    can_assign_tasks       INTEGER NOT NULL DEFAULT 0,
    auto_approve           INTEGER NOT NULL DEFAULT 0,

    -- State
    is_active              INTEGER NOT NULL DEFAULT 1,
    is_paused              INTEGER NOT NULL DEFAULT 0,
    paused_until           INTEGER,
    status                 TEXT NOT NULL DEFAULT 'idle',
    -- 'idle' | 'running' | 'paused' | 'error'

    -- Run tracking
    total_runs             INTEGER NOT NULL DEFAULT 0,
    last_run_at            INTEGER,
    last_run_status        TEXT,

    -- Hermes pattern: pending auto-detected skill suggestion
    pending_skill_suggestion TEXT,
    -- JSON: { slug, name, content, detected_from: [memory_id,...] }
    skill_suggestion_at    INTEGER,

    created_at             INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at             INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_agents_profile_type ON agents (profile_id, agent_type)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agents_profile ON agents (profile_id, is_active)"#,
    r#"CREATE TABLE IF NOT EXISTS agent_skills (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id      TEXT NOT NULL,
    name            TEXT NOT NULL,
    slug            TEXT NOT NULL,
    description     TEXT,
    tags            TEXT NOT NULL DEFAULT '[]',
    content         TEXT NOT NULL,
    source          TEXT NOT NULL DEFAULT 'manual',
    -- 'manual' | 'generated'
    agent_type      TEXT DEFAULT '*',
    -- '*' = global | specific agent_type = scoped to that agent
    is_active       INTEGER NOT NULL DEFAULT 1,
    approval_status TEXT NOT NULL DEFAULT 'pending',
    embedding       BLOB,
    version         INTEGER NOT NULL DEFAULT 1,
    updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
    UNIQUE(profile_id, slug)
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_skills_profile ON agent_skills (profile_id, is_active)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_skills_type ON agent_skills (profile_id, agent_type)"#,
    r#"CREATE TABLE IF NOT EXISTS skill_files (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    skill_id   INTEGER NOT NULL,
    path       TEXT NOT NULL,
    category   TEXT DEFAULT 'reference',
    content    TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(skill_id, path)
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_skill_files_skill_id ON skill_files(skill_id)"#,
    r#"CREATE TABLE IF NOT EXISTS agent_memory (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id   TEXT NOT NULL,
    session_date TEXT NOT NULL,
    agent        TEXT NOT NULL,
    action       TEXT NOT NULL,
    metadata     TEXT NOT NULL DEFAULT '{}',
    -- P0-1: agent retries use INSERT OR IGNORE on this key to prevent duplicate memory entries
    idempotency_key TEXT,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_memory_profile ON agent_memory (profile_id, id DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_memory_date ON agent_memory (profile_id, session_date DESC)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_memory_idem ON agent_memory (idempotency_key) WHERE idempotency_key IS NOT NULL"#,
    r#"CREATE TABLE IF NOT EXISTS agent_notes (
    id             TEXT PRIMARY KEY,
    profile_id     TEXT NOT NULL,
    content        TEXT NOT NULL,
    -- Free-form: idea, link, quote, question, thought — anything
    source         TEXT NOT NULL DEFAULT 'user',
    -- 'user' | 'agent'
    agent_response TEXT,
    -- Optional: agent's response or action taken (single field, not a thread)
    status         TEXT NOT NULL DEFAULT 'inbox',
    -- 'inbox' | 'processing' | 'done' | 'archived'
    tags           TEXT NOT NULL DEFAULT '[]',
    hidden         INTEGER NOT NULL DEFAULT 0,
    -- P0-1: agent retries use INSERT OR IGNORE on this key to prevent duplicate notes
    idempotency_key TEXT,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
    updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_notes_profile ON agent_notes (profile_id, status)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_notes_inbox ON agent_notes (profile_id, status, created_at DESC)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_notes_idem ON agent_notes (idempotency_key) WHERE idempotency_key IS NOT NULL"#,
    r#"CREATE TABLE IF NOT EXISTS agent_files (
    id           TEXT PRIMARY KEY,
    profile_id   TEXT NOT NULL,
    file_name    TEXT NOT NULL,
    file_path    TEXT NOT NULL,
    -- e.g. 'context/brand-guide.pdf' | 'data/q1-revenue.csv'
    mime_type    TEXT NOT NULL DEFAULT 'text/plain',
    size_bytes   INTEGER NOT NULL DEFAULT 0,
    content      TEXT,
    -- Inline for <100KB text files. NULL = use storage_url.
    storage_url  TEXT,
    agent_types  TEXT NOT NULL DEFAULT '[]',
    -- JSON string[]: ['ceo','blog-writer'] | ['*'] = all agents
    source       TEXT NOT NULL DEFAULT 'user',
    -- 'user' = uploaded | 'agent' = produced by agent
    hidden       INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
  )"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_files_path ON agent_files (profile_id, file_path)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_files_profile ON agent_files (profile_id, created_at DESC)"#,
    r#"CREATE TABLE IF NOT EXISTS agent_tasks (
    id              TEXT PRIMARY KEY,
    profile_id      TEXT NOT NULL,
    agent           TEXT NOT NULL,
    title           TEXT NOT NULL,
    description     TEXT,
    command         TEXT NOT NULL,
    -- Agent method: 'weeklyBriefing' | 'runPublishQueue' | 'hotLeads'
    params          TEXT NOT NULL DEFAULT '{}',
    source          TEXT NOT NULL DEFAULT 'user',
    -- 'user' | 'agent'
    schedule        TEXT,
    -- cron: '0 8 * * 1' = Monday 8am | NULL = on-demand
    timezone        TEXT NOT NULL DEFAULT 'UTC',
    run_once        INTEGER NOT NULL DEFAULT 0,
    -- 1 = delete/complete after first successful run
    status          TEXT NOT NULL DEFAULT 'pending',
    -- 'pending' | 'active' | 'running' | 'done' | 'paused' | 'failed' | 'cancelled'
    run_count       INTEGER NOT NULL DEFAULT 0,
    last_run_at     INTEGER,
    last_run_status TEXT,
    next_run_at     INTEGER,
    hidden          INTEGER NOT NULL DEFAULT 0,
    -- P0-1: agent retries use INSERT OR IGNORE on this key to prevent duplicate tasks
    idempotency_key TEXT,
    created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_tasks_profile ON agent_tasks (profile_id, status)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_tasks_due ON agent_tasks (status, next_run_at ASC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_tasks_agent ON agent_tasks (profile_id, agent, status)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_tasks_idem ON agent_tasks (idempotency_key) WHERE idempotency_key IS NOT NULL"#,
    r#"CREATE TABLE IF NOT EXISTS agent_reports (
    id           TEXT PRIMARY KEY,
    profile_id   TEXT NOT NULL,
    agent        TEXT NOT NULL,
    title        TEXT NOT NULL,
    type         TEXT NOT NULL DEFAULT 'general',
    -- 'briefing' | 'audit' | 'revenue' | 'seo' | 'crm' | 'analytics' | 'general'
    content      TEXT NOT NULL,
    -- Markdown: full report body
    html         TEXT,
    summary      TEXT,
    -- 2-3 sentences for dashboard list view (token-efficient)
    metadata     TEXT NOT NULL DEFAULT '{}',
    -- JSON: { score, period, counts, ... } — type-specific data
    hidden       INTEGER NOT NULL DEFAULT 0,
    -- P0-1: agent retries use INSERT OR IGNORE on this key to prevent duplicate reports
    idempotency_key TEXT,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_reports_profile ON agent_reports (profile_id, created_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_reports_type ON agent_reports (profile_id, type, created_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_reports_agent ON agent_reports (profile_id, agent)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_reports_idem ON agent_reports (idempotency_key) WHERE idempotency_key IS NOT NULL"#,
    r#"CREATE TABLE IF NOT EXISTS agent_kb (
    id              TEXT PRIMARY KEY,
    profile_id      TEXT NOT NULL,
    entry_type      TEXT NOT NULL DEFAULT 'concept',
    -- 'entity'    → person, product, company, tool
    -- 'concept'   → idea, strategy, pattern, framework
    -- 'source'    → processed note summary
    -- 'synthesis' → agent cross-reference or analysis
    -- 'index'     → auto-maintained index page
    title           TEXT NOT NULL,
    slug            TEXT NOT NULL,
    -- Unique key: 'convertkit' | 'email-deliverability' | 'icp-match'
    content         TEXT NOT NULL,
    -- Markdown: full wiki page
    summary         TEXT,
    -- 1-2 sentences — loaded by agent for index scans (token-efficient)
    related_ids     TEXT NOT NULL DEFAULT '[]',
    -- JSON string[]: other agent_kb.id values this links to
    source_note_ids TEXT NOT NULL DEFAULT '[]',
    -- JSON string[]: agent_notes.id values this was compiled from
    tags            TEXT NOT NULL DEFAULT '[]',
    stale           INTEGER NOT NULL DEFAULT 0,
    -- 1 = newer info contradicts this, agent should update
    version         INTEGER NOT NULL DEFAULT 1,
    hidden          INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
    updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
  )"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS idx_agent_kb_slug ON agent_kb (profile_id, slug)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_kb_profile ON agent_kb (profile_id, entry_type)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_kb_stale ON agent_kb (profile_id, stale)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_kb_updated ON agent_kb (profile_id, updated_at DESC)"#,
    r#"CREATE TABLE IF NOT EXISTS agent_conversations (
    id             TEXT PRIMARY KEY,
    profile_id     TEXT NOT NULL,
    title          TEXT,
    agent          TEXT,
    harness_type   TEXT,
    harness_status TEXT NOT NULL DEFAULT 'none',
    current_phase  INTEGER NOT NULL DEFAULT 0,
    messages       TEXT NOT NULL DEFAULT '[]',
    deep_mode      INTEGER NOT NULL DEFAULT 0,
    todos          TEXT NOT NULL DEFAULT '[]',
    workspace_ids  TEXT NOT NULL DEFAULT '[]',
    hidden         INTEGER NOT NULL DEFAULT 0,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_conversations_profile ON agent_conversations (profile_id, created_at DESC)"#,
    r#"CREATE TABLE IF NOT EXISTS agent_audit (
    id               TEXT PRIMARY KEY,
    ts               INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    agent_type       TEXT NOT NULL,
    table_name       TEXT NOT NULL,
    row_id           TEXT NOT NULL,
    action           TEXT NOT NULL,
    diff             TEXT,
    idempotency_key  TEXT
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_audit_ts ON agent_audit (ts DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_audit_table_row ON agent_audit (table_name, row_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_audit_agent ON agent_audit (agent_type, ts DESC)"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_agent_audit_no_update
   BEFORE UPDATE ON agent_audit
   BEGIN SELECT RAISE(ABORT, 'agent_audit is append-only'); END"#,
    r#"CREATE TRIGGER IF NOT EXISTS trg_agent_audit_no_delete
   BEFORE DELETE ON agent_audit
   BEGIN SELECT RAISE(ABORT, 'agent_audit is append-only'); END"#,
    r#"CREATE TABLE IF NOT EXISTS agent_chat_sessions (
    id         TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    title      TEXT,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_chat_sessions_profile ON agent_chat_sessions (profile_id, updated_at DESC)"#,
    r#"CREATE TABLE IF NOT EXISTS agent_chat_messages (
    id              TEXT PRIMARY KEY,
    session_id      TEXT NOT NULL,
    role            TEXT NOT NULL,
    content         TEXT NOT NULL,
    tool_calls_json TEXT,
    created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_agent_chat_messages_session ON agent_chat_messages (session_id, created_at ASC)"#,
    r#"CREATE TABLE IF NOT EXISTS brand_foundation (
    profile_id     TEXT PRIMARY KEY,
    about_me       TEXT,
    brand_voice    TEXT,
    working_style  TEXT,
    business_goals TEXT,
    created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )"#,
];

pub const MIGRATIONS_SQL: &[Migration] = &[];

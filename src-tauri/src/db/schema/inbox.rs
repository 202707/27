//! inbox.rs — Inbox & Email schema
//! Path: src-tauri/src/db/schema/inbox.rs
//!
//! What lives here: multi-mailbox management (Gmail, Outlook, Hosted, Alias),
//! email threads, messages, attachments, smart rules, and address allow/block/suppression lists.
//! All tables carry profile_id for UserDB tenant isolation, and user_id + staff_id
//! to track updated_by and replied_by across all conversations, drafts, and settings.
//!
//! Tables (6):
//!   inbox_mailboxes     — connected and hosted mail accounts (Gmail, Outlook, Hosted, Alias)
//!   inbox_threads       — email conversation threads with Reply Zero state & entity links
//!   inbox_messages      — inbound & outbound messages, drafts, and delivery status
//!   inbox_attachments   — metadata & storage references (R2 or provider)
//!   inbox_rules         — plain-English triage & action rules
//!   inbox_address_rules — address/domain allowlists, blocklists, and bounce/complaint suppressions

use super::Migration;

pub const INBOX_RULE_EXECUTIONS_CREATE_SQL: &str = r#"CREATE TABLE IF NOT EXISTS inbox_rule_executions (
  id           TEXT PRIMARY KEY,
  profile_id   TEXT NOT NULL,
  rule_id      TEXT NOT NULL,
  rule_name    TEXT,
  thread_id    TEXT NOT NULL,
  message_id   TEXT,
  subject      TEXT,
  from_addr    TEXT,
  matched      INTEGER NOT NULL DEFAULT 0 CHECK (matched IN (0, 1)),
  is_dry_run   INTEGER NOT NULL DEFAULT 0 CHECK (is_dry_run IN (0, 1)),
  reason       TEXT,
  actions_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(actions_json)),
  status       TEXT NOT NULL DEFAULT 'completed'
               CHECK (status IN ('completed', 'skipped', 'failed', 'fixed')),
  fix_note     TEXT,
  created_at   INTEGER NOT NULL
)"#;

pub const INBOX_RULE_EXECUTIONS_INDEX_SQL: &str = r#"CREATE INDEX IF NOT EXISTS idx_inbox_rule_exec_profile
  ON inbox_rule_executions (profile_id, created_at DESC)"#;

pub const INBOX_RULE_EXECUTIONS_THREAD_INDEX_SQL: &str = r#"CREATE INDEX IF NOT EXISTS idx_inbox_rule_exec_thread
  ON inbox_rule_executions (profile_id, thread_id, created_at DESC)"#;

pub const INBOX_RULE_EXECUTIONS_RULE_INDEX_SQL: &str = r#"CREATE INDEX IF NOT EXISTS idx_inbox_rule_exec_rule
  ON inbox_rule_executions (profile_id, rule_id, created_at DESC)"#;

pub const INBOX_RULES_CONDITIONS_MIGRATION_SQL: &str =
    "ALTER TABLE inbox_rules ADD COLUMN conditions_json TEXT NOT NULL DEFAULT '{}'";

pub const INBOX_RULES_LEARNED_MIGRATION_SQL: &str =
    "ALTER TABLE inbox_rules ADD COLUMN learned_patterns_json TEXT NOT NULL DEFAULT '{}'";

pub const INBOX_SCHEMA: &[&str] = &[
    // ── inbox_mailboxes ───────────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS inbox_mailboxes (
  id                    TEXT PRIMARY KEY,
  profile_id            TEXT NOT NULL,
  user_id               TEXT,
  staff_id              TEXT,
  updated_by            TEXT,
  kind                  TEXT NOT NULL
                        CHECK (kind IN ('gmail', 'outlook', 'hosted', 'alias')),
  purpose               TEXT NOT NULL DEFAULT 'general'
                        CHECK (purpose IN ('general', 'agent')),
  agent_access          TEXT NOT NULL DEFAULT 'draft'
                        CHECK (agent_access IN ('none', 'triage', 'draft', 'send_auto')),
  inbound_policy        TEXT NOT NULL DEFAULT 'open'
                        CHECK (inbound_policy IN ('open', 'allowlist')),
  outbound_policy       TEXT NOT NULL DEFAULT 'open'
                        CHECK (outbound_policy IN ('open', 'allowlist')),
  address               TEXT NOT NULL,
  display_name          TEXT,
  connection_id         TEXT,
  send_provider         TEXT NOT NULL DEFAULT 'provider'
                        CHECK (send_provider IN ('provider', 'ses', 'cf_email', 'smtp')),
  send_connection_id    TEXT,
  forward_to_mailbox_id TEXT REFERENCES inbox_mailboxes(id) ON DELETE RESTRICT,
  sync_cursor           TEXT,
  daily_send_cap        INTEGER NOT NULL DEFAULT 50,
  is_active             INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL,
  UNIQUE (profile_id, address),
  CHECK (kind = 'alias' OR forward_to_mailbox_id IS NULL),
  CHECK (kind <> 'alias' OR forward_to_mailbox_id IS NOT NULL),
  CHECK (kind IN ('gmail', 'outlook') OR send_provider <> 'provider'),
  CHECK (agent_access <> 'send_auto' OR (purpose = 'agent' AND outbound_policy = 'allowlist'))
)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_mailboxes_staff
  ON inbox_mailboxes (profile_id, staff_id)
  WHERE staff_id IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_mailboxes_user
  ON inbox_mailboxes (profile_id, user_id)
  WHERE user_id IS NOT NULL"#,

    // ── inbox_threads ─────────────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS inbox_threads (
  id                 TEXT PRIMARY KEY,
  profile_id         TEXT NOT NULL,
  mailbox_id         TEXT NOT NULL REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  user_id            TEXT,
  staff_id           TEXT,
  updated_by         TEXT,
  replied_by         TEXT,
  replied_at         INTEGER,
  thread_key         TEXT NOT NULL,
  subject            TEXT,
  last_message_at    INTEGER NOT NULL,
  message_count      INTEGER NOT NULL DEFAULT 0,
  is_unread          INTEGER NOT NULL DEFAULT 1 CHECK (is_unread IN (0, 1)),
  category           TEXT,
  state              TEXT NOT NULL DEFAULT 'none'
                     CHECK (state IN ('none', 'needs_reply', 'awaiting', 'done', 'snoozed')),
  snoozed_until      INTEGER,
  labels_json        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(labels_json)),
  linked_entity_type TEXT CHECK (linked_entity_type IN ('customer', 'vendor', 'contact')),
  linked_entity_id   TEXT,
  agent_summary      TEXT,
  created_at         INTEGER NOT NULL,
  updated_at         INTEGER NOT NULL,
  UNIQUE (mailbox_id, thread_key),
  CHECK ((linked_entity_type IS NULL) = (linked_entity_id IS NULL))
)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_threads_list
  ON inbox_threads (profile_id, mailbox_id, last_message_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_threads_state
  ON inbox_threads (profile_id, state, last_message_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_threads_staff
  ON inbox_threads (profile_id, staff_id)
  WHERE staff_id IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_threads_user
  ON inbox_threads (profile_id, user_id)
  WHERE user_id IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_threads_replied
  ON inbox_threads (profile_id, replied_by)
  WHERE replied_by IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_threads_entity
  ON inbox_threads (linked_entity_type, linked_entity_id)
  WHERE linked_entity_id IS NOT NULL"#,

    // ── inbox_messages ────────────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS inbox_messages (
  id                  TEXT PRIMARY KEY,
  profile_id          TEXT NOT NULL,
  thread_id           TEXT REFERENCES inbox_threads(id) ON DELETE CASCADE,
  mailbox_id          TEXT NOT NULL REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  source_mailbox_id   TEXT NOT NULL REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  user_id             TEXT,
  staff_id            TEXT,
  updated_by          TEXT,
  replied_by          TEXT,
  provider_message_id TEXT NOT NULL,
  message_id_header   TEXT,
  in_reply_to         TEXT,
  references_header   TEXT,
  direction           TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  author              TEXT NOT NULL DEFAULT 'external'
                      CHECK (author IN ('external', 'human', 'agent', 'rule')),
  from_addr           TEXT NOT NULL,
  from_name           TEXT,
  to_addrs            TEXT NOT NULL CHECK (json_valid(to_addrs)),
  cc_addrs            TEXT CHECK (cc_addrs IS NULL OR json_valid(cc_addrs)),
  subject             TEXT,
  snippet             TEXT,
  body_text           TEXT,
  body_html           TEXT,
  body_status         TEXT NOT NULL DEFAULT 'pending'
                      CHECK (body_status IN ('pending', 'ready', 'truncated', 'failed')),
  raw_r2_key          TEXT,
  send_status         TEXT
                      CHECK (send_status IN ('draft', 'scheduled', 'sending', 'sent', 'failed')),
  send_after          INTEGER,
  send_error          TEXT,
  screen_status       TEXT NOT NULL DEFAULT 'unscreened'
                      CHECK (screen_status IN ('unscreened', 'clean', 'suspicious', 'blocked')),
  is_read             INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  has_attachments     INTEGER NOT NULL DEFAULT 0 CHECK (has_attachments IN (0, 1)),
  contact_id          TEXT,
  content_version     INTEGER NOT NULL DEFAULT 1,
  approval_required   INTEGER NOT NULL DEFAULT 0 CHECK (approval_required IN (0, 1)),
  request_sha256      TEXT,
  request_history_id  TEXT,
  approved_sha256     TEXT,
  approved_history_id TEXT,
  approved_by         TEXT,
  approved_at         INTEGER,
  received_at         INTEGER NOT NULL,
  created_at          INTEGER NOT NULL,
  updated_at          INTEGER,
  UNIQUE (source_mailbox_id, provider_message_id),
  CHECK ((direction = 'in') = (author = 'external')),
  CHECK ((direction = 'in') = (send_status IS NULL)),
  CHECK (COALESCE(send_status, '') <> 'scheduled' OR send_after IS NOT NULL)
)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_thread
  ON inbox_messages (thread_id, received_at)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_mailbox
  ON inbox_messages (profile_id, mailbox_id, received_at DESC)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_staff
  ON inbox_messages (profile_id, staff_id)
  WHERE staff_id IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_user
  ON inbox_messages (profile_id, user_id)
  WHERE user_id IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_msgid
  ON inbox_messages (profile_id, message_id_header)
  WHERE message_id_header IS NOT NULL"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_inbox_messages_out_msgid
  ON inbox_messages (profile_id, message_id_header)
  WHERE direction = 'out' AND message_id_header IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_pending
  ON inbox_messages (profile_id, created_at)
  WHERE body_status = 'pending'"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_raw
  ON inbox_messages (profile_id, received_at)
  WHERE raw_r2_key IS NOT NULL"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_due
  ON inbox_messages (profile_id, send_after)
  WHERE send_status = 'scheduled'"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_held
  ON inbox_messages (profile_id, received_at)
  WHERE screen_status IN ('suspicious', 'blocked')"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_messages_contact
  ON inbox_messages (profile_id, contact_id)
  WHERE contact_id IS NOT NULL"#,

    // ── inbox_attachments ─────────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS inbox_attachments (
  id                     TEXT PRIMARY KEY,
  profile_id             TEXT NOT NULL,
  user_id                TEXT,
  staff_id               TEXT,
  message_id             TEXT NOT NULL REFERENCES inbox_messages(id) ON DELETE CASCADE,
  filename               TEXT NOT NULL,
  content_type           TEXT,
  size_bytes             INTEGER NOT NULL DEFAULT 0,
  content_id             TEXT,
  is_inline              INTEGER NOT NULL DEFAULT 0 CHECK (is_inline IN (0, 1)),
  storage                TEXT NOT NULL CHECK (storage IN ('r2', 'provider')),
  r2_key                 TEXT,
  provider_attachment_id TEXT,
  created_at             INTEGER NOT NULL,
  updated_at             INTEGER,
  CHECK (storage <> 'r2' OR r2_key IS NOT NULL),
  CHECK (storage <> 'provider' OR provider_attachment_id IS NOT NULL)
)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_attachments_message
  ON inbox_attachments (message_id)"#,

    // ── inbox_rules ───────────────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS inbox_rules (
  id                    TEXT PRIMARY KEY,
  profile_id            TEXT NOT NULL,
  user_id               TEXT,
  staff_id              TEXT,
  updated_by            TEXT,
  mailbox_id            TEXT REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  name                  TEXT,
  prompt                TEXT NOT NULL,
  actions_json          TEXT NOT NULL CHECK (json_valid(actions_json)),
  conditions_json       TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(conditions_json)),
  learned_patterns_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(learned_patterns_json)),
  is_enabled            INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  sort_order            INTEGER NOT NULL DEFAULT 0,
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL
)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_inbox_rules_profile
  ON inbox_rules (profile_id, is_enabled, sort_order)"#,

    // ── inbox_rule_executions ─────────────────────────────────────────────────
    INBOX_RULE_EXECUTIONS_CREATE_SQL,
    INBOX_RULE_EXECUTIONS_INDEX_SQL,
    INBOX_RULE_EXECUTIONS_THREAD_INDEX_SQL,
    INBOX_RULE_EXECUTIONS_RULE_INDEX_SQL,

    // ── inbox_address_rules ───────────────────────────────────────────────────
    r#"CREATE TABLE IF NOT EXISTS inbox_address_rules (
  id         TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  user_id    TEXT,
  staff_id   TEXT,
  updated_by TEXT,
  mailbox_id TEXT REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  pattern    TEXT NOT NULL CHECK (pattern = lower(pattern)),
  direction  TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  action     TEXT NOT NULL CHECK (action IN ('allow', 'block')),
  reason     TEXT NOT NULL DEFAULT 'manual'
             CHECK (reason IN ('bounce', 'complaint', 'manual', 'policy')),
  source     TEXT NOT NULL DEFAULT 'manual'
             CHECK (source IN ('ses', 'cf_email', 'manual')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER,
  CHECK (reason NOT IN ('bounce', 'complaint') OR (direction = 'out' AND action = 'block'))
)"#,
    r#"CREATE UNIQUE INDEX IF NOT EXISTS uq_inbox_address_rules
  ON inbox_address_rules (profile_id, COALESCE(mailbox_id, ''), pattern, direction)"#,
];

/// Run all CREATE TABLE + CREATE INDEX statements for the Inbox domain.
pub async fn provision(conn: &crate::db::turso::TursoConn) -> anyhow::Result<()> {
    for stmt in INBOX_SCHEMA {
        conn.execute(stmt, vec![]).await.map_err(|e| {
            eprintln!(
                "[inbox_schema] provision failed:\n  stmt: {}...\n  err:  {}",
                &stmt[..60.min(stmt.len())],
                e
            );
            e
        })?;
    }
    Ok(())
}

/// Migrations for inbox schema
pub const MIGRATIONS_SQL: &[Migration] = &[
    Migration {
        id: "inbox_mailboxes_table_v1",
        table: "inbox_mailboxes",
        sql: "CREATE TABLE IF NOT EXISTS inbox_mailboxes (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, updated_by TEXT, kind TEXT NOT NULL CHECK (kind IN ('gmail', 'outlook', 'hosted', 'alias')), purpose TEXT NOT NULL DEFAULT 'general' CHECK (purpose IN ('general', 'agent')), agent_access TEXT NOT NULL DEFAULT 'draft' CHECK (agent_access IN ('none', 'triage', 'draft', 'send_auto')), inbound_policy TEXT NOT NULL DEFAULT 'open' CHECK (inbound_policy IN ('open', 'allowlist')), outbound_policy TEXT NOT NULL DEFAULT 'open' CHECK (outbound_policy IN ('open', 'allowlist')), address TEXT NOT NULL, display_name TEXT, connection_id TEXT, send_provider TEXT NOT NULL DEFAULT 'provider' CHECK (send_provider IN ('provider', 'ses', 'cf_email', 'smtp')), send_connection_id TEXT, forward_to_mailbox_id TEXT, sync_cursor TEXT, daily_send_cap INTEGER NOT NULL DEFAULT 50, is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, UNIQUE (profile_id, address))",
    },
    Migration {
        id: "inbox_threads_table_v1",
        table: "inbox_threads",
        sql: "CREATE TABLE IF NOT EXISTS inbox_threads (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, mailbox_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, updated_by TEXT, replied_by TEXT, replied_at INTEGER, thread_key TEXT NOT NULL, subject TEXT, last_message_at INTEGER NOT NULL, message_count INTEGER NOT NULL DEFAULT 0, is_unread INTEGER NOT NULL DEFAULT 1 CHECK (is_unread IN (0, 1)), category TEXT, state TEXT NOT NULL DEFAULT 'none' CHECK (state IN ('none', 'needs_reply', 'awaiting', 'done', 'snoozed')), snoozed_until INTEGER, labels_json TEXT NOT NULL DEFAULT '[]', linked_entity_type TEXT, linked_entity_id TEXT, agent_summary TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, UNIQUE (mailbox_id, thread_key))",
    },
    Migration {
        id: "inbox_messages_table_v1",
        table: "inbox_messages",
        sql: "CREATE TABLE IF NOT EXISTS inbox_messages (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, thread_id TEXT, mailbox_id TEXT NOT NULL, source_mailbox_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, updated_by TEXT, replied_by TEXT, provider_message_id TEXT NOT NULL, message_id_header TEXT, in_reply_to TEXT, references_header TEXT, direction TEXT NOT NULL CHECK (direction IN ('in', 'out')), author TEXT NOT NULL DEFAULT 'external' CHECK (author IN ('external', 'human', 'agent', 'rule')), from_addr TEXT NOT NULL, from_name TEXT, to_addrs TEXT NOT NULL, cc_addrs TEXT, subject TEXT, snippet TEXT, body_text TEXT, body_html TEXT, body_status TEXT NOT NULL DEFAULT 'pending', raw_r2_key TEXT, send_status TEXT, send_after INTEGER, send_error TEXT, screen_status TEXT NOT NULL DEFAULT 'unscreened', is_read INTEGER NOT NULL DEFAULT 0, has_attachments INTEGER NOT NULL DEFAULT 0, contact_id TEXT, received_at INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER, UNIQUE (source_mailbox_id, provider_message_id))",
    },
    Migration {
        id: "inbox_attachments_table_v1",
        table: "inbox_attachments",
        sql: "CREATE TABLE IF NOT EXISTS inbox_attachments (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, message_id TEXT NOT NULL, filename TEXT NOT NULL, content_type TEXT, size_bytes INTEGER NOT NULL DEFAULT 0, content_id TEXT, is_inline INTEGER NOT NULL DEFAULT 0, storage TEXT NOT NULL, r2_key TEXT, provider_attachment_id TEXT, created_at INTEGER NOT NULL, updated_at INTEGER)",
    },
    Migration {
        id: "inbox_rules_table_v1",
        table: "inbox_rules",
        sql: "CREATE TABLE IF NOT EXISTS inbox_rules (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, updated_by TEXT, mailbox_id TEXT, name TEXT, prompt TEXT NOT NULL, actions_json TEXT NOT NULL, conditions_json TEXT NOT NULL DEFAULT '{}', learned_patterns_json TEXT NOT NULL DEFAULT '{}', is_enabled INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
    },
    Migration {
        id: "inbox_address_rules_table_v1",
        table: "inbox_address_rules",
        sql: "CREATE TABLE IF NOT EXISTS inbox_address_rules (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, user_id TEXT, staff_id TEXT, updated_by TEXT, mailbox_id TEXT, pattern TEXT NOT NULL, direction TEXT NOT NULL, action TEXT NOT NULL, reason TEXT NOT NULL DEFAULT 'manual', source TEXT NOT NULL DEFAULT 'manual', created_at INTEGER NOT NULL, updated_at INTEGER)",
    },
];


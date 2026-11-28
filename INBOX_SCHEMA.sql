-- INBOX_SCHEMA.sql
--
-- Reference DDL for the Inbox app (UserDB, one database per profile).
--
-- Port this into src-tauri/src/db/schema/inbox.rs as an idempotent provision()
-- registered in run_all(), plus a numbered migration in schema_version.rs.
-- Match the id / timestamp / profile_id conventions of the existing schema
-- files. Check in code first: this file assumes TEXT ids and INTEGER unix-second
-- timestamps.
--
-- Rules:
--   * TEXT and INTEGER columns only. No BLOB columns. Attachments never live in Turso.
--   * Every table carries profile_id (UserDB reads are scoped WHERE profile_id = ?1).
--   * Credentials are NOT stored here. connection_id / send_connection_id point at
--     rows in the existing Connections table (Gmail/Outlook tokens, AgentMail API key,
--     Cloudflare token, R2 keys, AWS keys, bucket and account ids). Check its real
--     name in code.
--   * Settings reuse the existing `settings` key/value table, no new table:
--       inbox.raw_retention_days   (R2 lifecycle for raw/ objects, default 30)
--       inbox.body_cap_bytes       (default 262144)
--       inbox.screen_inbound       (1 = run the prompt-injection screen on inbound mail)
--   * Never write journal or business records from here. Cross-domain actions
--     go through existing agent tools after human approval.
--   * Every mailbox, including agent-only ones, is stored in these same tables and
--     is readable by a human in the Inbox UI. "Agent-only" changes who acts on the
--     mail (purpose='agent'); it never hides the mail from the human.

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- inbox_mailboxes
--   kind = 'gmail' | 'outlook'  : connected account, provider is source of truth.
--   kind = 'agentmail'          : an AgentMail inbox (real address, on AgentMail's
--                                 domain or the user's custom domain there). AgentMail
--                                 is source of truth; we cache text in Turso and leave
--                                 attachments at the provider. Key in Connections.
--   kind = 'hosted'             : branded address; mail lands via Cloudflare Email
--                                 Routing -> Email Worker -> R2 + Turso.
--   kind = 'alias'              : branded address whose inbound mail is forwarded to
--                                 a connected mailbox (forward_to_mailbox_id). The
--                                 app matches the original To/Cc to this alias, shows
--                                 the thread under it, and replies are sent by
--                                 BusinessKit through send_provider.
--
--   purpose = 'general' : a normal mailbox the human works in; the agent helps.
--             'agent'   : the agent's own identity (signs up for services, receives
--                         verification codes, talks to vendors). The agent acts on it;
--                         the human can still open every thread.
--   agent_access = what the agent may do on this mailbox:
--             'none'      cannot see it
--             'triage'    read, categorize, label, link entities
--             'draft'     + save drafts (a human sends)       <- default
--             'send_auto' + send without a human click. Only for purpose='agent'
--                         and only with outbound_policy='allowlist'.
--   inbound_policy / outbound_policy = 'open' | 'allowlist'. With 'allowlist', mail
--     from / to addresses must match an 'allow' row in inbox_address_rules.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inbox_mailboxes (
  id                    TEXT PRIMARY KEY,
  profile_id            TEXT NOT NULL,
  user_id               TEXT,                 -- user who connected/owns this mailbox
  staff_id              TEXT,                 -- assigned shop_staff.id managing this mailbox
  updated_by            TEXT,                 -- user_id / staff_id / 'owner' who last modified config
  kind                  TEXT NOT NULL
                        CHECK (kind IN ('gmail', 'outlook', 'agentmail', 'hosted', 'alias')),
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
  connection_id         TEXT,                 -- Connections row for the account / AgentMail / Cloudflare+R2
  send_provider         TEXT NOT NULL DEFAULT 'provider'
                        CHECK (send_provider IN ('provider', 'ses', 'cf_email', 'smtp')),
  send_connection_id    TEXT,                 -- Connections row for SES / CF Email / SMTP
  forward_to_mailbox_id TEXT REFERENCES inbox_mailboxes(id) ON DELETE RESTRICT,
  sync_cursor           TEXT,                 -- Gmail historyId / Graph deltaLink / AgentMail event cursor
  daily_send_cap        INTEGER NOT NULL DEFAULT 50,
  is_active             INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL,
  UNIQUE (profile_id, address),
  CHECK (kind = 'alias' OR forward_to_mailbox_id IS NULL),
  CHECK (kind <> 'alias' OR forward_to_mailbox_id IS NOT NULL),
  CHECK (kind IN ('gmail', 'outlook', 'agentmail') OR send_provider <> 'provider'),
  CHECK (agent_access <> 'send_auto' OR (purpose = 'agent' AND outbound_policy = 'allowlist'))
);

CREATE INDEX IF NOT EXISTS idx_inbox_mailboxes_staff
  ON inbox_mailboxes (profile_id, staff_id)
  WHERE staff_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inbox_mailboxes_user
  ON inbox_mailboxes (profile_id, user_id)
  WHERE user_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- inbox_threads
--   thread_key = provider thread id (Gmail threadId / Graph conversationId /
--   AgentMail thread_id), or for hosted/alias mail the Message-ID of the first
--   message in the chain (see "Threading" in INBOX_SPEC.md).
--   mailbox_id is the mailbox the thread is DISPLAYED under (the alias, if matched).
--   labels_json: free-form tags as a JSON array of strings, e.g. ["quote-pending"].
--     Filter with json_each(). Category and state stay single-valued columns.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inbox_threads (
  id                 TEXT PRIMARY KEY,
  profile_id         TEXT NOT NULL,
  mailbox_id         TEXT NOT NULL REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  user_id            TEXT,                    -- owner / assignee user_id
  staff_id           TEXT,                    -- assigned shop_staff.id (support/sales rep)
  updated_by         TEXT,                    -- user_id / staff_id / 'agent' / 'rule' who last modified thread
  replied_by         TEXT,                    -- user_id / staff_id / 'agent' who sent the last reply
  replied_at         INTEGER,                 -- unix seconds of the last reply
  thread_key         TEXT NOT NULL,
  subject            TEXT,
  last_message_at    INTEGER NOT NULL,
  message_count      INTEGER NOT NULL DEFAULT 0,
  is_unread          INTEGER NOT NULL DEFAULT 1 CHECK (is_unread IN (0, 1)),
  category           TEXT,                    -- see categories in INBOX_SPEC.md; NULL until triaged
  state              TEXT NOT NULL DEFAULT 'none'
                     CHECK (state IN ('none', 'needs_reply', 'awaiting', 'done', 'snoozed')),
  snoozed_until      INTEGER,
  labels_json        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(labels_json)),
  linked_entity_type TEXT CHECK (linked_entity_type IN ('customer', 'vendor', 'contact')),
  linked_entity_id   TEXT,                    -- shop_customers / shop_vendors / crm_contacts id
  agent_summary      TEXT,
  created_at         INTEGER NOT NULL,
  updated_at         INTEGER NOT NULL,
  UNIQUE (mailbox_id, thread_key),
  CHECK ((linked_entity_type IS NULL) = (linked_entity_id IS NULL))
);

CREATE INDEX IF NOT EXISTS idx_inbox_threads_list
  ON inbox_threads (profile_id, mailbox_id, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_inbox_threads_state
  ON inbox_threads (profile_id, state, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_inbox_threads_staff
  ON inbox_threads (profile_id, staff_id)
  WHERE staff_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inbox_threads_user
  ON inbox_threads (profile_id, user_id)
  WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inbox_threads_replied
  ON inbox_threads (profile_id, replied_by)
  WHERE replied_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inbox_threads_entity
  ON inbox_threads (linked_entity_type, linked_entity_id)
  WHERE linked_entity_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- inbox_messages
--   Hosted inbound flow:
--     1. Email Worker writes raw .eml to R2 (raw/...) and inserts this row with
--        body_status='pending' and header-only fields (thread_id NULL).
--     2. App sync parses raw_r2_key: fills body_text / body_html (sanitized, capped),
--        extracts attachments to R2 (att/...) + inbox_attachments rows, resolves
--        thread_id (In-Reply-To, then newest References), sets body_status='ready'
--        (or 'truncated').
--     3. The R2 lifecycle rule on raw/ deletes the .eml after the retention window.
--   mailbox_id        = mailbox the message is displayed under (alias if matched).
--   source_mailbox_id = mailbox it was fetched from (differs only for alias mail).
--   to_addrs / cc_addrs are JSON arrays stored as TEXT.
--   provider_message_id for hosted mail is the Worker-generated object id.
--
--   Outbound lifecycle (direction='out'): send_status
--     draft -> (human click, or agent when agent_access='send_auto') -> sending
--     -> sent | failed.  'scheduled' = waiting for send_after (the app sends it when
--     open; a Worker-based sender can take over later).
--   author: who wrote it. 'external' for all inbound mail. Outbound: 'human',
--     'agent' (a tool call), 'rule' (an inbox_rules action). Shown in the UI so the
--     human can always see what the agent did.
--   message_id_header for outbound mail is generated by us BEFORE sending and is
--     unique per profile, so a retry reuses the same row and never double-sends.
--   screen_status (inbound): result of the prompt-injection / abuse screen.
--     'suspicious' or 'blocked' mail is held for a human; agent tools must not act
--     on it automatically.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inbox_messages (
  id                  TEXT PRIMARY KEY,
  profile_id          TEXT NOT NULL,
  thread_id           TEXT REFERENCES inbox_threads(id) ON DELETE CASCADE,
  mailbox_id          TEXT NOT NULL REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  source_mailbox_id   TEXT NOT NULL REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  user_id             TEXT,                   -- user who authored/drafted/sent the message (outbound)
  staff_id            TEXT,                   -- shop_staff.id who authored/drafted/sent (outbound)
  updated_by          TEXT,                   -- user_id / staff_id / 'agent' who last modified draft/message
  replied_by          TEXT,                   -- user_id / staff_id / 'agent' if this message is a reply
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
  body_html           TEXT,                   -- sanitized (ammonia); remote images blocked at render
  body_status         TEXT NOT NULL DEFAULT 'pending'
                      CHECK (body_status IN ('pending', 'ready', 'truncated', 'failed')),
  raw_r2_key          TEXT,                   -- raw .eml (hosted); cleared when purged or expired
  send_status         TEXT
                      CHECK (send_status IN ('draft', 'scheduled', 'sending', 'sent', 'failed')),
  send_after          INTEGER,                -- unix seconds, for send_status='scheduled'
  send_error          TEXT,
  screen_status       TEXT NOT NULL DEFAULT 'unscreened'
                      CHECK (screen_status IN ('unscreened', 'clean', 'suspicious', 'blocked')),
  is_read             INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  has_attachments     INTEGER NOT NULL DEFAULT 0 CHECK (has_attachments IN (0, 1)),
  received_at         INTEGER NOT NULL,       -- Date header, else arrival time (sent time for outbound)
  created_at          INTEGER NOT NULL,
  UNIQUE (source_mailbox_id, provider_message_id),
  CHECK ((direction = 'in') = (author = 'external')),
  CHECK ((direction = 'in') = (send_status IS NULL)),
  CHECK (COALESCE(send_status, '') <> 'scheduled' OR send_after IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_inbox_messages_thread
  ON inbox_messages (thread_id, received_at);
CREATE INDEX IF NOT EXISTS idx_inbox_messages_mailbox
  ON inbox_messages (profile_id, mailbox_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_inbox_messages_staff
  ON inbox_messages (profile_id, staff_id)
  WHERE staff_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inbox_messages_user
  ON inbox_messages (profile_id, user_id)
  WHERE user_id IS NOT NULL;
-- Threading lookup: parent message by Message-ID.
CREATE INDEX IF NOT EXISTS idx_inbox_messages_msgid
  ON inbox_messages (profile_id, message_id_header)
  WHERE message_id_header IS NOT NULL;
-- Idempotent sends: our generated Message-ID is unique among our outbound mail.
CREATE UNIQUE INDEX IF NOT EXISTS uq_inbox_messages_out_msgid
  ON inbox_messages (profile_id, message_id_header)
  WHERE direction = 'out' AND message_id_header IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inbox_messages_pending
  ON inbox_messages (profile_id, created_at)
  WHERE body_status = 'pending';
CREATE INDEX IF NOT EXISTS idx_inbox_messages_raw
  ON inbox_messages (profile_id, received_at)
  WHERE raw_r2_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_inbox_messages_due
  ON inbox_messages (profile_id, send_after)
  WHERE send_status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_inbox_messages_held
  ON inbox_messages (profile_id, received_at)
  WHERE screen_status IN ('suspicious', 'blocked');

-- ---------------------------------------------------------------------------
-- inbox_attachments
--   storage = 'r2'       : hosted mail and outgoing attachments. Object is stored
--                          separately under att/ in the user's R2, never in Turso.
--   storage = 'provider' : Gmail / Outlook / AgentMail. Nothing is copied. Fetched
--                          on demand through the provider API using
--                          provider_attachment_id.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inbox_attachments (
  id                     TEXT PRIMARY KEY,
  profile_id             TEXT NOT NULL,
  user_id                TEXT,                -- user who attached the file (outbound)
  staff_id               TEXT,                -- shop_staff.id who attached the file (outbound)
  message_id             TEXT NOT NULL REFERENCES inbox_messages(id) ON DELETE CASCADE,
  filename               TEXT NOT NULL,
  content_type           TEXT,
  size_bytes             INTEGER NOT NULL DEFAULT 0,
  content_id             TEXT,                -- cid: reference for inline images
  is_inline              INTEGER NOT NULL DEFAULT 0 CHECK (is_inline IN (0, 1)),
  storage                TEXT NOT NULL CHECK (storage IN ('r2', 'provider')),
  r2_key                 TEXT,
  provider_attachment_id TEXT,
  created_at             INTEGER NOT NULL,
  CHECK (storage <> 'r2' OR r2_key IS NOT NULL),
  CHECK (storage <> 'provider' OR provider_attachment_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_inbox_attachments_message
  ON inbox_attachments (message_id);

-- ---------------------------------------------------------------------------
-- inbox_rules : plain-English rules (Inbox Zero style).
--   mailbox_id NULL = applies to every mailbox in the profile.
--   actions_json example:
--     [{"type":"set_category","value":"vendor_invoice"},{"type":"draft_reply"}]
--   Allowed action types: set_category, set_state, add_label, archive, draft_reply,
--     forward, run_agent ("an email can become the next agent run").
--   Rules never send. Sending is a human click, or an agent on a mailbox whose
--   agent_access = 'send_auto'.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inbox_rules (
  id           TEXT PRIMARY KEY,
  profile_id   TEXT NOT NULL,
  user_id      TEXT,                          -- user who created the rule
  staff_id     TEXT,                          -- shop_staff.id who created the rule
  updated_by   TEXT,                          -- user_id / staff_id / 'owner' who last modified rule
  mailbox_id   TEXT REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  name         TEXT,
  prompt       TEXT NOT NULL,
  actions_json TEXT NOT NULL CHECK (json_valid(actions_json)),
  is_enabled   INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_inbox_rules_profile
  ON inbox_rules (profile_id, is_enabled, sort_order);

-- ---------------------------------------------------------------------------
-- inbox_address_rules : who may email us, whom we may email.
--   One place for:
--     * suppressions (reason bounce / complaint): written by the user's Worker from
--       the SES SNS webhook, or by the AgentMail event feed. Required by SES.
--     * user policy (reason manual / policy): block or allow lists.
--   pattern: lowercase 'person@x.com' or '@x.com' (whole domain).
--   direction 'out' is checked on every send, 'in' on every inbound message.
--   mailbox_id NULL = applies to every mailbox in the profile.
--   When a mailbox's policy is 'allowlist', a match on an 'allow' row is required;
--   a 'block' row always wins over an 'allow' row.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS inbox_address_rules (
  id         TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  user_id    TEXT,                            -- user who added the rule
  staff_id   TEXT,                            -- shop_staff.id who added the rule
  updated_by TEXT,                            -- user_id / staff_id / 'owner' who last modified rule
  mailbox_id TEXT REFERENCES inbox_mailboxes(id) ON DELETE CASCADE,
  pattern    TEXT NOT NULL CHECK (pattern = lower(pattern)),
  direction  TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  action     TEXT NOT NULL CHECK (action IN ('allow', 'block')),
  reason     TEXT NOT NULL DEFAULT 'manual'
             CHECK (reason IN ('bounce', 'complaint', 'manual', 'policy')),
  source     TEXT NOT NULL DEFAULT 'manual'
             CHECK (source IN ('ses', 'cf_email', 'agentmail', 'manual')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER,
  CHECK (reason NOT IN ('bounce', 'complaint') OR (direction = 'out' AND action = 'block'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_inbox_address_rules
  ON inbox_address_rules (profile_id, COALESCE(mailbox_id, ''), pattern, direction);

-- ---------------------------------------------------------------------------
-- OPTIONAL: inbox_actions (approval queue for agent-proposed actions)
--   Create this ONLY if the existing agent_tasks table cannot hold an
--   "awaiting approval" state. Sends do not need it: a draft IS the approval item
--   (send_status='draft', author='agent'). This table is only for cross-domain
--   proposals such as "create goods receipt from this vendor invoice". Check
--   agent_tasks.status in code first.
-- ---------------------------------------------------------------------------
-- CREATE TABLE IF NOT EXISTS inbox_actions (
--   id           TEXT PRIMARY KEY,
--   profile_id   TEXT NOT NULL,
--   user_id      TEXT,
--   staff_id     TEXT,
--   updated_by   TEXT,
--   thread_id    TEXT REFERENCES inbox_threads(id) ON DELETE CASCADE,
--   message_id   TEXT REFERENCES inbox_messages(id) ON DELETE SET NULL,
--   action_type  TEXT NOT NULL,
--   payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
--   status       TEXT NOT NULL DEFAULT 'awaiting_approval'
--                CHECK (status IN ('awaiting_approval', 'approved', 'rejected', 'executed', 'failed')),
--   decided_by   TEXT,                       -- user_id or staff_id who approved/rejected
--   created_at   INTEGER NOT NULL,
--   decided_at   INTEGER,
--   updated_at   INTEGER
-- );

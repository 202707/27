# Approval History & Integrity Verification Plan

> [!IMPORTANT]
> **No repository files have been modified.** This plan is for review before any code changes, migrations, or tests are written. Nothing will be pushed.

---

## 1. Current State & Edit-After-Approval Analysis (Requirement #3)

Before changing any behavior, Step 1 of implementation will run an automated fake-data regression test reproducing edit-after-approval. A full code trace already confirms **the vulnerability is real across every approval path**:

| Approval Type | Entrypoint / Resolver | What's Stored Today | What Happens If Edited After Approval |
| :--- | :--- | :--- | :--- |
| **Email send (direct draft)** | `inbox_approve_draft` (`src-tauri/src/commands/inbox/messages.rs:549`) → `inbox_update_draft` (`messages.rs:393`) → `inbox_send_by_id_internal` (`provider.rs:3104`) | `updated_by = 'human'`, `updated_at = now`, `agent_tasks.status = 'approved'`. `send_status` stays `'draft'`. **No snapshot, no hash, no version, no user ID.** | **Edited text IS sent.** `inbox_update_draft` allows editing any row with `send_status = 'draft'` without clearing approval; `inbox_send_by_id_internal` reads and dispatches the live row with zero hash check. |
| **Email send (agent proposal)** | `inbox_propose_send` (`tools/inbox.rs:1830`) → `resolve_inbox_approval_internal` (`inbox/agent.rs:378`) → `inbox_send` | `agent_tasks.input` stores only `message_id`, `mailbox_id`, `to_addrs`, `subject` (**no body, cc, or attachments**). | **Edited text IS sent.** Approval calls `inbox_send(message_id)` which fetches the current live DB row. |
| **Scheduled email send** | `inbox_schedule_send` (`messages.rs:657`) / `inbox_schedule_send_human_approved` (`tools/inbox.rs:548`) → scheduler (`provider.rs:6085`) | `send_after`, `mailbox_id`, `subject` only (**no body/cc/attachments hash**). | Once `'scheduled'`, `inbox_update_draft` blocks edits (`send_status = 'draft'`), **but** any DB/tool modification or `late_send_requires_approval` transition sends live content with zero hash verification. |
| **Social post / reply / broadcast** | `social_approve_post_draft` (`social/agent.rs:800`), `resolve_social_approval_internal` (`social/agent.rs:1383`), `social_approve_reply_draft` (`social/agent.rs:1199`), `social_approve_broadcast` (`social/sequences.rs:617`) | `social_posts.approved_at` + `approved_by` (uses `users ORDER BY created_at ASC LIMIT 1` — **bug in multi-user workspaces**, always attributes oldest user). `resolve_social_approval_internal` omits `approved_by`. Broadcast records neither. **No snapshot/hash/version.** | **Edited post/reply/broadcast IS published** (`publish_social_post_by_id` in `social/dispatch.rs:729` reads live `social_posts` row). |
| **Page / content / collection publish & delete** | `worker_mcp_approval` (`businesskit-web/src/automation/routes.ts:285`, `tasks.rs:1124`), `artifact_publish` (`tools/artifacts.rs:738`), `bot_approval` (`tasks.rs:1226`) | Stores `{ tool, args }` only — **no snapshot/hash/version of the target record** as it existed when approval was requested or granted. | **Mutated record IS published or deleted** if changed between request and execution. |
| **Retention** | `prune_expired_agent_tasks` (`tasks.rs:1597`) | Hard-deletes terminal `agent_tasks` after **120 days**. | Storing approval history only in `agent_tasks` would destroy audit records after 120 days. |

### Fake-Data Test to Run First (Step 1 of Implementation)

Before implementing any guards, add an isolated fake-data test using in-memory/temp SQLite (`turso` test harness, zero real SMTP/API calls, fake addresses like `alice@example.test`):

1. Seed fake mailbox (`agent@example.test`), fake outbound agent draft (`to: ["bob@example.test"]`, `subject: "Original"`, `body_text: "Approve $100 refund"`).
2. Call approval helper (`inbox_approve_draft` logic / `resolve_inbox_approval_internal`).
3. Call `inbox_update_draft` logic changing `body_text` to `"Approve $99,999 refund"` and `to_addrs` to `["mallory@example.test"]`.
4. Call the send preparation step and assert **what payload would be handed to the provider**.
5. Record the baseline failure (confirming edited text leaks through), and repeat for social post + page/content delete/publish.
6. After Steps 2–4 below are implemented, re-run the same test to prove **send/publish/delete is blocked** with `APPROVAL_CONTENT_CHANGED` and a new approval is required.

---

## 2. Schema Design (New Append-Only Table)

Bump `SCHEMA_VERSION` in `src-tauri/src/db/schema_version.rs` (`"0.0.32"` → `"0.0.33"`) and add a new **append-only** `approval_history` table (plus lightweight `content_version` tracking columns on mutable targets where needed).

### `approval_history` (UserDB, strictly scoped by `profile_id`)

```sql
CREATE TABLE IF NOT EXISTS approval_history (
  id                TEXT PRIMARY KEY,
  profile_id        TEXT NOT NULL,
  approval_type     TEXT NOT NULL,
  -- 'email_send' | 'email_scheduled_send' | 'social_post' | 'social_reply'
  -- | 'social_broadcast' | 'page_publish' | 'content_publish' | 'artifact_publish'
  -- | 'content_delete' | 'collection_delete' | 'page_delete' | 'bot_tool' | 'crm_approval'
  source_task_id    TEXT,            -- linked agent_tasks.id (nullable after 120d task prune)
  entity_table      TEXT NOT NULL,   -- 'inbox_messages' | 'social_posts' | 'social_messages' | 'social_broadcasts' | 'pages' | 'content_items' | 'collections' | 'artifacts'
  entity_id         TEXT NOT NULL,
  decision          TEXT NOT NULL CHECK (decision IN ('approved', 'rejected', 'invalidated', 'executed', 'blocked_mismatch')),
  actor_user_id     TEXT,            -- from AppState.auth_session (never ORDER BY created_at ASC)
  actor_name        TEXT,            -- display name snapshot
  actor_email       TEXT,            -- email snapshot
  decided_at        INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  content_version   INTEGER NOT NULL, -- monotonic version per (profile_id, entity_table, entity_id)
  content_sha256    TEXT NOT NULL,    -- lowercase hex SHA-256 of canonical_snapshot_json
  snapshot_json     TEXT NOT NULL,    -- canonical UTF-8 JSON of exact fields approved/rejected
  reason            TEXT,             -- rejection / invalidation / mismatch reason
  source_channel    TEXT NOT NULL DEFAULT 'desktop', -- 'desktop' | 'worker_mcp' | 'local_runner' | 'bot'
  created_at        INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);

CREATE INDEX IF NOT EXISTS idx_approval_history_profile_time
  ON approval_history (profile_id, decided_at DESC);
CREATE INDEX IF NOT EXISTS idx_approval_history_entity
  ON approval_history (profile_id, entity_table, entity_id, content_version DESC);
CREATE INDEX IF NOT EXISTS idx_approval_history_task
  ON approval_history (profile_id, source_task_id);
CREATE INDEX IF NOT EXISTS idx_approval_history_type_time
  ON approval_history (profile_id, approval_type, decided_at DESC);
```

### Content Versioning & Active Approval Binding

Add a tiny nullable binding (or read latest row from `approval_history` + version counter):

- **Recommended (minimal table churn)**: Track `content_version` via a helper `MAX(content_version) + 1` per `(profile_id, entity_table, entity_id)` inside `approval_history` (or add `content_version INTEGER NOT NULL DEFAULT 1` + `approved_history_id TEXT` + `approved_sha256 TEXT` on `inbox_messages`, `social_posts`, `social_messages`, `social_broadcasts`).
- For **every edit** on a previously approved draft (`inbox_update_draft`, `social` edit, `content_update`, `page_update`, etc.):
  - Increment `content_version` (when tracked) and mark prior active approval superseded by appending a `'invalidated'` row (`reason = 'Content edited after approval'`), **and** re-queue approval before send/publish/delete is allowed.
- Keep `approval_history` **append-only** (never `UPDATE` or `DELETE` historical rows except via the retention pruner).

### Actor Identity Fix

Add a single helper on `AppState`:

```rust
pub async fn current_actor_for_window(&self, window_label: &str) -> ApprovalActor {
    // reads self.auth_session (user_id, name, email) — NOT users ORDER BY created_at ASC LIMIT 1
}
```

Pass `ApprovalActor` into every `resolve_*` / `approve_*` / `reject_*` entrypoint. Replace `social/agent.rs::current_human_user_label` with this helper.

---

## 3. Canonical Snapshot & SHA-256 Specification (Requirement #1)

Create a single module `src-tauri/src/commands/agents/approval_audit.rs` using the already-present `sha2 = "0.10"` crate (`Cargo.toml:38`).

Canonicalization rules:

- Use deterministic sorted-key JSON (`BTreeMap` / explicit ordered struct serialized with `serde_json::to_string`).
- Normalize line endings (`\r\n` → `\n`), trim trailing whitespace only on non-body metadata (keep body exact after `\r\n` → `\n` so any real text change alters the hash).
- Never embed raw base64 file bytes in `snapshot_json`; hash attachment metadata (`filename`, `mime_type`, `size_bytes`, `url` / `r2_key` / `sha256`).

Exact fields included per approval type:

| Approval Type | Canonical Snapshot Fields |
| :--- | :--- |
| **`email_send`** | `mailbox_id`, `from_addr`, `to_addrs` (sorted array), `cc_addrs` (sorted array), `subject`, `body_text`, `body_html`, `attachments` (sorted metadata list) |
| **`email_scheduled_send`** | Same as `email_send` **plus** `send_after` (changing send time also invalidates approval!) |
| **`social_post`** | `account_id`, `platform`, `content`, `media_items` (canonicalized array), `scheduled_for`, `mode` (`publish`/`schedule`/`queue`) |
| **`social_reply`** | `conversation_id`, `account_id`, `platform`, `msg_type`, `text` |
| **`social_broadcast`** | `account_id`, `platform`, `name`, `message_text`, `scheduled_for`, `crm_group_id`, `segment_config` |
| **`page_publish`** | `page_id`, `slug`, `title`, `status`, `seo_title`, `seo_description`, `sections_json` (or exact page body), `published` target flag |
| **`content_publish`** | `collection_id`, `item_id`, `slug`, `title`, `status`, `data_json` / `body`, `published` target flag |
| **`artifact_publish`** | `artifact_id`, `slug`, `title`, `artifact_type`, `content_json` / `html` |
| **`content_delete` / `page_delete` / `collection_delete`** | `entity_table`, `entity_id`, `slug`, `title`, `updated_at`, full row metadata/content snapshot (so audit shows **exactly what was deleted** even after deletion!) |

---

## 4. Execution-Time Hash Verification (Requirement #2)

Single shared guard function: `verify_approved_hash(conn, profile_id, approval_type, entity_table, entity_id, expected_history_id_or_task_id, current_snapshot) -> Result<(), String>`.

If **no valid `'approved'` row exists** or **`sha256(current_snapshot) != approved.content_sha256`**:

1. **Abort immediately** (before atomic claim / before any external network call or `DELETE`).
2. Append an `approval_history` row with `decision = 'blocked_mismatch'`, the **current** snapshot + hash, and `reason = 'Content changed after approval (expected <hash8>, got <hash8>)'`.
3. Leave/reset the item to draft / non-published state and queue a fresh `awaiting_approval` task in `agent_tasks` so the user must explicitly re-approve the new version.
4. Return a structured error (`APPROVAL_CONTENT_CHANGED: ...`) that the UI renders clearly with a button to review & re-approve.

Where the guard is wired:

- `inbox_send_by_id_internal` (`provider.rs:3104`) — guards all direct & agent-proposed email sends.
- Scheduled email sender (`provider.rs:6085`) — guards all due scheduled sends before claiming `'sending'`. (If mismatched, move back to `'draft'`, record `blocked_mismatch`, queue fresh `awaiting_approval`.)
- `publish_social_post_by_id` (`social/dispatch.rs:729`) — guards immediate & scheduled social posts.
- `social_approve_reply_draft` / `social_approve_broadcast` — compute & record snapshot/hash at approve time; verify before remote send if edited/deferred.
- `resolve_worker_mcp_approval_internal` (`tasks.rs:1124`) — re-fetch current page/content/collection row and compare against snapshot hash captured **when the approval task was created** (requires updating `businesskit-web/src/automation/routes.ts:285` to capture & pass target row hash/snapshot at request time, and verifying both when queued and right before `tools::execute`).
- `resolve_artifact_approval_internal` (`tools/artifacts.rs:738`) — verify artifact snapshot hash before `publish_artifact_internal`.
- `resolve_bot_approval_internal` (`tasks.rs:1226`) — verify target hash for any gated send/publish/delete tool calls.
- **`inbox_update_draft`** (`messages.rs:393`) — eagerly mark any prior active approval `'invalidated'` when a draft is edited (defense in depth — execution-time hash check still catches out-of-band DB edits).

---

## 5. UI, Export & Retention Policy (Requirement #4)

### In-App UI

1. **Notifications / Approvals Page (`src/routes/dashboard/agents/notifications/index.tsx`)**:
   - Add a **History** tab alongside Pending / Resolved (reading from a new IPC `list_approval_history` with filters: `approval_type`, `decision`, `actor`, date range, search).
   - Display **who** (`actor_name` / `actor_email`), **when** (timestamp), **version** (`v{content_version}` badge), **short SHA-256** (`#a1b2c3d4`), and **decision** (`Approved` / `Rejected` / `Invalidated` / `Blocked: Changed`).
   - Clicking a row opens a lightweight detail drawer showing the exact saved `snapshot_json` (formatted preview for email/post/page/delete) and full SHA-256 hash with copy button.
   - Surface `v{n}` + approver name on inline cards in `NotificationBell.tsx` and bots inline approvals (`bots/index.tsx`) for resolved/blocked items.
2. **Export (`export_approval_history` IPC + button on History tab)**:
   - Supports **JSON** (full snapshot + hash + metadata, verifiable externally) and **CSV** (summary columns: `id, decided_at, approval_type, decision, actor_name, actor_email, entity_table, entity_id, content_version, content_sha256, source_channel, reason`).
   - Respects active filters (type, decision, date range) and saves via Tauri save dialog (`tauri-plugin-dialog` is already installed).
3. **Settings — Retention Control**:
   - Add a small retention selector in Settings (or History tab settings popover) backed by `crm_config` key `security.approval_history_retention_days`.

### Proposed Retention Policy (Replacing 120 Days)

Keep `agent_tasks` pruning at **120 days** for fast operational queries, and **decouple `approval_history`** with:

- **Recommended default: `365` days (1 year)** — aligns with annual financial/tax audits, chargebacks, and legal/HR dispute windows while keeping Turso UserDB size small (no binary attachment payloads stored).
- **User-configurable options**: `180 days`, `365 days` (default), `730 days (2 years)`, `1095 days (3 years)`, or `0 (Keep forever)`.
- **Prompt before purge** (optional follow-up): offer an export-before-delete reminder if records approach expiry.
- **Safety invariant**: Never prune rows linked to still-pending/scheduled items (`awaiting_approval`, `'scheduled'`, `'draft'` with active approval).
- **Prune schedule**: Reuse the existing 24h in-memory per-profile guard pattern from `tasks.rs:1642`.

---

## 6. Cross-Repo Scope & Parity Check

- **Primary repo (`businesskit`)**:
  - `src-tauri/src/db/schema/agents.rs` + `src-tauri/src/db/schema_version.rs` (`0.0.33`)
  - New `src-tauri/src/commands/agents/approval_audit.rs` (canonicalizer, SHA-256, actor helper, verify guard, list/export/prune commands)
  - Wire into: `inbox/messages.rs`, `inbox/provider.rs`, `inbox/agent.rs`, `social/agent.rs`, `social/dispatch.rs`, `social/sequences.rs`, `agents/tasks.rs`, `agents/tools/inbox.rs`, `agents/tools/artifacts.rs`, `lib.rs` (register IPC commands)
  - Frontend: `src/lib/ipc.ts`, `src/lib/types.ts`, `src/routes/dashboard/agents/notifications/index.tsx`, `src/components/agents/NotificationBell.tsx`
- **`businesskit-web`** (only if included in this release):
  - `src/automation/routes.ts:285` — capture target row snapshot + SHA-256 at `/mcp` approval queue creation time so edits **between MCP request and human approve** are also caught.
- **`businesskit-agent`**:
  - No MCP tool schema change needed unless exposing a read-only `approval_history_list` tool later (out of scope for this release unless requested).
  - Run `npm test` only if any shared schema contract tests touch `agents.rs`.

---

## 7. Open Questions for Review Before Implementing

1. **Snapshot timing for `worker_mcp_approval`**: Should edits between *MCP request* and *human approve* also be blocked (requires updating `businesskit-web/src/automation/routes.ts`), or desktop-only for this release?
2. **Retention default**: Confirm **`365 days` default** (configurable `180` / `365` / `730` / `1095` / `forever`), keeping `agent_tasks` at 120 days.
3. **Human-edited drafts sent directly by human**: Should a brand-new manual human email/post (never agent-proposed) require an approval record, or should approval history cover every approval-gated flow + explicit approve/reject clicks?
4. **Export location / UI**: Confirm placing the History tab + CSV/JSON Export inside `/dashboard/agents/notifications/` (with actor/version badges in `NotificationBell.tsx` too).

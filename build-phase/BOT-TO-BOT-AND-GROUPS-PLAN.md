# Bot-to-Bot Collaboration, Group Bots & Session Summaries Plan

Status: planning.
Scope: App-only Bots (`is_bot = 1`), Group Bot Rooms, Bot-to-Bot Messaging/Delegation, and `agent_chat_sessions.summary` persistence & lookup.
Constraint: **Do NOT create a hardcoded `chief-of-staff` / `CEO` starter bot.** The user creates and names any coordinator/lead bot they want (e.g. `"CEO"`, `"Chief of Staff"`, `"Agency Lead"`, `"Ops"`), or lets any bot collaborate with peers and inside groups — matching Grokbot's general multi-bot & group model.

Follows: `docs/ARCHITECTURE.md`, `docs/CONTEXT.md`, `docs/DESIGN_PRINCIPLES.md`, `build-phase/BOTS-spec.md`, and `README.md` (`businesskit-agent` MCP tool parity).

---

## 1. Goals & User Experience (Grokbot Parity on BusinessKit)

1. **Session Summaries (`agent_chat_sessions.summary`)**
   - Every session in `agent_chat_sessions` gains a `summary TEXT` column so an agent/bot (or automated end-of-turn/routine pass) can store a concise summary of outcomes, decisions, and open items.
   - On new or resumed turns, bots receive **both** their durable `agents.memory` (`<= 4,000` chars) **and** a compact digest of recent session summaries (plus a lookup tool to search/read past session summaries or messages on demand).
   - Users can also view/edit a session's summary in the chat/bot session drawer.

2. **Bot-to-Bot Communication & Delegation**
   - Any bot can discover peer bots (`agent_bot_list`), create/hire new specialist bots (`agent_bot_create`), update bots (`agent_bot_update`), and **message or delegate tasks directly to another bot** (`bot_send_message` / `bot_delegate`).
   - A coordinator bot (whatever the user names it — e.g. `"CEO"`) can brief multiple bots in parallel/sequence, collect their results, check pending approvals/routine outcomes (`bot_activity_list` / `agent_tasks`), and report a consolidated answer back to the user.
   - Each delegated bot executes inside **its own** persona (`system_prompt`), `memory`, `brand_foundation`, `allowed_tools`, `provider`/`model`, and `approval_mode` — one bot's private `memory` is never injected into another bot's prompt, and send-class actions still pause as `agent_tasks` (`awaiting_approval`) instead of bypassing safety rules.

3. **Group Bots (Shared Group Conversations / "Agency HQ")**
   - Users (or a bot via tools) can create **Bot Groups** (e.g. `"Agency HQ"`, `"Launch Team"`, `"Growth Squad"`) with a name, description, optional lead bot, and member bot list.
   - Group chats appear in the Bots workspace (`/dashboard/agents/bots/`) alongside 1:1 bots.
   - Inside a group thread:
     - Multiple bots share the same conversation transcript (`agent_chat_messages` attributed by `sender_agent_id` + `sender_name`).
     - Addressing supports `@slug` / `@BotName` mentions (explicit targeting) as well as lead-bot coordination / multi-bot handoffs (e.g. Lead bot delegates or `@mentions` Scout, Matchmaker, Outreach in turn).
     - Strict hop/turn budget per user prompt (`MAX_GROUP_TURNS`, e.g. `6`), cycle protection, and live streaming + cancellation (`stop_chat_session`), with per-bot `BotAvatar` bubbles and inline approval cards.

---

## 2. Database Schema & Migrations (`UserDB` Only)

### 2.1 `src-tauri/src/db/schema/agents.rs`

1. **`agent_chat_sessions` (`L145-L172`)** — add:
   - `summary TEXT` — nullable concise markdown/text summary of the session (`<= 4,000` chars recommended).
   - `group_id TEXT` — nullable FK-by-convention to `bot_groups.id` when the session is a multi-bot group conversation (`agent_id` remains `NULL` for pure group rooms or stores the lead bot if applicable; `group_id IS NOT NULL` cleanly identifies group sessions so `list_chat_sessions` (`agent_id IS NULL AND group_id IS NULL`) never mixes group threads into generic Agent Chat history).

2. **`agent_chat_messages` (`L175-L183`)** — add:
   - `sender_agent_id TEXT` — nullable (`NULL` for `user` / legacy `assistant` messages; populated with the speaking bot's `agents.id` on 1:1 bot turns, group turns, and inter-bot messages).
   - `sender_name TEXT` — nullable snapshot of the speaking bot's display name at message time (preserves history readability even if a bot is later renamed/archived).
   - `metadata_json TEXT` — nullable JSON for lightweight attribution (`reply_to_message_id`, `mentioned_agent_ids`, `delegated_from_agent_id`, `delegation_depth`).

3. **New table: `bot_groups`** (and optional `bot_group_members` or normalized join table):
   ```sql
   CREATE TABLE IF NOT EXISTS bot_groups (
     id              TEXT PRIMARY KEY,
     profile_id      TEXT NOT NULL,
     name            TEXT NOT NULL,
     slug            TEXT NOT NULL,
     description     TEXT,
     lead_agent_id   TEXT,
     routing_mode    TEXT NOT NULL DEFAULT 'mentions_or_lead',
     max_auto_turns  INTEGER NOT NULL DEFAULT 6,
     is_active       INTEGER NOT NULL DEFAULT 1,
     is_archived     INTEGER NOT NULL DEFAULT 0,
     created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
     updated_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
   );

   CREATE TABLE IF NOT EXISTS bot_group_members (
     group_id    TEXT NOT NULL,
     agent_id    TEXT NOT NULL,
     profile_id  TEXT NOT NULL,
     role_in_group TEXT,
     sort_order  INTEGER NOT NULL DEFAULT 0,
     added_at    INTEGER NOT NULL DEFAULT (strftime('%s','now')),
     PRIMARY KEY (group_id, agent_id)
   );
   ```
   - Indexes:
     - `idx_bot_groups_profile` on `(profile_id, is_archived, updated_at DESC)`
     - `idx_bot_group_members_agent` on `(profile_id, agent_id)`
     - `idx_agent_chat_sessions_group` on `(profile_id, group_id, updated_at DESC)`

4. **Existing `agents.handoff_targets`**:
   - Already present on `agents` (`TEXT NOT NULL DEFAULT '[]'`). Keep using it as an optional allowlist:
     - Empty `'[]'` = bot can message/delegate to any active bot in the same `profile_id` (smooth Grokbot-style UX out of the box).
     - Non-empty JSON array of bot IDs/`@slug`s = restrict delegation strictly to those targets.

### 2.2 Versioned Migration & Runtime Guard

- **`src-tauri/src/db/schema_version.rs`**:
  - Bump `SCHEMA_VERSION` from `"0.0.29"` to `"0.0.30"` (and update `schema_version.rs` unit test).
  - Add `VersionMigrations` bucket `"0.0.30"` with idempotent `ALTER TABLE` + `CREATE TABLE IF NOT EXISTS` + `CREATE INDEX IF NOT EXISTS` statements for `agent_chat_sessions.summary`, `agent_chat_sessions.group_id`, `agent_chat_messages.sender_agent_id`, `agent_chat_messages.sender_name`, `agent_chat_messages.metadata_json`, `bot_groups`, and `bot_group_members`.
- **`src-tauri/src/commands/agents/tasks.rs` (`ensure_agents_bot_schema`)**:
  - Extend the runtime `pragma_table_info` guard to also ensure `agent_chat_sessions` (`summary`, `group_id`), `agent_chat_messages` (`sender_agent_id`, `sender_name`, `metadata_json`), and `bot_groups` / `bot_group_members` exist on drifted dev UserDBs.
- **Note on `list_chat_sessions` (`chat.rs`)**:
  - Update filter to `AND agent_id IS NULL AND group_id IS NULL` so group bot sessions stay in Bots workspace and don't leak into the general chat sidebar.

---

## 3. Session Summaries (`memory + session summary`)

### 3.1 Data & Rust Types

- Update `ChatSession` in `src-tauri/src/commands/agents/chat.rs`, `BOT_SESSION_COLS` & `chat_session_from_row` in `bots.rs`, `start_chat_session`, `list_chat_sessions`, and TypeScript `ChatSession` in `src/lib/types.ts` to include:
  - `summary: Option<String>`
  - `group_id: Option<String>`
- Add Tauri command `update_session_summary(session_id, summary)` (or allow editing from UI) + expose in `src/lib/ipc.ts`.

### 3.2 Prompt Injection (`Memory + Recent Session Summaries`)

In `bots.rs` (`build_bot_prompt_section`) and called by both `chat.rs` and `cli.rs`:
- Keep `<bot_memory>...</bot_memory>` (durable preferences/facts, max 4,000 chars).
- Add a compact `<recent_session_summaries>` block built via a fast single-table query:
  - Query top `N` (e.g. `8`) recent sessions for `(profile_id, agent_id)` (excluding the current session, or including prior sessions where `summary IS NOT NULL AND TRIM(summary) != ''`), ordered by `updated_at DESC`.
  - Format each line compactly: `- [YYYY-MM-DD HH:MM | sess_xxx | "Title"]: <summary>` (truncated safely to keep prompt tokens small, e.g. `<= 2,500` chars total across all listed summaries).
  - For group sessions, query recent group sessions (`WHERE profile_id = ?1 AND group_id = ?2 AND summary IS NOT NULL`) so the whole group remembers prior meetings/decisions.
- Add instruction telling the bot/agent:
  - Use `session_summary_update(summary, session_id?)` to record a concise summary of key decisions, results, and open follow-ups when wrapping up meaningful work or routines.
  - Use `session_history_lookup(agent_id_or_slug?, session_id?, query?, limit?)` whenever it needs older session summaries or message excerpts beyond the injected recent window.

### 3.3 Auto-Summary on Routine Completion (Optional / Bounded)

- In `tick_local_agent_routines_if_due` (`bots.rs`), after a scheduled routine finishes (`Ok(())`), if the bot did not already call `session_summary_update` during the turn, either save a concise fallback summary from the final assistant response (trimmed to e.g. 500 chars) or instruct routine turns in `run_message` to call `session_summary_update` alongside `bot_memory_update`.

---

## 4. Bot-to-Bot Execution Engine (`src-tauri/src/commands/agents/bots.rs` & `chat.rs`)

### 4.1 Reusable Bot Turn Runner (`run_bot_turn_headless_or_streamed`)

Currently:
- `execute_chat_turn_for_profile` (`chat.rs`) requires an `AppHandle` + streams to UI.
- `run_headless_ai_step` (`chat.rs:L2329`) runs multi-turn tool loops without `AppHandle`, but doesn't inject bot persona/memory/session-summaries, enforce `filter_tools_for_bot`, wrap untrusted output, or queue `bot_approval` tasks.

**Plan:** Extract a shared bot execution helper (usable by `bot_send_message` tool, group chat turns, and headless callers):
1. Loads target bot (`resolve_bot_for_chat`), checks `is_active = 1`.
2. Builds system prompt:
   - `build_system_prompt_with_command` (`brand_foundation` + domain instructions)
   - `build_bot_prompt_section_with_summaries` (`system_prompt` + `memory` + recent `summary` rows)
   - Explicit delegation context header if invoked by another bot (`[Delegated from @caller_slug (Caller Name) | depth=k/3]`) or group context header if invoked inside a group room.
3. Filters tools via `filter_tools_for_bot` (including `bot_memory_update`, `session_summary_update`, `session_history_lookup`, and — if `depth < MAX_DELEGATION_DEPTH` — `bot_send_message`).
4. Enforces `requires_bot_approval(&bot.approval_mode, &tool_name)`:
   - Any send/publish tool pauses into `agent_tasks` (`status = 'awaiting_approval'`, `task_type = 'bot_approval'`), referencing the caller's session or target bot's delegation session, and returns `{ awaiting_approval: true, approval_id, ... }` so the coordinator bot / group thread surfaces it to the user for approval!
5. Persists & executes the exchange (same visibility and parallelism as Grokbot):
   - For **1:1 delegation** (`bot_send_message`): persists the incoming prompt (tagged with `sender_agent_id = caller.id`, `sender_name = caller.name` in `agent_chat_messages` and `metadata_json`) and the target bot's reply into a real session on the target bot (`agent_id = target.id`, reusing the target bot's active delegation channel for that caller or creating `"From @caller: ..."`), updates `message_count`, `tokens`, `cost`, and rolls up `rollup_agent_totals` + `aggregate_agent_analytics`. That way, clicking the target bot in the sidebar shows the exact brief it received and the work it did!
   - **Parallel fan-out**: when a coordinator bot emits multiple `bot_send_message` tool calls in a single LLM turn (or a user `@mentions` multiple bots in a group), execute independent bot turns concurrently via `futures::future::join_all` (respecting the shared `cancel_flag` and depth cap).
   - For **Group chat**: appends directly into the group's `agent_chat_sessions` + `agent_chat_messages` with `sender_agent_id = bot.id`, `sender_name = bot.name`, and emits Tauri stream events (`chat-token`, `chat-tool-call`, `chat-done`) tagged with `sender_agent_id` & `sender_name` so the UI renders each bot speaking live!

### 4.2 Safety & Guardrails for Bot-to-Bot Calls

- **Max delegation depth**: `MAX_BOT_DELEGATION_DEPTH = 3` (passed through `ToolCtx` or internal runner context; once `depth >= 3`, `bot_send_message` is stripped from the target bot's tools or returns a clear stop error).
- **Cycle prevention**: track visited bot IDs in the call stack (`Vec<String>`); prevent Bot A -> Bot B -> Bot A infinite recursion in the same call chain (unless intentionally returning an answer, which happens via tool return value, not re-invoking A).
- **Allowlist respect**: if caller bot's `handoff_targets` is a non-empty JSON array, verify `target` matches an entry in `handoff_targets` (by `id` or `@slug`).
- **Cancellation propagation**: share the parent request's `Arc<AtomicBool>` cancel flag so clicking **Stop** in the UI immediately halts nested bot calls and group turns.
- **CLI-mode bots (`cli:claude`, `cli:codex`, etc.)**:
  - `mcp_server.rs` already receives `BIZKIT_BOT_ID` from `cli.rs`. Passing `depth` via `BIZKIT_DELEGATION_DEPTH` env/metadata allows CLI bots to also call `bot_send_message` and `bot_group_*` tools seamlessly through MCP!
  - If a target bot itself uses `provider = "cli:..."`, either run its CLI turn or fall back cleanly with a clear note if CLI binary is unavailable.

---

## 5. Agent Tools & `businesskit-agent` Parity

### 5.1 New Tools to Add

1. **Bot-to-Bot & Activity Tools** (`src-tauri/src/commands/agents/tools/agents.rs`):
   - `bot_send_message` — Send a message or delegate a task to another active bot by `id` or `@slug`, optionally linking a `session_id` or `group_id`, and return the target bot's reply, tool summary, and any `awaiting_approval` task IDs.
   - `bot_activity_list` — Inspect recent `agent_tasks` (scheduled routine outputs, failures, and `awaiting_approval` items) and recent bot session previews/summaries across bots so any coordinator bot can build morning briefings or status check-ins.

2. **Bot Group Tools** (`src-tauri/src/commands/agents/tools/agents.rs`):
   - `agent_bot_group_list` — List bot groups and their members (`@slug`s, lead bot, `routing_mode`, last session preview).
   - `agent_bot_group_create` — Create a bot group (e.g. `"Agency HQ"`) with `name`, `description`, `member_bots` (array of bot IDs or `@slug`s), optional `lead_bot`, and `routing_mode` (`"mentions_or_lead"` | `"mentions_only"` | `"round_robin"`). Automatically creates/opens its initial group chat session.
   - `agent_bot_group_update` — Update group name, description, lead bot, routing mode, `max_auto_turns`, active status, or add/remove member bots.

3. **Session Summary & History Tools** (`src-tauri/src/commands/agents/tools/agents.rs`):
   - `session_summary_update` — Update `agent_chat_sessions.summary` for the current session (or a specified `session_id` owned by this profile/bot). Max 4,000 chars.
   - `session_history_lookup` — Search/list past sessions (`id`, `title`, `agent_id`, `group_id`, `summary`, `updated_at`, `message_count`) and optionally read the last `N` messages of a specific `session_id` (capped for token safety).

### 5.2 Parity Rules (`businesskit-agent`)

Per `README.md` and `test_registry_parity_with_agent_tools_json` (`src-tauri/src/commands/agents/tools/mod.rs:L2886`):
- Every tool added to `tools::registry()` MUST also be added to:
  - `../businesskit-agent/src/tools/agents.ts` & `../businesskit-agent/src/tools/index.ts`
  - `../businesskit-agent/tools.json` (via `npm run tools:json`)
  - `../businesskit-agent/dist/server.js` (via `npm run build`)
- For `bot_send_message`:
  - In-app (`chat.rs` / `bots.rs`) and `mcp_server.rs` (when a Tauri/Turso bot runtime is running) execute the live turn via the Rust bot runner; in standalone `businesskit-agent` CLI without an LLM runner, either expose it as app/MCP-only (exempted alongside `bot_memory_update` in `test_registry_parity_with_agent_tools_json`) OR document clearly if standalone MCP delegates via a configured provider key. **Recommended:** Check whether `bot_send_message` should follow `bot_memory_update` (outside `registry()`, injected only for `is_bot = 1` + handled in `mcp_server.rs` so external Claude/Codex CLIs running inside BusinessKit can also call it) or sit in `registry()` so non-bot Agent Chat can also talk to bots! Putting `bot_send_message` + `bot_activity_list` + `agent_bot_group_*` + `session_*` in `registry()` (with `bot_send_message` either exempted in standalone CLI or backed by `resolve_provider` in Rust `mcp_server.rs`) lets **both** in-app Agent Chat and Bots talk to any bot & manage groups.

---

## 6. Group Conversation Turn Orchestration (`bots.rs` / `chat.rs`)

When a user sends a message in a **Group Session** (`session.group_id = Some(gid)`):

1. Load `bot_groups` row + ordered active `bot_group_members` (`AgentRow`s).
2. Persist user message to `agent_chat_messages` (`role = 'user'`, `sender_agent_id = NULL`).
3. **Target Resolution**:
   - Parse explicit `@slug` / `@name` mentions in the user message matching group members.
   - **Case 1 (Explicit `@mentions` present)**: run each mentioned member bot (sequentially in mention order, or parallel research followed by response) against the shared group transcript.
   - **Case 2 (No `@mention` in user message)**:
     - If `group.lead_agent_id` is set and active: run the **lead bot** first. Inside its turn, the lead bot has `bot_send_message` (can consult/delegate to peers quietly or `@mention` peers in its reply to hand the floor to them in the group!).
     - If no `lead_agent_id` is set:
       - If `routing_mode == "round_robin"`: run active members in `sort_order`.
       - Else (`"mentions_or_lead"`): run a lightweight router or prompt user / default to first active member; if a bot's reply contains `@peer_slug`, automatically trigger `@peer_slug` next!
4. **Bot-to-Bot Chaining in Group**:
   - Whenever a bot finishes speaking in the group, inspect its response for `@slug` mentions of *other* group members (and/or explicit `handoff` markers).
   - Queue newly mentioned group members up to `group.max_auto_turns` (hard-capped at e.g. `8`, default `6`) and stopping immediately if:
     - `cancel_flag` is triggered,
     - turn budget is reached,
     - a bot explicitly concludes without mentioning another bot, or
     - the same bot would be re-triggered in an unproductive loop (cap max turns per individual bot per user prompt to e.g. `2`).
5. **Streaming Events for Multi-Bot Threads**:
   - Emit `chat-turn-start` (or include `sender_agent_id`, `sender_name`, `sender_slug` in `TokenEvent`, `ToolCallEvent`, `DoneEvent`) + a final `group-turn-complete` event so the UI knows when a single bot finishes vs when the whole multi-bot wave is done.
   - Each bot's reply is persisted as its own `agent_chat_messages` row (`role = 'assistant'`, `sender_agent_id`, `sender_name`, `tool_calls_json`), so refreshing the page reconstructs the exact multi-bot conversation.

---

## 7. Tauri Commands, IPC & Frontend UI (`src/`)

### 7.1 Rust Tauri Commands (`src-tauri/src/commands/agents/bots.rs` & `lib.rs`)

Add and register in `tauri::generate_handler!`:
- `list_bot_groups()`
- `create_bot_group(data)`
- `update_bot_group(data)`
- `delete_bot_group(id)`
- `open_bot_group_session(group_id)`
- `new_bot_group_session(group_id)`
- `list_bot_group_sessions(group_id)`
- `update_chat_session_summary(session_id, summary)`

Update existing:
- `CreateBotInput` / `UpdateBotInput` in `bots.rs`: expose optional `handoff_targets` (`Vec<String>` or JSON string) so users can optionally lock down which bots a given bot can talk to (empty = any active bot).
- `get_chat_history` in `chat.rs`: return `sender_agent_id`, `sender_name`, `metadata_json` on `ChatMessage`.
- `list_bot_sessions` / `open_bot_session` / `new_bot_session`: select and return `summary` and `group_id`.

### 7.2 Frontend Types & IPC (`src/lib/types.ts`, `src/lib/ipc.ts`, `src/lib/agent-config.ts`)

- Update `ChatSession` (`summary`, `group_id`) and `ChatMessage` (`sender_agent_id`, `sender_name`, `metadata_json`) in `src/lib/types.ts`.
- Add `BotGroupRow`, `BotGroupMember`, `CreateBotGroupInput`, `UpdateBotGroupInput` in `src/lib/types.ts`.
- Add IPC wrappers in `src/lib/ipc.ts` (`safeInvoke` 1500ms for lists, `invoke` for mutations) and module-level session caches in `src/lib/agent-config.ts`.

### 7.3 UI in `src/routes/dashboard/agents/bots/index.tsx` & New Group SlideOver

1. **Left Rail (Roster)**:
   - Add a **Groups** section / filter pill (`All`, `Bots`, `Groups`, plus existing domain & App filters) and a **"+ New Group"** action alongside **"+ New Bot"**.
   - Group rows show stacked mini `BotAvatar`s, group name, member count badge, last message preview, and aggregated pending approvals count.
2. **Group Chat Thread & Composer**:
   - Header shows group name, overlapping member `BotAvatar` pills (click to inspect/edit members), **Lead bot** badge (if set), **Sessions & Summaries** drawer button, and **New session** button.
   - Message bubbles in group threads show the speaking bot's `BotAvatar` + `sender_name` badge (`@slug`) above each assistant message, plus inline `agent_tasks` approval cards attributed to the bot that requested the send/publish.
   - Live streaming indicator displays *which* bot is currently thinking/calling tools (e.g., `"Scout is checking Instagram…"` -> `"CEO is consolidating…"`).
   - Composer supports **`@` mention autocomplete popover** for group members (and peer bots in 1:1 mode if the bot wants to delegate).
3. **Session History + Summary Drawer / Modal**:
   - In the Bots workspace (both 1:1 bots and Groups), add a session switcher / history popover showing each session's `title`, `updated_at`, and **`summary`** (editable or refreshable), so users can see what each routine or past conversation accomplished at a glance.
4. **`src/components/agents/BotEditorSlideOver.tsx`**:
   - Add optional **Can message / delegate to (`handoff_targets`)** multi-select (`Any active bot` by default, or specific `@slug`s).
   - Keep `STARTER_BOTS` unchanged (no hardcoded `chief-of-staff` starter bot).
5. **New `src/components/agents/BotGroupEditorSlideOver.tsx`**:
   - Create / edit group: Name, Description, Member Bots checklist, Optional Lead Bot selector, Routing mode (`Mentions or Lead`, `Mentions only`, `Round robin`), Max auto-turns slider (`1..8`), Delete/Archive group.

---

## 8. Implementation Order & Verification Plan

### Step-by-Step Build Order

1. **Schema & Migrations**:
   - Update `src-tauri/src/db/schema/agents.rs`, `src-tauri/src/db/schema_version.rs` (`0.0.30`), and `ensure_agents_bot_schema` in `tasks.rs`.
   - Update `ChatSession`, `ChatMessage`, `BOT_SESSION_COLS`, `list_chat_sessions`, `get_chat_history`.
2. **Session Summaries (`summary` + lookup)**:
   - Implement `session_summary_update`, `session_history_lookup`, `update_chat_session_summary`, and prompt injection of recent session summaries alongside `bot_memory` in `bots.rs` (`build_bot_prompt_section`).
3. **Bot-to-Bot Runner & Tools**:
   - Extract shared bot turn runner in `chat.rs`/`bots.rs` with depth/cycle/approval/cancellation guards.
   - Implement `bot_send_message` and `bot_activity_list`.
4. **Group Bots Backend**:
   - Implement `bot_groups` + `bot_group_members` CRUD Tauri commands (`bots.rs`), `agent_bot_group_*` tools (`tools/agents.rs`), and multi-bot turn orchestration in `chat.rs` (`execute_chat_turn_for_profile` branch for `group_id`).
   - Register commands in `src-tauri/src/lib.rs` and wire CLI `mcp_server.rs` (`BIZKIT_BOT_ID` / `BIZKIT_DELEGATION_DEPTH`).
5. **`businesskit-agent` Parity**:
   - Mirror new shared tools in `../businesskit-agent/src/tools/agents.ts`, regenerate `tools.json` (`npm run tools:json`), rebuild `dist/server.js` (`npm run build`), and verify `test_registry_parity_with_agent_tools_json`.
6. **Frontend UI (`src/`)**:
   - Update `types.ts`, `ipc.ts`, `agent-config.ts`, `AgentToolsPicker.tsx`, `BotEditorSlideOver.tsx`, create `BotGroupEditorSlideOver.tsx`, and update `src/routes/dashboard/agents/bots/index.tsx` (`@` mentions, group threads, per-bot message attribution, session summary drawer).
7. **Testing & Verification**:
   - Rust unit & E2E tests (`cargo test --lib commands::agents` & `cargo test --lib db::`):
     - `0.0.29 -> 0.0.30` migration + drifted DB `ensure_agents_bot_schema` test.
     - `session_summary_update` + `session_history_lookup` + prompt injection (`memory` + `summary`) test.
     - Bot-to-bot `bot_send_message` E2E with mock HTTP LLM server: verifies isolated memories, tool scoping, `requires_bot_approval` queuing `awaiting_approval`, recursion depth limit, and `handoff_targets` enforcement.
     - Group chat E2E with mock HTTP LLM server: verifies `@mention` routing, bot-to-bot chaining in group, `max_auto_turns` cap, `sender_agent_id` persistence, and `list_chat_sessions` exclusion.
     - `test_registry_parity_with_agent_tools_json` + `businesskit-agent` `npm test`.
   - Frontend build/typecheck (`npm run build` / `tsc`) and live Tauri app verification (`npm run tauri dev` — creating a custom coordinator bot e.g. `"CEO"`, creating a group, having bots hire/message each other, verifying inline approvals and session summaries).

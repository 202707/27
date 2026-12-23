# Bots — Chat With Your Configured Agents, Routines Local or Cloud (Instruction File for Claude Code)

Status: planning. Follow CONTEXT.md, DESIGN_PRINCIPLES.md, CODEBASE.md (rule #8 businesskit-agent parity).
Related: AUTOMATION-spec.md (the cloud runner also runs bot routines, §7), MCP-SURFACES-spec.md (tool contract), the Bot-to-Bot Collaboration plan + BOT-COLLAB-addendum.md (groups, delegation, session summaries).
Verify every "check in code" item before building on it.

## 1. What it is

A **bot** is a configured agent you open and chat with like a teammate: its own role, tools, instructions, memory and chat sessions. Feel of Grok Bot / Meta Muse; difference: it already knows the business (same toolbelt, same approvals).

- Stored as an `agents` row with `is_bot = 1`. `mode='chat'`, `flow_steps = NULL`, `trigger_type='manual'`.
- **Chat happens in the app**, through the existing agent chat engine. **Routines** (scheduled bot turns) run locally or in the cloud with the same scheduler-of-record rules as automations (§7). Bots are never exposed as tools to remote MCP clients (§3).
- Lives as a **Bots** page inside the Agents app. Not a new app, no `ALL_APPS` entry.
- Opening a bot **resumes its last session**. The user can start a fresh session any time; the bot's memory carries over.

## 2. Schema: five columns, nothing else

On `agents`:

- `is_bot INTEGER NOT NULL DEFAULT 0`
- `memory TEXT` (nullable)
- `cms_id TEXT`, `cms_slug TEXT` (nullable): same pair and same meaning as on `agent_commands`.

On `agent_chat_sessions`:

- `agent_id TEXT` (nullable). Existing sessions stay NULL. Any agent chat may set it; bots always do.

Why each:

- `is_bot`: bots and background agents are both `flow_steps IS NULL` + `mode='chat'`; nothing else separates them, and lists, dispatcher and MCP need the filter.
- `memory`: per-bot, written by the bot, small. Not `trigger_config` (holds `activated_at`, `webhook_token_hash`, pause and cost keys; a memory rewrite would race with those). Not `brand_foundation` (profile-wide, already the shared layer).
- `cms_id` / `cms_slug`: which app this bot belongs to (same pair and meaning as on `agent_commands`). Used only to group and filter bots in the UI, e.g. show the Shop bots inside the Shop app. It is a label, not a permission boundary: a bot can still read any profile data through its tools and search. What it may touch is set by `allowed_tools`, `domain` and `approval_mode`.
- `agent_id`: ties sessions to a bot so "resume last session" is one query.

Rules:

- Fresh UserDBs: add the columns to `CREATE TABLE` in `db/schema/agents.rs`.
- Existing UserDBs: `MIGRATIONS_SQL` entries `ALTER TABLE ... ADD COLUMN ...`. Safe to run twice; must work on drifted dev UserDBs (§9 #2).
- No avatar column (derive from id). No new tables. No new index until a query is measurably slow (`idx_agent_chat_sessions_profile` already covers profile + `updated_at`).

## 3. Bots stay out of everything else (must)

- Agents list and Automation list: `is_bot = 0`. Bots page: `is_bot = 1 AND is_archived = 0`.
- Cloud Worker (AUTOMATION-spec): `/webhook/:id`, the Automation list and the `automation_*` MCP tools exclude / reject `is_bot = 1`. The dispatcher includes a bot only for a cloud routine (`trigger_type='cron'` and `is_published = 1`, §7). Bot tools exist inside the cloud runner for bot runs only; they are never on the Worker MCP or repo MCP, and bot `memory` is never returned over MCP.
- `cms_id` / `cms_slug` are a UI grouping label only. The cloud runner and MCP ignore them; they never restrict or grant tool access.
- `businesskit-agent` (rule #8): any query that lists agents adds `is_bot = 0`. Additive columns with defaults don't break it.

## 4. Sessions

- A bot has many sessions in `agent_chat_sessions` + `agent_chat_messages`, linked by `agent_id`.
- **Open a bot:** load the newest session for that `agent_id` (`ORDER BY updated_at DESC LIMIT 1`); if none, create one. **New session** button creates a fresh one and makes it the newest. Nothing is auto-archived or deleted.
- A new session starts with an empty thread but the same memory and instructions.
- Context per turn = role / `system_prompt` + `brand_foundation` + `memory` + the last N messages of this session (not the full history). Pick N; check in code.
- Roster preview = newest session's `last_message_preview`; order bots by that session's `updated_at`. Cost/tokens roll up through the existing session and `agent_analytics` code.
- Session history list (switch to an older session) is P2.

## 5. Memory

- `agents.memory`: short markdown, **≤ 4,000 chars**, enforced in Rust.
- Stable things only: preferences, decisions, recurring context, what it did and why. Never changing facts (stock, balances, prices: call tools). Never secrets (keys, passwords, card numbers).
- Prompt order: role / `system_prompt` → `brand_foundation` → labelled memory block → thread tail. The memory block says: "may be stale; verify current data with tools."
- Knowledge comes from tools and search over the user's data, not from a stored document. Tool results that contain mail bodies, reviews or form submissions stay wrapped as untrusted data (MCP-SURFACES §3).
- Set `cms_id` / `cms_slug` exactly the way `agent_commands` does today. Mirror it; don't invent a second behaviour.
- Tool `bot_memory_update(memory)`: replaces the whole text. Rust rejects > cap with "condense and retry". Only for callers with `is_bot=1`, and only edits its own row. Show an "Updated memory" line in the thread.
- Parity: implemented in Rust (app) and in TS (cloud runner). Listed in `tools.json` with no MCP surfaces, so it never appears on the Worker MCP or repo MCP; the cloud runner imports the TS implementation directly. The parity test still checks names and schemas.
- UI: bot settings has a Memory panel (view, edit, "Forget everything") and an "App" picker (sets `cms_id` / `cms_slug`). One bot's memory is never injected into another; handoffs pass explicit text.

## 5b. Reading other bots (coordinator use)

- `bot_context_get(bot, sessions_limit?)`: read-only. Returns the target bot's `agents.memory` plus its latest session summaries (`agent_chat_sessions.summary`, with title and date). A coordinator (e.g. the user's "CEO" bot) calls it before briefing or reporting. `agent_chat_sessions.summary` is added by the collaboration plan; don't add it twice.
- Allowed for any target the caller may delegate to (`handoff_targets`; empty = any active bot in the profile). Raw message history is not included; `session_history_lookup` keeps its narrower scope (own sessions, own groups, own delegations).
- Memory is never injected into another bot's prompt automatically. This is an explicit read, and the returned text is wrapped as untrusted data because it holds model-written text.
- Works in the app and in the cloud runner (DB read only).

## 6. UI (Agents app → Bots)

Layout, matching the reference screenshot:

- Left rail: search, "+" new bot, a top row of the 3–4 most recent bots as large avatar tiles, then a list (avatar, name, last-message preview, unread dot). **Filter chips** above the list from `agents.domain` (All, Inbox, CRM, Shop, …), plus an app filter from `cms_id` / `cms_slug`. Signed-in user at the bottom.
- Right: header chip (avatar + name) with "New session", the session thread with time dividers, composer (attach "+", mic only if voice already exists in the app).
- Avatars: our own deterministic SVG blobs from the bot id (shape, colour, eyes). Do not copy another product's mascots.
- New bot / edit SlideOver: name, one-line role, domain, **tool picker (`allowed_tools`)**, `approval_mode` (default `ask`), model/provider, App (`cms_id` / `cms_slug`), memory. Starter bots (Bookkeeper, Inbox, Stock, Social, Content) from templates so the first visit is not empty.
- Send-class actions never run in the thread: they appear as inline approval cards backed by `agent_tasks` `awaiting_approval`, same as the existing approvals.
- Activity line ("Drafting…", "Checking stock…") from stream/tool events. Not stored.
- Usual rules: SSG only, `useVisibleTask$` tracking `activeProfileId`, `safeInvoke` 1500 ms, module-level session cache, `useNavigate()`, file-header banners, types in `types.ts`.

Not in v1: Share, voice, WhatsApp / Telegram. Group chats and @mentions are in the collaboration plan. Routine results appear as bot-first messages with an unread dot (§7).

## 7. Routines: scheduled bot turns, local or cloud

A routine is a scheduled turn of the bot with a saved prompt ("every morning, check the other bots and brief me").

- Stored on the bot's own `agents` row with existing columns: `trigger_type='cron'`, `schedule_cron`, `schedule_tz` (explicit, never the `'UTC'` default), `user_prompt` as the routine prompt. One routine per bot in v1. Check how local routines store this today and mirror it (§9 #10). No new columns.
- **One scheduler of record per bot: the existing `agents.is_published`.** `0` = local (desktop or mobile background tick; default; no Cloudflare needed), `1` = published to the Worker (needs a connected Cloudflare account). No second flag. Local is the default because the cloud costs money (Workers plus the user's provider key) and some users never deploy a site.
- **Same atomic claim as AUTOMATION-spec §4b** from every runner: insert an `agent_tasks` row with `idempotency_key = cron-<agent_id>-<slot_ts>`, `ON CONFLICT DO NOTHING`, check the affected-row count. The local tick, the mobile tick and the Worker dispatcher must all use it, or a bot routine will run twice.
- **A run** builds the same prompt as chat (role, `brand_foundation`, `memory`, recent session summaries) and runs the bot's tool loop with its own `allowed_tools` and `approval_mode`. Then:
  - appends the result as an assistant message to the bot's newest session (creates one if none), so it is there when the user opens the bot;
  - may call `session_summary_update` and `bot_memory_update`;
  - writes an `agent_tasks` row (`task_type='bot_routine'`) with status, tokens, cost, error and `is_read=0`, which drives the bell and the roster unread dot. No new column.
- Send-class actions never execute in a routine (no human present): they queue `awaiting_approval`. Routine turns obey the same delegation budgets (fan-out, turns, cost) as chat.
- **Auto-pause after 5 consecutive failed runs stops the routine only.** Clear `next_run_at` and set `trigger_config.auto_paused_at` + reason; leave `is_active` **and `is_published`** alone (flipping `is_published` to 0 would silently move a cloud routine to local on re-enable). Both schedulers skip rows with `next_run_at` NULL, so nothing runs while paused. `is_active = 0` is reserved for "not activated by the human" (e.g. a bot created by a bot) and hides the bot from chat and delegation, so a failing routine must not make the bot unreachable for the coordinator. Re-enabling the routine clears the pause and sets `activated_at`.
- **Missed slots** (app closed, laptop asleep): catch up once with the latest missed slot, never one run per missed slot (same policy as local automations, MOBILE-BACKGROUND phase 2). A weekend closed must not mean six morning briefs and six LLM bills.
- **Cloud runner**: the shipped autonomous loop (`flow_steps = NULL`, `mode='chat'`) plus a TS port of the bot prompt builder (one shared prompt fixture tested against both Rust and TS), and these runner-internal tools: `bot_memory_update`, `session_summary_update`, `session_history_lookup`, `bot_context_get`, `bot_activity_list`. Provider keys come only from the profile's `connections` rows in Turso (never Worker secrets or env). Delegation (`bot_send_message`) in the cloud is a child Workflow via the shipped `automation.handoff`, with the same depth, fan-out and turn budgets from the addendum. Ship it after single-bot cloud routines work.
- The routine is the same bot: same memory and sessions in Turso, so what a cloud run wrote is there when the app opens, and the reverse. A routine may append while the user is chatting in that session; messages are append-only, so this is safe.
- A bot created or changed by another bot has `is_active=0` and no routine until the human turns it on in the app (same rule as `automation_create`).

## 8. Phases

- **P1:** columns + migration, `is_bot` filters (§3), Bots page (roster, domain chips, create/edit, resume-last-session, new session), memory column + `bot_memory_update` + Memory panel, App tag. Collaboration plan items (summaries, `bot_send_message`, groups) follow its own order plus the addendum.
- **P2:** local routines wired to the roster (bot-first messages, unread dot, `bot_routine` rows, shared claim), `bot_context_get`, starter bots, session history list, activity lines, inline approval polish, per-bot cost view.
- **P3:** cloud routines (`is_published = 1`) inside the single `businesskit-web` Worker: TS prompt builder, runner-internal bot tools, dispatcher change, then cloud delegation. Build and test it now behind a `CLOUD_BOT_ROUTINES_ENABLED` flag (off). Turn the flag on, and re-enable the Publish switch for bots, only after the Automation desktop-deploy gate and the manual UI pass both pass.

## 9. Check in code / verify before starting

1. How the Agents app chat picks an agent and creates sessions today; every place that inserts into `agent_chat_sessions` (set `agent_id` when the agent is known). Check what `staff_id` means so the two don't overlap.
2. Migration mechanism for `ALTER TABLE` (`Migration` type, `schema_version.rs`) and behaviour on drifted dev UserDBs.
3. How `agent_commands` uses `cms_id` / `cms_slug` (what it points to, id vs slug precedence, what happens when the target is deleted) so bots reuse the same App picker and filter.
4. Every place that lists agents: Rust commands, UI queries, `businesskit-agent`, Worker dispatcher, `automation_*` tools. Add the `is_bot` filter to each.
5. How the Rust↔`tools.json` parity test treats tools that exist in Rust and in the cloud runner but on no MCP surface.
6. Message window N for cost.
7. Agents app route structure and where a "Bots" page fits.
8. Whether `agent_commands` slash commands apply to bots.
9. `is_active` for bots = activated by the human (see §7). Routine pause is separate (`next_run_at` NULL + `trigger_config.auto_paused_at`). Confirm the shipped auto-pause (`is_active = 0`) and change it.
10. How `tick_local_agent_routines_if_due` stores and claims routines today (which columns, whether it already uses the `idempotency_key` claim), and how the mobile background tick (MOBILE-BACKGROUND-spec) does the same. All runners must share one claim.
11. Worker dispatcher query: how to include `is_bot=1` only when `trigger_type='cron'` and `is_published=1`, while `/webhook`, Automation list and `automation_*` keep excluding bots.
12. Cloud delegation currently polls the child about every 2 s, one Workflow step per poll (Free plan: 1,024 steps per instance). Prefer the child calling `sendEvent` on the parent with the parent in `waitForEvent` plus a timeout, or back off the polling and cap the total wait; on timeout return `partial`.
13. A bot with `allowed_tools = []` was sent every Worker tool definition (about 23k input tokens per turn). Decide what empty means in Rust and in the cloud; recommended: scope by `domain` when empty, and require an explicit list for bots created by bots.

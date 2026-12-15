# Bots — Chat With Your Configured Agents, App Only (Instruction File for Claude Code)

Status: planning. Follow CONTEXT.md, DESIGN_PRINCIPLES.md, CODEBASE.md (rule #8 businesskit-agent parity).
Related: AUTOMATION-spec.md (cloud runner, must ignore bots), MCP-SURFACES-spec.md (tool contract).
Verify every "check in code" item before building on it.

## 1. What it is

A **bot** is a configured agent you open and chat with like a teammate: its own role, tools, instructions, memory and chat sessions. Feel of Grok Bot / Meta Muse; difference: it already knows the business (same toolbelt, same approvals).

- Stored as an `agents` row with `is_bot = 1`. `mode='chat'`, `flow_steps = NULL`, `trigger_type='manual'`.
- **App only.** Runs in the desktop app through the existing agent chat engine. No Cloudflare Worker, no Workflow, no MCP exposure (§3).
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
- `memory`: per-bot, written by the bot, small. Not `trigger_config` (holds `runner`, `activated_at`, `webhook_token_hash`; a memory rewrite would race with those). Not `brand_foundation` (profile-wide, already the shared layer).
- `cms_id` / `cms_slug`: which app this bot belongs to (same pair and meaning as on `agent_commands`). Used only to group and filter bots in the UI, e.g. show the Shop bots inside the Shop app. It is a label, not a permission boundary: a bot can still read any profile data through its tools and search. What it may touch is set by `allowed_tools`, `domain` and `approval_mode`.
- `agent_id`: ties sessions to a bot so "resume last session" is one query.

Rules:
- Fresh UserDBs: add the columns to `CREATE TABLE` in `db/schema/agents.rs`.
- Existing UserDBs: `MIGRATIONS_SQL` entries `ALTER TABLE ... ADD COLUMN ...`. Safe to run twice; must work on drifted dev UserDBs (§9 #2).
- No avatar column (derive from id). No new tables. No new index until a query is measurably slow (`idx_agent_chat_sessions_profile` already covers profile + `updated_at`).

## 3. Bots stay out of everything else (must)

- Agents list and Automation list: `is_bot = 0`. Bots page: `is_bot = 1 AND is_archived = 0`.
- Cloud Worker (AUTOMATION-spec): dispatcher query, `/trigger`, `/webhook/:id`, `automation_*` MCP tools all exclude / reject `is_bot = 1`. Bot `memory` is never returned over the Worker MCP.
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
- Parity: app-only tool. Add to `tools.json` with `surfaces: ["app"]` or exempt it in the Rust parity test (mirror how `profile_list` / `profile_switch` are exempt the other way). Must not appear on the Worker MCP.
- UI: bot settings has a Memory panel (view, edit, "Forget everything") and an "App" picker (sets `cms_id` / `cms_slug`). One bot's memory is never injected into another; handoffs pass explicit text.

## 6. UI (Agents app → Bots)

Layout, matching the reference screenshot:
- Left rail: search, "+" new bot, a top row of the 3–4 most recent bots as large avatar tiles, then a list (avatar, name, last-message preview, unread dot). **Filter chips** above the list from `agents.domain` (All, Inbox, CRM, Shop, …), plus an app filter from `cms_id` / `cms_slug`. Signed-in user at the bottom.
- Right: header chip (avatar + name) with "New session", the session thread with time dividers, composer (attach "+", mic only if voice already exists in the app).
- Avatars: our own deterministic SVG blobs from the bot id (shape, colour, eyes). Do not copy another product's mascots.
- New bot / edit SlideOver: name, one-line role, domain, **tool picker (`allowed_tools`)**, `approval_mode` (default `ask`), model/provider, App (`cms_id` / `cms_slug`), memory. Starter bots (Bookkeeper, Inbox, Stock, Social, Content) from templates so the first visit is not empty.
- Send-class actions never run in the thread: they appear as inline approval cards backed by `agent_tasks` `awaiting_approval`, same as the existing approvals.
- Activity line ("Drafting…", "Checking stock…") from stream/tool events. Not stored.
- Usual rules: SSG only, `useVisibleTask$` tracking `activeProfileId`, `safeInvoke` 1500 ms, module-level session cache, `useNavigate()`, file-header banners, types in `types.ts`.

Not in v1: proactive messages, @mentions, Share, group chats, voice, WhatsApp / Telegram, anything cloud.

## 7. Proactive messages (later, app only)

A bot can speak first only while the app is open (local ticker) or on app open ("while you were away", from local routines). Build after reactive chat is solid. Cloud and WhatsApp are out of scope because the Worker excludes bots.

## 8. Phases

- **P1:** five columns + migration, `is_bot` filters everywhere (§3), Bots page (roster, domain chips, create/edit, resume-last-session, new session), memory column + `bot_memory_update` + Memory panel, App tag (`cms_id` / `cms_slug`).
- **P2:** starter bots, session history list, activity lines, inline approval polish, per-bot cost view.
- **P3:** proactive messages, group chats, @mentions, only on user demand.

## 9. Check in code / verify before starting

1. How the Agents app chat picks an agent and creates sessions today; every place that inserts into `agent_chat_sessions` (set `agent_id` when the agent is known). Check what `staff_id` means so the two don't overlap.
2. Migration mechanism for `ALTER TABLE` (`Migration` type, `schema_version.rs`) and behaviour on drifted dev UserDBs.
3. How `agent_commands` uses `cms_id` / `cms_slug` (what it points to, id vs slug precedence, what happens when the target is deleted) so bots reuse the same App picker and filter.
4. Every place that lists agents: Rust commands, UI queries, `businesskit-agent`, Worker dispatcher, `automation_*` tools. Add the `is_bot` filter to each.
5. How the Rust↔`tools.json` parity test treats an app-only tool.
6. Message window N for cost.
7. Agents app route structure and where a "Bots" page fits.
8. Whether `agent_commands` slash commands apply to bots.
9. Meaning of `is_active` for bots (hidden from roster vs paused).

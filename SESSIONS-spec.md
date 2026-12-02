# Agent Sessions — Hosted Chat, Local CLI & PTY Terminal Sessions

Related: [BOTS-spec.md](./BOTS-spec.md), [AUTOMATION-spec.md](./AUTOMATION-spec.md), [MCP-SURFACES-spec.md](./MCP-SURFACES-spec.md).

## 1. Overview

`agent_chat_sessions` + `agent_chat_messages` back all interactive AI sessions in the desktop app across three execution modes:

| Mode | `mode` column | Engine | Streaming / Transport |
|---|---|---|---|
| **Hosted Chat** | `'hosted'` | Direct API / OpenRouter / Gemini / Anthropic / OpenAI / Groq / DeepSeek / Mistral / xAI | Tauri events (`chat-token`, `chat-tool-call`, `chat-done`, `chat-error`) |
| **CLI Turn** | `'cli'` | Single-turn spawn with resume ref (`cli_claude`, `cli_antigravity`, `cli_codex`) | `--resume` / `--conversation`, emits same Tauri chat events |
| **PTY Terminal** | `'pty'` (ID `pty-*`) | Live interactive PTY via `portable_pty` + `xterm.js` | `start_terminal_session`, `write_terminal_input`, `resize_terminal_session`, `stop_terminal_session` |

## 2. Schema (`src-tauri/src/db/schema/agents.rs`)

- **`agent_chat_sessions`**
  - Identity & scoping: `id`, `profile_id`, `user_id`, `staff_id`, `agent_id` (nullable — `NULL` for general workspace sessions, set to `agents.id` for bot sessions).
  - Execution config: `title`, `mode` (`'hosted' | 'cli' | 'pty'`), `provider`, `model`, `domain`, `cli_resume_ref`.
  - Metering & preview: `total_tokens`, `prompt_tokens`, `completion_tokens`, `reasoning_tokens`, `prompt_cost`, `completion_cost`, `reasoning_cost`, `total_cost`, `message_count`, `tool_call_count`, `last_message_preview`.
  - Flags & timestamps: `is_pinned`, `is_saved`, `created_at`, `updated_at`.
- **`agent_chat_messages`**
  - `id`, `session_id`, `role`, `content`, `tool_calls_json`, `created_at`.

Schema migrations live in `src-tauri/src/db/schema_version.rs` (for example `agent_chat_sessions_agent_id_v1` in `0.0.27`), with runtime safety guards in `ensure_agents_bot_schema` (`src-tauri/src/commands/agents/tasks.rs`).

## 3. Session Scoping: General vs Bot Sessions

- **Main Agents Workspace (`/dashboard/agents/`) & Global Sidebar (`AgentChatSidebar.tsx`)**:
  - `list_chat_sessions` queries `WHERE agent_id IS NULL` so bot threads stay isolated to their bot.
  - Draft reuse (`start_chat_session`): reuses an empty 0-message non-PTY draft matching `(profile_id, mode, COALESCE(agent_id, ''))`.
- **Bots Workspace (`/dashboard/agents/bots/`)**:
  - `open_bot_session(bot_id)` loads the newest session (`WHERE profile_id = ?1 AND agent_id = ?2 ORDER BY updated_at DESC LIMIT 1`) or creates one via `create_bot_session_row`.
  - `list_bot_sessions(bot_id)` returns up to 50 sessions (`hosted`, `cli`, and `pty`) linked to that `agent_id`.
  - `start_chat_session(..., agentId)` and `start_terminal_session(..., agentId)` both persist `agent_id = bot.id` so Hosted, CLI, and PTY sessions stay grouped under that bot.
  - Both hosted `send_chat_message` and CLI `run_cli_turn` load the bot via `resolve_bot_for_chat` and inject `build_bot_prompt_section(bot)` (role, instructions, memory).

## 4. UI Surfaces & Tab Synchronization

- **Components (`src/components/agents/`)**:
  - `NewChat.tsx`: `[+]` split-combo menu offering Hosted Chat, Local CLI (`Antigravity CLI`, `Claude Code CLI`, `Codex CLI`), and Desktop Terminal PTY (`Terminal · Claude`, `Terminal · Codex`, `Terminal · Antigravity`).
  - `ChatCompose.tsx` & `CliCompose.tsx`: shared compose controls (slash `/commands` via `CommandSelector.tsx`, `+ Attach`, Model Switcher, Effort, Auto Execution mode via `AgentComposerPopovers.tsx`, Send / Stop).
  - `PtyTabBar.tsx` & `AgentTerminalPanel.tsx`: persistent multi-tab PTY switcher and `xterm.js` canvas.
  - `AgentSessionsSidebar.tsx`: grouped/pinned/saved session history with rename, pin, save, and delete (`delete_chat_session`).
- **Workspace Rules**:
  - **`/dashboard/agents/`**: when PTY tabs are active, `<PtyTabBar showAddButton={false} />` renders inline inside the top `.agent-header` row alongside `[Domain]` and `[+]` for maximum vertical screen height. Switching, closing, or stopping a PTY tab updates `currentSessionId`, `currentSessionTitle`, and `setCachedActiveSessionId` so `AgentSessionsSidebar` always highlights the active session in both directions.
  - **`/dashboard/agents/bots/`**: the top header uses `var(--surface-2)` with icon-only Sessions & Settings buttons, hover-to-delete on session rows, `<NewChat />` for Chat/CLI/PTY creation, and a hover-revealed `<PtyTabBar />` (`bots-top-zone:hover`) under the bot header so PTY terminals keep full height without resize jitter.
  - **Mobile**: CLI & PTY modes are hidden on mobile/touch viewports; sessions filter down to hosted chat.

## 5. CLI Model Defaults & Antigravity

- **Antigravity (`cli_antigravity` / `agy`)**:
  - Supported models in `src/lib/agent-config.ts` & `src-tauri/src/commands/agents/cli.rs`:
    - `cli:antigravity:gemini-4-hydrogen` (**Default**, tiers: Low / Medium / High / Extra -> `-xhigh`)
    - `cli:antigravity:gemini-4-carbon` (tiers: Low / Medium / High)
    - `cli:antigravity:gemini-4-neon` (tiers: Low / Medium / High / Extra -> `-xhigh`)
    - `cli:antigravity:claude-sonnet-5-5` (tiers: Low / Medium / High / Max)
    - `cli:antigravity:claude-opus-5-5` (tiers: Low / Medium / High / Max)
- Active CLI models & reasoning efforts sync bidirectionally via `get_active_cli_models` / `set_cli_active_model`.

## 6. Usage, Tokens & Cost Rollups

- **Session level (`agent_chat_sessions`)**:
  - `chat.rs`, `cli.rs`, and `pty.rs::flush_pty_usage_to_db` accumulate prompt, completion, reasoning tokens, and cost per session.
- **Agent / Bot level (`agents`)**:
  - `rollup_agent_totals` (`src-tauri/src/commands/agents/tasks.rs`) recomputes `total_runs`, `total_tokens`, `total_cost`, and `last_run_at` across **both** `agent_tasks` (`completed`/`failed`) and `agent_chat_sessions` (linked by `agent_id`) after task completions, hosted chat turns, CLI turns, and PTY flushes.
- **Profile level (`agent_analytics`)**:
  - `aggregate_agent_analytics` (`src-tauri/src/commands/agents/analytics.rs`) combines both `agent_chat_sessions` and `agent_tasks` into lifetime totals, `7d`/`30d`/`12m`/`lifetime` series, and model/provider breakdowns.

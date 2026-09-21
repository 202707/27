# BusinessKit Terminal Mode — Build Plan (Phase 9)

Do not start this until CLI chat mode (Phase 8, already shipped in
`cli.rs`/`mcp_server.rs`) is stable — this phase is a second consumer of
the same MCP server, and building both at once risks not knowing which
layer a bug lives in.

**This is a different risk profile from chat mode, but it is not a
general-purpose dev terminal — it is still the BusinessKit agent,
running on a more capable engine.** Chat mode is headless — no human
watches each turn, so it stays locked to `mcp__businesskit__*` only,
with native Read/Write/Bash disabled. Terminal Mode is interactive — a
human approves each proposed action in real time — so it's *safe* to
allow native tools. But safe-to-allow and purposed-for-anything are
different questions. The point of this phase is depth and speed (native
reasoning loop, faster iteration, image generation, report writing,
research) in service of the current profile's business, not handing a
shop owner a Linux shell that happens to live inside their ERP app. The
agent should feel like a highly capable employee of the business, not a
coding assistant that occasionally checks inventory.

Two concrete consequences:

- **Don't carry chat mode's bypass flags** (`--permission-mode
  bypassPermissions`, `--dangerously-skip-permissions`, `--ephemeral`
  removal) — the interactive permission prompts are genuinely the point,
  human-in-the-loop is what makes native tools safe here at all.
- **But also don't grant unrestricted filesystem/shell access on the
  theory that a human is watching.** Setting `cwd` to the workspace
  directory does NOT sandbox a Bash-capable agent — it can `cd`
  anywhere and read arbitrary paths regardless of cwd. Real containment
  needs the provider's own sandbox mechanism: Codex has `--sandbox
  workspace-write`, which actually restricts filesystem writes to a
  directory tree — set this even in Terminal Mode, don't omit it just
  because permissions are interactive. Check whether Claude Code has an
  equivalent path-scoping mechanism (permission rules, an allow/deny
  list) before assuming blanket native-tool freedom is fine there too —
  verify, don't assume.

---

## 0. Read first, before writing any code

- `cli.rs` — specifically `get_profile_workspace_dir`,
  `write_claude_mcp_config`, `write_antigravity_workspace_config`,
  `write_codex_workspace_config`, and `find_cli_binary`. All of this is
  reusable as-is; Terminal Mode spawns into the *same* per-profile
  workspace directory, with the *same* MCP config files already written
  by chat mode. Don't duplicate config-writing logic — if a profile has
  already chatted once, the workspace and MCP config already exist.
- `mcp_server.rs` — no changes needed. Terminal Mode is a second client
  of the same stdio MCP server chat mode already talks to.
- The real PTY reference module (`pty.rs`, provided earlier in this
  build) — port its `cli_command()` dispatch, `enriched_path()` PATH
  resolution, spawn/read-loop/event-emit pattern, and
  `write_session`/`resize_session`/`stop_session` lifecycle functions
  near-verbatim. Its `cli_command()` already targets `claude`, `droid`,
  `antigravity` (as `agy`), and `codex` — matches this phase's target
  list without changes.
- Strip from `pty.rs`: usage/cost tracking tied to `UsageEvent`
  (BusinessKit doesn't pay for this compute either way — the user's own
  subscription does), and `SessionStart`/`SessionEnd` hooks tied to a
  hooks system BusinessKit doesn't have.

---

## 1. Schema (UserDB only)

Reuse `agent_chat_sessions` — set `mode = 'pty'` for terminal sessions
(the `mode` column already exists from the Phase 8a fix). No new tables.
`cli_resume_ref` still applies the same way: capture whatever resume
handle the provider emits, persist it, use it on reopen.

**Done when:** a terminal session shows up in the same session list as
chat/hosted sessions, distinguishable by `mode = 'pty'`.

---

## 2. Gating

Terminal Mode is desktop-only (no PTY on mobile) and is a genuine
power-user feature, not core functionality — gate it behind whatever
tier boundary makes sense for a "raw CLI access" perk (the dashboard
already shows a PRO badge; this is a reasonable candidate for that gate
if that's the intended product positioning — confirm before assuming).

**Done when:** the terminal entry point doesn't render on mobile builds
and respects whatever tier gate is decided.

---

## 3. PTY module

Port `pty.rs` as described in §0. One session = one spawned PTY child
process per `(profile_id, cli_choice)` pair, tracked by session ID the
same way the reference module does. Reuse `find_cli_binary` and
`enrich_child_env`/`enriched_path` from `cli.rs` rather than
reimplementing PATH resolution twice in the same codebase.

**Launch differences from chat mode, deliberately:**

- No `--dangerously-skip-permissions` / `--permission-mode
  bypassPermissions` / `--ephemeral` removal forced — let the CLI's
  normal interactive permission prompts render in the terminal.
- Native tools enabled, but filesystem-scoped to the workspace
  directory via the provider's real sandbox mechanism (Codex:
  `--sandbox workspace-write`; Claude: confirm the equivalent rather
  than assuming none is needed) — not full unrestricted access on the
  assumption that human approval alone contains it.
- The same `AGENTS.md`/`CLAUDE.md` system prompt chat mode already
  writes into the workspace should stay in effect here too — it's what
  keeps the agent anchored to "BusinessKit assistant for this business"
  rather than a generic coding agent, regardless of which engine is
  driving it.
- MCP config still points at the same `mcp_server.rs` binary — the
  business tools are available *in addition to* native tools, not
  instead of them.

**Done when:** a user can open a terminal panel, see `claude`/`codex`/
`agy` running interactively in the already-provisioned workspace, and
both native tool use and BusinessKit MCP tool calls work, with real
permission prompts appearing for actions that need them.

---

## 3.5 Workspace scaffold — give the agent somewhere sanctioned to work

Today the workspace directory is config-only (`.mcp.json`/provider
configs, `AGENTS.md`/`CLAUDE.md`/`GEMINI.md`, provider-specific
rules/skill files). With native tools in play, the agent needs a
legitimate place to *put things* — a generated report, a drafted
document, a produced image, exported data — or file writes end up
scattered arbitrarily across the workspace root with no convention.

Add one `output/` subdirectory, created alongside the existing config
files, and add a line to the shared system prompt telling the agent
that's where anything generated for the user to keep belongs — e.g.
"When you create a file for the user (a report, a draft, an export, an
image), save it under `output/` in this workspace." This gives
BusinessKit's UI a predictable place to look if it later wants to
surface generated artifacts as real deliverables (a download link, a
preview) instead of treating an arbitrary file write as invisible side
effects.

Keep the scaffold otherwise minimal — this is not a project template,
it's a sandboxed work area for one profile's business tasks. Don't add
scaffolding beyond what's needed for the agent to know where it is and
what it's allowed to touch.

**Done when:** asking the agent to generate something concrete (a short
business summary as a file, say) results in it landing in `output/`
without being told the exact path — the system prompt convention alone
should be enough to guide it there.

---

## 4. IPC commands

Mirror the existing chat IPC naming convention:
`start_terminal_session`, `write_terminal_input`,
`resize_terminal_session`, `stop_terminal_session`,
`list_terminal_sessions`. Event names follow `pty.rs`'s pattern
(`pty-output`, `pty-exit`) — separate from chat's `chat-token`/
`chat-done`/`chat-error` events, since this is raw terminal output, not
structured chat turns.

**Done when:** all commands are callable from the frontend and a real
PTY session responds to input/resize/stop correctly.

---

## 5. Terminal UI

A real terminal emulator component (xterm.js), not the chat UI reused —
this renders raw ANSI output, unlike anything in chat mode. Desktop
build only, per the gating in §2. A CLI picker (Claude / Codex /
Antigravity) at the top, consistent with the provider picker already in
chat mode's dropdown.

**Done when:** terminal output renders correctly (colors, cursor
movement, interactive prompts) and keystrokes sent from the UI reach the
running process.

---

## 6. Session lifecycle

Same new-vs-resume principle as chat mode (§ from the Phase 8a fix
doc) — reopening a terminal session from history should reconnect via
whatever resume mechanism that provider supports, using the same
`cli_resume_ref` column. The difference here: while a terminal session
is open and visible, there's no idle-reap timer to worry about the way
there is for headless chat — the process stays alive as long as the
panel is open, and only needs the resume path when it's actually been
closed and reopened later.

**Done when:** closing and reopening a terminal session restores the
prior conversation context via resume, not a fresh start — same test
shape as the memory verification already done for chat mode, just
against an interactive session instead of a headless one.

---

## 7. End-to-end pass

Open a terminal session with Claude, ask it to do something requiring
both a native tool (read a file in the workspace) and a BusinessKit MCP
tool (check inventory for a real SKU) in the same turn. Confirm the
native-tool action produces a real interactive permission prompt in the
terminal UI, and the MCP tool call reaches real UserDB data — proving
both toolsets are genuinely available together, not one silently
overriding the other.

---

## Definition of done (this phase)

- Terminal Mode is desktop-only and behind whatever tier gate was
  decided in §2.
- Native CLI tools (file read/write, bash) work with real interactive
  permission prompts — chat mode's bypass flags are absent here,
  confirmed by deliberately triggering a permission prompt and seeing
  it actually appear, not auto-approve.
- Filesystem access is genuinely scoped to the workspace directory via
  the provider's real sandbox mechanism, not merely `cwd` — confirmed
  by deliberately asking the agent to read or write a path outside the
  workspace and seeing it blocked, not just untested.
- The agent still behaves like BusinessKit's assistant for the active
  profile — asked an off-topic general-coding question, it should
  behave consistently with the business-anchored system prompt, not
  slip into acting as a generic coding agent just because native tools
  are available.
- Generated artifacts land in `output/` by convention, not scattered
  across the workspace root.
- BusinessKit MCP tools work identically to chat mode from inside a
  terminal session, using the same `mcp_server.rs`.
- Reopening a terminal session from history resumes prior context via
  the same `cli_resume_ref` mechanism chat mode uses, not a fresh start.
- No duplicated workspace-provisioning or MCP-config-writing logic —
  everything in `cli.rs`'s config writers is reused, not reimplemented.

____

Yes, exactly — just append them to what Claude Code already produced (the plan doc it wrote, not your `TERMINAL_MODE_BUILD_PLAN_PHASE9.md`), as a "confirm before merging" checklist. Something like:

---

**Before merging — confirm these five:**

1. **Interactive mode, not headless.** Does `cli_command()` launch a bare `claude`/`codex`/`agy` (real interactive REPL), or did any of chat mode's `-p`/`exec --json` headless flags leak in? This has to be genuinely interactive or the whole terminal panel is pointless.

2. **Real sandbox flag, not just permission prompts.** Add Codex's `--sandbox workspace-write`. Confirm whether Claude Code has an equivalent path-scoping mechanism — don't assume none exists. Human-approval alone doesn't stop a Bash-capable agent from `cd`-ing outside the workspace.

3. **Pre-approve BusinessKit MCP tools specifically.** Add `--allowedTools "mcp__businesskit__*"` (without `bypassPermissions`) so business tool calls (inventory checks, invoice lookups) skip the prompt while native tools (Bash, arbitrary writes) still require interactive approval. Otherwise every inventory check interrupts the user with a permission dialog.

4. **`output/` convention needs to reach existing profiles too.** `is_profile_initialized` skips rewriting `AGENTS.md`/`CLAUDE.md` once a profile's marker exists — any profile that used chat mode before this ships never gets the new "save generated files to `output/`" instruction. Needs a version bump on the marker or an idempotent append, not a fresh-only write.

5. **Business actions taken via terminal need an audit trail.** No `chat_messages` rows for PTY is right for the raw transcript — but if the agent calls `inventory_add_stock`/`invoice_create` via MCP mid-session, that's a real operation, not chat noise. Check whether logging already happens at the `mcp_server.rs`/`agent_tools::execute()` layer independent of caller — if so this is free; if not, it's a real gap in accountability.

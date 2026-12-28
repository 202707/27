# Developer Context & Workflows

## Qwik Frontend Patterns & Rules

- **SSG-Only**: The UI is built entirely as a Static Site Generation (SSG) bundle.
- **FORBIDDEN**: Never use `routeLoader$`, `routeAction$`, or `server$`. They require a Node/Cloudflare server runtime and will break `npm run tauri build`.
- **Data Lifecycle**: All data fetching occurs client-side inside `useVisibleTask$`. Always track `activeProfileId` before firing IPC queries:
  ```ts
  useVisibleTask$(async ({ track }) => {
    const profileId = track(() => ctx.activeProfileId.value);
    if (!profileId) return;
    // Safe to invoke Tauri IPC commands
  });
  ```
- **SPA Navigation Only**: Never use `window.location.href` or `window.location.reload()`. This reloads the webview, causing flashes and wiping Rust in-memory state. Always use `useNavigate()` (`nav("/path")`).
- **SlideOver Detail Pattern**: Shop and financial detail/edit views use slideout panels (`<SlideOver>`, `<CustomerDetailSlideOver>`, `<AddProductModal>`) rather than parametric URL routes (e.g. no `products/[id]`). This preserves frontend state and avoids route reload churn.

---

## Tauri v2 Multi-Platform Constraints

- **Platforms Supported**: macOS, iOS, Android, Windows.
- **Capabilities & Permissions**: Keep `tauri.conf.json` permissions minimal (`core:default`, `shell:open`, `event:default`). Do **NOT** enable `shell:all` (causes App Store rejection).
- **Mobile Network Tunneling**: For local Android dev, `adb reverse tcp:5175 tcp:5175` is required so the device can access Vite dev server.

---

## Environment Variables

Defined in `.env` (loaded automatically by `dotenvy` in Rust and Vite on frontend). See `.env.example` for reference templates:

- `ENCRYPTION_SECRET`: Master key for AES-256-GCM decryption of Central DB UserDB credentials. Must be set for release builds (`build.rs` compile-time panic check).
- `TURSO_DATABASE_URL`: Turso HTTP pipeline URL for Central DB.
- `TURSO_AUTH_TOKEN`: Auth bearer token for Central DB.
- `WORKOS_CLIENT_ID` / `WORKOS_API_KEY`: WorkOS desktop authentication configuration.

---

## Codebase Gotchas & Workarounds

### 1. Qwik Serialization Code 14 Error

- **Issue**: Qwik's optimizer fails to serialize closures if an event listener references component props directly (e.g. `onMouseOver$`).
- **Fix**: Use CSS pseudo-classes (`:hover`), `data-*` attributes, or derive references from `e.currentTarget`.

### 2. Missing System CA Roots on Mobile

- **Issue**: Android/iOS app sandboxes block native system CA cert store lookup, causing TLS errors in `libsql`.
- **Fix**: All DB communication routes through `TursoConn` (`src-tauri/src/db/turso.rs`) using `reqwest` with bundled `webpki-roots`.

### 3. Session Invalidation & Cleanup on Logout

- **Rule**: `sign_out()` in `auth.rs` clears in-memory state (`ready_profiles`, `user_dbs`, `window_profiles`, `profile_orgs`, `org_licenses`, `session_profiles`) and physically removes cached `userdb_*.dat` files from disk to prevent credential reuse.

### 4. SPA Navigation & State Preservation

- **Rule**: Never call `window.location.reload()`. Use Qwik reactivity or client-side navigation (`useNavigate`) to prevent wiping in-memory database handles.

### 5. Provisioning Guard Gate & Independent `SCHEMA_VERSION`

- Every profile switch must verify `last_provisioned_at` before opening the dashboard. Unprovisioned profiles are forced to navigate to `/dashboard/settings/status`.
- `SCHEMA_VERSION` in [`schema_version.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/schema_version.rs) (currently `"0.0.32"`) is maintained independently from `Cargo.toml` (`"0.0.33"`) — bump it only when adding a new `VersionMigrations` bucket.

### 6. Financial Currency & Precision Math

- Store all monetary values as integer smallest currency units (cents / paise) or explicit decimal strings to avoid IEEE 754 floating-point rounding errors across line-item tax calculations and double-entry balancing.

### 7. Multi-Regime Tax Adaptation

- UI tabs for compliance conditionally adapt based on `fin_tax_configs.regime`:
  - `india_gst`: Shows GSTR-1, GSTR-3B, e-Invoice (IRN), e-Way Bill, TDS/TCS.
  - `uk_vat` / `eu_vat`: Shows VAT return summary and reverse charge logs.
  - `us_sales_tax`: Shows state/county rate matrices.
  - `exempt`: Hides tax filing tabs.

### 8. Desktop-Only Terminal Mode (PTY)

- `commands::agents::pty` and `portable-pty` are strictly compiled for desktop targets (`cfg(not(any(target_os = "android", target_os = "ios")))`).
- PTY commands (`start_terminal_session`, `write_terminal_input`, etc.) do not exist in mobile builds. UI must check desktop availability before mounting xterm.js tabs.

### 9. Agent Workspace, Safe Sync & Antigravity Trust Scaffolding

- Agent files and CLI workspace live at `~/.businesskit/profiles/{profile_id}/workspace/`.
- `start_terminal_session` and `cli.rs` automatically scaffold `output/`, write `PROFILE_ID=<id>` to `.env` (stripping only Turso/BusinessKit keys, preserving generic `DATABASE_URL`/`AUTH_TOKEN`, redacting Turso values in `.env.bak` and scrubbing any legacy unredacted backups), and update only the `"businesskit"` entry in MCP JSON configs (`--mcp --profile <id>`, no tokens, rejecting malformed JSON).
- **Safe Existing-Workspace Updates (`scaffold.rs`)**: On existing `.git` workspaces, `update_existing_workspace_once_per_session()` runs `git status --porcelain --untracked-files=no`, `git fetch origin main`, and `git merge --ff-only origin/main` (never `git reset --hard`) while snapshotting/restoring `context/` recursively. If tracked files are edited or local commits exist, the update is skipped and a visible warning (blocking files, missing security fixes, how to update) is emitted to app chat (`chat-token` + `workspace-update-warning`) and terminal (`pty-output` ANSI banner + history buffer).
- **Antigravity (`agy`) Trust & Global Config Limit**: Pre-registers trust in `~/.gemini/antigravity-cli/trusted_folders.json` and `projects.json` to prevent blocking trust prompts. Because `agy` stores MCP servers globally in `~/.gemini/config/mcp_config.json` (no workspace scope), `AgyProfileSessionGuard` re-registers `businesskit` per profile and blocks concurrent app-launched `agy -p` / `agy` PTY sessions for different profiles (releasing on exit, EOF, kill, or crash). External IDE `agy` sessions outside the app still follow whichever client registered last.

### 10. MCP Server Stdio Protocol Hygiene

- When launched in MCP mode (`./businesskit --mcp --profile <id>`), stdout is reserved exclusively for JSON-RPC 2.0 frames.
- **Profile Lock (Desktop & Standalone `businesskit-agent`)**: Passing `--profile <id>` locks the desktop MCP session (`cli_profile_locked`) so `profile_switch` and per-tool `profile_id` parameter overrides are omitted from `tools/list`. In standalone `businesskit-agent` (one clone = one client), `resolveProfileFlag` honors `--profile`, fails closed on mismatch with `PROFILE_ID`/`BK_PROFILE_ID` or empty/unexpanded `${...}`/`{{...}}` placeholders, verifies the `profiles` row exists in the DB before any write, disables `profile_switch`, and removes `--all` from `setup.sh`/`setup.ts`.
- **Mode 2 Write-Token Caveat**: A coding agent with shell access reading a plaintext `TURSO_AUTH_TOKEN` from `.env` or IDE config can call Turso directly and bypass every MCP approval gate and `PROFILE_ID` lock. Prefer desktop Mode 1 (`--mcp --profile <id>`, no token on disk) or `TURSO_READ_ONLY_TOKEN`.
- **Rule**: All logging in MCP code paths must use `eprintln!`, never `println!`. Any stray stdout write will desync the protocol parser and terminate the external agent.

### 11. Strict Tool Isolation to UserDB

- The agent toolbelt (`src-tauri/src/commands/agents/tools/`) operates exclusively against `&TursoConn` for the active profile's UserDB.
- `ToolCtx` deliberately omits references to Central DB, preventing agents from ever reading or mutating global credentials, licenses, or other tenant profiles.

### 12. Modular Prompt Engineering & Hub-Scoped Prompts

- System prompt generation in `src-tauri/src/commands/agents/prompts/` avoids monolithic context dumps by dynamically injecting only the instructions required for the active domain and slash command.
- Content commands are scoped to specific publication hubs (**Blog**, **Newsletter**, **Docs**, **Guides**, and custom hubs) rather than a monolithic "CMS", generating semantic HTML compatible with TipTap custom blocks (`info-card`, `steps-list`, `accordion-item`, `tech-kbd`, `<pre data-filename="..."><code>`) and strictly forbidding raw Markdown or top-level `<h1>` headings.

### 13. Untrusted Email Boundary, Primary-Only Filter & Inbox R2 Attachment Lifecycle

- **Prompt Injection & Human-Only Approvals Defense**: All Inbox tools wrap untrusted sender fields (`subject`, `snippet`, `body_text`, `body_html`, `from_name`) inside `<untrusted_email_data>` delimiters. Messages marked `suspicious` or `blocked` (`held`) cannot trigger replies, compose drafts, or sends until explicitly approved via `inbox_tool_release_held`. Agent-callable inbox tools never accept an `approved` boolean flag; human approvals execute exclusively through separate Rust-only entrypoints (`inbox_schedule_send_human_approved`, `inbox_release_held_human_approved`, `inbox_create_mailbox_human_approved`).
- **Primary-Only Filtering & Opt-In Background AI**: Background sync runs every `3600s` (`60 min` default, clamped `1800..=3600`s) while deterministic plumbing (sync, R2 attachment filing, Rules v2, snooze wakeups, scheduled/approved sends, 120-day `agent_tasks` pruning) stays on and unsolicited AI triage/auto-drafts/digests/proposals default to `false` in `crm_config`. Both CRM capture (`should_skip_crm_capture_message`) and **Primary Brief** (`inbox_generate_primary_brief_now`) skip Promotions, Updates, Forums, Social, automated Notifications, and Banking/OTP mail; idle sweeps short-circuit via in-memory caches and `crm.capture_watermark` / `inbox.xdom_watermark`.
- **Private R2 Inbox Attachment Lifecycle (`businesskit-inbox`)**: Cloudflare Email Routing streams raw `.eml` files temporarily into `businesskit-inbox`; `inbox_sync_mailbox` parses them, stores clean Primary/Updates attachments privately in `businesskit-inbox` (`att/<msg_id>/...`, `storage = 'r2'`), and deletes the raw `.eml`. Background sync skips Promotions, Social, Forums, Newsletter, Cold Email, and Spam (leaving Gmail/Outlook attachments on-provider for on-demand `inbox_download_attachment`), plus executables, archives (`.zip`/`.rar`/`.7z`), and HTML/SVG with 10 MB/file and daily count/byte caps. `resolve_r2_attachment_url` intentionally returns `None`/`null` in both Rust and `businesskit-agent`; downloads enforce `Content-Disposition: attachment` + `nosniff`, explicit shares mint AWS SigV4 signed R2 GET links (`inbox_create_attachment_share_link`, 7d default, max 30d), and outbound sends embed private R2 bytes directly via `load_draft_attachments`. Public Media library files remain public.

### 14. Social Dual-Provider Routing, Unicode & Untrusted Social Boundaries

- **Composio (1st) + Zernio (2nd):** Immediate `publish` resolves active Composio first (including synced child rows where `connections.provider = 'composio'`, inheriting the parent Composio key via `parent_id`, supporting Instagram, Twitter/X, LinkedIn, Facebook, Google Business Profile, and WhatsApp) with automatic Zernio failover when dual-linked. `schedule` and `queue` route to Zernio for off-device execution; Composio-only schedules flush locally while BusinessKit is open.
- **Unicode, Media & Platform Rules:** Compute limits by Unicode grapheme (`unicode-segmentation` in Rust, `Intl.Segmenter` in TS) — weighted `23`/URL and `2`/emoji for X/Twitter. Exclude Reddit (`reddit`) from targets/UI, require valid media for Instagram & Snapchat, and use `social_posts.media_items` vs `social_messages.media_urls`.
- **Safety & Freshness:** Wrap inbound DMs/comments/reviews and competitor snippets inside `<untrusted_social_data>` delimiters, enforce `BACKGROUND_SOCIAL_ALLOWED_TOOLS` in `tools/mod.rs`, honor WhatsApp's 24-hour customer care window and `dm_opt_out_keyword` (`STOP`), and sync Zernio analytics automatically when stale (`>= 900s`) inside Rust `social_tool_get_analytics` (while standalone `businesskit-agent` MCP reads synced Turso DB directly).

### 15. Cloud Automations, Cloud Bots, Local Runner & Worker MCP Boundaries

- **Single Unified Worker**: Site SSR, inbound email routing (`email-worker/index.ts`), and Cloud Automations + Cloud Bot Routines (`src/automation/`) share one Cloudflare Worker per profile (`wrangler.jsonc` / `entry.cloudflare-pages.tsx`; `release.zip` bundles root `dist/` + `server/`, validated by `deploy.rs`, while `automation-worker/index.js` is dev-test only; `wrangler.email.jsonc` kept untouched).
- **Connections-Only LLM Keys & Three Allowed Worker Secrets**: Cloud Workers resolve AI provider keys strictly from the profile's Turso `connections` table inside the LLM `step.do` (never Worker secrets, `.env`, step outputs, or `instance.status()`). `deploy.rs` cleans up legacy LLM secrets on deploy and restricts `put_worker_secret` to `TURSO_AUTH_TOKEN`, `ENCRYPTION_SECRET`, and `AUTOMATION_SIGNING_SECRET`.
- **Signed Requests, Replay Window & Version-Skew Guard**: Desktop-to-Worker requests (`/trigger`, `/approve`, `/automation/status`, `/automation/cron-next`, `/automation/capabilities`, `/mcp`) sign `${timestamp}.${METHOD}.${pathname}${search}.${sha256(rawBody)}` with `AUTOMATION_SIGNING_SECRET` (`<= 300s` past, `<= 60s` future). Enabling `is_published = 1` on a Bot checks `GET /automation/capabilities` (`bot_routines: true`), distinguishing `401` app/Worker version mismatches from older `404`/`405` Workers or unreachable URLs.
- **Cloud Bot Routines, Delegation & Overdue Warnings**: `is_published = 1` + `is_active = 1` + non-CLI bots run scheduled `*/5` routines and `bot_send_message` child Workflows (`waitForEvent`, `is_published = 1` target guard, `$0.50` per-run & `$5.00` `Intl` daily caps, non-destructive 5-failure auto-pause, per-run / `caller_session_id`-scoped sessions via `json_valid(input)`, `bot_approval` queuing). Desktop ticks filter `COALESCE(is_published, 0) = 0`, never falling back locally on overdue cloud bots (`cloud_run_overdue` flags `> 10 min` overdue slots with no `cron-<id>-<slot>` row). Empty `allowed_tools` scopes bots to their `domain` tools plus read-only `system_*`.
- **Local Runner, Starter Templates #9–#13 & Cloud Publish Guards**: Workflows with `is_published = 0`, `mode = 'cli'`, or App-only actions (`inbox.primary_brief`, `inbox.daily_digest`, `inbox.run_triage`, `crm.run_proactive`, `social.run_triage`) run via [`local_runner.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/agents/local_runner.rs) and automatically grey out/disable Cloud Worker publish, test, and webhook controls (`flow_steps_require_local_only` in Rust, `hasLocalOnlyFlowSteps` in TS). Local waits `> 5s` persist as `status = 'delayed'`, long runs maintain a 60s `TaskHeartbeatGuard`, crashed sends escalate to `awaiting_approval`, and overdue scheduled/post/flow sends >2h (`7200s`) late downgrade to human approval.
- **Boot & Foreground Resume Catch-Up + Opt-In Desktop Tray**: Boot catch-up (`setup_app`) and debounced foreground resume (`WindowEvent::Focused(true)` / `visibilitychange` -> `trigger_foreground_catchup`) collapse missed cron slots to 1 run. Desktop builds support opt-in `"Keep running in background"` (`keep_running_in_background.txt`, default `false`) via `tauri`'s `tray-icon` feature.
- **Workflow Determinism & Memory Bounds**: Side effects inside `AgentRunnerWorkflow` must run inside deterministic `step.do` calls (`< 1 MiB` step-result limit). Autonomous loop and `ai` step tool results pass through `truncateToolResultWithCursor(..., 4000)` inside `step.do` so large tables paginate cleanly via `_cursor` without exhausting Workers limits or LLM context.
- **Turso Approval Truth, Delete/Publish Gates & `worker_mcp_approval`**: Because Cloudflare Workflows reports `running` while paused in `step.waitForEvent('human-approval')`, `agent_tasks.status = 'awaiting_approval'` in Turso is the source of truth; both `/mcp` and `/approve` return HTTP `400` if `profile_id` is missing or an unexpanded placeholder, and `/approve` always scopes its compare-and-set to `profile_id` (`awaiting_approval -> approved`, `409` on duplicate). Every action in `SEND_CLASS_ACTIONS` — including `http.request` (HTTPS-only + SSRF IP block) — is gated under `ask` and `always_ask` (and `auto` unless allowlisted). `content_delete`, `collection_delete`, and publishing `content_update` **always** require approval in automations, bots, and Worker `/mcp` (even in `auto`), and publishing `page_publish` (`published !== false`) is gated on Worker `/mcp` (`shop_create_new_bill` and unpublish `{ published: false }` run directly). Queued `worker_mcp_approval` tasks execute at most once via atomic CAS in `tasks.rs::resolve_worker_mcp_approval_internal()`.
- **Tool Parity & Worker MCP Allowlist**: [`businesskit-agent/tools.json`](file:///Users/2.o/businesskit/businesskit-agent/tools.json) (`npm run tools:json`) is checked by both `businesskit-agent npm test` and Rust `cargo test` (`test_registry_parity_with_agent_tools_json`: `140` total across `12` domains — `138` App, `140` Repo, `131` Worker `/mcp`). Worker `/mcp` filters via `WORKER_ALLOWED_TOOLS` built from `tools.json` `surfaces` (excluding `bot_context_get`, `session_history_lookup`, `bot_activity_list`, `agent_bot_*`, `agent_bot_group_list`, `profile_list`, `profile_switch`), and agents creating/updating automations via MCP always write `is_active = 0` without reading or setting webhook token hashes.

### 16. Artifacts Studio Sandbox, Optimistic Concurrency & Video Rendering

- **Strict Canvas Sandbox & CSP Bridge**: Model-generated artifact HTML (`report`, `slides`, `carousel`, `video`) renders inside an iframe with `sandbox="allow-scripts"` (never `allow-same-origin`). [`src/lib/artifacts/sandbox.ts`](file:///Users/2.o/businesskit/src/lib/artifacts/sandbox.ts) prepends a per-render nonce CSP (`default-src 'none'; connect-src 'none'; script-src 'nonce-...'`), and [`src/lib/artifacts/bridge.ts`](file:///Users/2.o/businesskit/src/lib/artifacts/bridge.ts) communicates via `bk-artifact-bridge` `postMessage` ops. Published `/a/{slug}` pages are served by [`businesskit-web/src/automation/artifacts.ts`](file:///Users/2.o/businesskit/businesskit-web/src/automation/artifacts.ts) from the frozen `published_html` snapshot.
- **Asset & Script Guardrails**: Both Rust (`commands/artifacts.rs`, `commands/agents/tools/artifacts.rs`) and [`businesskit-agent/src/tools/artifacts.ts`](file:///Users/2.o/businesskit/businesskit-agent/src/tools/artifacts.ts) reject GSAP (`gsap`, `addGsapTween`, `ScrollTrigger`), external `<script src="...">` tags, and base64-encoded media (`data:image|video|audio;base64,...`). Agents resolve hosted R2/CDN URLs via `artifact_list_media` and keep inline CSS/JS inside `html`.
- **Optimistic Concurrency & `TursoConn::execute` Row Counts**: `artifact_edit` uses `UPDATE artifacts ... WHERE id = ? AND rev = ?` and copies prior HTML into `prev_html` (`revert_artifact` restores one step). [`src-tauri/src/db/turso.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/turso.rs) parses `affected_row_count` from Turso HTTP Pipeline responses (`TursoConn::execute`) so compare-and-set revision conflicts return `conflict: true` accurately.
- **Video Timeline Playback, Render & Publish Approval**: Interactive video preview uses `@hyperframes/sdk` / `@hyperframes/player` (`0.10.10`, [`src/lib/artifacts/sdk-client.ts`](file:///Users/2.o/businesskit/src/lib/artifacts/sdk-client.ts), [`ArtifactVideoPlayer.tsx`](file:///Users/2.o/businesskit/src/components/artifacts/ArtifactVideoPlayer.tsx), [`ArtifactVideoTimeline.tsx`](file:///Users/2.o/businesskit/src/components/artifacts/ArtifactVideoTimeline.tsx)) with CSS/WAAPI motion. Final MP4 rendering runs desktop-only `npx hyperframes@0.10.10 render` via `render_artifact_video` / `artifact_render`, and `artifact_publish` queues an `awaiting_approval` task (`agent_id = 'artifacts'` in `agent_tasks`) before populating `published_html`.

---

## Build, Run & Deploy Commands

### Development

```bash
# Desktop Dev (macOS / Windows)
npm run tauri dev

# iOS Simulator
npm run ios:dev

# iOS Physical Device
npm run ios:dev:device

# Android Emulator / Device (includes adb port reverse)
npm run android:dev
```

### Production Builds

```bash
# Desktop Bundle (macOS .dmg / .app, Windows .msi)
npm run build:desktop

# iOS IPA Export
npm run ios:build:export

# Android APK / AAB
npm run android:build
npm run android:build:aab
```

# BusinessKit Tauri App

Desktop (macOS/Windows/Linux) and mobile (iOS/Android) version of the BusinessKit SaaS platform, built with **Tauri v2**, **Qwik SSG**, and **Rust**.

## Documentation (`docs/`)

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture, IPC flow, BYODB model, `TursoConn` shim, folder layout.
- [CONTEXT.md](docs/CONTEXT.md) — Qwik SSG patterns, Tauri bindings, env vars, gotchas, dev/build/deploy commands.
- [CODEBASE.md](docs/CODEBASE.md) — File index, major feature entry points, and "What NOT to touch" boundaries.
- [DESIGN_PRINCIPLES.md](docs/DESIGN_PRINCIPLES.md) — 5–20 line comment banners, naming conventions, `design-system.ts`.
- [DOMAINS.md](docs/DOMAINS.md) — Complete database schema mapping across UserDB and Central DB domains.
- [TECH_STACK.md](docs/TECH_STACK.md) — Technology stack, dependency inventory, and configuration reference.

### Documentation & Public Docs Update Policy (Explicit Approval Only)

- **Two documentation sets exist in this repo**:
  1. **Project Docs (`docs/`)**: The 6 internal architecture/reference files listed above (`ARCHITECTURE.md`, `CONTEXT.md`, `CODEBASE.md`, `DESIGN_PRINCIPLES.md`, `DOMAINS.md`, `TECH_STACK.md`).
  2. **Public User Documentation (`documentation/docs/` + CMS)**: Markdown source files in `documentation/docs/` (indexed in `documentation/structure.md` and `documentation/docs/changelog.md`) and their live HTML articles in BusinessKit CMS (`category_id = "cat_32"` on profile `4628a5b1-ac05-4156-9d76-04bbd71119a1` `"BusinessKit"` — never personal or test profiles).
- **Only update when asked or confirmed by the user**: After completing substantial work on any feature, **do NOT modify `docs/`, `documentation/docs/`, or publish/update CMS documentation automatically**. Instead, propose or ask if documentation should be updated, and update project docs (`docs/`) and public documentation (`documentation/docs/` + CMS) **only when explicitly requested or confirmed by the user**.

## Architecture & Database (BYODB)

- **Frontend (`src/`)**: Pure Qwik SSG (no `routeLoader$`, `routeAction$`, `server$`). All backend data accessed via IPC `invoke()`.
- **Backend (`src-tauri/`)**: Rust state management, multi-window workspaces, auth loopback, and Turso connections.
- **Central DB vs UserDB (100% Turso Cloud — No Local SQLite)**: Both Central DB and UserDB are hosted on **Turso Cloud** and accessed remotely via the `TursoConn` HTTP pipeline (zero local SQLite/embedded database files). Shared Central DB (orgs, profiles, users, encrypted creds, licenses, `last_provisioned_at`) is read at boot; dedicated per-tenant UserDB (analytics, members, posts, accounts, CRM, agents) is connected per active profile.
- **Strict Separation & No Redundant User Queries**: UserDB tables are strictly scoped to the active profile (`WHERE profile_id = ?1`). Never perform cross-database joins (e.g., joining `users` across databases) or redundant user joins in UserDB analytics queries; UserDB reads are single-table, isolated, and lightning-fast.
- **`TursoConn` HTTP Shim (`src-tauri/src/db/turso.rs`)**: Replaces `libsql` using `reqwest` + bundled Mozilla CAs (`webpki-roots`) to prevent iOS/Android sandbox CA store crashes. Hits `{db_url}/v2/pipeline` with Bearer auth; drop-in for `libsql`: `.query()`, `.execute()`, `.prepare()`, `TursoRows`, `turso_params![]`. Includes retry backoff with randomized jitter for 429/502/503.

## Auth, Security & Multi-Window

- **Profile Authorization Gate**: Step 0 check (`verify_profile_access`) validates Direct Owner (`profile.user_id == current_user_id`), Org Owner (`org.owner_user_id == current_user_id`), or Accepted Team Member (`team_members.status == 'accepted'`) *before* cache checks to reject unauthorized switches (`Err: Access denied`).
- **Resolution Pipeline**: In-memory `ready_profiles` hit (0 extra HTTP calls) → AES-256-GCM file cache (`{app_data_dir}/userdb_{id}.dat` via compile-time validated `ENCRYPTION_SECRET:profile_id`) → Central DB fetch & `vault::decrypt`. Active connections are isolated per window/profile in `AppState` (`window_profiles`, `user_dbs`, `profile_orgs`, `org_licenses`, `session_profiles` — no global active profile or single `user_db`). OS Keychain is bypassed to avoid UI freezes.
- **Session Purge & Hardening**: `sign_out()` clears all RAM state (`ready_profiles`, `user_dbs`, `window_profiles`, `profile_orgs`, `org_licenses`, `session_profiles`, `auth_session`) and deletes all `userdb_*.dat` files. Compile-time check fails `build.rs` if `ENCRYPTION_SECRET` is unset; `assetProtocol.scope` restricted; tokens deployed as `secret_text`.
- **Provisioning Gate**: `userdb.last_provisioned_at` controls DDL execution (NULL runs `provision()`, stamps timestamp, redirects to `/dashboard/settings/status`; NOT NULL skips). Frontend caches in `localStorage["bk-provisioned-{id}"]`.
- **Multi-Window Isolation**: `Cmd+Shift+N` (macOS) / `Ctrl+Shift+N` (Win/Linux) or "Open in New Window" in switcher spawns concurrent workspace windows with macOS overlay titlebars. Each window maintains its own profile, DB, org, and license binding; client-specific Tauri events route strictly via `emit_to_window`, `emit_to_profile_bg`, and `emit_to_session_bg` (paired with `getCurrentWebviewWindow().listen()`).

## Critical Build vs Dev Gotchas (12h Debugging Lessons)

- **`"csp": null` in `tauri.conf.json`**: NEVER set strict CSP (`"csp": "default-src..."` breaks; keep `"csp": null`). Tauri WKWebView enforces CSP in production builds (unlike Vite dev), silently blocking Qwik dynamic `import()` chunk loading and breaking the app shell. Rule: `csp` stays `null`; test hardening in a built `.dmg`, not just dev.
- **Media Queries**: NEVER use `(hover: none) and (pointer: coarse)`. WKWebView misreports input devices, hiding desktop layouts in built apps. Rule: Use `max-width` breakpoints only (`@media (max-width: 768px)` / `1024px`).
- **Font Loading**: Local `@import "@fontsource/inter/latin-400.css";` (bundled by Vite into `dist/assets/*.woff2`). Never use Google Fonts CDN (requires CSP exceptions and fails offline).
- **🚫 NEVER Mutate Global Context Signals in Component Tasks (Freeze & Apps "Install" Button Prevention)**:
  1. **Never mutate global context signals** (`ctx.installedApps`, `ctx.analytics`) inside `useVisibleTask$`. Reading during render and writing in a task triggers an infinite Qwik reactivity re-render loop that locks the browser main thread and freezes the app.
  2. **Always use module-level in-memory session caches** (`appsSessionCache`, `crmContactsSessionCache`, `insightsSessionCache`) for 0ms instant hydration.
  3. **Never pass reactive `track()` inside `useVisibleTask$`** for static session boot data.
  4. **Always protect IPC queries with `safeInvoke` (1500ms max timeout)**: Never fire unbounded concurrent `invoke()` calls into SQLite/Turso. Concurrency blocks the async executor and hangs the UI.
  5. **Installed Apps State (`/apps`)**: Never gate installed status on async license checks (`&& isPro`). If present in `profile_apps`, render `"Open"` immediately without flashing `"Install"`.

## Development Principles & Schema Rules

- **Principles**: SPA navigation only via `useNavigate().nav()` (never `window.location.href`). CSS over JS (`:hover`, `data-*`, `e.currentTarget` to prevent `QWIK ERROR Code(14)`).
- **Layout Standards**: 5–20 line explain header comment banners on all files. Page spacing standard: `2rem` padding, `3rem` top/left margin. 1:1 visual match with `design-system.ts`.
- **Directory Isolation**: `src/lib/` is UI helpers only (`ipc.ts`, `types.ts`, `design-system.ts`, `app-context.tsx`, `app-themes.ts`, `send-warning.ts`) with zero DB/business logic. All business logic belongs in `src-tauri/src/`.
- **Modular Domain Schemas (`src-tauri/src/db/schema/`)**: Schema resides exclusively in `src-tauri/src/db/schema/` across all modules (`shop`, `shop-ops`, `accounts`, `tax`, `payroll`, `products`, `links`, `pages`, `crm`, `social`, `content`, `community`, `affiliate`, `agents`, `artifacts`, `inbox`, `domains`, `ads`, `forms`, `jobs`, `feedback`, `gsc`, `email`, `review`, `chat-agent`, plus triggers). Each defines `provision()`, called by `run_all()`; incremental migrations run once per UserDB in `schema_version.rs` using an independent `SCHEMA_VERSION` (`"0.0.29"`), decoupled from `Cargo.toml`.

## AI Agents, Local Automations & MCP Tool Parity Rules (`src-tauri/src/commands/agents` ⇄ `businesskit-agent`)

- **Strict 1:1 Parity Rule**: Whenever you work on `src-tauri/src/commands/agents/` (Rust in-app chat toolbelt, commands, prompts, or MCP stdio server), you **MUST also update** the standalone [`businesskit-agent`](https://github.com/businesskitai/businesskit-agent) repository:
  1. **Tools & Schemas**: Keep `src-tauri/src/commands/agents/tools/` (`138` desktop tools across `12` domains) and `businesskit-agent/src/tools/` (`140` total in `tools.json`: `138` App, `140` Repo, `131` Worker `/mcp`) identical in tool names, parameter schemas, and behavioral logic (`npm run tools:json`).
  2. **Exact SQLite Schema Parity (Zero Guessed Columns)**: Every `SELECT`, `INSERT`, and `UPDATE` in `businesskit-agent/src/tools/*.ts` **MUST** match exact table and column names, `NOT NULL` constraints, and `CHECK` constraints in `src-tauri/src/db/schema/*.rs` (e.g., `shop_documents.grand_total` — never `total`; `shop_document_lines.qty` & `line_total` + non-null `item_id` — never `quantity`/`total_amount`; `shop_stock_ledger.document_id` & `balance_after` — never `reference_type`/`reference_id`). Never hand-write column names from memory; always inspect `src-tauri/src/db/schema/*.rs` and the corresponding Rust handler in `src-tauri/src/commands/agents/tools/`.
  3. **Real-DDL Contract Tests Mandatory for Every Tool Domain**: Do **NOT** rely on `tools-parity.test.ts` (which checks names/schemas only, not SQL). Whenever you add or edit SQL in `businesskit-agent/src/tools/<domain>.ts` or modify schema in `src-tauri/src/db/schema/`, you **MUST** add or update a real-SQLite DDL contract test (`businesskit-agent/test/<domain>-contract.test.ts` wired into `npm test`) that runs `dispatchTool(...)` against the extracted Rust `SCHEMA_SQL` / domain schema statements.
  4. **Slash Commands & Skills**: Sync any new commands or skills between `src-tauri/src/commands/agents/commands.rs` / `scaffold.rs` and `businesskit-agent/commands/` / `businesskit-agent/skills/`.
  5. **Build & Test Both Repos Before Claiming Done**: Run `npm run tools:json && npm run build` (rebuilding `tools.json` and `dist/server.js`) and `npm test` (including all DDL contract tests & `tools-parity`) in `businesskit-agent/`, plus `cargo test --lib` (`test_registry_parity_with_agent_tools_json`) in `src-tauri/`. Commit and push both repositories.
- **Agent Security, Approvals & Workspace Rules**:
  - **One Clone = One Client**: Built-in `--mcp --profile <id>` and standalone `businesskit-agent` both lock to one client (`resolveProfileFlag` rejects mismatches and empty/unexpanded `${...}`/`{{...}}` placeholders; `assertProfileExistsInDb` checks `profiles` before writes; `profile_switch` and `setup` `--all` are disabled).
  - **Human-Only Approvals**: Agent-callable `inbox_tool_*` tools have no `approved` flag (separate Rust-only `*_human_approved` entrypoints execute approved actions). `content_delete`, `collection_delete`, and publishing `content_update` always require approval in unattended runs (automations, bots, Worker `/mcp`), plus publishing `page_publish` (`published !== false`) on Worker `/mcp` (queued as `worker_mcp_approval`, executed at most once via atomic CAS in `tasks.rs`). `invoice_send` only marks an invoice sent in the DB (emails nothing). Both `/mcp` and `/approve` return HTTP `400` if `profile_id` is missing or unexpanded.
  - **Workspace Safety & Mode 2 Caveat**: Desktop CLI/PTY workspaces write `PROFILE_ID` only to `.env` (stripping Turso keys, preserving `DATABASE_URL`/`AUTH_TOKEN`, redacting `.env.bak`), merge only the `"businesskit"` entry into MCP configs, fast-forward existing clones once per session (`git merge --ff-only`, never `git reset --hard`, emitting visible chat + terminal warnings if skipped), and guard app-launched `agy` chat/PTY sessions per profile (`AgyProfileSessionGuard`; external IDE `agy` sessions follow whichever client registered last in `~/.gemini/config/mcp_config.json`). In standalone Mode 2, a shell agent holding `TURSO_AUTH_TOKEN` in `.env` can bypass all MCP approvals and locks.
- **Local Runner, Opt-In AI & Catch-Up**: Workflows and Bots (`is_bot = 1`) run either locally inside `local_runner.rs` / `bots.rs` (`is_published = 0`, including `cli:*` bots and App-only Starter Templates #9–#13 whose `inbox.*` / `crm.run_proactive` / `social.run_triage` actions are guarded against Cloud publish/test) or on Cloudflare Workers (`is_published = 1` + `is_active = 1`, with `/automation/capabilities` checked before publishing bots and `bot-runner.ts` / child-Workflow delegation running on the unified Worker). Background deterministic plumbing stays on (`3600s` inbox sync default, R2 private attachments, 120d `agent_tasks` pruning, boot/foreground catch-up), while proactive AI/digests/nudges/proposals default to opt-in (`false` in `crm_config`).
- **Default AI Model Policy (Always Keep Current)**: When no explicit model is specified by the user or spec, always default to the current recommended default (`google/gemini-3.5-flash-lite` on `openrouter`, or `gemini-3.5-flash-lite` direct Gemini — see `AGENT_MODEL_OPTIONS` in `src/lib/agent-config.ts`). Never hardcode older deprecated defaults (such as `gemini-2.5-flash`) and always update fallback defaults across Rust, `src/`, `businesskit-agent`, and `businesskit-web` whenever the default model is upgraded.

## Porting from Web & Platform Targets

- **Reference Codebase (`businesskit-web`, separate git repo — no remote configured yet)**: Port 1:1 from `/Users/2.o/businesskit/businesskit-web/` (read reference, rewrite UI pages natively, keep shared site UI consistent; active Worker exceptions in `businesskit-web/` are `src/automation/` for Cloudflare Workflows plus public edge-cached `docs`/`guides`/`changelog`/`.md`/`llms`/`sitemap`/`robots` endpoints in `src/routes/(public)/` & `src/routes/plugin.ts`). Map `ThinSidebar.tsx` → `AppSidebar.tsx`, `DashboardBar.tsx` → `AppTopbar.tsx`. Replace web loaders/forms/fetch with `invoke()`, and `event.env` with context `AppState`.
- **Single Cloudflare Worker per Profile (`businesskit-web`)**: Production users deploy **one** Worker per profile (`businesskit-<slug>`), using the full `businesskit-web` bundle (`entry.cloudflare-pages.js`, which integrates the site, `src/email-worker/`, and `src/automation/` Workflows/cron). Do **not** instruct users to deploy or manage multiple Workers: `businesskit-web/src/automation/` (`standalone-worker.ts` / `npm run build.automation-worker`) is the internal automation module (also runnable standalone for dev testing), not a separate second Worker installation.
- **Responsive Layout**: Mobile-first Tailwind breakpoints (`sm:`, `md:`, `lg:`). Sidebar collapses to bottom nav; tables collapse to cards.
- **Platform Targets (Mac App Store · iOS · Android · Windows)**:
  - Same Rust codebase builds for all targets — no platform-specific DB code; `TursoConn` works without system CA access (`pty` and desktop `tray-icon` opt-in `"Keep running in background"` are gated behind desktop `cfg`).
  - Lock `tauri.conf.json` capabilities to minimum: `"core:default"`, `"shell:open"` (WorkOS OAuth + billing portal), and `"event:default"` (deploy:progress + auth:callback). NEVER use `"shell:all"` (App Store review rejection).
  - In-memory RAM session caching + AES-256-GCM local `.dat` fallback cover macOS, Windows, iOS, and Android without OS Keychain popup locks; `sign_out()` purges RAM and cached `.dat` files.
  - No `window.location.reload()` anywhere (breaks mobile Tauri builds). No hardcoded localhost (Tauri custom protocol handles assets).

## Getting Started

```bash
npm install
npm run tauri dev
```

See [docs/CONTEXT.md](docs/CONTEXT.md) for full development, build, and mobile deployment instructions.

**Note:** always test and verify all the changes then we can say its done

Use the official Debian 12 "Netinst" ISO (x86_64):
<https://www.debian.org/distrib/>
Download: debian-12.x.x-amd64-netinst.iso
During installation, when prompted at the Software selection screen:
Check: Debian desktop environment & XFCE
Check: standard system utilities
Uncheck: GNOME

# 1. Ensure TLS 1.2 is enabled for downloads

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# 2. Download and install Microsoft Visual C++ Redistributable (Required by Rust binaries)

Invoke-WebRequest -Uri "<https://aka.ms/vs/17/release/vc_redist.x64.exe>" -OutFile "$env:TEMP\vc_redist.x64.exe"
Start-Process -FilePath "$env:TEMP\vc_redist.x64.exe" -ArgumentList "/passive", "/norestart" -Wait

# 3. Download the last compatible Fixed-Version WebView2 Runtime (Chromium 109 for Win 7/8)

$wv2Url = "https://github.com/westinyang/WebView2RuntimeArchive/releases/download/109.0.1518.78/Microsoft.WebView2.FixedVersionRuntime.109.0.1518.78.x64.cab"
Invoke-WebRequest -Uri $wv2Url -OutFile "$env:TEMP\wv2.cab" -UserAgent "Mozilla/5.0"
New-Item -ItemType Directory -Force -Path "$env:ProgramFiles\Microsoft\EdgeWebView" | Out-Null
expand "$env:TEMP\wv2.cab" -F:* "$env:ProgramFiles\Microsoft\EdgeWebView"

# Register the fixed WebView2 runtime path globally for apps to locate

[Environment]::SetEnvironmentVariable("WEBVIEW2_BROWSER_EXECUTABLE_FOLDER", "$env:ProgramFiles\Microsoft\EdgeWebView", "Machine")

# 4. Download and Install VxKex (Windows 7/8 API Compatibility Extension)

# This intercepts Windows 10 API calls from your compiled app and shims them on Win 7

$vxkexUrl = "https://github.com/vxiiduu/VxKex/releases/download/Version1.1.1.1340/VxKexLdr-1.1.1.1340.exe"
Invoke-WebRequest -Uri $vxkexUrl -OutFile "$env:TEMP\vxkex.exe"
Start-Process -FilePath "$env:TEMP\vxkex.exe" -ArgumentList "/SILENT" -Wait

# 5. Enable VxKex API Emulation on your BusinessKit executable

# (Replace the path with where BusinessKit.exe is placed)

& "C:\Program Files\VxKex\VxKexLdr.exe" /enable "C:\Program Files\BusinessKit\BusinessKit.exe" /os win10

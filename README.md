# BusinessKit Tauri App

Desktop (macOS/Windows/Linux) and mobile (iOS/Android) version of the BusinessKit SaaS platform, built with **Tauri v2**, **Qwik SSG**, and **Rust**.

## Documentation (`docs/`)

- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture, IPC flow, BYODB model, `TursoConn` shim, folder layout.
- [CONTEXT.md](docs/CONTEXT.md) — Qwik SSG patterns, Tauri bindings, env vars, gotchas, dev/build/deploy commands.
- [CODEBASE.md](docs/CODEBASE.md) — File index, major feature entry points, and "What NOT to touch" boundaries.
- [DESIGN_PRINCIPLES.md](docs/DESIGN_PRINCIPLES.md) — 5–20 line comment banners, naming conventions, `design-system.ts`.
- [DOMAINS.md](docs/DOMAINS.md) — Complete database schema mapping across UserDB and Central DB domains.
- [TECH_STACK.md](docs/TECH_STACK.md) — Technology stack, dependency inventory, and configuration reference.

## Architecture & Database (BYODB)

- **Frontend (`src/`)**: Pure Qwik SSG (no `routeLoader$`, `routeAction$`, `server$`). All backend data accessed via IPC `invoke()`.
- **Backend (`src-tauri/`)**: Rust state management, multi-window workspaces, auth loopback, and Turso connections.
- **Central DB vs UserDB (100% Turso Cloud — No Local SQLite)**: Both Central DB and UserDB are hosted on **Turso Cloud** and accessed remotely via the `TursoConn` HTTP pipeline (zero local SQLite/embedded database files). Shared Central DB (orgs, profiles, users, encrypted creds, licenses, `last_provisioned_at`) is read at boot; dedicated per-tenant UserDB (analytics, members, posts, accounts, CRM, agents) is connected per active profile.
- **Strict Separation & No Redundant User Queries**: UserDB tables are strictly scoped to the active profile (`WHERE profile_id = ?1`). Never perform cross-database joins (e.g., joining `users` across databases) or redundant user joins in UserDB analytics queries; UserDB reads are single-table, isolated, and lightning-fast.
- **`TursoConn` HTTP Shim (`src-tauri/src/db/turso.rs`)**: Replaces `libsql` using `reqwest` + bundled Mozilla CAs (`webpki-roots`) to prevent iOS/Android sandbox CA store crashes. Hits `{db_url}/v2/pipeline` with Bearer auth; drop-in for `libsql`: `.query()`, `.execute()`, `.prepare()`, `TursoRows`, `turso_params![]`. Includes retry backoff with randomized jitter for 429/502/503.

## Auth, Security & Multi-Window

- **Profile Authorization Gate**: Step 0 check (`verify_profile_access`) validates Direct Owner (`profile.user_id == current_user_id`), Org Owner (`org.owner_user_id == current_user_id`), or Accepted Team Member (`team_members.status == 'accepted'`) *before* cache checks to reject unauthorized switches (`Err: Access denied`).
- **Resolution Pipeline**: In-memory `ready_profiles` hit (0 extra HTTP calls) → AES-256-GCM file cache (`{app_data_dir}/userdb_{id}.dat` via compile-time validated `ENCRYPTION_SECRET:profile_id`) → Central DB fetch & `vault::decrypt`. Active connection stored in `state.user_db` (`Arc<RwLock<Option<UserDb>>>`). OS Keychain is bypassed to avoid UI freezes.
- **Session Purge & Hardening**: `sign_out()` clears all RAM state (`ready_profiles`, `user_db`, `auth_session`, `active_profile_id`) and deletes all `userdb_*.dat` files. Compile-time check fails `build.rs` if `ENCRYPTION_SECRET` is unset; `assetProtocol.scope` restricted; tokens deployed as `secret_text`.
- **Provisioning Gate**: `userdb.last_provisioned_at` controls DDL execution (NULL runs `provision()`, stamps timestamp, redirects to `/dashboard/settings/status`; NOT NULL skips). Frontend caches in `localStorage["bk-provisioned-{id}"]`.
- **Multi-Window**: `Cmd+Shift+N` (macOS) / `Ctrl+Shift+N` (Win/Linux) or "Open in New Window" in switcher spawns concurrent workspace windows with macOS overlay titlebars, sharing active Turso Cloud connections via in-memory state.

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
  1. **Tools & Schemas**: Keep `src-tauri/src/commands/agents/tools/` (`126` shared tools across `11` domains) and `businesskit-agent/src/tools/` (`128` tools in `tools.json` including `2` CLI-only profile helpers) identical in tool names, parameter schemas, and behavioral logic (`npm run tools:json`).
  2. **Slash Commands & Skills**: Sync any new commands or skills between `src-tauri/src/commands/agents/commands.rs` / `scaffold.rs` and `businesskit-agent/commands/` / `businesskit-agent/skills/`.
  3. **Build TypeScript Server**: After updating `businesskit-agent/src/tools/`, always run `npm run build` inside `businesskit-agent` so `dist/server.js` remains up-to-date for external MCP clients.
  4. **Test Both Transports**: Run `cargo test --lib commands::agents` in `src-tauri` (`test_registry_parity_with_agent_tools_json`) AND verify `npm test` / stdio JSON-RPC handshake in `businesskit-agent`. Commit and push both repositories.
- **Local Runner, Opt-In AI & Catch-Up**: Workflows run either on Cloudflare Workers (`is_published = 1`) or locally inside `local_runner.rs` (`is_published = 0`, `bots.rs`, and App-only Starter Templates #9–#13 whose `inbox.*` / `crm.run_proactive` / `social.run_triage` actions are guarded against Cloud publish/test). Background deterministic plumbing stays on (`3600s` inbox sync default, R2 private attachments, 120d `agent_tasks` pruning, boot/foreground catch-up), while proactive AI/digests/nudges/proposals default to opt-in (`false` in `crm_config`).

## Porting from Web & Platform Targets

- **Reference Codebase**: Port 1:1 from `/Users/2.o/businesskit/businesskit-web/` (read reference, rewrite UI pages natively, keep shared site UI consistent; active Worker exceptions in `businesskit-web/` are `src/automation/` for Cloudflare Workflows plus public edge-cached `docs`/`guides`/`changelog`/`.md`/`llms`/`sitemap`/`robots` endpoints in `src/routes/(public)/` & `src/routes/plugin.ts`). Map `ThinSidebar.tsx` → `AppSidebar.tsx`, `DashboardBar.tsx` → `AppTopbar.tsx`. Replace web loaders/forms/fetch with `invoke()`, and `event.env` with context `AppState`.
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

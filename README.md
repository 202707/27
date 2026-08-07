# BusinessKit Tauri App

A desktop version of the BusinessKit SaaS platform, built with Tauri v2, Qwik, and Rust.

## Architecture

Hybrid desktop app with a "Bring Your Own Database" (BYODB) model via Turso. Two main parts:

1. **Frontend (`src/`)** — Qwik SSG (Static Site Generation). No server features. All data via IPC.
2. **Backend (`src-tauri/`)** — Rust handles local state, Turso connections, auth loopback, keychain.

### Database Architecture

| DB | What | Who owns it |
|----|------|-------------|
| **Central DB** | Org, profiles, encrypted UserDB credentials, `last_provisioned_at` | Shared Turso (businesskit infra) |
| **UserDB** | Profile-specific data — analytics, members, posts, etc. | One Turso DB per profile (user-owned) |

Central DB is read at boot (org, profiles, creds). UserDB is connected per active profile.

### DB Connection — TursoConn HTTP Shim

**All** database connections go through `TursoConn` — a custom HTTP client in `src-tauri/src/db/turso.rs`.
`libsql`'s built-in client was removed because it uses `rustls-native-certs` which fails in the
iOS/Android app sandbox (no access to system CA store).

```rust
pub struct TursoConn {
    pipeline_url: String,     // {db_url}/v2/pipeline  (Turso HTTP API)
    auth_header: String,      // Bearer {token}
    client: reqwest::Client,  // rustls-tls + webpki-roots (Mozilla CAs bundled)
}
```

`reqwest` with `webpki-roots` bundles Mozilla's root CA list — **no system keychain access needed**.
Works identically on macOS, iOS, Android, and Windows. See `ios-centraldb-flow.md` for full details.

**API surface** (drop-in replacement for libsql):

- `conn.query(sql, turso_params![a, b])` → `TursoRows`
- `conn.execute(sql, turso_params![a, b])` → `u64` (rows affected)
- `conn.prepare(sql).await?.query(params)` → `TursoRows`
- `row.get::<T>(idx)` — same ergonomics as libsql
- `turso_params![]` macro — drop-in for `libsql::params![]`

### Profile Switch Flow

```
switchProject(profileId)
  └── connect_from_keychain()
        ├── ready_profiles hit? → UserDb::connect only (0 extra HTTP)
        ├── file cache hit?     → get_last_provisioned_at (1 Central DB query)
        └── cache miss?         → get_userdb_creds_full → vault::decrypt → store_credentials
```

After first connect per session: **zero extra HTTP calls** (in-memory `ready_profiles` cache).

### Provisioning Gate

`userdb.last_provisioned_at` in Central DB controls whether schema provisioning runs:

- `NULL` → run 748 `CREATE TABLE` statements, stamp timestamp → redirect to `/dashboard/settings/status`
- `NOT NULL` → skip entirely

Frontend caches in `localStorage["bk-provisioned-{profileId}"]` to avoid re-querying on every navigation.

### Credential Storage

UserDB credentials (URL + token) are stored in a **dual-layer cache** per profile:

1. **Primary — OS Keychain** (`keyring` crate):
   - macOS: Data Protection Keychain, locked to app Team ID — **silent** in production builds
   - iOS: Secure Enclave-backed — always silent
   - Windows: Windows Credential Manager — always silent
   - macOS dev builds: shows one-time "Allow" dialog (dev-only artifact, gone in notarized builds)

2. **Fallback — Encrypted file** (always written alongside keychain):
   - Path: `{app_data}/bk_creds_{profile_id}.dat`
   - AES-256-GCM encrypted with `ENCRYPTION_SECRET:profile_id`
   - Used if keychain is inaccessible (sandboxed contexts, CI, etc.)
   - **Zero OS dialogs, works on all platforms**

Source of truth for credentials: CentralDB `userdb` table (AES-256-GCM encrypted token).
`ENCRYPTION_SECRET` is baked into the binary at build time from `.env` (or CI env var).

## Key Principles

- **No Server Functions**: No `routeLoader$`, `routeAction$`, or `server$` in `src/`. SSG only.
- **IPC Over HTTP**: All frontend ↔ backend via `invoke()`. See `src/lib/ipc.ts`.
- **SPA Navigation**: Always use `nav()` from `useNavigate()`. Never `window.location.href` — that causes full reloads and wipes all Rust state.
- **CSS Over JS**: Use CSS `:hover`, `data-*`, `e.currentTarget` for interactions. Captured-prop event handlers cause `QWIK ERROR Code(14)`.
- **Design Parity**: 1:1 visual match with `businesskit-web`. Use `src/lib/design-system.ts`.
- **Spacing**: All pages = `2rem` padding, `3rem` top/left margin. Nothing else.
- **explain**: All files = on top 5-20 line explain about it what it is, does and flow.
- **No src/lib/ services**: src/lib/ is UI helpers only (ipc.ts, types.ts, design-system.ts,
  app-context.tsx). Zero DB logic, zero business logic. All of that lives in src-tauri/src/
- **No src/lib/ services**: src/lib/ is UI helpers only (ipc.ts, types.ts, design-system.ts,
  app-context.tsx). Zero DB logic, zero business logic. All of that lives in src-tauri/src/
- **Schema lives in src-tauri/src/db/schema/ only**: Split by domain (core, crm, social,
  content, community, affiliate, agents, ads, forms, jobs, feedback, gsc, email).
  Each domain file has one provision() fn. mod.rs run_all() calls them in order.
  Never add schema anywhere in src/

## Getting Started

```bash
npm install
npm run tauri dev
```

See `TAURI_BACKEND_SPEC.md` and `TAURI_FRONTEND_SPEC.md` for implementation phases.
See `sessions/` for daily session notes.

## Platform Targets

Mac App Store · iOS · Android · Windows

> **Before Phase 2**: Lock down `tauri.conf.json` capabilities to minimum:
>
> - `"core:default"`
> - `"shell:open"` (WorkOS OAuth + billing portal)
> - `"event:default"` (deploy:progress + auth:callback)
>
> Do NOT use `"shell:all"` — App Store review will reject it.

- Same Rust codebase builds for all targets — no platform-specific DB code
- `TursoConn` (reqwest + bundled CAs) works on all platforms without system CA access
- Keychain: Data Protection Keychain on macOS/iOS (Team ID-locked, silent after notarization)
- Credential file fallback covers Android and any sandboxed context
- No `window.location.reload()` anywhere — breaks mobile Tauri builds
- No hardcoded localhost — Tauri custom protocol handles asset loading on all platforms

## Standards

Industry standard practices · scalable architecture · clean code

When porting any component or route from the web app (businesskit-web):

1. Use the web app file as the COMPLETE reference for fields, types, UX, and logic
2. Rewrite fully — no copy-paste. Replace ALL web patterns with Tauri equivalents:
   - routeLoader$ / routeAction$ / sharedMap → invoke() in useVisibleTask$
   - fetch() / HTTP calls → invoke()
   - event.env.* → AppState via context
   - routeAction$ form submissions → invoke() in onClick$ handlers
3. Keep identical field structure, validation rules, and UX flow
4. Web app path is always: /Users/2.o/businesskit/businesskit-web/
5. When in doubt — read the web file first, then rewrite for Tauri
6. All UI must be fully responsive — mobile-first. Same breakpoints as web app.
   Desktop layout collapses cleanly to mobile for iOS/Android Tauri builds.
   No fixed pixel widths. Use Tailwind responsive prefixes (sm: md: lg:) everywhere.
   Sidebar collapses to bottom nav on mobile. Tables collapse to cards on small screens.

webapp = ThinSidebar.tsx = Tauri app /Users/2.o/businesskit/src/components/app/AppSidebar.tsx

webapp = DashboardBar.tsx = Tauri app /Users/2.o/businesskit/src/components/app/AppTopbar.tsx

use Global css - do not add padding/margin on pages
never touch code in businesskit-app (copy do not move)

use [design-system.ts](file;file:///Users/2.o/businesskit/src/lib/design-system.ts)

Always add scema migration here /src-tauri/src/db/schema_version.rs (added on app load) run once on app start

remember = you can't fix one broke other (when build 4 OS app) iOS MacOS Win Android - be mindful

Same Qwik codebase
Build with static adapter → feed dist/ into Tauri
Build with Cloudflare adapter → deploy the web version with SSR on CF

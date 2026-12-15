# BusinessKit Tauri App (Qwik + Rust)

## Project Documentation (`docs/`)

Comprehensive project documentation is available in the [`docs/`](file:///Users/2.o/businesskit/docs) directory:
- [**ARCHITECTURE.md**](file:///Users/2.o/businesskit/docs/ARCHITECTURE.md): System architecture, IPC data flow, BYODB model, `TursoConn` HTTP client, directory structure.
- [**CONTEXT.md**](file:///Users/2.o/businesskit/docs/CONTEXT.md): Qwik SSG patterns, Tauri v2 bindings, environment variables, gotchas, build/run/deploy commands.
- [**CODEBASE.md**](file:///Users/2.o/businesskit/docs/CODEBASE.md): Index of core files, entry points for major features, and "What NOT to touch" rules for AI agents.
- [**DESIGN_PRINCIPLES.md**](file:///Users/2.o/businesskit/docs/DESIGN_PRINCIPLES.md): File header comment rules, Rust & TS naming conventions, `design-system.ts` layout guidelines, state management.
- [**DOMAINS.md**](file:///Users/2.o/businesskit/docs/DOMAINS.md): Mapping of all business domains (Shop, Shop Ops, Accounts, Tax, Payroll, CRM, etc.) to Rust SQLite schemas.
- [**TECH_STACK.md**](file:///Users/2.o/businesskit/docs/TECH_STACK.md): Full dependency inventory (Tauri v2, Qwik, Rust, reqwest, AES-GCM, TipTap, Tailwind CSS v4) and config files.

---

## Core Architecture
- **Frontend**: Qwik SSG. Runs inside Tauri webview — CANNOT use `routeLoader$`, `routeAction$`, or `server$`.
- **Backend**: Tauri Rust handles local state, Turso DB connections, AES-256-GCM `.dat` credential cache, auth loopback, local automations/catch-up, and MCP stdio.
- **Communication**: ALL data fetching and mutations go through `invoke()` IPC via `src/lib/ipc.ts`.

---

## Rules for AI Assistants

### 1. Never use Qwik City Server Features
Do not add `routeLoader$`, `routeAction$`, or `server$` to `src/`. Breaks the SSG build (`npm run tauri build`).

### 2. Always use SPA navigation — never `window.location.href`
```ts
// ❌ WRONG — causes full page reload, wipes Rust in-memory state
window.location.href = "/dashboard";

// ✅ CORRECT — SPA nav, layout stays mounted
const nav = useNavigate();
nav("/dashboard");
```

### 3. Avoid Closure Serialization Errors
Qwik's lazy-loading fails if you capture runtime state inside event handlers referencing component props.
Use CSS `:hover`, `data-*` attributes, or `e.currentTarget` for JS handlers. Never `onMouseOver$` with captured props.

### 4. Track activeProfileId in useVisibleTask$
Always track `activeProfileId` before fetching data — prevents race condition where data loads before profile connects.
```ts
useVisibleTask$(async ({ track }) => {
  const profileId = track(() => ctx.activeProfileId.value);
  if (!profileId) return;
  // safe to fetch now
});
```

### 5. Profile switching — always call switchProject IPC
After `switchProject(id)` succeeds, check provision status before navigating:
```ts
const cacheKey = `bk-provisioned-${id}`;
if (!localStorage.getItem(cacheKey)) {
  const s = await getUserdbStatus();
  if (!s.last_provisioned_at) { nav("/dashboard/settings/status"); return; }
  localStorage.setItem(cacheKey, String(s.last_provisioned_at));
}
nav("/dashboard");
```
Never navigate without this check — unprovisioned profiles must go to status page first.

### 6. Provision status is gated by `last_provisioned_at`
`Central DB → userdb.last_provisioned_at`:
- `NULL` → UserDB schema never set up → redirect to `/dashboard/settings/status`
- `NOT NULL` → skip provision entirely

This is cached in `localStorage["bk-provisioned-{profileId}"]` on the frontend.
On the Rust side, `AppState.ready_profiles: HashSet<String>` caches confirmed profiles in-memory — re-switches to the same profile skip ALL guard queries.

### 7. Strict Rust IPC typing
TypeScript types in `src/lib/types.ts` must exactly match Rust structs. Rust returns `snake_case` — map explicitly if needed. Always check `src/lib/ipc.ts` for existing commands before adding new ones.

### 8. Credential Caching & AES-256-GCM Vault Fallback (No OS Keychain)
OS Keychain (`keyring`) is bypassed to avoid OS popup locks/freezes. Active UserDB credentials stay in RAM (`AppState.user_db`, `ready_profiles`) with an AES-256-GCM local `.dat` fallback (`{app_data_dir}/userdb_{profile_id}.dat`) decrypted using `ENCRYPTION_SECRET:profile_id` (`PBKDF2-HMAC-SHA256`, 100k rounds, salt=`"openclaw-v1"`). `sign_out()` clears RAM state and deletes cached `.dat` files.

### 9. File Header Banners
All files (Rust & TS) must include a 5–20 line comment banner on top explaining what the file does and its execution flow.

### 10. Design system
Use `src/lib/design-system.ts` for all tokens. All pages: `2rem` padding, `3rem` top/left margin.
Match `businesskit-web` visually 1:1.

### 11. AppState fields (Rust)
| Field | Type | Purpose |
|-------|------|---------|
| `central_db` | `RwLock<Option<CentralDb>>` | Shared Turso DB — org/profiles/creds |
| `user_db` | `RwLock<Option<UserDb>>` | Active profile's Turso DB |
| `active_profile_id` | `RwLock<Option<String>>` | Currently selected profile |
| `organization` | `RwLock<Option<Organization>>` | Eagerly loaded org |
| `license` | `RwLock<LicenseStatus>` | License state |
| `ready_profiles` | `RwLock<HashSet<String>>` | Session cache — confirmed provisioned+seeded profiles |

### 12. Independent `SCHEMA_VERSION` (`src-tauri/src/db/schema_version.rs`)
`SCHEMA_VERSION` (currently `"0.0.29"`) is decoupled from `Cargo.toml`. Bump it **only** when adding a new `VersionMigrations` bucket in `schema_version.rs`, and keep seed rows synchronized across `src-tauri/src/db/provision.rs` and `businesskit-web/src/lib/provision.ts`.

### 13. Toolbelt & Automation Runner Parity (`tools/` ⇄ `businesskit-agent` ⇄ `businesskit-web/src/automation/`)
- `src-tauri/src/commands/agents/tools/mod.rs` (`126` tools across `11` domains) and `businesskit-agent/tools.json` (`128` tools incl. CLI-only `profile_list`/`profile_switch`) must stay 1:1 (`npm run tools:json` + `cargo test --lib commands::agents::tools`).
- Workflows using `is_published = 0`, `mode = 'cli'`, or App-only canonical actions (`inbox.primary_brief`, `inbox.daily_digest`, `inbox.run_triage`, `crm.run_proactive`, `social.run_triage`) run via [`local_runner.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/agents/local_runner.rs) and must stay blocked from Cloud Worker publishing/testing (`flow_steps_require_local_only`).

### 14. Proactive AI Opt-In & Primary-Only Email Defense
- Keep deterministic background plumbing active (`3600s` inbox sync default, private R2 attachment filing, Rules v2, snooze wakeups, scheduled/approved sends & Composio posts, 120d `agent_tasks` pruning, boot/foreground catch-up), while unsolicited proactive AI/digests/nudges/proposals default to `false` in `crm_config`.
- Wrap all untrusted email/social/webhook text in `<untrusted_*_data>` tags, block held messages until `inbox_tool_release_held`, and restrict CRM email capture & Primary Brief strictly to Primary/personal mail.

### 15. Build, CSS & Capability Guardrails
- **Never mutate global context signals** inside `useVisibleTask$` — use module-level session caches (`*SessionCache`) + `safeInvoke` timeouts.
- Keep `"csp": null` in `tauri.conf.json`, use `max-width` breakpoints only (never `(hover: none)`), bundle fonts locally via `@fontsource/inter`, gate desktop `pty`/`tray-icon` behind `cfg(not(any(target_os = "android", target_os = "ios")))`, and never add `"shell:all"`.

# BusinessKit — Tauri Desktop App: Backend Build Spec

> Instruction file for Claude Code. Build the Rust backend phase by phase.
> Do NOT build frontend UI. Do NOT rewrite existing domain logic — use existing `src/lib/*.ts` files as the schema + logic reference spec.
> Frontend (Qwik in Tauri webview) comes later.

---

## What This App Is

BusinessKit Desktop = local backend running on the user's machine via Tauri 2.0.

- Rust backend handles all data operations, auth, license validation, CF deployment
- Qwik frontend (later phase) runs inside Tauri webview via `http://localhost` dev server or bundled
- User's Turso DB = direct connection from desktop app (no proxy, no Worker middleware)
- Central DB (our Turso) = license validation only + deployment registry

Tauri + Qwik setup reference: <https://v2.tauri.app/start/frontend/qwik/>

---

## Repository Structure to Create

```
businesskit-desktop/
├── src-tauri/                  Rust backend (Tauri)
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── src/
│   │   ├── main.rs             Tauri app entry, command registration
│   │   ├── lib.rs              Shared types, error handling
│   │   ├── db/
│   │   │   ├── mod.rs
│   │   │   ├── central.rs      Central DB client (license + deployments)
│   │   │   ├── user.rs         UserDB client (per-project Turso connection)
│   │   │   └── provision.rs    UserDB table provisioning (mirrors provision.ts)
│   │   ├── commands/           Tauri commands (IPC bridge to frontend)
│   │   │   ├── mod.rs
│   │   │   ├── auth.rs         Local auth, session management
│   │   │   ├── license.rs      License validation against Central DB
│   │   │   ├── organization.rs Organization + project management
│   │   │   ├── profile.rs      Profile CRUD
│   │   │   ├── crm.rs          CRM commands
│   │   │   ├── social.rs       Social media commands
│   │   │   ├── community.rs    Community commands
│   │   │   ├── content.rs      CMS/blog/content commands
│   │   │   ├── analytics.rs    Analytics commands
│   │   │   ├── affiliate.rs    Affiliate commands
│   │   │   ├── agents.rs       AI agent commands
│   │   │   ├── ads.rs          Ads commands
│   │   │   ├── forms.rs        Forms commands
│   │   │   ├── jobs.rs         Jobs commands
│   │   │   ├── feedback.rs     Feedback commands
│   │   │   ├── gsc.rs          Google Search Console commands
│   │   │   ├── deploy.rs       CF deploy commands (push frontend to user CF account)
│   │   │   └── settings.rs     App + project settings
│   │   ├── deploy/
│   │   │   ├── mod.rs
│   │   │   └── cloudflare.rs   CF API client — deploy frontend Worker to user CF account
│   │   └── license/
│   │       └── mod.rs          License check logic + 24hr background revalidation
│
├── src/                        Qwik frontend (added later — Phase 5+)
│   └── (empty for now)
├── package.json                Qwik project (scaffold later)
└── README.md
```

---

## Central DB Schema (Our Turso)

Reference: `src/db/schema.ts` + `src/db/central-schema.ts` in existing codebase.

Central DB in the Tauri context is **read-only from the app** except for deployment registration.
No user content ever goes to Central DB.

### Existing tables (read from)

- `users` — `id`, `workos_id`, `email`, `created_at`
- `profiles` — `id`, `slug`, `user_id`, `organization_id` ← **ADD THIS COLUMN**
- `userdb` — `profile_id`, `turso_url`, `turso_auth_token` (encrypted)
- `userauth` — `profile_id`, `workos_client_id`, `workos_api_key` (encrypted)

### New tables to add to Central DB

```sql
-- Organizations (workspace level — one org can have many projects/profiles)
CREATE TABLE IF NOT EXISTS organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  owner_user_id TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT 'starter',        -- starter | pro | business
  subscription_status TEXT NOT NULL DEFAULT 'active', -- active | inactive | cancelled
  subscription_expires_at INTEGER,             -- unix timestamp
  cf_account_id TEXT,                          -- their CF account ID
  cf_api_token TEXT,                           -- encrypted, for deploying their frontend
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Deployments registry (tracks where each project's CF frontend is deployed)
CREATE TABLE IF NOT EXISTS deployments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  profile_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  deploy_mode TEXT NOT NULL DEFAULT 'project', -- 'project' | 'workspace'
  cf_deployment_url TEXT,                      -- their CF pages/worker URL
  cf_worker_name TEXT,
  current_version TEXT,
  latest_version TEXT,
  status TEXT NOT NULL DEFAULT 'pending',      -- pending | active | failed
  deployed_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Add organization_id to profiles
ALTER TABLE profiles ADD COLUMN organization_id TEXT REFERENCES organizations(id);
```

---

## UserDB Schema Reference

All UserDB tables already defined in existing codebase. Use these files as spec — do NOT deviate from schema:

| Domain | Schema Reference File |
|---|---|
| Core (profiles, links, products, purchases, sessions, subscribers) | `src/lib/provision.ts` — `PROVISION_SQL` |
| CRM | `src/lib/crm.ts` — `CRM_SCHEMA_SQL` |
| Community | `src/lib/community.ts` — `COMMUNITY_SCHEMA_SQL` |
| Community triggers | `src/lib/community-triggers.ts` |
| Social | `src/lib/social.ts` — `SOCIAL_SCHEMA_SQL` |
| Content/CMS | `src/lib/content.ts` — `CONTENT_SCHEMA_SQL` |
| Affiliate | `src/lib/affiliate.ts` — `AFFILIATE_SCHEMA_SQL` |
| Agents | `src/lib/agent.ts` — `AGENT_SCHEMA_SQL` |
| Ads | `src/lib/ads.ts` — `ADS_SCHEMA_SQL` |
| GSC | `src/lib/gsc.ts` — `GSC_SCHEMA_SQL` |
| Feedback | `src/lib/feedback.ts` — `FEEDBACK_SCHEMA_SQL` |
| Forms | `src/lib/forms.ts` — `FORMS_SCHEMA_SQL` |
| Jobs | `src/lib/jobs.ts` — `JOBS_SCHEMA_SQL` |
| Email tracking | `src/lib/email-tracking.ts` — `EMAIL_TRACKING_SCHEMA_SQL` |

UserDB provisioning logic reference: `src/lib/provision.ts` → `provisionUserDatabase()`
All SQL is `CREATE TABLE IF NOT EXISTS` + `INSERT OR IGNORE` — safe to run multiple times.

---

## Phase 1 — Tauri Shell + DB Connections

**Goal:** Tauri app boots, connects to both DBs, license validated, organization loaded.

### Tasks

**1. Scaffold Tauri 2.0 project**

- Follow <https://v2.tauri.app/start/frontend/qwik/> exactly
- Tauri 2.0, Rust backend, Qwik frontend scaffold (even if frontend is empty placeholder for now)
- `tauri.conf.json` — app name: `BusinessKit`, identifier: `io.businesskit.app`

**2. Add Rust dependencies to `Cargo.toml`:**

```toml
[dependencies]
tauri = { version = "2", features = ["protocol-asset"] }
tokio = { version = "1", features = ["full"] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
libsql = "0.6"          # Turso Rust client — HTTP mode for remote Turso
aes-gcm = "0.10"        # AES-256-GCM for vault (mirrors vault.ts)
base64 = "0.22"
uuid = { version = "1", features = ["v4"] }
reqwest = { version = "0.12", features = ["json", "rustls-tls"] }
chrono = { version = "0.4", features = ["serde"] }
keyring = "2"           # OS keychain for storing CF API token + Turso creds securely
tokio-cron-scheduler = "0.10"  # 24hr license recheck background job
anyhow = "1"
thiserror = "1"
```

**3. `src-tauri/src/db/central.rs`**

- Connect to Central Turso via `CENTRAL_TURSO_URL` + `CENTRAL_TURSO_TOKEN` (bundled in app, not user-facing)
- These are YOUR credentials, hardcoded at build time via env vars in CI
- Functions needed:
  - `get_organization_by_id(org_id) -> Organization`
  - `get_license_status(org_id) -> LicenseStatus`
  - `get_deployments(org_id) -> Vec<Deployment>`
  - `register_deployment(deployment) -> Result<()>`
  - `update_deployment_version(deployment_id, version) -> Result<()>`

**4. `src-tauri/src/db/user.rs`**

- Connect to user's Turso via URL + token stored in OS keychain (via `keyring` crate)
- Connection is per-organization (workspace mode) or per-project
- Functions needed:
  - `connect(turso_url, turso_token) -> UserDb`
  - `get_profiles(org_id) -> Vec<Profile>` — filter by `organization_id`
  - `get_profile_by_id(profile_id) -> Profile`

**5. `src-tauri/src/db/provision.rs`**

- Mirror of `src/lib/provision.ts` → `provisionUserDatabase()`
- Run all `CREATE TABLE IF NOT EXISTS` SQL from the schema reference files above
- Run all triggers (copy SQL strings from existing `*_SCHEMA_SQL` constants)
- Idempotent — safe to run on every app launch

**6. `src-tauri/src/license/mod.rs`**

- On app launch: query Central DB `organizations` table → check `subscription_status` + `subscription_expires_at`
- If inactive → emit Tauri event `license:expired` to frontend → block all commands except `settings` + `license`
- Background task: re-check every 24 hours using `tokio-cron-scheduler`
- Store last-known license state in app local storage (appdata dir) as fallback if Central DB unreachable (grace period: 48hrs)

**7. `src-tauri/src/commands/license.rs`**

```rust
// Tauri commands exposed to frontend:
#[tauri::command]
async fn get_license_status() -> Result<LicenseStatus, String>

#[tauri::command]  
async fn refresh_license() -> Result<LicenseStatus, String>
```

**8. `src-tauri/src/commands/organization.rs`**

```rust
#[tauri::command]
async fn get_organization() -> Result<Organization, String>

#[tauri::command]
async fn get_projects() -> Result<Vec<Profile>, String>  // profiles in this org

#[tauri::command]
async fn switch_project(profile_id: String) -> Result<(), String>  // sets active profile_id in app state

#[tauri::command]
async fn create_project(name: String, slug: String) -> Result<Profile, String>
```

**9. App state (`src-tauri/src/lib.rs`)**

```rust
pub struct AppState {
    pub central_db: Arc<CentralDb>,
    pub user_db: Arc<RwLock<Option<UserDb>>>,  // loaded after org connect
    pub active_profile_id: Arc<RwLock<Option<String>>>,
    pub license: Arc<RwLock<LicenseStatus>>,
    pub organization: Arc<RwLock<Option<Organization>>>,
}
```

---

## Phase 2 — Core Domain Commands (Profile + Links + Products)

**Goal:** Full CRUD for the core platform tables. Reference `src/lib/database-service.ts` for query logic.

### Reference files

- Query patterns: `src/lib/database-service.ts` (search for the function, don't read top-to-bottom — 129KB)
- Schema: `src/lib/provision.ts` PROVISION_SQL section
- Types: `src/db/user-schema.ts`

### Commands to implement in `src-tauri/src/commands/profile.rs`

```rust
get_profile(profile_id)
update_profile(profile_id, data)
get_links(profile_id)
create_link(profile_id, data)
update_link(link_id, data)
delete_link(link_id)
get_page_settings(profile_id)
update_page_settings(profile_id, data)
get_products(profile_id)
create_product(profile_id, data)
update_product(product_id, data)
get_analytics_summary(profile_id)  -- reads profile_analytics + link_analytics
```

All commands must:

- Read `active_profile_id` from AppState
- Gate on license active
- Return typed structs matching UserDB schema
- Use libsql parameterized queries only — no string interpolation

---

## Phase 3 — CRM

**Goal:** Full CRM suite. Reference `src/lib/crm.ts` + `src/lib/crm-service.ts`.

### Commands in `src-tauri/src/commands/crm.rs`

```rust
// Contacts
get_contacts(profile_id, filters)
get_contact(contact_id)
create_contact(profile_id, data)
update_contact(contact_id, data)
delete_contact(contact_id)
import_contacts(profile_id, csv_data)

// Deals
get_deals(profile_id, stage_filter)
create_deal(profile_id, data)
update_deal(deal_id, data)

// Activities
get_activities(contact_id)
create_activity(data)

// Notes + Tasks
create_note(contact_id, content)
create_task(data)
get_tasks(profile_id, due_filter)
complete_task(task_id)

// Templates
get_templates(profile_id)
create_template(data)
```

---

## Phase 4 — Social + Content + Community

**Goal:** Social media management, CMS, community. Reference respective `src/lib/*.ts` files.

### Social (`src-tauri/src/commands/social.rs`)

Reference: `src/lib/social.ts` + `src/lib/social-service.ts`

```rust
get_social_accounts(profile_id)
connect_social_account(profile_id, platform, token_data)
get_social_posts(profile_id, filters)
create_social_post(profile_id, data)
schedule_post(post_id, scheduled_at)
get_social_analytics(profile_id)
get_social_queue(profile_id)
```

### Content/CMS (`src-tauri/src/commands/content.rs`)

Reference: `src/lib/content.ts` + `src/lib/content-service.ts`

```rust
get_cms_entries(profile_id, content_type, filters)
get_cms_entry(entry_id)
create_cms_entry(profile_id, content_type, data)
update_cms_entry(entry_id, data)
publish_cms_entry(entry_id)
unpublish_cms_entry(entry_id)
get_cms_analytics(profile_id)
```

### Community (`src-tauri/src/commands/community.rs`)

Reference: `src/lib/community.ts` + `src/lib/community-service.ts`

```rust
get_communities(profile_id)
create_community(profile_id, data)
get_community_members(community_id)
get_community_posts(community_id, filters)
get_community_analytics(community_id)
get_community_leaderboard(community_id)
```

---

## Phase 5 — Deploy Pipeline

**Goal:** Tauri app deploys the CF public frontend to the user's own Cloudflare account.

### Reference: `src/lib/cloudflare-api.ts` for CF API patterns

### Deploy flow

```
User clicks "Deploy" in Tauri UI
  ↓
deploy::cloudflare::deploy_frontend(org_id, profile_id, deploy_mode)
  ↓
1. Load CF credentials from keychain (cf_account_id, cf_api_token)
2. Pull latest frontend build from BusinessKit releases (GitHub releases API)
   → GET https://api.github.com/repos/businesskitai/businesskit-frontend/releases/latest
3. Download build artifact (pre-built Qwik CF Worker bundle)
4. Inject user's env vars into the Worker:
   - TURSO_URL, TURSO_TOKEN (from keychain)
   - PROFILE_ID or ORGANIZATION_ID (deploy_mode determines this)
5. Deploy to their CF account via CF API:
   - POST https://api.cloudflare.com/client/v4/accounts/{cf_account_id}/workers/scripts/{worker_name}
6. Register deployment in Central DB deployments table
7. Emit progress events to frontend via Tauri event channel
```

### Commands in `src-tauri/src/commands/deploy.rs`

```rust
#[tauri::command]
async fn deploy_frontend(profile_id: String, deploy_mode: String) -> Result<DeploymentStatus, String>

#[tauri::command]
async fn get_deployment_status(profile_id: String) -> Result<DeploymentStatus, String>

#[tauri::command]
async fn check_for_updates() -> Result<UpdateInfo, String>

#[tauri::command]
async fn connect_cloudflare(cf_account_id: String, cf_api_token: String) -> Result<(), String>
// stores in keychain, validates token against CF API
```

### `src-tauri/src/deploy/cloudflare.rs`

- CF API base: `https://api.cloudflare.com/client/v4/`
- Auth header: `Authorization: Bearer {cf_api_token}`
- Use `reqwest` for all HTTP calls
- Reference `src/lib/cloudflare-api.ts` for endpoint patterns

---

## Phase 6 — Remaining Domains

Build remaining command modules. Each follows the same pattern: reference the existing TypeScript lib file, implement the same operations as Rust commands.

| Module | Reference Files |
|---|---|
| `commands/analytics.rs` | `src/lib/analytics-service.ts` |
| `commands/affiliate.rs` | `src/lib/affiliate.ts` + `src/lib/affiliate-service.ts` |
| `commands/agents.rs` | `src/lib/agent.ts` + `src/lib/agent-service.ts` |
| `commands/ads.rs` | `src/lib/ads.ts` + `src/lib/ads-service.ts` |
| `commands/forms.rs` | `src/lib/forms.ts` + `src/lib/forms-service.ts` |
| `commands/jobs.rs` | `src/lib/jobs.ts` |
| `commands/feedback.rs` | `src/lib/feedback.ts` + `src/lib/feedback-service.ts` |
| `commands/gsc.rs` | `src/lib/gsc.ts` + `src/lib/gsc-service.ts` |
| `commands/settings.rs` | `src/lib/settings-service.ts` |
| `commands/email_tracking.rs` | `src/lib/email-tracking.ts` + `src/lib/email-tracking-service.ts` |

---

## Key Rules for Claude Code

- **No raw SQL string interpolation** — always parameterized queries via libsql
- **All Turso connections use HTTP mode** — libsql `Builder::new_remote(url, token)` — NOT embedded SQLite
- **Central DB credentials** are bundled at build time via build.rs env vars — never exposed to user
- **User credentials** (Turso URL/token, CF API token) stored exclusively in OS keychain via `keyring` crate — never written to disk unencrypted
- **Active profile_id** lives in AppState `RwLock` — all commands read from there, not passed per-call (except overrides)
- **License gate** — every command except `get_license_status`, `refresh_license`, `connect_cloudflare`, `get_organization` must check `AppState.license.status == "active"` before executing
- **Vault** — `src-tauri/src/vault.rs` mirrors `src/lib/vault.ts` — AES-256-GCM, same encryption used for any tokens stored in Central DB that need decryption
- **Error handling** — all commands return `Result<T, String>` — errors are human-readable strings for the frontend to display
- **No unwrap()** in command handlers — use `?` with `anyhow` or map errors explicitly
- **Tauri events** for long-running ops (deploy, provision) — use `app.emit()` for progress, don't block command response

---

## Multi-Profile / Workspace Mode

Existing codebase already isolates by `profile_id` — this carries over directly.

| Deploy Mode | UserDB | Profiles |
|---|---|---|
| `project` | One Turso per profile | Single profile in Worker |
| `workspace` | One Turso, many profiles | Routes by `profile_id`, all share one Worker |

AppState holds `active_profile_id`. Switching profiles = update `active_profile_id` in AppState. No DB reconnect needed in workspace mode (same Turso). In project mode, switching profile = load different Turso credentials from keychain.

---

Few additions only — add these sections below the existing spec:

---

**AUTH**
WorkOS is the auth layer for both app and web. Same pattern as existing codebase — `src/lib/workos-authkit.ts` is the reference. In Tauri context: WorkOS OAuth opens in system browser (Tauri shell command or `tauri-plugin-shell`), callback URL redirects to `businesskit://auth/callback` (deep link), Tauri intercepts, exchanges code for session token, stores session in OS keychain via `keyring` crate. Per-user WorkOS (their own clientId/apiKey) stays the same — stored encrypted in Central DB `userauth` table, decrypted on login, held in AppState.

---

**ORM**
Use `diesel` or `sqlx` for Central DB (Drizzle equivalent in Rust). For UserDB (Turso/libsql), use the `libsql` crate directly with typed structs — no ORM abstraction needed since schema is fixed and queries are straightforward. All Central DB migrations mirror `src/db/central-schema.ts`.

---

**CREDENTIALS (local)**
On login: decrypt `turso_url` + `turso_token` from Central DB → store in OS keychain via `keyring` crate (NOT written to disk as plaintext). App reads from keychain on each launch. On logout: wipe keychain entries for that profile. New device: WorkOS login → Central DB lookup → decrypt → save to new device keychain. This replaces the Worker Map cache pattern entirely for desktop context.

---

**EMAIL**
Cloudflare Email Workers (3k free/month) — backend only needs to trigger sends via HTTP to a thin CF Email Worker you control. Add to `commands/email.rs`:

```rust
send_notification(to, subject, body) // POST to your CF Email Worker endpoint
```

Everything else (templates, scheduling) is frontend + CF Worker side.

---

**PAYMENTS (Paddle/Stripe)**
Backend needs one command only:

```rust
get_billing_portal_url(org_id) // returns Paddle customer portal URL → frontend opens in browser
```

All webhook processing stays on `businesskit.io` web → updates Central DB `organizations.subscription_status` → Tauri picks up on next license recheck.

---

**CHAT**
Backend command: stream responses from OpenAI/Anthropic via `reqwest` SSE → forward to frontend via Tauri event channel. Reference `src/db/chat-agent-service.ts` for message history schema. No separate service needed — runs inside same Tauri backend.

---

## What NOT to Build in This Phase

- ❌ No Qwik frontend components (Phase 5+ separate spec)
- ❌ No WorkOS per-user auth (app uses its own local session — simpler than WorkOS)
- ❌ No email sending (references `platform-email.ts` for future)
- ❌ No analytics queue consumer (CF Worker handles this on the public frontend side)
- ❌ No Paddle/Stripe integration (handled on businesskit.io web, updates Central DB)
- ❌ No chat agent (separate service, separate spec)

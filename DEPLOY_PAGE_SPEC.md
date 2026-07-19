# BusinessKit — Deploy Page Spec (Phase 9 Replacement)

> Replaces Phase 9 in TAURI_FRONTEND_SPEC.md
> Route: src/routes/dashboard/deploy/index.tsx
> New UI — no existing web equivalent to reference

---

## Overview

Two sections on this page:

```
1. Connections — connect user's CF account, saved to UserDB connections table
2. Deploy — choose mode, deploy frontend to their CF account, manage deployments
```

---

## Connections Table (UserDB — already exists)

Reference: `src/lib/connections-service.ts` in web app for table structure.

CF credentials saved as a connection row:

```
provider = 'cloudflare'
data = { cf_account_id, cf_api_token (encrypted), account_name, zones }
```

IPC calls for connections:

```typescript
invoke('get_connection', { profileId, provider: 'cloudflare' })
invoke('save_connection', { profileId, provider: 'cloudflare', data })
invoke('delete_connection', { profileId, provider: 'cloudflare' })
invoke('validate_cloudflare_connection', { cfAccountId, cfApiToken })
// validates token against CF API → returns account name + zones
```

Add these Rust commands to src-tauri/src/commands/settings.rs:

```rust
#[tauri::command]
async fn get_connection(profile_id: String, provider: String) -> Result<Option<Connection>, String>

#[tauri::command]
async fn save_connection(profile_id: String, provider: String, data: serde_json::Value) -> Result<(), String>

#[tauri::command]
async fn delete_connection(profile_id: String, provider: String) -> Result<(), String>

#[tauri::command]
async fn validate_cloudflare_connection(cf_account_id: String, cf_api_token: String) -> Result<CfAccountInfo, String>
// calls GET https://api.cloudflare.com/client/v4/accounts/{cf_account_id}
// returns { account_name, zones: Vec<Zone> }
```

---

## Deploy Modes (4 options)

Discussed and finalized:

| Mode | Worker | Database | Profiles |
|---|---|---|---|
| `isolated` | 1 per project | 1 Turso per project | 1 |
| `shared_db` | 1 per project | 1 Turso shared | many via profile_id |
| `shared_all` | 1 Worker shared | 1 Turso shared | many via profile_id |
| `shared_worker` | 1 Worker shared | 1 Turso per project | many via userdb table lookup |

---

## UI Layout

### Section 1 — CF Account Connection

```
┌─────────────────────────────────────────┐
│ Cloudflare Account                       │
│                                          │
│ Account ID  [________________]           │
│ API Token   [________________]           │
│                                          │
│ [Connect]                                │
│                                          │
│ ✓ Connected — Acme Corp (3 zones)       │
│ [Disconnect]                             │
└─────────────────────────────────────────┘
```

On Connect:

```typescript
const info = await invoke('validate_cloudflare_connection', { cfAccountId, cfApiToken });
// if valid → save_connection → show connected state
// if invalid → show error inline
```

CF token stored encrypted in UserDB connections table via `save_connection`.
Never stored in plaintext anywhere.

---

### Section 2 — Deploy Mode Selection (first deploy only)

Show only when no deployment exists for this profile yet.
4 cards:

```
┌──────────────────┐  ┌──────────────────┐
│ 🔒 Isolated      │  │ 📦 Shared DB     │
│ 1 Worker · 1 DB  │  │ 1 Worker · 1 DB  │
│ Best isolation   │  │ Multiple projects│
│ One profile only │  │ Same database    │
│ [Select]         │  │ [Select]         │
└──────────────────┘  └──────────────────┘

┌──────────────────┐  ┌──────────────────┐
│ ⚡ Shared All    │  │ 🌐 Shared Worker  │
│ 1 Worker · 1 DB  │  │ 1 Worker · N DBs │
│ Lowest CF cost   │  │ Full DB isolation│
│ All projects     │  │ per project      │
│ [Select]         │  │ [Select]         │
└──────────────────┘  └──────────────────┘
```

On mode selected → show deploy button for that mode.
Mode is saved to Central DB deployments table on first deploy.
Mode cannot be changed after first deploy (show locked badge if already deployed).

---

### Section 3 — Deploy Button + Progress

After mode selected:

```
┌─────────────────────────────────────────┐
│ Deploy to Cloudflare                     │
│                                          │
│ Mode: Isolated                           │
│ Profile: alice                           │
│ Subdomain: alice.businesskit.io          │
│                                          │
│ [Deploy Now]                             │
│                                          │
│ Progress:                                │
│ ○ Validating CF credentials              │
│ ○ Downloading latest build               │
│ ○ Injecting environment variables        │
│ ○ Uploading Worker to Cloudflare         │
│ ○ Adding CNAME alice.businesskit.io      │
│ ○ Registering deployment                 │
│ ○ Live ✓                                 │
└─────────────────────────────────────────┘
```

Listen to Tauri event `deploy:progress`:

```typescript
import { listen } from '@tauri-apps/api/event';

await listen('deploy:progress', (event) => {
  const { step, message, percent } = event.payload;
  steps.value = steps.value.map(s => 
    s.key === step ? { ...s, status: 'done' } : s
  );
  percent.value = percent;
});
```

IPC call:

```typescript
invoke('deploy_frontend', { 
  profileId, 
  deployMode,    // 'isolated' | 'shared_db' | 'shared_all' | 'shared_worker'
  cfAccountId,   // from connections table
  cfApiToken,    // decrypted from connections table by Rust command
})
```

On success:

```
✓ Live at alice.businesskit.io
[Open in Browser]  [Copy URL]
```

---

### Section 4 — Existing Deployment Status

Shown after first deploy:

```
┌─────────────────────────────────────────┐
│ Deployment                               │
│                                          │
│ Status:   ● Active                       │
│ Mode:     Isolated (locked)              │
│ URL:      alice.businesskit.io           │
│ Version:  v1.2.0 ← latest               │
│ Deployed: 2 days ago                     │
│                                          │
│ [Open Site]  [Check for Updates]         │
└─────────────────────────────────────────┘
```

IPC calls:

```typescript
invoke('get_deployment_status', { profileId })
invoke('check_for_updates')
// if update available → show [Deploy Update] button → triggers same deploy flow
```

---

### Section 5 — Add Project to Existing Deployment

Shown for Modes 3 + 4 only (shared_all / shared_worker).
After first deploy, other profiles can be added without redeploying:

```
┌─────────────────────────────────────────┐
│ Add Project to This Deployment           │
│                                          │
│ Profile  [dropdown — other profiles]     │
│                                          │
│ [Add Project]                            │
│                                          │
│ Connected profiles:                      │
│ ● alice (primary)                        │
│ ● bob                                    │
│ ● carol                                  │
└─────────────────────────────────────────┘
```

IPC call:

```typescript
invoke('add_profile_to_deployment', { 
  deploymentId, 
  profileId,
  // Mode 4: inserts into userdb/userauth tables in primary Turso
  // Mode 3: just registers in Central DB deployments table
})
```

No CF deploy triggered. DB config only.

---

### Section 6 — Custom Domain

Per profile, after deployment active:

```
┌─────────────────────────────────────────┐
│ Custom Domain                            │
│                                          │
│ Domain  [yourdomain.com      ]           │
│ [Add Domain]                             │
│                                          │
│ DNS Setup:                               │
│ Add CNAME: yourdomain.com → alice.workers.dev │
│ Then activate SSL for SaaS in your CF   │
│ account for: yourdomain.com             │
│                                          │
│ Status: ○ Pending DNS  → ● Active       │
└─────────────────────────────────────────┘
```

IPC calls:

```typescript
invoke('add_custom_domain', { profileId, domain })
// inserts into custom_domains table (verified=0)
// returns DNS instructions

invoke('verify_custom_domain', { profileId, domainId })
// checks DNS resolution
// updates custom_domains.verified = 1 if resolves correctly
```

---

## Rust Commands to Add/Update

Add to `src-tauri/src/commands/deploy.rs`:

```rust
#[tauri::command]
async fn add_profile_to_deployment(
  deployment_id: String, 
  profile_id: String
) -> Result<(), String>

#[tauri::command]
async fn add_custom_domain(
  profile_id: String, 
  domain: String
) -> Result<CustomDomain, String>

#[tauri::command]
async fn verify_custom_domain(
  profile_id: String, 
  domain_id: String
) -> Result<DomainStatus, String>

#[tauri::command]  
async fn get_connected_profiles(
  deployment_id: String
) -> Result<Vec<Profile>, String>
```

Update existing `deploy_frontend` command to accept:

```rust
cf_account_id: String,   // passed from UI (read from connections table)
cf_api_token: String,    // decrypted by Rust from connections table
deploy_mode: String,     // 'isolated' | 'shared_db' | 'shared_all' | 'shared_worker'
```

Register all new commands in src-tauri/src/lib.rs.
cargo build after.

---

## Key Rules

- CF API token — never shown in UI after save. Rust decrypts from connections table when needed.
- Deploy mode — locked after first deploy. Show locked badge, no selector shown.
- Modes 1+2 — "Add Project" section hidden (each project needs own deploy)
- Modes 3+4 — "Add Project" section shown after first deploy
- Custom domain — always available after deployment active regardless of mode
- Progress steps — use Tauri events not polling
- All errors inline — never crash the page

CREATE TABLE IF NOT EXISTS deployments (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id),
  deployment_id TEXT REFERENCES deployments(id),
  profile_id TEXT NOT NULL,
  deploy_mode TEXT NOT NULL DEFAULT 'isolated',
  custom_domain TEXT,
  cf_deployment_url TEXT,
  cf_worker_name TEXT,
  encryption_secret TEXT NOT NULL,
  current_version TEXT,
  latest_version TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  deployed_at INTEGER,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
);

Constraints
Add constraint CONSTRAINT fk_deployments_organization_id_organizations_id_fk FOREIGN KEY(organization_id) REFERENCES organizations (id)
Indexes
Add index
Auto-indexes UNIQUE INDEX sqlite_autoindex_deployments_1 … (id)

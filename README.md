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

### Profile Switch Flow

```
switchProject(profileId)
  └── connect_from_keychain()
        ├── ready_profiles hit? → UserDb::connect only (0 extra HTTP)
        ├── keychain hit?       → get_last_provisioned_at (1 Central DB query)
        └── keychain miss?      → get_userdb_creds_full → vault::decrypt → store_in_keychain
```

After first connect per session: **zero extra HTTP calls** (in-memory `ready_profiles` cache).

### Provisioning Gate

`userdb.last_provisioned_at` in Central DB controls whether schema provisioning runs:

- `NULL` → run 748 `CREATE TABLE` statements, stamp timestamp → redirect to `/dashboard/settings/status`
- `NOT NULL` → skip entirely

Frontend caches in `localStorage["bk-provisioned-{profileId}"]` to avoid re-querying on every navigation.

### Keychain Storage

UserDB credentials (URL + plaintext token) are stored per-profile in the OS keychain:

- Key format: `turso_url_{profile_id}` / `turso_token_{profile_id}`
- Service name: `io.businesskit.app`
- Fallback: Central DB has AES-256-GCM encrypted token, decrypted with `ENCRYPTION_SECRET:profile_id`

`ENCRYPTION_SECRET` is baked into the binary at build time from `.env` (or CI env var).

## Key Principles

- **No Server Functions**: No `routeLoader$`, `routeAction$`, or `server$` in `src/`. SSG only.
- **IPC Over HTTP**: All frontend ↔ backend via `invoke()`. See `src/lib/ipc.ts`.
- **SPA Navigation**: Always use `nav()` from `useNavigate()`. Never `window.location.href` — that causes full reloads and wipes all Rust state.
- **CSS Over JS**: Use CSS `:hover`, `data-*`, `e.currentTarget` for interactions. Captured-prop event handlers cause `QWIK ERROR Code(14)`.
- **Design Parity**: 1:1 visual match with `businesskit-web`. Use `src/lib/design-system.ts`.
- **Spacing**: All pages = `2rem` padding, `3rem` top/left margin. Nothing else.
- **explain**: All files = on top 5-20 line explain about it what it is, does and flow.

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

Split provision.rs into domain files under src-tauri/src/db/schema/:

src-tauri/src/db/schema/
├── mod.rs          — pub mod for all, single run_all() that calls each
├── core.rs         — profiles, links, products, purchases, sessions,
                      subscribers, settings, categories, pages, gateways
├── crm.rs          — crm_contacts, deals, activities, notes, tasks,
                      groups, templates + triggers + views
├── social.rs       — social_accounts, posts, queue, analytics + triggers
├── content.rs      — cms_tables, cms_analytics + views + triggers
├── community.rs    — community_profiles, spaces, members, posts,
                      leaderboard, events + triggers
├── affiliate.rs    — user_affiliate_programs, commissions, payouts
├── agents.rs       — agents, agent_skills, agent_tasks, agent_memory
├── ads.rs          — ads_campaigns, ads_analytics
├── forms.rs        — forms, questions, submissions, form_analytics
├── jobs.rs         — job_listings, job_applications
├── feedback.rs     — feedback_boards, feedback_posts, feedback_votes
├── gsc.rs          — gsc_sites, gsc_analytics
└── email.rs        — email_tracking_events, email_tracking_stats

Each file has one pub fn provision(conn: &Connection) -> Result<()>
that runs all CREATE TABLE IF NOT EXISTS + indexes + triggers + views for that domain.

mod.rs run_all() calls them in order:
core → crm → social → content → community →
affiliate → agents → ads → forms → jobs → feedback → gsc → email

Reference SQL from web app src/lib/*.ts files for each domain.
Update provision.rs to just call schema::run_all().
cargo build after.

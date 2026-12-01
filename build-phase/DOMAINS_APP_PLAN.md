# Domains App — Implementation Plan

Instruction file for Claude Code. App id: `domains`. Two tabs: **My Domains** (manage + renew) and **Search** (availability).

---

## 0. Verdicts on the design ideas

| Idea | Verdict |
|------|---------|
| `registered_at` + RDAP last-updated | Yes. Add `rdap_updated_at` (registry's "last changed" event). Keep it separate from `last_checked_at` (when *we* refreshed). |
| Registrar pricing in Central DB | Yes for the **catalog** (shared across tenants, matches Central DB's role). Also **snapshot** the price onto the domain row — agent tools have no Central DB access (`ToolCtx` rule), so the snapshot is required, not just a speed-up. |
| Store register + renew + transfer on each domain | Store **renew + transfer**. Register price is meaningless for a domain already owned; show it live in Search results only. Easy to add later if a need appears. |
| Affiliate URL, only when adding a new domain | Yes. Use affiliate links **only** in acquisition flows (Search → Register / Transfer in). The Renew button on an owned domain uses the plain registrar link. Label affiliate links as such. |
| `agent_notes`, `updated_by` | Yes. `agent_notes` keeps agents from overwriting the user's `notes`. `updated_by` = `user` / `agent` / `sync`. |
| Cloudflare auto-sync | Yes. The Registrations list API returns `auto_renew`, `expires_at`, `created_at`, `locked`, `status` — so for Cloudflare domains, `auto_renew` is **authoritative**, not manual. Manual only for other registrars. |

---

## 1. Tables

### UserDB — one table: `domains`

Money = integer minor units (cents / paise). Rule #6 in CONTEXT.md.

```sql
CREATE TABLE IF NOT EXISTS domains (
  id               TEXT PRIMARY KEY,
  profile_id       TEXT NOT NULL,
  domain           TEXT NOT NULL,              -- lowercase, punycode
  tld              TEXT NOT NULL,              -- "com", "co.in"
  source           TEXT NOT NULL DEFAULT 'manual', -- 'manual' | 'cloudflare'
  registrar_id     TEXT,                       -- soft ref to Central registrars.id (no cross-DB FK)
  registrar_name   TEXT,
  registrar_url    TEXT,                       -- Renew button target (user override wins)
  registered_at    INTEGER,
  expires_at       INTEGER,
  rdap_updated_at  INTEGER,                    -- RDAP "last changed" event
  rdap_status      TEXT,                       -- JSON array of EPP statuses
  nameservers      TEXT,                       -- JSON array
  auto_renew       INTEGER NOT NULL DEFAULT 0, -- 0/1; authoritative when source='cloudflare'
  renew_price      INTEGER,                    -- minor units
  transfer_price   INTEGER,
  price_currency   TEXT,
  price_source     TEXT,                       -- 'catalog' | 'manual'
  price_updated_at INTEGER,
  notes            TEXT,                       -- user-written
  agent_notes      TEXT,                       -- agent-written
  updated_by       TEXT NOT NULL DEFAULT 'user', -- 'user' | 'agent' | 'sync'
  last_checked_at  INTEGER,                    -- last RDAP refresh
  last_synced_at   INTEGER,                    -- last provider (Cloudflare) sync
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL,
  UNIQUE (profile_id, domain)
);
CREATE INDEX IF NOT EXISTS idx_domains_profile_expiry ON domains (profile_id, expires_at);
```

Derived at read time, never stored: `days_left`, state (`expired` ≤ 0, `expiring` ≤ 30, `active`). Also flag `redemption period` / `pending delete` from `rdap_status`.

### Central DB — two read-only-for-clients tables

```sql
CREATE TABLE IF NOT EXISTS registrars (
  id            TEXT PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,          -- 'cloudflare', 'godaddy', ...
  name          TEXT NOT NULL,
  iana_id       INTEGER UNIQUE,                -- primary match key vs RDAP
  match_names   TEXT,                          -- JSON array of lowercase name fragments (fallback match)
  dashboard_url TEXT,
  renew_url     TEXT,                          -- template, supports {domain}
  affiliate_url TEXT,                          -- template, supports {domain}; acquisition flows only
  supports_api  INTEGER NOT NULL DEFAULT 0,    -- 1 for cloudflare
  updated_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS registrar_tld_prices (
  registrar_id   TEXT NOT NULL,
  tld            TEXT NOT NULL,
  currency       TEXT NOT NULL,
  register_price INTEGER,
  renew_price    INTEGER,
  transfer_price INTEGER,
  source         TEXT NOT NULL,                -- 'cloudflare_api' | 'manual'
  updated_at     INTEGER NOT NULL,
  PRIMARY KEY (registrar_id, tld, currency)
);
```

Rules:
- **Clients only read** these. Seed and update via an admin script, not at app startup (shared DB, many clients).
- Seed `registrars` from the IANA registrar list; only popular registrars + `tld` rows for common TLDs (`com`, `in`, `co.in`, `io`, `dev`, `app`, `net`, `org`, `ai`).
- Prices are list prices — promos and custom pricing differ. UI says "approx." and lets the user override (`price_source='manual'`).

---

## 2. Matching & pricing flow (no Central lookup on render)

On add or refresh of a domain:
1. RDAP → registrar IANA ID (from entity `publicIds`) → match `registrars.iana_id`; fallback `match_names`.
2. Resolve `registrar_id`, `registrar_name`, default `registrar_url` (render `renew_url` with `{domain}`).
3. Look up `registrar_tld_prices` once → copy `renew_price`, `transfer_price`, `price_currency` onto the row (`price_source='catalog'`).
4. After this, the page and agent tools read only the `domains` row.

Unknown registrar: leave `registrar_url` null, show "Set registrar link" (user input → saved to `registrar_url`).

---

## 3. External APIs

**RDAP** (public, no key)
- Use `https://rdap.org/domain/{name}` (follows bootstrap redirects) via the existing `reqwest` + `webpki-roots` client.
- Parse events: `registration` → `registered_at`, `expiration` → `expires_at`, `last changed` → `rdap_updated_at`. Plus `status`, `nameservers`, registrar entity.
- Some ccTLDs have no RDAP → allow manual `expires_at`; leave `last_checked_at` null.
- 404 from RDAP = domain likely unregistered (non-authoritative, used as availability fallback).

**Cloudflare Registrar API** (token from the existing Connections table — do not add a new credentials table)
- Sync: `GET /accounts/{account_id}/registrar/registrations` — cursor pagination (`result_info.cursor`, up to 50 per page). Fields used: `domain_name`, `expires_at`, `created_at`, `auto_renew`, `status`.
- Availability: `POST /accounts/{account_id}/registrar/domain-check` — up to 20 domains per call, authoritative, returns pricing for registrable domains. Beta. `registrable:false` with a `reason` (unsupported extension, premium, unavailable) → show "Can't confirm", not "Taken".
- Token needs Registrar read permission; surface a clear error if missing.

---

## 4. Sync behavior

- **Auto sync**: when the page opens and `max(last_synced_at)` is older than 6 hours (or never). Plus a **Sync** button (always forces).
- Upsert by `(profile_id, domain)`. Sync writes only: `expires_at`, `registered_at`, `auto_renew`, `source='cloudflare'`, `last_synced_at`, `updated_by='sync'`.
- Sync **never** overwrites `notes`, `agent_notes`, or a user-set `registrar_url`.
- Never delete rows that the provider didn't return (user may have moved the domain); just stop updating them.
- After sync, run RDAP refresh for new/changed rows (bounded concurrency, e.g. 4 at a time).
- No Cloudflare connection → page still works with manual domains; show a "Connect Cloudflare" prompt.

---

## 5. Commands (`domains_` prefix, all `Result<T, String>`, UserDB only)

| Command | Purpose |
|---------|---------|
| `domains_list` | All rows for the active profile + derived state |
| `domains_add(domain)` | RDAP lookup, registrar match, price snapshot, insert |
| `domains_refresh(id?)` | RDAP re-run for one / all |
| `domains_sync_cloudflare` | Pull registrations, upsert, return counts (added / updated / failed) |
| `domains_update(id, autoRenew?, registrarUrl?, notes?, expiresAt?, renewPrice?, transferPrice?)` | User edits; sets `updated_by='user'`. Reject `autoRenew` change on `source='cloudflare'` rows (it's read-only there). |
| `domains_delete(id)` | Remove row |
| `domains_check_availability(names[])` | Cloudflare check; RDAP-404 fallback if no connection. No DB write |
| `domains_registrar_options(tld)` | Central read: registrars + prices + affiliate links for Search results |

Agent tools (in `commands/agents/tools/`, UserDB only):
- `domain_list_expiring(days)` — read.
- `domain_set_agent_notes(id, text)` — writes `agent_notes`, `updated_by='agent'`.

Central DB reads (`domains_registrar_options`, registrar matching) live in `db/central.rs`, never inside agent tools.

---

## 6. Frontend

- Install as an on-demand app: add `{ id: "domains", name: "Domains", iconId: ..., href: "/dashboard/domains", category: "Marketing" }` to `ALL_APPS`; `install_app("domains")` provisions the `domains` table. **Existing UserDBs are already provisioned (`last_provisioned_at` NOT NULL), so do not rely on `run_all()` alone** — the install step must create the table.
- Routes: `src/routes/dashboard/domains/` with tabs **My Domains** and **Search**. No `routeLoader$`/`server$`; fetch in `useVisibleTask$` tracking `activeProfileId`.
- Sync call must **not** use the 1500 ms `safeInvoke` timeout (network-heavy); run it with its own longer timeout, show a spinner on the Sync button, and use a module-level session cache. Never write global context signals inside the task.
- My Domains table (collapses to cards on mobile), sorted by `expires_at` ascending:
  - Domain · Registrar · Expires (+ days left badge) · Auto-renew (On/Off; "set by you" for manual rows, lock icon for Cloudflare rows) · Renew price · **Renew** button · row menu.
  - Summary strip on top: Expired · Expiring ≤30d · Auto-renew off · Total.
  - Renew button opens `registrar_url` via `shop_open_url`-style shell-open (permission already `shell:open`). Do **not** use `window.location.href`.
- Row detail in a `<SlideOver>` (nameservers, RDAP status, notes, agent notes, price override, registrar link). Add-domain also in a SlideOver.
- Search tab: input → `domains_check_availability` → per result: available/taken/can't confirm, Cloudflare live price if available, plus registrar options from `domains_registrar_options` with **Register** buttons using `affiliate_url` (labelled "Affiliate link"). Optional "Add to My Domains" afterwards.
- Spacing/design tokens per DESIGN_PRINCIPLES.md; file header banners on every new file.

---

## 7. Build order

1. Central: create `registrars` + `registrar_tld_prices`, write the seed script (admin only).
2. UserDB: `schema/domains.rs` (`provision()`), install-app hook, migration for existing profiles.
3. Rust: RDAP client + parser, registrar matcher, `domains_*` commands, register in `generate_handler!`.
4. Rust: Cloudflare sync + availability using the Connections-table token.
5. Agent tools (2).
6. Frontend: types in `src/lib/types.ts`, `ipc.ts` wrappers, My Domains page, SlideOvers, Search tab, Apps page entry.
7. Verify (see below).

## 8. Verification (don't mark done until all pass)

- Add a known domain manually → RDAP fields, registrar match, price snapshot populate.
- Domain on a TLD without RDAP → manual expiry works, no crash.
- Cloudflare sync: pagination (>50), `auto_renew` read-only on synced rows, user notes untouched after re-sync.
- Sync with no connection / bad token → clear error, page still usable.
- Agent tools can't reach Central DB (compile-level: `ToolCtx` unchanged).
- Existing already-provisioned profile gets the `domains` table after install.
- `npm run tauri build` succeeds (no server directives); check mobile layout.
- Renew button opens the registrar in the system browser on desktop; affiliate links appear only in Search.

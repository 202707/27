# Codebase Index & Feature Entry Points

## Quick Reference Index

### Core Architecture & State
- [`src-tauri/src/lib.rs`](file:///Users/2.o/businesskit/src-tauri/src/lib.rs): Rust backend entry point, `AppState` definition, and `#[tauri::command]` registration.
- [`src-tauri/src/db/turso.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/turso.rs): `TursoConn` HTTP client implementation over Turso HTTP Pipeline v2 API.
- [`src-tauri/src/db/central.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/central.rs): Central DB queries (orgs, profiles, license state, encrypted credentials).
- [`src-tauri/src/db/provision.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/provision.rs): UserDB DDL setup (executes schema DDL statements across all domain modules).
- [`src-tauri/src/db/schema_version.rs`](file:///Users/2.o/businesskit/src-tauri/src/db/schema_version.rs): Migration runner executed on app boot.
- [`src-tauri/src/vault.rs`](file:///Users/2.o/businesskit/src-tauri/src/vault.rs): AES-256-GCM encryption/decryption utilities for credentials and tokens.
- [`src/lib/ipc.ts`](file:///Users/2.o/businesskit/src/lib/ipc.ts): Primary TS bridge declaring typed functions for invoking Tauri commands.
- [`src/lib/types.ts`](file:///Users/2.o/businesskit/src/lib/types.ts): Shared TypeScript interfaces matching Rust JSON payloads.
- [`src/lib/app-context.tsx`](file:///Users/2.o/businesskit/src/lib/app-context.tsx): Top-level Qwik context providing `activeProfileId`, `organization`, and theme.
- [`src/lib/design-system.ts`](file:///Users/2.o/businesskit/src/lib/design-system.ts): UI design system tokens (colors, typography, spacing).

---

## Domain Command Modules (`src-tauri/src/commands/`)

- [`commands/auth.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/auth.rs): User authentication, WorkOS OAuth callback loopback, session management.
- [`commands/profile.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/profile.rs): Profile switching (`switch_project`), keychain lookup, fallback credential decryption.
- [`commands/analytics.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/analytics.rs): Web analytics, visitor tracking, aggregated dashboard metrics.
- [`commands/social.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/social.rs): Social media post scheduling, multi-account publishing, feed tracking.
- [`commands/crm.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/crm.rs): CRM lead management, contacts, deal stages, subscriber tracking.
- [`commands/forms.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/forms.rs): Form builder schema storage, response collection, analytics.
- [`commands/media.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/media.rs): Image asset processing, auto AVIF conversion, R2/S3 upload orchestration.
- [`commands/deploy.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/deploy.rs): Static site deployment handlers for Cloudflare Workers/Pages.
- [`commands/community.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/community.rs): Community posts, comments, moderation, member roles.
- [`commands/content.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/content.rs): Blog posts, documentation pages, CMS article publishing.
- [`commands/ads.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/ads.rs): Ad campaign tracking and multi-platform performance sync.

---

## Major Feature Entry Points

| Feature | Frontend Route Entry Point | Backend Handler Module |
|---------|────────────────────────────|────────────────────────|
| **Auth & OAuth** | [`src/routes/index.tsx`](file:///Users/2.o/businesskit/src/routes/index.tsx) | [`commands/auth.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/auth.rs) |
| **Profile Switch & Provision** | [`src/routes/dashboard/layout.tsx`](file:///Users/2.o/businesskit/src/routes/dashboard/layout.tsx) | [`commands/profile.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/profile.rs) |
| **Analytics Dashboard** | [`src/routes/dashboard/index.tsx`](file:///Users/2.o/businesskit/src/routes/dashboard/index.tsx) | [`commands/analytics.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/analytics.rs) |
| **Social Media Suite** | [`src/routes/dashboard/social/`](file:///Users/2.o/businesskit/src/routes/dashboard/social/) | [`commands/social.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/social.rs) |
| **CRM & Leads** | [`src/routes/dashboard/crm/`](file:///Users/2.o/businesskit/src/routes/dashboard/crm/) | [`commands/crm.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/crm.rs) |
| **Forms Builder** | [`src/routes/dashboard/forms/`](file:///Users/2.o/businesskit/src/routes/dashboard/forms/) | [`commands/forms.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/forms.rs) |

---

## CRITICAL: What NOT to Touch & Why

1. **`businesskit-web/`**: Read-only reference web codebase used for UI/UX 1:1 parity matching. **Do not modify files here**.
2. **`src-tauri/src/db/turso.rs`**: Core HTTP client shim built specifically to bypass iOS/Android sandbox native TLS failures. Do not re-introduce native `libsql` C-bindings.
3. **`src-tauri/src/db/schema_version.rs`**: Sequential schema migration runner contract. Altering past version numbers breaks existing databases.
4. **`src/lib/ipc.ts` Command Signatures**: Frontend TS names and parameter keys must match Rust `#[tauri::command]` function signatures and `snake_case` JSON field expectations.

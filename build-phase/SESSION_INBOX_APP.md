# Session Summary: BusinessKit Inbox App

Date: 2026-12-01  
Scope: Inbox App infrastructure, custom-domain email routing/sending, Gmail/Outlook/IMAP/SES/Gmail Send-As setup, R2 `.eml` + attachment media lifecycle, real-world end-to-end verification, and integration with **Inbox Agent** ([`INBOX-AGENT-spec.md`](../build-phase/INBOX-AGENT-spec.md) & [`2026-12-01-inbox-agent.md`](../sessions/2026-12-01-inbox-agent.md)).

---

## 1. Unified Worker & Cloudflare R2 `.eml` + Attachment Media Lifecycle

- **Unified Cloudflare Worker (`businesskit-web/src/email-worker/index.ts`):** Consolidated email capture into the per-profile `businesskit-web` Worker (`businesskit-<slug>`) so deploying `businesskit-web` automatically registers the Email Routing worker (10ms CPU budget safe — only streams raw `.eml` to `businesskit-inbox` R2 + inserts metadata row in Turso `inbox_messages` with `body_status = 'pending'`). `businesskit-web` required **0 additional changes** during Inbox Agent rollout.
- **Auto-Provisioned R2 Buckets (`src-tauri/src/commands/deploy.rs`, `src/routes/dashboard/settings/credentials/index.tsx`):** Connecting or deploying Cloudflare R2 ensures both `businesskit-media` and `businesskit-inbox` buckets exist (`ensure_inbox_r2_bucket`).
- **Sync, R2 Attachment Upload, Public Links & `.eml` Auto-Delete (`src-tauri/src/commands/inbox/provider.rs`):**
  - **Hosted `.eml` mailboxes:** `inbox_sync_mailbox` downloads `.eml` objects from `businesskit-inbox`, parses headers/text/HTML/attachments with `mail-parser`, uploads PDFs and other attachments to `businesskit-media` (`att/<msg_id>/...`, `storage = 'r2'`), updates `inbox_messages`, and deletes the temporary `.eml` from `businesskit-inbox` (`raw_r2_key = NULL`).
  - **Gmail (Composio), Outlook (Composio), and IMAP:** Upgraded so real binary attachments (PDFs, invoices, etc.) are also downloaded and uploaded to `businesskit-media` (`att/<msg_id>/...`, `storage = 'r2'`) during sync via shared `upload_mime_parts_to_r2` (`collect_gmail_attachment_parts`, Outlook `/attachments`, and IMAP `mail-parser` extraction) whenever R2 is configured.
  - **Agent-Readable Attachment Links (`resolve_r2_attachment_url`):** Both Rust (`src-tauri/src/commands/agents/tools/inbox.rs`) and `businesskit-agent` (`src/tools/inbox.ts`) resolve public R2 URLs using `connections.url` + `connections.extra` (`public_url` / `custom_domain`) and return `url` on attachments from `inbox_tool_get_thread` and `inbox_tool_save_attachments` so agents can read/analyze PDFs and files directly.

---

## 2. Custom Domain Email Sending & Wizard (`MailboxSetupWizard.tsx` + `provider.rs`)

- **Cloudflare Zones, Subdomains, Workers & Auto DNS (`src-tauri/src/commands/deploy.rs`, `src-tauri/src/commands/inbox/provider.rs`):**
  - `validate_cloudflare_connection` returns both account zones and account Worker scripts (`workers: Vec<String>`).
  - `inbox_setup_hosted_mailbox` & `inbox_activate_cf_sending_dns` support optional subdomains, Email Routing rule creation (`forward`, `worker`, `drop`, `skip`), automatic Cloudflare Email Sending domain onboarding, and automatic DNS record creation/conflict replacement (`MX` `cf-bounce`, `SPF`, `DKIM`, `DMARC`) on **Next**, with Step 2 DNS verification view.
- **Outbound Email Providers (`src-tauri/src/commands/inbox/provider.rs`, `src/components/inbox/MailboxSetupWizard.tsx`):**
  - **Cloudflare Email Sending (`cf_email`):** Dispatches MIME messages via Cloudflare Email Sending API (`dispatch_cf_email_message`).
  - **AWS SES (`ses`):** Uses saved `aws_ses` / `ses` credentials from Settings → Connections (`dispatch_ses_message`).
  - **Gmail Send-As / Alias (Free via Gmail):**
    - Added **Gmail Send-As (Connected Gmail — Free)** under **Cloudflare Emails** AND completed the **Alias** provider flow in [`MailboxSetupWizard.tsx`](../src/components/inbox/MailboxSetupWizard.tsx).
    - `sync_gmail_composio` in [`provider.rs`](../src-tauri/src/commands/inbox/provider.rs) detects when `mailbox_addr` differs from the connected Gmail primary address (`resolve_gmail_primary_email`), queries Gmail with `q=(to:<alias> OR from:<alias> OR cc:<alias> OR deliveredto:<alias>)`, and validates headers in Rust (`gmail_headers_match_alias`) so only emails for the alias are synced.
    - `inbox_send_composio_with` + `resolve_composio_override_for_smtp` handle sending with `From: "Display Name" <alias>` via connected Gmail Composio OAuth (including hybrid Worker-inbound + Gmail-outbound mailboxes).

---

## 3. Sync Cadence, Live UI & Notification Bell Updates

- **Sync Immediately on Inbox Open (`src/routes/dashboard/inbox/index.tsx`):** Opening the Inbox app triggers an active mailbox sync (`inbox_sync_all_mailboxes`) and listens for `inbox-new-mail` events to refresh threads live.
- **Sync Before Agent Reads (`src-tauri/src/commands/agents/tools/inbox.rs`):** Agent read tools (`inbox_tool_list_mailboxes`, `inbox_tool_search_threads`, `inbox_tool_get_thread`, `inbox_tool_list_held`, `inbox_tool_get_digest`, `inbox_tool_extract_verification_code`) call `inbox_sync_all_active_mailboxes_internal` before querying Turso so agents always analyze fresh mail.
- **Background Loop (`src-tauri/src/commands/inbox/agent.rs`):** App-level background sync + agent processing runs on a **30–60 minute loop** (`inbox.sync_interval_secs` clamped `1800..=3600` seconds, default `1800s`), while snoozed thread wake-ups continue independently.
- **Multi-Tab Notification Bell (`src/components/agents/NotificationBell.tsx`):** Upgraded the topbar notification bell into **Agents** and **Inbox** tabs with live pending Draft Approve & Send / Reject / Release Held / Approval controls.
- **UI Styling Fixes:** Replaced broken `var(--surface)` tokens with valid card/bg surface tokens in `MailboxSidebar.tsx`, `MailboxSetupWizard.tsx`, `mailboxes/index.tsx`, `address-rules/index.tsx`, and `rules/index.tsx`.

---

## 4. Schema Audit & Updates (`inbox.rs` & `schema_version.rs`)

- Audited [`src-tauri/src/db/schema/inbox.rs`](../src-tauri/src/db/schema/inbox.rs) across all 6 tables (`inbox_mailboxes`, `inbox_threads`, `inbox_messages`, `inbox_attachments`, `inbox_rules`, `inbox_address_rules`).
- Added missing `updated_at INTEGER` columns to `inbox_messages` and `inbox_attachments` in [`inbox.rs`](../src-tauri/src/db/schema/inbox.rs) and `CORE_MIGRATIONS` (`inbox_messages_updated_at_v1`, `inbox_attachments_updated_at_v1`, `inbox_messages_contact_id_v1`) in [`schema_version.rs`](../src-tauri/src/db/schema_version.rs).
- Note on AWS SES Inbound: AWS SES is outbound-only right now; pure SES inbound catching (without Cloudflare Email Routing) would require an SES Receipt Rule → S3 `.eml` sync path later.

---

## 5. Final Verification & Real-World Validation

- **Real-world testing:** Completed end-to-end real-world testing across Inbox App and Inbox Agent workflows.
- **Automated suite (`src-tauri`):** `cargo test --lib` → **70 passed; 0 failed** (including `test_end_to_end_inbox_app_and_agent_flow`, MIME `.eml` + R2 contract tests, and schema constraint tests).
- **Frontend build:** `npm run build` → exited `0` (TypeScript, ESLint, Vite 5805 modules, SSR + 320 SSG pages).
- **Full Inbox Agent & MCP Parity Details:** See [`sessions/2026-12-01-inbox-agent.md`](../sessions/2026-12-01-inbox-agent.md).

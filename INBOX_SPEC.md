# Inbox — Agent-First Email (Instruction File for Claude Code)

Status: planning. Do not edit `businesskit-web/`. Follow CONTEXT.md and DESIGN_PRINCIPLES.md.
Verify every "check in code" item below before building on it.

## 1. What it is

An agent-first inbox inside BusinessKit. The agent triages, links senders to business records, and drafts replies. The human approves anything outbound or any cross-domain write, with one opt-in exception: a mailbox that belongs to the agent itself (see "Agent-first and agent-only" below).

Mailbox types, all behind one Rust `MailProvider` trait and one UI:

| Kind | Source of truth | Send path |
| --- | --- | --- |
| `gmail` | Gmail | Gmail API, from the user's own address |
| `outlook` | Microsoft Graph | Graph `sendMail`, from the user's own address |
| `hosted` | BusinessKit (user's own R2 + Turso) | User's Cloudflare Email Service or user's AWS SES |
| `alias` | A connected Gmail/Outlook mailbox (mail is forwarded to it) | Always from BusinessKit, via the user's SES, Cloudflare or any SMTP server (see "Sending options" in section 9). Not through the Gmail/Outlook API. |

Two ways to get a branded address (`sales@yourbrand.com`), same UI:

- **Hosted (full mailbox):** Cloudflare Email Routing sends mail to an Email Worker in the user's account. No Gmail/Outlook needed, no Google approval.
- **Alias (use my existing Gmail/Outlook):** a Cloudflare routing rule forwards `sales@yourbrand.com` to the user's connected mailbox (the destination must be verified once). The app reads it through the Gmail/Outlook connection and files it under the alias by matching the original `To`/`Cc`. Needs no Worker and no R2 for mail.
- Alias replies are sent from BusinessKit with `In-Reply-To`/`References`, so the thread stays whole inside BusinessKit. The reply does not appear in Gmail's Sent folder. By design, users reply from BusinessKit, and Gmail threading is not our responsibility.
- Which one users want is not validated yet. The schema supports both at almost no extra cost, so build hosted first and ask the first real users before investing in alias. The BYO setup (Cloudflare + R2 + SES) is heavy for non-technical owners, so the wizard has to hide most of it.

### Agent-first and agent-only

Same table, same UI. The difference is one column, `purpose`. We build this ourselves on the `hosted` mailbox path (Cloudflare Email Routing, R2, Turso). We do not depend on AgentMail or any third-party agent-mail service.

- **Agent-first** (`purpose='general'`, the default): a mailbox the human works in. The agent triages, drafts and proposes. The human sends.
- **Agent-only** (`purpose='agent'`): the agent's own identity. It signs up for services, receives verification codes, talks to vendors, and works with other agents. The agent acts on it first.
- **Guarantee: every mailbox is human-readable.** Agent-only mailboxes appear in the Inbox UI as a separate section ("Agent mailboxes"). The human can open every thread, see who wrote each message (`author` = `external` / `human` / `agent` / `rule`), take over a thread, or change what the agent may do. Nothing the agent does is hidden.
- What the agent may do on a mailbox is `agent_access`: `none`, `triage` (read, label, link), `draft` (default; saves drafts for a human to send), `send_auto` (sends without a click).
- `send_auto` is allowed only on `purpose='agent'` mailboxes with `outbound_policy='allowlist'`, so the agent can only email addresses the user approved. The schema enforces this with a CHECK. Everywhere else the agent never sends.
- `inbound_policy='allowlist'` makes a mailbox accept only listed senders or domains. Rules live in `inbox_address_rules`.

Principles:

- BYO accounts only. Reputation and deliverability sit with the user's own Cloudflare / SES account and domain. BusinessKit owns setup correctness and bounce handling.
- No BLOBs in Turso. Text only. Attachments are never stored in Turso.
- Minimal tables. Reuse existing tables before adding new ones.
- The agent never sends on a general mailbox. Drafts only, until a human approves. The only exception is `send_auto` on an agent-only mailbox with an allowlist.

## 2. Borrowed from Inbox Zero (getinboxzero.com)

| Feature there | Here |
| --- | --- |
| Plain-English rules ("cursor rules for email") | `inbox_rules`: prompt text + actions (label, archive, draft reply, forward). Webhook action deferred to the Automation app. |
| Smart categories | Fixed set (Newsletter, To Reply, Marketing, Calendar, Notification, Cold Email, Team, Urgent) plus business ones: Vendor Invoice, Customer Enquiry, Payment, Tax Notice. |
| Reply Zero | Thread `state`: `needs_reply` / `awaiting` / `done` / `snoozed`. |
| Pre-drafted replies in your voice | Agent drafts for every `needs_reply` thread. Voice from `brand_foundation` plus recent sent mail. Knowledge from existing `agent_kb`. Saved as draft. |
| Cold email blocker | Category `cold_email` plus archive rule. Phase 2. |
| Bulk unsubscribe / clean | Use `List-Unsubscribe` header and per-sender stats. Phase 2. |
| Pub/Sub push, cron | Polling while app is open (Gmail history, Graph delta). Push through the user's Worker in Phase 3. |
| Auto-file attachments to Drive/OneDrive | Phase 3, opt-in only. |

Skipped: meeting notetaker, pre-meeting briefs, Slack/Telegram/Teams bridges, standalone email client UI, analytics dashboard.

## 2b. Feature parity with AgentMail (agentmail.to)

Goal: offer what AgentMail offers, built by us on our own mailboxes. AgentMail is a reference, not a dependency. Source: its product, features, security and pricing pages. Items marked "verify" are read from marketing pages only.

| AgentMail capability | Here |
| --- | --- |
| Real inboxes created on demand | `inbox_create_agent_mailbox`: a new `hosted` address on the user's own domain with `purpose='agent'`. Creating one is a database row, because the catch-all already receives every address. Needs a domain on Cloudflare. No domain, no address (see gaps). |
| Two-way conversations, threading | Threading rules below. Replies keep the thread on every kind. |
| Send at scale | `daily_send_cap` per mailbox plus `inbox_address_rules` suppressions. Real volume limits come from the user's SES / Cloudflare account. Bulk campaigns stay in the email domain. |
| Process incoming email | Rules `run_agent` action: an incoming email can start an agent run. Extracted attachments and plain-text body are available to it. |
| Coordinate schedules | Scheduled send: a draft with `send_status='scheduled'` and `send_after`. The app sends when due, while it is open. Calendar replies are drafted, not sent, unless `send_auto`. |
| Use services independently | An agent mailbox can receive sign-up verification mail. A `verification_code` extraction tool is deferred. The agent only reads it, and sending stays gated. |
| Work with other agents | Agent mailboxes can email each other and external agents. Allowlists decide who. MCP exposure of these tools is deferred (see non-goals). |
| Labels | `inbox_threads.labels_json` (free-form tags) next to the single-valued `category` and `state`. |
| Drafts | `inbox_messages.send_status='draft'`, `author='agent'`. A draft is the approval item. |
| Allow / block lists, send / receive / reply policies | `inbox_address_rules` plus the mailbox `inbound_policy` / `outbound_policy`. |
| Prompt-injection screening ("Agent Armor", beta, verify) | `screen_status` on inbound messages. A cheap Rust pre-filter plus an optional model check. `suspicious` or `blocked` mail is held for a human and never acted on by agent tools automatically. Setting `inbox.screen_inbound`. |
| Scoped API keys, SOC 2 | Not applicable. Keys live in the vault and never reach the model. |
| Pods (group inboxes per customer) | Not needed. Profiles already isolate. |
| Websockets / webhooks | The hosted Worker already receives mail. Push to the app is P3. |

Known gaps against AgentMail, accepted for now:

- No instant address without a domain. AgentMail hands out `name@agentmail.to`. Here the user needs their own domain on Cloudflare. A shared BusinessKit-run domain would break the BYO rule, so it is not planned.
- No IMAP/SMTP server for other clients (non-goal). AgentMail offers one.
- No malware scanning of attachments.
- Scheduled send only fires while the app is open until a Worker-based scheduler exists.
- No public API or MCP server for third-party agents. Tools are internal.

## 3. Borrowed from Maillayer (maillayer.com)

| Feature there | Here |
| --- | --- |
| Provider adapters (SES, Cloudflare Email, SMTP) | `SendProvider` trait: `ses`, `cf_email`, `smtp`. One outbound path for Inbox, Shop invoices/receipts, CRM. |
| SPF / DKIM / DMARC per provider | `inbox_check_dns`: generate the records, write them via the Cloudflare API when the zone is on Cloudflare, then verify. Show pass/fail per record. |
| Bounce / complaint auto-handling | SES SNS webhook lands on the user's Worker and writes `inbox_address_rules` (`direction='out'`, `action='block'`, `reason='bounce'` or `'complaint'`). Sending checks it first. |
| Domain warmup | Phase 1: per-mailbox daily send cap setting. Ramp schedule later. |
| Multi-brand workspaces | Already covered by profiles. Multiple domains per profile are allowed. |
| Encrypted secrets | Existing vault (AES-256-GCM). |
| Transactional API | Internal Tauri command + agent tool, not a public API. |
| Campaigns, sequences, forms, contacts | Out of scope. Belongs to the existing email domain (`email_templates`, `email_campaigns`, `email_tracking_events`). Reuse its sending config. Do not duplicate it. |

## 4. Architecture

```
Qwik SSG UI (/dashboard/inbox)  --IPC-->  Rust: commands/inbox/
                                            |-- MailProvider: gmail | outlook | hosted
                                            |-- SendProvider: ses | cf_email | smtp
                                            |-- rules engine + agent tools (UserDB only)
                                            '-- TursoConn (UserDB)

Hosted inbound (all in the user's own Cloudflare account):
  MX -> Email Routing (catch-all -> Worker) -> Email Worker
        -> R2  raw/<id>.eml
        -> Turso: header-only inbox_messages row, body_status='pending', thread_id NULL
  App sync (Rust mail-parser) for each pending row:
        -> sanitize + cap body -> body_text / body_html in Turso
        -> extract each attachment -> R2 att/<message>/<n>-<filename> -> inbox_attachments row
        -> assign thread_id, set body_status='ready'
  R2 lifecycle rule on prefix raw/ deletes the .eml after N days (default 30). att/ is never expired by rule.
  Fallback: if the Turso write fails, the app lists raw/ in R2 and indexes any missing objects.

Alias inbound:
  MX -> Email Routing rule "sales@" -> forward to verified Gmail/Outlook address
  App sync of the connected mailbox -> match original To/Cc to an alias row -> thread shown under the alias

Hosted outbound:  app -> SendProvider (CF Email REST or SES SigV4) -> store sent raw MIME in R2
SES bounces:      SNS -> user's Worker -> inbox_address_rules (Turso)
Connected mail:   app -> Gmail history / Graph delta -> index + cache body text
Scheduled send:   app timer -> inbox_messages WHERE send_status='scheduled' AND send_after <= now -> send
Inbound screen:   new inbound message -> pre-filter (+ optional model check) -> screen_status
```

### Threading (all kinds)

Replies must land in the same thread, the way Gmail does it.

- Gmail and Outlook: the provider gives a thread id. Use it as `thread_key`.
- Hosted and alias: resolve in this order. (1) `In-Reply-To` matches a stored `message_id_header` in this profile, so use that message's thread. (2) Otherwise the newest id in `References` that matches. (3) Otherwise start a new thread with `thread_key` = this message's `Message-ID`. Never merge threads by subject.
- Outbound: BusinessKit generates its own `Message-ID`, and stores the sent copy before sending (`send_status='sending'`). The partial unique index on outbound `message_id_header` makes a retry reuse the row instead of sending twice. Reply to the latest message in the thread, set `In-Reply-To` to it and `References` to its chain.
- Show only the new text of each message in the thread view (strip quoted replies in Rust). The full text stays in `body_text`.
- Mail that arrives with `thread_id` NULL is header-only and waits for the parse step in the hosted flow.

Rules for the hosted path:

- Email Worker stays tiny. It does an R2 put, one Turso read to validate the recipient against `inbox_mailboxes`, and a header-only index write. No MIME parsing, because Workers Free CPU is about 10 ms. Test streaming to R2 on the free plan before committing.
- One catch-all rule with the action "Send to Worker" covers every address, so there is no per-address rule and no 200-rule cap. The Worker rejects recipients that are not in `inbox_mailboxes`. `+detail` in the address is preserved in `message.to`.
- Raw `.eml` expiry, with two rules to follow:
  - R2 lifecycle rules are age-based and prefix-based only. They cannot see whether a message was parsed. Rules apply within about a day, and a bucket can hold up to 1,000 rules.
  - If the app is not opened for longer than the retention window, unparsed `.eml` files expire and that mail is lost. Mitigations: default retention is 30 days, the app warns when pending rows are older than (retention minus 7 days), and the retention setting (`inbox.raw_retention_days`) is user-editable. Never expire `att/`.
- Optional later: on Workers Paid, the Worker can parse and extract attachments itself, so it no longer depends on the app being opened.
- R2 is required for hosted mailboxes. R2 usually asks for a payment method on first enable. The free tier still applies. The setup wizard must say this.
- One SigV4 signer in Rust serves both SES and R2.
- Cloudflare facts: Email Routing is free and unlimited in volume. It only routes, so it provides no mailbox, no IMAP and no webmail. The Worker plus R2 plus Turso are the mailbox. Max inbound 25 MiB. 200 rules/addresses per zone (a newer docs page lists 30 domains per zone, so check which applies). Domain must use Cloudflare nameservers. Do not use the same domain's MX alongside Google Workspace; use a subdomain.
- Cloudflare Email Service sending is beta and needs Workers Paid. SES starts in the sandbox (verified recipients, about 200 messages/day) until production access is approved. Guide the user through that request.

## 5. Data model

The full DDL is in `INBOX_SCHEMA.sql` (same folder). It is the source of truth. Port it into `src-tauri/src/db/schema/inbox.rs` as `provision()` registered in `run_all()`, plus a migration in `schema_version.rs`, matching the id and timestamp conventions of the existing schema files. Update `DOMAINS.md`. The SQL was run in SQLite and its constraints tested, but it has not run against Turso or your Rust provisioning helpers.

Seven tables, all TEXT/INTEGER, no BLOB columns, all scoped by `profile_id`. Most also carry `user_id`, `staff_id`, `updated_by` (and `replied_by` on threads and messages) for who-did-what attribution, following the existing `shop_staff` convention. The agent features needed columns, `inbox_suppressions` generalised into `inbox_address_rules`, and one audit table, `inbox_rule_executions`. The schema file still lists `agentmail` in some CHECK lists. That value is reserved and unused. Do not build on it.

- `inbox_mailboxes`: `gmail` / `outlook` / `hosted` / `alias`. New columns: `purpose` (`general` / `agent`), `agent_access`, `inbound_policy`, `outbound_policy`. A CHECK blocks `send_auto` unless the mailbox is agent-only with an outbound allowlist.
- `inbox_threads`: category, Reply Zero `state`, `labels_json` (free-form tags), linked customer / vendor / CRM contact, agent summary.
- `inbox_messages`: headers, `body_text`, `body_html`, `body_status`, `raw_r2_key`. Row exists before the body is parsed. New columns: `author` (`external` / `human` / `agent` / `rule`), `send_status` (`draft` / `scheduled` / `sending` / `sent` / `failed`, NULL for inbound), `send_after`, `send_error`, `screen_status`. These replace the old `is_draft` flag. CHECKs tie `direction`, `author` and `send_status` together.
- `inbox_attachments`: metadata plus a link, `storage='r2'` (key) or `storage='provider'` (provider attachment id).
- `inbox_rules`: plain-English or static rules. `actions_json`, plus `conditions_json` (static From / To / Subject / domain conditions, `apply_to_threads`, `continue_matching`) and `learned_patterns_json` (include / exclude senders and domains from Fix and Not Cold). Action safety tiers are in section 9b.
- `inbox_address_rules`: replaces `inbox_suppressions`. One table for suppressions (bounce, complaint; AWS requires this) and for allow / block lists by address or `@domain`, per direction (`in` / `out`), global or per mailbox.

Reuse, do not create:

- Credentials (Gmail/Outlook tokens, Cloudflare token, R2 keys and bucket, AWS keys): the existing Connections table. Check in code.
- Settings: the existing `crm_config` key/value table, per profile (not the central `settings` table, which holds app-wide OAuth client ids only). Keys are listed in the schema file header. The code is the source of truth.
- Voice: `brand_foundation`. Knowledge: `agent_kb`.
- Agent action records and approvals: `agent_tasks` if its status column can hold an "awaiting approval" state. Check in code. Only if it cannot, create the optional `inbox_actions` table that is commented out at the bottom of the SQL file.

Body storage:

- Store `body_text` always. Store `body_html` sanitized.
- Cap each at 256 KB (`inbox.body_cap_bytes`). Over the cap, truncate and set `body_status='truncated'`. Full content stays in the R2 `.eml` while it exists (hosted) or at the provider (connected). After the `.eml` expires, a truncated body stays truncated.
- Agent reads `body_text` only.

Attachments:

- Hosted: the app extracts each attachment from the `.eml` into the user's R2 under `att/`, and stores only a link row in `inbox_attachments`. Outgoing attachments go to `att/` the same way. After that the `.eml` can expire.
- Connected and alias: attachments stay at the provider (`storage='provider'`). Fetch on demand through the API. Nothing is copied.
- Not Webflow Assets. Webflow assets are publicly accessible by URL, limited to 4 MB for images and 10 MB for documents, restricted to a fixed list of file types, and tied to one Webflow site and token. Do not use it for private mail.

## 6. Agent tools (`commands/agents/tools/`)

All tools operate on `&TursoConn` for the active profile only. No Central DB.

- `inbox_list_threads`, `inbox_get_thread`
- `inbox_set_category`, `inbox_set_state`
- `inbox_link_entity` (match sender to `shop_customers` / `shop_vendors` / `crm_contacts`)
- `inbox_add_label`
- `inbox_draft_reply` (always saves a draft: `send_status='draft'`, `author='agent'`)
- `inbox_schedule_send` (sets `send_status='scheduled'` and `send_after` on a draft; still needs approval unless the mailbox is `send_auto`)
- `inbox_archive`
- `inbox_create_rule`
- `inbox_send_draft`: requires human approval, except on a `send_auto` mailbox. In Rust, every send re-checks `agent_access`, `outbound_policy`, `inbox_address_rules` (block always wins), and `daily_send_cap`. The model cannot skip these checks.

Cross-domain actions from mail (`contact_create`, `inventory_receive_purchase_invoice`, `invoice_send`) are proposed by the agent and only run after approval.

Safety:

- Email content is untrusted input. Wrap it as data in prompts. The inbox agent's default tool allowlist is read, label and draft only.
- Messages with `screen_status` of `suspicious` or `blocked` are hidden from agent tools until a human releases them. Agent mailboxes are the highest risk, because the agent reads mail from strangers with no human in the loop. This is why `send_auto` requires an outbound allowlist.
- Every agent-sent message is stored with `author='agent'` and is visible in the thread. Never delete or rewrite it.
- Credentials are resolved inside Rust and never returned to the model.
- Sanitize HTML (`ammonia`). Block remote images by default. Render in a sandboxed iframe.
- Any MCP-path logging uses `eprintln!`, never `println!`.

## 7. Commands (Rust, `Result<T, String>`)

`inbox_connect_gmail`, `inbox_connect_outlook`, `inbox_create_agent_mailbox` (new `purpose='agent'` hosted mailbox; defaults to `agent_access='draft'`), `inbox_set_mailbox_policy` (purpose, `agent_access`, inbound / outbound policy; enabling `send_auto` needs an explicit confirmation in the UI), `inbox_setup_hosted_mailbox` (wizard: Cloudflare token, verify zone, enable Routing, deploy Email Worker, create R2 bucket, DNS check, choose send provider), `inbox_create_alias` (create the Cloudflare forwarding rule and the alias row), `inbox_check_dns`, `inbox_sync_mailbox`, `inbox_purge_raw` (manual early delete of parsed `.eml` objects), `inbox_list_threads`, `inbox_get_thread`, `inbox_save_draft`, `inbox_send`, `inbox_update_thread`, `inbox_list_rules` / `create` / `update` / `delete`, `inbox_list_address_rules` / `add` / `remove` (suppressions, allow and block lists), `inbox_release_held` (let a held message reach the agent).

Event: `inbox-new-mail`. Use `safeInvoke` with the 1500 ms timeout on the frontend.

## 8. Frontend

- Route `src/routes/dashboard/inbox/`. SSG only: no `routeLoader$`, `routeAction$`, `server$`. Fetch in `useVisibleTask$`, tracking `activeProfileId`.
- Sidebar groups mailboxes as "Mailboxes" (`purpose='general'`) and "Agent mailboxes" (`purpose='agent'`). Both use the same thread list and slide-over, so a human can always read an agent-only mailbox. Show an author chip (you / agent / rule) on each outbound message, a "Held" filter for screened mail, and a "Scheduled" view.
- Thread detail in a `ThreadSlideOver`, not a parametric route. Compose in a `ComposeModal`. Rules editor in a SlideOver.
- Module-level session cache for instant hydration. Never mutate global context signals inside `useVisibleTask$`.
- Navigation via `useNavigate()` only. Mobile: tables collapse to cards.
- Register in `ALL_APPS`: `id: "inbox"`, category "AI & Customer Engagement", installable through `install_app` with on-demand `provision()`. It is a paid app unless the plan rules say otherwise.
- Types in `src/lib/types.ts`. IPC wrappers in `ipc.ts` in camelCase. File-header banner on every new file.

## 9. Provider notes

- Gmail: start with `gmail.modify` only. Add other scopes only when a feature needs them. It is a restricted scope: broad distribution needs Google verification plus a paid security assessment. Develop in OAuth test mode. Desktop uses the loopback flow. Mobile needs a different redirect, so do not assume loopback there.
- Outlook: Microsoft Graph. `Mail.ReadWrite`, `Mail.Send`, delta queries.
- Sync is idempotent. Dedupe by `(source_mailbox_id, provider_message_id)`.
- Alias matching: read the original `To`/`Cc` (and `Delivered-To` / `X-Original-To` when present). BCC and list mail may not show the alias, so unmatched mail stays under the connected mailbox.

### Sending options (SMTP and Gmail)

Each mailbox has one `send_provider`. No schema change: `smtp` is already allowed for every mailbox kind, and the host, port, user and secret live in the Connections row (vault-encrypted).

| `send_provider` | From address | Notes |
| --- | --- | --- |
| `provider` | The connected account's own address | Gmail API / Graph. OAuth. |
| `ses` | Any verified identity on the user's domain | SES API (SigV4) or SES SMTP. Sandbox until production access. |
| `cf_email` | Domain onboarded in Cloudflare Email Service | Beta. Needs Workers Paid. |
| `smtp` | Depends on the server | Presets: SES SMTP, Cloudflare SMTP, Gmail, custom host. |

Implementation:

- One Rust SMTP sender (for example the `lettre` crate), port 587 (STARTTLS) or 465 (implicit TLS). Do not rely on port 25.
- TLS must use rustls with bundled `webpki-roots`, the same reason `TursoConn` does. Native-TLS would fail on the mobile CA-store problem in CONTEXT.md. The same applies to any IMAP client.
- SMTP cannot run inside a Worker (no raw TCP), so it always sends from the app. That is fine, since sending always starts in the app.
- BusinessKit generates the `Message-ID` and stores its own sent copy (`direction='out'`).

Gmail SMTP (`smtp.gmail.com`, app password):

- The user needs 2-step verification and an app password. Workspace admins can disable app passwords. Plain password login no longer works.
- Limits reported as about 500 recipients/day (personal) and 2,000 (Workspace), counted per recipient, not per message. Verify with Google. Enforce through `daily_send_cap`, counting recipients.
- From address: as far as we know, Gmail keeps the From only if it is the account's own address or a verified "Send mail as" alias. Sending as `sales@yourbrand.com` through Gmail SMTP therefore needs a Send-as alias in Gmail. One source (SMTP2GO) reports Google removing Send-as for non-Google addresses in January 2027, with new setups possibly blocked earlier. Verify with Google's own announcement.
- Consequence: never promise a branded From over Gmail SMTP. The UI must show the actual From, and warn when the setup is not using the branded address. For a reliable branded From, use `ses` or `cf_email`.
- Dedupe: Gmail probably also saves the SMTP-sent message in its Sent folder. Sync dedupes against the stored copy by `Message-ID` (indexed). Test whether Gmail keeps a client-set `Message-ID`. If it does not, fall back to matching on from, to, subject and a time window.

"Nerdy user" setup, supported as a named path:

1. Receive: Cloudflare Email Routing rule forwards `sales@yourbrand.com` to the user's Gmail (alias mailbox pointing at the connected Gmail).
2. Connect Gmail by OAuth, or without OAuth by IMAP plus an app password. In the IMAP case `kind` stays `gmail`. The transport (API or IMAP) is chosen by the Connections row. Sync polls (IMAP IDLE only while the app is open). Use Gmail's IMAP extensions for thread and message ids (`X-GM-THRID`, `X-GM-MSGID`), and `UIDVALIDITY:UID` as `sync_cursor`. Verify these in code.
3. Send through the Gmail SMTP preset (From may be the Gmail address, see above) or through SES for a branded From.

- The IMAP app-password mode avoids Google OAuth verification entirely. Build it only if that verification becomes the blocker, and label it "advanced" in the UI.

## 9b. Implementation status (Dec 2026)

Reported by Claude Code, not independently checked by me. `cargo test inbox` passes (20 tests) and the frontend builds. The Gmail archive path was tested against a mock server only, not a real mailbox.

Built (Phases 0 to 3 of `inbox-zero-plan.md`):

- **Safety:**
  - Held messages (`suspicious` / `blocked`) cannot be touched by any mutating inbox tool.
  - Archive and unarchive propagate to Gmail / Outlook.
  - Tool results (`get_thread`, `search_threads`) are wrapped in `<untrusted_email_data>` with delimiter escaping. Display names are stripped from addresses. CRM contact fields are wrapped.
  - Safe-URL check (https only, no private / loopback / link-local, at most 3 redirects) for one-click unsubscribe and webhooks.
  - `inbox.sensitive_data_mode` (`off` / `redact` / `block`) runs before LLM calls.
  - Background agent runs use a tool allowlist enforced in Rust.
  - Daily LLM call cap (atomic counter) and an `inbox.jobs_enabled` kill switch.
  - OTP extraction runs in Rust with no LLM.
- **Rules v2:** static plus AI conditions, dry-run `Test` and `Test All`, History, Fix, learned patterns, `apply_to_threads`, `continue_matching`. Action tiers are in the schema file comment. `delete` and `notify_sender` are rejected, and AI placeholders are rejected in `send`, `forward` and `webhook`. A rule `send` works only on a `send_auto` agent mailbox and goes through an approval task that re-checks policy, block rules and `daily_send_cap`.
- **Cold Email blocker and Unsubscriber:** the cold check skips CRM contacts and anyone you have emailed before (exact `json_each` match). "Not Cold" restores the thread to the inbox. Unsubscribe refuses suspicious, blocked or address-blocked senders. A `mailto:` unsubscribe is saved as a draft and counts toward `daily_send_cap`.
- **Reply Zero and voice:** needs-reply aging and awaiting nudges with business-day cutoffs, a cached voice style card (not raw sent mail), an "About You" card, a knowledge base, and `draft_confidence`. Draft-edit examples are a capped JSON setting, with no table.

Built (Phases 4 and 5):

- **Daily digest:** `inbox.digest_enabled` / `inbox.digest_hour`, Reply Zero counts, aging reminders, last-24h rule activity, `inbox_generate_digest_now`.
- **Auto-file attachments:** an `auto_file` rule action (runs directly, with a dry-run preview), an "Auto-File R2" rule preset and thread button. Background sync skips Promotions, Social, Forums, Newsletter, Cold Email, and Spam (leaving Gmail/Outlook attachments in provider storage for on-demand download via `inbox_download_attachment`), and only considers Primary/Updates. It stores attachments in private `businesskit-inbox` R2 only (never public CDN/inline URLs; downloads use `Content-Disposition: attachment` + `nosniff`), skips held messages, executables, archives (`.zip`/`.rar`/`.7z`), and HTML/SVG, caps file size (10 MB/file), daily file count (`50/day`), and daily bytes (`100 MB/day`), sanitizes R2 keys, and notes in UI that attachments are not malware-scanned.
- **Analytics:** `inbox_get_analytics` (7 / 30 / 90 days) from existing tables: totals, Reply Zero clear %, average first-reply time, rule matches and Fix rate, auto-filed attachments, top senders, 14-day volume. No new table.
- **Meeting briefs:** generated on demand from a thread (clean messages only) plus linked CRM contact, deals (`stage`) and activities (`type`/`subject`/`body`); all CRM contact/deal/activity fields and email text pass through `apply_sensitive_data_gate` and `<untrusted_email_data>` wrapping. LLM cap applies, with an offline fallback. The report mentions no calendar-triggered pre-meeting brief.
- **Email Worker:** the scheduled handler respects `inbox.jobs_enabled`, wakes due snoozed threads, and dispatches automations — scheduled sends remain strictly in Rust while BusinessKit is open (`enforce_outbound_send_gates`: `agent_access`, `outbound_policy`, `inbox_address_rules`, `daily_send_cap` across all send providers; human sends and human-scheduled drafts via `updated_by='human'` are not blocked by `send_auto`). Existing users must redeploy the Worker before it takes effect.
- **Warmup:** `inbox_get_warmup_status` and a "Check Ramp" button.

Not done: a real-account run (archive in Gmail, unsubscribe from a real newsletter, Test All on real mail, one label-only rule).

## 10. Phases

- P1: schema, provider traits, hosted mailbox end to end (receive, attachment extraction, raw expiry, send, DNS check, address rules and suppression), categories, Reply Zero, approval-gated drafts, Outlook connect, generic SMTP sender with presets, agent-only (hosted) mailboxes with `draft` access, inbound allowlist, human-readable "Agent mailboxes" view.
- P2: `send_auto` for agent mailboxes with outbound allowlist, scheduled send, inbound screening, `run_agent` rule action, Gmail connect (after verification, or the advanced IMAP app-password mode), alias mailboxes (forward to Gmail/Outlook, once users ask for them), plain-English rules, entity linking and domain actions, cold-email blocker, bulk unsubscribe.
- P3: Worker push to the app, Worker-based scheduler, verification-code tool, auto-file attachments, Automation app hooks, warmup ramp.

## 11. Non-goals

Campaigns and sequences, IMAP/SMTP server for other clients, a public API or MCP server exposing inboxes to third-party agents, attachment malware scanning, pods, meeting notetaker, chat bridges, generic client UI, BLOBs in Turso, Webflow Assets for attachments.

## 12. Check in code before starting

1. Exact name and schema of the Connections table, and whether it can hold OAuth refresh tokens.
2. `agent_tasks.status` values.
3. What sending backend the existing email domain already has.
4. Cloudflare Worker deploy path in `deploy/` and whether it can install an Email Worker.
5. Email Worker to R2 streaming on Workers Free CPU.
6. Cloudflare per-zone limits (200 addresses vs 30 domains).
7. Catch-all rule with the action "Send to Worker": confirm it works through the Cloudflare API when created programmatically, not just in the dashboard. Several open-source projects use it this way.
8. R2 lifecycle rule creation through the S3-compatible API with the user's R2 token (prefix `raw/`, expiry days from `inbox.raw_retention_days`).
9. Resolved: settings live in `crm_config` (`get_crm_config_val` / `set_crm_config_val`). Keep all `inbox.*` keys there.
10. Gmail/Outlook forwarding destination verification flow for alias mailboxes (Cloudflare emails a link the user must click).
11. Gmail SMTP: From-address rewriting, whether a client-set `Message-ID` survives, and whether the Sent copy appears. Test with a real account.
12. Google's own announcement on removing "Send mail as" for non-Google addresses (January 2027 per one vendor blog) and the exact Gmail SMTP daily limits.
13. Gmail IMAP with an app password: confirm it works on the user's account types, and the `X-GM-THRID` / `X-GM-MSGID` extensions.
14. rustls + `webpki-roots` for `lettre` and the IMAP crate on iOS and Android.
15. Whether `agent_tasks` can represent "agent proposes, human approves" well enough that `inbox_actions` is never needed. A draft already covers sends.
16. Which prompt-injection screen to ship: Rust pre-filter only (links, hidden text, instruction-like phrases) or plus a model call. Check cost per message before turning on `inbox.screen_inbound` by default.
17. SQLite-tested only: re-run the CHECK / partial-index behaviour on Turso (libSQL), especially `COALESCE` in the unique index on `inbox_address_rules` and `json_each` on `labels_json`.
18. Real-account smoke test of Gmail / Outlook archive propagation and unsubscribe. The automated tests use a mock server.
19. Resolved: `inbox_rule_executions` has indexes on `(profile_id, thread_id, created_at)` and `(profile_id, rule_id, created_at)`. Dry-run rows older than 7 days, or beyond the newest 200 per profile, are pruned after each Test / Test All run.
20. Resolved: Email Worker `handleScheduled` now only wakes due snoozed threads and triggers automations (requires Worker redeploy for existing users). Scheduled sends remain in Rust (`inbox_flush_scheduled_internal` + `dispatch_message_by_id_and_provider`) while the app is open, where `enforce_outbound_send_gates` enforces `agent_access`, `outbound_policy`, `inbox_address_rules` blocks/suppressions, and `daily_send_cap` (editable in Mailboxes -> Policy, with actionable error) uniformly across SMTP, SES, Cloudflare Email, and Composio. Human Send clicks and human-scheduled AI drafts (`updated_by='human'`) are not blocked by the `send_auto` rule.
21. Resolved: `auto_file` (`copy_provider_attachments_to_r2_with_report`) enforces a 10 MB per-file cap, daily file count cap (`inbox.auto_file_daily_cap`, default 50/day), daily byte cap (`inbox.auto_file_daily_bytes`, default 100 MB/day), strict R2 key filename sanitization, an executable + archive (`.zip`/`.rar`/`.7z`) + scriptable HTML/SVG blocklist, and Primary/Updates-only filtering on background syncs (skipping Promotions, Social, Forums, Newsletter, Cold Email, and Spam). UI notes in Thread & Rules views state that attachments are not malware-scanned.
22. Resolved: CRM contact, deal, and activity fields in meeting briefs (`generate_meeting_brief_internal`) and draft replies (`draft_reply_internal`) pass through `apply_sensitive_data_gate` and `wrap_untrusted_email_data`; queries use real schema columns (`crm_deals.stage`, `crm_activities.type`/`subject`/`body`), query errors log instead of hiding silently, and tests assert non-empty CRM deal/activity results. Daily digest (`build_and_save_daily_digest_internal`) uses SQL counts only.
23. Resolved: R2 attachments are stored strictly in private `businesskit-inbox` (never served publicly or inline); `resolve_r2_attachment_url` (both Rust and `businesskit-agent`) returns `None`/`null`. Downloading uses `inbox_download_attachment` (authenticated app backend, or on demand from Gmail/Outlook for `storage='provider'`) with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, sanitized filename, and HTML/SVG/XML coerced to `application/octet-stream`. When an external share URL is explicitly requested, `inbox_create_attachment_share_link` ("Copy share link" in Thread view) mints an AWS SigV4 signed R2 GET URL (`default 7 days`, clamped `1..=30` days, `response-content-disposition: attachment`, expiry shown in UI). Outbound email sends read attachment bytes directly via `load_draft_attachments` (including private R2 keys) rather than public links. All 26 `inbox_tool_*` tools match between `businesskit-agent` and `--mcp`.
24. Resolved: `EmailRichEditor` schedule popover explicitly informs the user that scheduled sends are dispatched while the BusinessKit app is open.

# Architecture

## Core Architecture Overview

BusinessKit is a multi-platform desktop and mobile app (macOS, iOS, Android, Windows) built with **Tauri v2**, **Qwik SSG**, and **Rust**. It operates on a **Bring Your Own Database (BYODB)** architecture powered by Turso.

```
┌─────────────────────────────────────────────────────────┐
│                     Qwik SSG UI                         │
│   (Static HTML/JS - No routeLoader$ / routeAction$)     │
│   ├── Core Workspaces (CRM, Inbox, Social, CMS, Forms)   │
│   ├── Artifacts Studio (Reports, Slides, Carousels, Video)│
│   ├── Automations (Flows, Templates, Approvals, Runs)   │
│   ├── Shop Suite (Products, Restaurant, Stays, POS)     │
│   ├── Finance & Tax Hub (Accounts, Journal, Tax, GST)   │
│   └── Agent Hub (Chat, CLI Switcher, Desktop PTY, MCP)  │
└────────────────────────────┬────────────────────────────┘
                             │ IPC invoke() & Events via src/lib/ipc.ts
┌────────────────────────────▼────────────────────────────┐
│                    Tauri v2 Rust Backend                │
│   ┌─────────────────────────────────────────────────┐   │
│   │ AppState (RwLock CentralDB, UserDB, Licenses,   │   │
│   │           PtySessionManager, ChatCancels)       │   │
│   ├─────────────────────────────────────────────────┤   │
│   │ Command Handlers:                               │   │
│   │ ├── commands/agents/ (Chat, CLI, PTY, MCP, Bots,│   │
│   │ │                     Local Runner, Tools)        │   │
│   │ ├── commands/inbox/  (Mailboxes, Sync, R2/MIME, │   │
│   │ │                     Rules, Agent, Briefs)       │   │
│   │ ├── commands/shop/   (20 submodules)            │   │
│   │ ├── commands/fin/    (12 submodules)            │   │
│   │ ├── commands/window.rs (Catch-up, Tray, Window) │   │
│   │ └── commands/*.rs    (core, crm, social, etc.)  │   │
│   └───────────────┬─────────────────┬───────────────┘   │
│                   │                 │                   │
│         TursoConn HTTP Client   Stdio MCP Server        │
│       (reqwest + webpki-roots)  (JSON-RPC 2.0)          │
└───────────────────┬─────────────────┴───────────────────┘
                    │ Turso HTTP Pipeline API v2
┌───────────────────▼─────────────────────────────────────┐
│                     Turso Database                      │
│   ┌──────────────────────┐    ┌──────────────────────┐  │
│   │      Central DB      │    │  UserDB (per profile)│  │
│   │ (Orgs, Profiles,     │    │ (Shop Ops, Accounts, │  │
│   │ Encrypted UserDB KVs)│    │  Tax, CRM, Inbox,    │  │
│   │                      │    │  Social, Agents)     │  │
│   └──────────────────────┘    └──────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

---

## Data Flow Architecture

1. **User Action (UI Layer)**: User interacts with a Qwik page, slideout, or agent interface (e.g. in `src/routes/dashboard/shop/`, `src/routes/dashboard/accounts/`, or `src/routes/dashboard/agents/`).
2. **IPC Handshake**: Page or component calls Tauri's `invoke(cmd, payload)` directly or via typed wrappers in `src/lib/ipc.ts`. All argument keys are strictly camelCase. Real-time token streams and terminal output arrive via Tauri event listeners (`chat-token`, `pty-output`).
3. **Rust Command Dispatch**: Tauri routes requests to modularized Rust handlers:
   - **Agent Commands** (`src-tauri/src/commands/agents/`): Multi-model chat streaming, headless CLI execution, desktop PTY terminals, slash command dispatch, brand context, cloud automation CRUD/HMAC signing/triggers (`automations.rs`), and autonomous toolbelt execution.
   - **Inbox & Email Agent Commands** (`src-tauri/src/commands/inbox/`): Hosted Cloudflare Email Routing + R2 `.eml` ingestion, Gmail/Outlook Composio and IMAP/SMTP sync with private R2 attachments (`businesskit-inbox` with SigV4 signed share links and on-demand provider downloads), Reply Zero threads, Rules v2 (safety tiers & dry-run `Test All`), OTP extraction, prompt-injection screening, meeting briefs, daily digest, warmup ramp, and autonomous triage/drafting.
   - **Shop Commands** (`src-tauri/src/commands/shop/`): Items, variants, billing/invoicing, stock/inventory, POS shifts, restaurant tables/KOTs/recipes, hotel stays/folios, customers, vendors, discounts, reviews, and analytics.
   - **Finance Commands** (`src-tauri/src/commands/fin/`): Double-entry journal entries, chart of accounts, bank statement reconciliation, expenses, tax regimes, GST returns, e-invoice/e-way bills, and payment gateway staging/reconciliation.
   - **Core Commands** (`src-tauri/src/commands/`): Auth, profiles, CRM (`crm.rs`, `crm_agent.rs`), Social (`social/`), forms, content, jobs, media, analytics, deploy.
4. **State Access**: Command acquires read/write locks on `tauri::State<AppState>` using per-window state (`window_profiles`, `user_dbs`, `profile_orgs`, `org_licenses`, `session_profiles`), `central_db`, or `PtySessionManager`. Client-specific Tauri events route strictly via `emit_to_window`, `emit_to_profile_bg`, and `emit_to_session_bg` (matching frontend `getCurrentWebviewWindow().listen()`).
5. **Turso HTTP Transport**: `TursoConn` executes parameterized SQL via HTTP POST to `{db_url}/v2/pipeline`.
6. **Result Processing**: Rows are serialized into Rust structs, returned as `Result<T, String>` over IPC to the TypeScript frontend, and rendered in Qwik signals.

---

## Key Architectural Decisions

### 1. Hybrid BYODB (Central DB vs UserDB)

- **Central DB**: Shared Turso instance owned by BusinessKit infra storing organizations, profiles, license states, and encrypted UserDB connection tokens. Read at app startup.
- **UserDB**: Dedicated Turso database per profile. Contains complete domain data (Shop, Inventory, Hospitality, Bookkeeping, Tax, CRM, Social, CMS, Agent analytics, chats, commands). Connected dynamically on project switch.

### 2. Autonomous AI Agent & Execution Engine

BusinessKit features a dual in-app engine and an external MCP integration:

- **Hosted API Mode (`chat.rs`)**: Direct streaming LLM engine supporting multiple providers (Anthropic Claude, OpenAI, Google Gemini, DeepSeek, Local Ollama, Groq, OpenRouter, Perplexity). Employs an autonomous multi-turn tool calling loop with context compaction and thinking tokens.
- **Headless CLI Subprocess Runner (`cli.rs`)**: Spawns local CLI binaries (`claude`, `agy`, `codex`) in headless non-interactive mode with MCP toolbelts. Translates streaming NDJSON stdout into uniform Tauri events (`chat-token`, `chat-tool-call`, `chat-done`, `chat-error`) and persists completed turns to `agent_chat_messages`.
- **Interactive Terminal Mode (PTY) (`pty.rs`)**: Desktop-only pseudo-terminal powered by `portable-pty`. Spawns real interactive shells rendered in the frontend via xterm.js with full ANSI support. Automatically pre-trusts workspaces for Antigravity CLI, scaffolds profile-specific `output/` directories, writes `PROFILE_ID` only to workspace `.env` (stripping Turso keys and redacting `.env.bak`), merges only the `"businesskit"` entry into MCP configs, runs safe fast-forward-only updates of existing `businesskit-agent` clones once per session (emitting a visible ANSI + app warning if skipped), and guards interactive `agy` PTY terminals with `AgyProfileSessionGuard`.
- **Embedded MCP Stdio Server (`mcp_server.rs`)**: Invoking the desktop binary as `./businesskit --mcp --profile <id>` exposes the BusinessKit toolbelt over stdio JSON-RPC 2.0 to external coding agents. When `--profile <id>` is specified, the server locks the session to that profile (omitting `profile_switch` and per-tool `profile_id` parameter overrides).
- **Unified Toolbelt & Strict Security Boundary (`tools/mod.rs`)**:
  - `ToolCtx` carries `&TursoConn` exclusively for the active profile's UserDB. Zero access to Central DB.
  - Covers **145** registered desktop tool specifications spanning **12** domains (`tools/mod.rs` registry, parity-tested against canonical [`businesskit-agent/tools.json`](file:///Users/2.o/businesskit/businesskit-agent/tools.json) which holds **147** total tools across **12** domains: `145` App, `147` Repo, `138` Worker MCP):
    - **Shop (14)**: Inventory goods receipt (`inventory_receive_purchase_invoice` — routes to `shop_intake` when `po_desk_flags.enabled`), pricing updates (`product_update_pricing`), stock adjustments (`inventory_add_stock`), inventory levels with `reserved`/`incoming`/`available` (`inventory_get_levels`), invoice drafting/mark-sent (`invoice_create`, `invoice_send`), sale billing (`shop_create_new_bill`), plus 7 draft/read-only PO Desk tools (`po_list`, `po_get`, `po_create_draft`, `sales_order_create_draft`, `intake_list`, `intake_get`, `doc_match_check` — agents never approve or post).
    - **CRM (25)**: Contact search/context (`contact_create`, `contact_update`, `crm_search_contacts`, `crm_get_contact`), deals/tasks/stale/billing reads (`crm_list_deals`, `crm_get_deal`, `crm_list_tasks`, `crm_list_stale`, `crm_get_client_billing`), direct timeline writes (`crm_log_activity`, `crm_add_note`, `crm_create_task`, `crm_add_tag`), approval-gated writes queued in `agent_tasks` (`crm_create_contact_from_mail`, `crm_propose_deal`, `crm_update_deal_stage`, `crm_merge_contacts`, `crm_create_proposal_draft`), draft-only Inbox emails (`crm_draft_followup`, `crm_draft_payment_chase`), and stages/groups/templates (`crm_list_stages`, `crm_set_stages`, `crm_create_group`, `crm_add_to_group`, `crm_create_template`).
    - **Inbox (26)**: Read/sync & extraction (`inbox_tool_list_mailboxes`, `inbox_tool_search_threads`, `inbox_tool_get_thread`, `inbox_tool_list_drafts`, `inbox_tool_list_held`, `inbox_tool_list_rules`, `inbox_tool_get_digest`, `inbox_tool_extract_verification_code`, `inbox_tool_save_attachments` with private R2 storage metadata and `url: null`), Reply Zero & organization (`inbox_tool_set_category`, `inbox_tool_set_state`, `inbox_tool_add_label`, `inbox_tool_remove_label`, `inbox_tool_mark_read`, `inbox_tool_snooze`, `inbox_tool_link_entity`, `inbox_tool_save_summary`, `inbox_tool_archive`), drafting (`inbox_tool_draft_reply`, `inbox_tool_compose_draft`), and human-gated send/rules/provisioning (`inbox_tool_propose_send`, `inbox_tool_schedule_send`, `inbox_tool_create_rule`, `inbox_tool_add_address_rule`, `inbox_tool_release_held`, `inbox_tool_create_mailbox` — with no agent-callable `approved` flag; human approvals route through separate Rust `*_human_approved` entrypoints).
    - **Social (20)**: Social account/post/queue/analytics/inbox reads, conversation labeling, CRM linking, post/reply drafting, repurposing, competitor tracking, sequences/broadcasts, and approval-gated social actions (`social_tool_*`).
    - **Automations (6)**: Automation discovery & drafting/testing (`automation_list`, `automation_get`, `automation_runs`, `automation_create`, `automation_update`, `automation_run_now`), enforcing `is_active = 0` on create/update and blocking agent activation or webhook token reads/mints (`§7b`).
    - **Agents (11)**: Bot & slash command management, group/context/history inspection, and usage analytics (`agent_bot_list`, `agent_bot_create`, `agent_bot_update`, `agent_bot_group_list`, `agent_command_list`, `agent_command_create`, `agent_command_update`, `agent_analytics_get`, plus scoped peer/history reads `bot_context_get`, `session_history_lookup`, `bot_activity_list` — excluded from Worker `/mcp`).
    - **Content / CMS (11)**: Article & collection lifecycle (`blog_post_create`, `content_list`, `content_get`, `content_update`, `content_delete`, `content_reorder`, `collection_list`, `collection_create`, `collection_update`, `collection_reorder`, `collection_delete`), supporting `docs`, `guides`, `changelog`, `blog`, `n`, and custom hubs with reading-time calculation.
    - **Pages (9)**: Website page lifecycle (`page_create`, `page_get`, `page_update`, `page_publish`, `page_list`), custom component retrieval/authoring (`component_create`, `component_list`, `component_get`), and section schema inspection (`page_get_section_schema`).
    - **Forms (8)**: Native forms, schema, submissions, analytics, and CRM lead sync (`form_list`, `form_get`, `form_create`, `form_update`, `form_list_submissions`, `form_get_submission`, `form_get_summary`, `form_submission_to_crm`).
    - **Domains (2)**: Expiring domain alerts (`domain_list_expiring`) and agent note recording (`domain_set_agent_notes`).
    - **Artifacts (8)**: Self-contained HTML reports, 1920x1080 slide decks, 4:5 social carousels, and HyperFrames videos (`artifact_list`, `artifact_get`, `artifact_create`, `artifact_edit` with optimistic `rev` + `prev_html` rollback, `artifact_publish` approval-gated via `agent_tasks`, `artifact_unpublish`, desktop `artifact_render`, and hosted R2 lookup `artifact_list_media`).
    - **System (5 shared + 2 CLI-only)**: Platform capability & status tools (`system_get_capabilities`, `system_get_db_status`, `system_repair_db`, `system_get_deploy_status`, `system_deploy_site`), plus CLI-only workspace profile helpers (`profile_list`, `profile_switch`) in `mcp_server.rs` (unless `--profile`-locked) and `businesskit-agent` (excluded from Cloud Worker `/mcp`).
  - **Fast-Path Slash Resolver**: Maps explicit commands (e.g. `/report`, `/slides`, `/carousel`, `/video`, `/automations`, `/create-automation`, `/update-automation`, `/test-automation`, `/automation-runs`, `/forms`, `/create-form`, `/form-submissions`, `/form-analytics`, `/inbox`, `/triage`, `/reply`, `/drafts`, `/otp`, `/inbox-rules`, `/crm`, `/followups`, `/pipeline`, `/brief`, `/chase`, `/add-contact`, `/update-contact`, `/write-blog`, `/write-newsletter`, `/write-docs`, `/write-guide`, `/receive-stock`, `/inventory`, `/bill`, `/social`, `/post`, `/repurpose`, `/social-inbox`, `/social-reply`, `/social-analytics`, `/competitors`) directly to target tools to eliminate context bloat.
  - **Cloud Automations, Cloud Bots & Local Runner (`businesskit-web/src/automation/`, `commands/agents/automations.rs`, `local_runner.rs`, `bots.rs`, `chat.rs`)**:
    - Unified single Cloudflare Worker per profile (`entry.cloudflare-pages.tsx` + `wrangler.jsonc`; `release.zip` ships `dist/` and `server/`, validated by `deploy.rs`, while `automation-worker/index.js` is dev-test only) running `AgentRunnerWorkflow` (`flow_steps` with `action`, `ai`, `filter`, `delay`, `approval_gate`, `branch`, `automation.handoff`, autonomous `is_bot = 0` loops, and **Cloud Bot Routines + child-Workflow delegation** in `bot-runner.ts` / `bot-tools.ts` for `is_bot = 1, is_published = 1, is_active = 1`) and serving published public artifacts at `GET /a/{slug}` (`businesskit-web/src/automation/artifacts.ts`), alongside Worker-isolate cached public `/docs`, `/guides`, `/changelog`, `*.md`, `llms.txt` / `llms-full.txt`, `sitemap.xml` / `sitemap.txt`, and dynamic `robots.txt` routes (`text-response-cache.ts`).
    - Cloud Worker runs `dispatchDueAutomations()` every 5 minutes inside `handleScheduled` (canonical `cron-{agent_id}-{slot_ts}` claims), handles inbound email triggers in `email-worker/index.ts`, exposes canonical-HMAC-signed (`/trigger`, `/approve` with Turso CAS `409` on duplicate, `/automation/status`, `/automation/cron-next`, `/automation/capabilities` version-skew guard, `/mcp` with `138` Worker tools via `tools.json` `surfaces` allowlist), and token-hashed `POST /webhook/:id` (`32 KB` body cap, `<untrusted-trigger-data>` defense, bots blocked).
    - **Connections-Only Worker LLM Keys**: Cloud Workers resolve AI provider keys strictly from the profile's Turso `connections` table inside the LLM `step.do` (never Worker secrets, `.env`, step outputs, or `instance.status()`); `deploy.rs` cleans up legacy LLM secrets and permits only `TURSO_AUTH_TOKEN`, `ENCRYPTION_SECRET`, and `AUTOMATION_SIGNING_SECRET`.
    - **Bots, Bot Groups & Delegation (`bots.rs`, `chat.rs`, `bot-runner.ts`)**: Persistent bots (`is_bot = 1`) + `bot_groups` (`@mention` / `@all` / `lead_agent_id`), caller-session-scoped `"From @caller"` delegation threads (`json_valid(input)`), isolated per-run routine sessions, `<bot_memory>` (`<= 4,000` chars) & editable session summaries, least-privilege empty `allowed_tools` (domain tools + read-only `system_*`), depth (`3`) / fan-out (`5`) / turns (`12`) / cost (`$2.50` chat, `$0.50` per-run & `$5.00` `chrono-tz`/`Intl` local-midnight daily routine caps), non-destructive 5-failure auto-pause (preserving `is_active`/`is_published`), overdue cloud-run detection (`> 10 min` with no local fallback), and strictest-chain `approval_mode` routing send actions into `agent_tasks` (`bot_approval`) with in-chat follow-ups (`bot_approval_followup`).
    - **Local Runner & App-Only Actions (`local_runner.rs`, `bots.rs`)**: Local automations and bots (`is_published = 0`, `mode = 'cli'`, or App-only canonical actions `inbox.primary_brief`, `inbox.daily_digest`, `inbox.run_triage`, `crm.run_proactive`, `social.run_triage` behind Starter Templates #9–#13) execute locally without requiring a Worker (`flow_steps_require_local_only` disables Cloud publish/test options). Local runner supports atomic cron slot claims (`cron-{agent_id}-{slot_ts}`), missed-slot collapse, persistent `delayed` waits (`> 5s`), RAII 60s `TaskHeartbeatGuard`, and >2h (`7200s`) late approval gates.
    - **Boot/Foreground Catch-up & Opt-In Desktop Tray (`lib.rs`, `window.rs`)**: `setup_app` boot catch-up, debounced `WindowEvent::Focused(true)` / webview `visibilitychange` (`trigger_foreground_catchup`), and desktop opt-in tray `"Keep running in background"` (`tray-icon` feature, `keep_running_in_background.txt`, default `false`) ensure overdue tasks recover cleanly without keeping background workers on by default.
    - Enforces `SEND_CLASS_ACTIONS` approval gating (including `http.request` with HTTPS-only + SSRF checks), `mode = 'cli'` rejection in cloud, cursor-bounded `<= 4,000`-char tool output truncation (`truncateToolResultWithCursor`), `NonRetryableError` fail-fast on deterministic errors, and 5-failure `auto_paused:` circuit breaker.
  - **Untrusted Email Defense, Opt-In AI vs. Plumbing & Sync Freshness (`tools/inbox.rs`, `inbox/provider.rs`, `inbox/agent.rs`, `crm_agent.rs`)**:
    - All untrusted email fields (`subject`, `snippet`, `body_text`, `body_html`, `from_name`) are wrapped in `<untrusted_email_data>` delimiters. Suspicious/blocked (`held`) messages block drafting and sending until released through explicit approval (`inbox_tool_release_held`). CRM capture (`should_skip_crm_capture_message`) and **Primary Brief** (`inbox_generate_primary_brief_now`) filter strictly to Primary/personal messages, skipping Promotions, Updates, Forums, Social, Banking/OTP, and automated notifications.
    - **Deterministic Plumbing Always-On vs. Opt-In Proactive AI (`crm_config`)**: Background mailbox sync (`inbox.sync_interval_secs`, clamped `1800..=3600`s, default **`3600`s / 60 min**), private R2 attachment auto-filing, deterministic Rules v2, snooze wakeups, scheduled/approved sends & Composio posts, crash recovery, Primary-only CRM activity linking, and 120-day/24h `agent_tasks` + `crm_config` pruning stay active automatically; unsolicited AI triage/auto-drafts/digests/nudges/proposals default to `false` in `crm_config` (`crm.proactive_enabled`, `inbox.*_enabled`, `social.*_enabled`) and run on-demand or via Starter Templates #9–#13. Idle background ticks avoid DB bloat via in-memory caches (`BG_PROFILE_LIST_CACHE`, `BG_PROFILE_ACCESS_CACHE`, `IN_MEM_INTERVAL_LEASES`, `BG_DOMAIN_IDLE_CACHE`) and zero-column watermarks (`crm.capture_watermark`, `inbox.xdom_watermark`).
    - Clean Primary/Updates attachments are filed into private `businesskit-inbox` R2 (`att/<msg_id>/...`, `storage = 'r2'`, never exposed as public CDN URLs); background sync leaves Promotions/Social/Forums/Newsletter/Cold/Spam attachments in provider storage and skips executables/archives/HTML/SVG with size and daily caps. App downloads stream through `inbox_download_attachment` (`Content-Disposition: attachment`, `nosniff`), external sharing mints AWS SigV4 signed GET links via `inbox_create_attachment_share_link` (7d default, max 30d), and outbound emails read private R2 bytes directly via `load_draft_attachments`.
  - **Human-in-the-Loop Approvals & Notifications (`crm_agent.rs`, `inbox/agent.rs`, `automations.rs`, `tasks.rs`)**: Approval-gated proposals and background/cloud/local workflow alerts share `agent_tasks` (`status = 'awaiting_approval'` + `is_read`, `output`, `120`-day single-batch retention via `prune_expired_agent_tasks`), surfaced via the multi-tab **Agents | Inbox** [`NotificationBell.tsx`](file:///Users/2.o/businesskit/src/components/agents/NotificationBell.tsx) in `AppTopbar.tsx`, `/dashboard/automations/`, `/dashboard/agents/notifications/`, `/dashboard/inbox/review/`, and `/dashboard/crm/today/`. Approving `inbox_propose_send` / `social_post_approval` dispatches immediately once via `UPDATE ... RETURNING` claim; approving local or cloud `automation` / `automation_approval` resumes execution via `local_runner.rs` or HMAC-signed `POST /approve`.
- **Modular Prompt Engineering & Dynamic Context Builder (`prompts/`)**:
  - Replaces monolithic system prompt dumps with fine-grained, domain-specialized prompt generators (`prompts/content.rs`, `shop.rs`, `crm.rs`, `inbox.rs`, `pages.rs`, `social.rs`, `automation.rs`, `artifacts.rs`, `agents.rs`, `system.rs`, plus shared helpers in `prompts/mod.rs`).
  - **Zero Context Waste**: Injects only guidelines relevant to the active command and domain, avoiding token inflation and conflicting instructions.
  - **Content & CMS Hub Specialization**: Replaced ambiguous generic "CMS" guidance with specialized directives tailored to target hubs:
    - **Blog**: Engaging storytelling, subheadings, key takeaways, pull quotes.
    - **Newsletter (`n`)**: Issue numbering, curated links, section highlights, call-to-actions.
    - **Docs**: Technical precision, prerequisite cards, step-by-step instructions, code snippets with file headers.
    - **Guides**: Actionable workflows, best practice callouts, FAQ accordions.
    - **Custom Hubs**: Dynamic adaptation to custom CMS slug and description.
  - **Strict Semantic HTML Output**: All agent content generation outputs rich semantic HTML (`<div class="info-card [note|tip|warning|important|caution]">`, `<ol class="steps-list">`, `<details class="accordion-item">`, `<kbd class="tech-kbd">`, `<pre data-filename="..."><code>`) matching TipTap frontend extensions, while explicitly forbidding raw Markdown or top-level `<h1>` headings.
- **Command Scoping & Hub Binding (`commands.rs`, `schema/agents.rs`)**:
  - `agent_commands` table carries `cms_id` and `cms_slug` columns, binding custom commands directly to specific content hubs.
  - Commands support explicit tool whitelist scoping, injecting only required tool schemas to minimize payload budget.
- **Agent Analytics & Cost Accounting (`analytics.rs`)**:
  - Automatically aggregates token counts and costs across model families.
  - Computes rolling 7d, 30d, 12m metrics and breakdown by provider/model/tool.
  - Automatically prunes message history older than 90 days post-aggregation while retaining lifetime usage totals in `agent_analytics`.

### 3. TursoConn Custom HTTP Client

- **Why**: Native `libsql` native-tls client relied on `rustls-native-certs` which fails in sandboxed mobile contexts (iOS/Android app sandbox blocks system CA root store access).
- **Solution**: `TursoConn` (`src-tauri/src/db/turso.rs`) uses `reqwest` compiled with `webpki-roots`. Mozilla root CAs are bundled in the binary. Zero system keychain dependencies for TLS handshake.
- **Resilience**: Features automatic retry with exponential backoff and randomized jitter for HTTP 429, 502, and 503 errors.

### 4. In-Memory RAM Caching & Encrypted Local Fallback

- **Active State**: Decrypted database connections and tokens exist in RAM within `state.user_db` and `state.ready_profiles`. OS Keychain is bypassed to prevent OS popup prompts and keychain deadlocks.
- **Disk Persistence**: Encrypted local `.dat` files (`{app_data_dir}/userdb_{profile_id}.dat`) encrypted with AES-256-GCM using `ENCRYPTION_SECRET:profile_id`. Stored exclusively in sandboxed app data directory.
- **Logout Cleansing**: `sign_out()` clears all in-memory connections and purges on-disk cached `.dat` files.

### 5. Zero-Latency Session Caching & Pre-Cache Authorization Gating

- `verify_profile_access` is evaluated at **Step 0 before checking `ready_profiles`** on project switch and app boot.
- Authorizes direct profile owner (`profile.user_id`), organization owner (`org.owner_user_id`), and active team members (`team_members.status == 'accepted'`).
- `AppState.ready_profiles: HashSet<String>` tracks active verified connections in memory, achieving **0 extra HTTP calls** on re-switch within the same session.

### 6. Provisioning Gate & Multi-Domain Schema

- Controlled by `userdb.last_provisioned_at` in Central DB.
- `NULL` → runs schema provisioning (`run_all()` across `shop.rs`, `shop-ops.rs`, `accounts.rs`, `tax.rs`, `payroll.rs`, `agents.rs`, etc.) and redirects to status page.
- `NOT NULL` → skips provisioning. Frontend caches state in `localStorage["bk-provisioned-{profileId}"]`.

### 7. Platform Security Hardening

- **Compile-Time Secret Enforcement**: `build.rs` validates presence of `ENCRYPTION_SECRET` for release builds with zero hardcoded fallback keys.
- **Content Security Policy (CSP)**: `tauri.conf.json` enforces `"csp": null` to allow dynamic Qwik chunk hydration in WKWebView.
- **Protocol Scope**: `assetProtocol.scope` is restricted to app data paths.
- **Cloudflare Bindings**: Production worker deployments bind sensitive credentials as `secret_text`.

---

## Folder Structure

```
businesskit/
├── .github/              # CI/CD workflows and release pipelines
├── adapters/             # Static SSG adapter configuration for Qwik
├── businesskit-agent/    # Separate git repo — standalone MCP server CLI & canonical tools.json (1:1 parity)
├── businesskit-web/      # Separate git repo (no remote configured yet) — reference web app + Worker automation runner + public docs/guides/changelog & edge-cached .md/llms/sitemaps
├── docs/                 # Project documentation
├── public/               # Static web assets (favicons, logos)
├── src/                  # Qwik SSG Frontend UI
│   ├── assets/           # Frontend SVGs and images
│   ├── components/       # Reusable Qwik UI components
│   │   ├── agents/       # AgentChat, BotEditorSlideOver, BotGroupEditorSlideOver, PtyTabBar, CommandSelector, NotificationBell, SlashCommandAutocomplete
│   │   ├── artifacts/    # ArtifactAgentChat, ArtifactDesignPanel, ArtifactVideoPlayer, ArtifactVideoTimeline, modals
│   │   ├── automations/  # AutomationEditorSlideOver, ActivateReviewModal, RunHistorySlideOver, templates
│   │   ├── inbox/        # MailboxSetupWizard, MailboxSidebar, ThreadList, ThreadSlideOver, ComposeModal, RulesSlideOver
│   │   ├── shop/         # Shop modals, slideouts (AddProduct, NewBill, InvoicePrint)
│   │   │   ├── restaurant/ # Table grid, KOT queues, recipe builders
│   │   │   └── stays/    # Room grid, rate calendar, checkin/checkout folios
│   │   ├── common/       # Toast, slideover, modals
│   │   └── app/          # AppSidebar, AppTopbar, ProfileSwitcher
│   ├── lib/              # Frontend IPC, types, context, themes (`app-themes.ts`), plain warnings (`send-warning.ts`), design system
│   ├── routes/           # Qwik City SSG route pages
│   │   ├── dashboard/    # Main business dashboard
│   │   │   ├── agents/   # Autonomous AI agent hub, bots (`bots/`), chat, PTY terminal, notifications
│   │   │   ├── artifacts/# Artifacts Studio library (`index.tsx`) & sandboxed canvas/timeline editor (`edit/index.tsx`)
│   │   │   ├── automations/ # App + Cloud Automations builder, triggers, approval review, run history
│   │   │   ├── inbox/    # Unified Inbox, mailboxes, rules, address-rules, held review queue, unsubscriber
│   │   │   ├── settings/ # General settings, connections, themes (`themes/`), profile, teams, status
│   │   │   ├── shop/     # Shop hub, products, restaurant, stays, customers, vendors
│   │   │   ├── accounts/ # Chart of accounts, journal, bank, expenses, reports
│   │   │   ├── tax/      # Tax overview, GST, e-invoice, e-way bills, TDS
│   │   │   └── ...       # CRM (`today/`), Social, Content, Forms, Jobs, Media
│   │   ├── root.tsx      # Qwik root component
│   │   └── global.css    # Global CSS design tokens
├── src-tauri/            # Tauri v2 Rust Backend
│   ├── Cargo.toml        # Rust dependencies and target flags
│   ├── tauri.conf.json   # Desktop Tauri config & permissions
│   ├── tauri.ios.conf.json # iOS specific bundle config
│   ├── tauri.android.conf.json # Android specific package config
│   ├── src/
│   │   ├── commands/     # Tauri IPC command modules
│   │   │   ├── agents/   # Chat, CLI subprocess, PTY, MCP, bots, local_runner, automations, tools, analytics
│   │   │   ├── inbox/    # Mailboxes, sync (Gmail/Outlook/IMAP/R2 .eml), MIME/R2, threads, messages, rules, agent
│   │   │   ├── social/   # Social accounts, posts, inbox conversations, analytics, sequences, dispatch, agent
│   │   │   ├── shop/     # E-commerce, POS, restaurant, stays, stock
│   │   │   ├── fin/      # Double-entry ledger, bank recon, tax, GST
│   │   │   └── *.rs      # Auth, profiles, window (catch-up/tray), artifacts, CRM, forms, content, jobs
│   │   ├── db/           # Turso HTTP shim, schema modules, and provisioning logic
│   │   ├── deploy/       # Site deploy engines (Cloudflare Worker/Pages deployers)
│   │   ├── license/      # Offline/online license verification
│   │   ├── vault/        # AES-256-GCM encryption/decryption utilities
│   │   ├── lib.rs        # Main Rust app entry point, state setup, command registry
│   │   ├── main.rs       # Binary launcher with MCP stdio mode interceptor
│   │   └── rbac.rs       # Role-based access control helpers
└── vite.config.ts        # Vite SSG build config
```

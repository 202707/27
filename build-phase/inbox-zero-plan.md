# Safety-Hardened Agent-First Inbox Plan (Inbox Zero Parity)

> [!IMPORTANT]
> Incorporates all architectural & security requirements from [read-this.md](file:///Users/2.o/businesskit/read-this.md):
>
> - Phase 0 safety & correctness foundation first
> - Single unified Rules Engine v2 (Cold Email & Auto-Archive as presets on that engine — never two engines)
> - Strict action safety tiers (`no delete`, `no AI-filled send/forward/webhook`, `no "notify sender" auto-reply`)
> - Dry-run `Test` / `Test All`, `crm_config` per-profile settings, single new table (`inbox_rule_executions`), native BusinessKit integrations first, and stop-and-use checkpoint after Phase 3 before any Phases 4–5.

---

## Phase 0 — Foundation Audit & Remaining Hardening (Do First)

### Already Done in Codebase (Verified)

- **Tool CHECK constraints** (`src-tauri/src/commands/agents/tools/inbox.rs`):
  - `inbox_tool_set_state` validates `none | needs_reply | awaiting | done | snoozed` & clears `snoozed_until`.
  - `inbox_tool_link_entity` validates `customer | vendor | contact`.
  - `inbox_tool_save_attachments` enforces `'r2' | 'provider'`.
  - `inbox_tool_draft_reply` writes `send_status='draft'` with valid JSON `to_addrs` & NOT NULL columns.
  - `inbox_tool_archive` sets `state='done'`, `snoozed_until=NULL`, strips `INBOX` while keeping categories/custom labels.
- **Rust-only OTP extraction**: `inbox_tool_extract_verification_code` uses deterministic Rust regex (`extract_code_from_text`), zero LLM calls.
- **Background tool allowlist** (`tools/mod.rs:1951-2001`): `BACKGROUND_INBOX_ALLOWED_TOOLS` + `registry_for_background_inbox()` + `execute_background_inbox()` strictly block CRM/Shop writes, `schedule_send`, `propose_send`, `release_held`, `create_mailbox`, and rule creation in unattended runs.
- **`screen_status` gate (partial)**: `draft_reply`, `get_thread` redaction, `release_held` approval, triage, auto-draft, rule prompt eval, and webhooks already exclude `'suspicious' | 'blocked'`.
- **Contract tests passing**: 11 Inbox tests (`provider.rs`, `agent.rs`) + `tools/inbox.rs` & `tools/mod.rs` tests pass.

### Remaining Phase 0 Items to Finish First

1. **Universal `ensure_thread_not_held` guard**: Enforce `screen_status IN ('suspicious', 'blocked')` refusal across **all** mutating thread tools & rule actions (`set_state`, `set_category`, `add_label`, `remove_label`, `archive`, `snooze`, `draft`, etc.) — **every action skips held messages**.
2. **Provider archive propagation**: When archiving a thread (via `inbox_tool_archive`, UI archive button, Rules Engine v2, or Unsubscriber), propagate to the upstream mailbox via Gmail API (`threads/{key}/modify` removing `INBOX`) or Outlook Graph (`/messages/{id}/move` to `archive`) so local archive also cleans the real remote inbox.
3. **Config store verification**: BusinessKit uses `crm_config` (`profile_id, config_key, config_value`) for per-profile Inbox keys (`inbox.jobs_enabled`, `inbox.daily_llm_cap`, `inbox.stale_days`); `settings` in `centraldb.rs` is global app settings. Keep all Inbox per-profile settings in `crm_config` (consistent with existing code).
4. **Sensitive-Data PII/Secret Gate (`inbox.sensitive_data_mode`: `off` | `redact` | `block`)**: Before sending any thread payload to an LLM, scan for credit cards (Luhn), SSNs, API keys/tokens (`sk-`, `ghp_`, `AKIA`, bearer JWTs), private keys (`-----BEGIN`), and password/recovery blocks — either `redact` before prompting or `block` the LLM call entirely.
5. **Phase 0 contract tests**: Add tests for `ensure_thread_not_held` on every action tool, provider archive sync (mock HTTP), sensitive-data `redact`/`block`, and SSRF validator.

---

## Phase 1 — Rules Engine v2 (`inbox_rules` + `inbox_rule_executions`)

1. **Schema (ONLY 1 new table + JSON extensions on `inbox_rules`)**:
   - Reuse `inbox_rules`: store `conditions_json` (`from_contains`, `to_contains`, `subject_contains`, `domain`, `match_mode`, `apply_to_threads` toggle), `actions_json` (tiered typed actions), and `learned_patterns_json` (`include_senders`, `exclude_senders`, `include_domains`, `exclude_domains`).
   - Add **one new table**: `inbox_rule_executions` (`id, profile_id, rule_id, thread_id, message_id, matched, is_dry_run, reason, actions_json, status, created_at`).
   - **Single-rule matching by default**: Stop on first matched rule in `sort_order` unless a rule explicitly opts into `continue_matching`.
   - **`apply_to_threads` toggle** per rule (evaluate latest message only vs full thread context).
2. **Action Safety Tiers (hard-enforced in Rust)**:
   - **Allowed (all active mailboxes, clean threads only)**: `label`, `archive` (local + remote sync), `mark_read`, `draft` (confidence-gated: `all | standard | high`), `notify` (in-app notification), `create_task` (BusinessKit Tasks).
   - **Gated `send`**: Strictly permitted **only** on `agent_access = 'send_auto'` mailboxes AND only with static/template body (never AI-written text on auto-send).
   - **Fixed-destination `forward` & `webhook`**: Fixed pre-saved recipient address / fixed Automation workflow ID (no AI-filled `{{ }}` variables anywhere in `send`, `forward`, or `webhook`). Route `webhook` through BusinessKit's **Automation** app.
   - **Removed permanently**: No `delete` action; no `"notify sender"` auto-reply.
   - **Held gate**: Every rule action skips messages with `screen_status IN ('suspicious', 'blocked')`.
3. **UI (`rules/index.tsx`)**:
   - **Dry-Run `Test` & `Test All`**: Preview rule matches against the last ~25 real threads with `is_dry_run = 1` — shows which emails match + what actions *would* run without mutating state or sending anything.
   - **History Tab**: Per-message execution audit from `inbox_rule_executions` (`email`, `matched rule`, `LLM reasoning`, `actions taken`, `dry-run badge`).
   - **"Fix" Feedback Loop + Learned Patterns**: Inline **Fix** button on any History row or Review draft -> user states what should have happened -> updates `learned_patterns_json` (`include`/`exclude` sender/domain pills visible and editable on each rule).

---

## Phase 2 — Presets on Rules Engine v2 + Unsubscriber Page

1. **Cold Email Blocker Preset** (`inbox_rules` preset, NOT a separate engine):
   - Toggleable preset rule with customizable plain-English outreach criteria, CRM contact & `allow` address-rule bypass, and `label` (`Cold Email`) + optional `archive` actions (**never** auto-replies / `"notify sender"`).
   - **"Not Cold" Recovery**: Moves thread back to `INBOX` (`labels_json` adds `INBOX`, strips `Cold Email`, updates `state`, propagates `INBOX` restore to Gmail/Outlook) and adds sender/domain to `exclude_domains`/`exclude_senders` learned patterns (and optional `allow` address rule).
2. **Auto-Archive Newsletter/Sender Presets**:
   - Creating "Auto-Archive" or "Keep" from Unsubscriber creates/updates `inbox_rules` preset rows (not `inbox_address_rules`, which strictly stays `allow` | `block`).
3. **Bulk Unsubscriber Page (`/dashboard/inbox/unsubscriber`)**:
   - Sender-grouped aggregation: sender/domain, count, unread count, read-rate %, detected unsubscribe URL / RFC 8058 `List-Unsubscribe-Post`.
   - **Safe Unsubscribe Execution**:
     - Skip & refuse `screen_status IN ('suspicious', 'blocked')` senders (offer **Block Sender** instead).
     - Email-supplied HTTP URLs validated in Rust: **`https://` only**, DNS/IP check blocking private, loopback (`127.0.0.0/8`, `::1`), link-local (`169.254.0.0/16`), and metadata ranges, max **3 redirects** (each hop re-validated).
     - `mailto:` unsubscribe counts toward `daily_send_cap` & mailbox send/approval rules.
   - One-click **Unsubscribe + Archive** (with Gmail/Outlook remote archive propagation), **Auto-Archive** (`inbox_rules` preset), **Keep** (learned exclude/allow), and bulk selection.

---

## Phase 3 — Reply Zero + Cached Voice Style Card + Knowledge Base

> [!NOTE]
> Stop after Phase 3 and use/validate in production before considering Phases 4–5 (digest, auto-file, analytics, briefs). Also note honestly in UI settings: scheduled send, auto-triage, and background follow-up detection run **only while BusinessKit is open** (and catch up on open).

1. **Reply Zero Upgrade**:
   - Strict human-thread `needs_reply` (`To Reply`) & `awaiting` (`Awaiting Reply`) tracking (non-human mail stays `done`).
   - **Both-sided Aging Reminders**:
     - Configurable **Needs Reply** overdue reminder threshold (e.g. unanswered > N business days, skip weekends) surfaced in Review/Today.
     - Configurable **Awaiting Reply** stale threshold + one-click **Draft Nudge**.
   - **Draft Confidence Setting** (`all` | `standard` | `high`) stored in `crm_config` + **Transparent Link Text** rule in drafting prompt (never disguise URLs behind misleading anchor text; print visible URLs cleanly).
2. **Cached Personal Voice Style Card & Capped Draft Edits (Privacy-Safe)**:
   - **Never inject raw past emails to other clients into reply prompts** (prevents cross-client PII leaks).
   - Instead, generate & cache a **Voice Style Card** in `crm_config` (`inbox.voice_style_card`: greeting pattern, tone adjectives, avg sentence length, formatting style, sign-off) + maintain a **capped JSON array** in `crm_config` (`inbox.edited_draft_examples`, max 5–10 anonymized style diffs) updated when a user edits an AI draft before sending.
3. **"About You" & Native BusinessKit Knowledge Base**:
   - Editable **"About You"** context field in `crm_config` (`inbox.about_you`).
   - Selectable **BusinessKit Docs / Notes / CRM FAQ** entries injected read-only as grounded facts during `draft_reply_internal`, guarded by the **Sensitive-Data Gate** (`off` | `redact` | `block`).
4. **Native Integrations Only**: Tasks -> BusinessKit Tasks; Files -> R2/Media; External tools -> single generic fixed-destination `webhook` routed through BusinessKit's **Automation** app.

---

## Phase 4 — Digest v2, Auto-File Attachments & Inbox Analytics (Deferred — After Phase 3 Validation)

> [!NOTE]
> Intentionally **not built yet**. Start only after completing the real-account verification run (archive propagation, real newsletter unsubscribe, **Test All**, and a label-only rule for ~1 week).

1. **Daily Digest v2 (`crm_config` + Review/Today)**
   - Configurable digest schedule (`inbox.digest_hour`, `inbox.digest_enabled`) summarizing To Reply, Awaiting Reply, Held/Quarantined mail, Needs-Attention aging threads, and Rules Engine v2 executions.
   - Surface directly in Inbox Review/Today and native BusinessKit notifications (`agent_tasks`) with open-app catch-up when BusinessKit restarts.
2. **Auto-File Attachments (`inbox_tool_save_attachments` + R2/Media)**
   - Rule action (`auto_file`) and opt-in background pass for **clean** threads (`screen_status = 'clean'`) to copy provider attachments (`storage = 'provider'`) to the user's R2 bucket (`att/...`) and optionally link to native BusinessKit CRM/Vendor/Purchase records.
   - Never runs automatically on `suspicious` or `blocked` messages; obeys `INBOX_SPEC.md` non-goals (no BLOBs in Turso, no attachment malware scanning in-app, no Webflow Assets).
3. **Inbox Analytics**
   - Profile-scoped metrics built from existing `inbox_threads`, `inbox_messages`, and `inbox_rule_executions` (no extra tables unless indexed rollup needed): inbound volume by category/sender, response time & Reply Zero backlog trends, rule match vs manual fix rate, and newsletter keep/unsubscribe ratios.

---

## Phase 5 — Meeting Briefs & Worker/Push Extensions (Deferred — After Phase 4)

> [!NOTE]
> Intentionally **not built yet**. Keep external integrations opt-in and respect BusinessKit's architectural boundaries (local-first desktop + Cloudflare Worker).

1. **Meeting Briefs**
   - Pre-meeting thread summary card built from clean `inbox_threads` and linked `crm_contacts` / deals / recent billing context (guarded by `inbox.sensitive_data_mode`, `screen_status`, and `<untrusted_email_data>` wrapping).
   - Opt-in calendar feed integration if/when connected via Connections / Automation hooks (no standalone meeting notetaker, per `INBOX_SPEC.md` non-goals).
2. **Cloudflare Worker Push & Scheduler Extensions**
   - Optional Worker push notification / wakeups for hosted mailboxes and Worker-based scheduled-send dispatch when BusinessKit desktop is closed (`INBOX_SPEC.md` Section 10 P3).
   - Extended outbound domain warmup ramp controls & health telemetry in Mailboxes UI.

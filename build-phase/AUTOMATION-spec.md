# Automation — Cloud Runner on Cloudflare Workflows (Instruction File for Claude Code)

Status: planning. Replaces "Cloud Automation & Cloudflare Workflows Plan".
Follow CONTEXT.md, DESIGN_PRINCIPLES.md, CODEBASE.md rule #8 (businesskit-agent parity).
Verify every "check in code" / "verify" item before building on it.
Reviewed Dec 2026 against Claude Code scheduled tasks, Antigravity `/automation`, Cursor Automations, Factory Automations, type.com use-cases, and current Cloudflare Workflows docs (see §11b).

## 1. What it is

Trigger → steps → (optional) human approval → done. Runs in the user's own Cloudflare account, so it keeps running when the laptop is closed. Data stays in the user's Turso UserDB.

| Borrowed from | Take | Skip |
| --- | --- | --- |
| type.com | Describe a task, the system builds the automation. Schedule / webhook / event triggers. Every run logged with what it did and what it cost. Approval before sensitive actions. | 900+ integrations, team Spaces, hosted cloud machines |
| n8n | Trigger + ordered steps, run history, retry per step, templates | Node canvas, arbitrary credential nodes, generic HTTP node in v1 |
| Nod | "No nod, no action": nothing outbound without approval unless explicitly allowed. Cost shown per run. | Browser/computer-use errands. Nod needs the machine awake; we don't. |

Positioning: the triggers and actions are BusinessKit's own domains (stock, bills, CRM, Inbox, forms, content). We win on "already knows your business", not on integration count.

Rules:

- No new tables. `agents` (definition) + `agent_tasks` (run, approval, notification) already cover it.
- An **automation** is an `agents` row with `flow_steps` set. An **agent** is the same row with `flow_steps = NULL` (autonomous LLM loop). One table, two UIs.
- Pure-rule automations (no `ai` step) cost zero tokens. Default templates should be like this.
- One executor: the cloud runner. Desktop builds, tests, approves and shows runs. No second local engine.

## 2. Where things run

```
Desktop (Tauri)                         User's Cloudflare account
  build / edit agents row  ──Turso──►     the businesskit-web Worker (one Worker)
  domain event at write time ─HTTPS─►       ├─ scheduled(): dispatcher, every 5 min
  approve / reject ─────────HTTPS─►         ├─ fetch(): /trigger, /webhook/:id, /approve
  read runs ◄──────────────Turso──          └─ AgentRunnerWorkflow (WorkflowEntrypoint)
                                                  └─ TursoConn-equivalent (HTTP) → UserDB
```

- **Decided (Dec 2026): one Worker.** The automation runner lives in `businesskit-web`, the same Worker that already serves website, store and email. It adds `scheduled()` (dispatcher), the `/trigger`, `/webhook/:id`, `/approve` and `/mcp` routes, and the `AgentRunnerWorkflow` class + `workflows` binding to the existing wrangler config. This is the explicit exception to the "never edit businesskit-web" rule; edit it only for this feature, keep changes in new files (`src/automation/…`) plus the minimal entrypoint wiring, and update README/CODEBASE wording.
- **Users deploy one Worker per profile: the full `businesskit-web` bundle** (site + email + `src/automation/`). The standalone `src/automation/` bundle (`build.automation-worker`) is an internal module and dev-test bundle, never a second Worker a user installs.
- Consequences to handle (§12 #1): (a) one `scheduled()` handler already exists for the email worker's */5 cron; the dispatcher must be added to it, not replace it. (b) Site CPU limits and the automation CPU limits share one script; keep automation routes off the hot site path. (c) A site redeploy ships new Workflow code while instances are running: step names must stay stable and `flow_steps` interpretation must stay backward compatible, so never rename or reorder runner step ids. (d) Users without a website still get the Worker deployed with automation routes only.
- Requires a connected Cloudflare account. The gate reads the UserDB `connections` row (`service = 'cloudflare'`, `access_token`, `extra = cfAccountId`), the same one `validate_cloudflare_connection` + `create_connection` write. Do not use `connect_cloudflare` in `ipc.ts` (unused). Without a connection the Automation app shows a connect gate. No fallback local runner.

### Where triggers come from

| Trigger | Fired by | Why |
| --- | --- | --- |
| `manual` / "Test run" | Desktop → `POST /trigger` | |
| `event` (bill created, stock below reorder, form submitted in app, CRM stage changed) | Desktop at write time, in the Rust command that did the write | The write happens in the app anyway. No polling. |
| `cron` | Worker `scheduled()` dispatcher reading `agents.next_run_at` | Per-agent crons are user data, not wrangler config. Every cron carries an explicit IANA `schedule_tz` (never implicit UTC). Minimum interval = dispatcher tick (5 min). |
| Time conditions ("invoice overdue 3 days") | `cron` + a query step, not an event | Nothing "happens" at the moment it becomes overdue |
| `webhook` | `POST /webhook/:agent_id` with a per-automation token (see below) | External systems (Razorpay, Stripe, site forms) |
| Inbound mail | Inbox `run_agent` rule action; hosted mailboxes' Email Worker can create instances directly (verify cross-script workflow binding via `script_name`) | Matches INBOX spec §2b |
| `handoff` | Parent run creates child instance | `parent_task_id` |

**Webhook tokens.** Generated in the app, shown once, rotatable and revocable. Only the SHA-256 hash is stored (`trigger_config.webhook_token_hash`); the Worker hashes the presented token and compares. Cap body size (suggest 32 KB), store the payload in `agent_tasks.input`, pass only the task id to the Workflow. The payload is **untrusted data**: when an `ai` step sees it, it is wrapped (`<untrusted-trigger-data>…</untrusted-trigger-data>`) and the step's system prompt says it is data, not instructions. A webhook, a template or a saved prompt never counts as approval; only an `approval_gate` resolved by the human does.

Desktop → Worker calls are signed (HMAC-SHA256 over the canonical request `${timestamp}.${METHOD}.${pathname}${search}.${sha256(rawBody)}` in `X-BK-Timestamp` / `X-BK-Signature`, so a signature cannot be replayed on another path, method or body; shipped 23 Dec 2026. App and Worker must be the same version: a 401 on `/automation/capabilities` means update the app and redeploy. Secret in the Connections row, vault-encrypted, pushed to the Worker as `secret_text` at deploy). Reject unsigned or >5 min old requests. The approve endpoint without this would let anyone approve a payment chase.

## 3. `flow_steps` v1

JSON array, executed in order. Each step has `id`, `type`, `name`, plus type fields.

| type | Does | Workflow primitive |
| --- | --- | --- |
| `action` | Calls one named action from a fixed registry (e.g. `crm.add_tag`, `inbox.draft_reply`, `shop.get_low_stock`, `email.send_template`). Never arbitrary user JS. | `step.do` |
| `ai` | One bounded LLM turn with `allowed_tools`, output optionally JSON-schema'd | `step.do` with retries |
| `filter` | Stop the run if condition is false (`{{steps.s1.count}} > 0`) | plain code between steps |
| `delay` | Wait a duration or until a timestamp | `step.sleep` / `step.sleepUntil` |
| `approval_gate` | Set `agent_tasks.status='awaiting_approval'`, wait | `step.waitForEvent` |

- Schema defaults to respect: `agents.is_active` defaults to **1** and `agents.schedule_tz` defaults to **'UTC'**. Every create path (app, `automation_create`, templates) must set `is_active=0` and the profile timezone explicitly. `approval_mode` defaults to `'ask'`; `allowed_tools` is a JSON array in TEXT.
- `ai` steps are stateless: each run starts with no memory of earlier runs (same as Antigravity automations). Anything that must carry over (last seen id, running totals, "already reminded") is read from and written to Turso by `action` steps.
- Templating: `{{trigger.*}}`, `{{steps.<id>.*}}`. Resolved in the runner, never by the model.
- No loops or parallel paths. **Shipped beyond the original v1 (Dec 2026):** a `branch` step, the `http.request` action, `automation.handoff` (child workflow), the autonomous cloud loop (`flow_steps = NULL`) and inbound-email triggers. The code is the reference for `branch` semantics; this spec does not define them. `http.request` is https-only, rejects private/loopback IPs (SSRF), and is in `SEND_CLASS_ACTIONS`, so it is approval-gated under `ask` and `always_ask`, and under `auto` unless explicitly allowlisted. Keep it that way.
- `action` registry = the TypeScript toolbelt from `businesskit-agent` (`src/tools/`). One TS implementation shared by the MCP server and the cloud runner. Rust tools stay the desktop implementation. Parity rule #8 now covers three call sites; keep tool names identical.
- Any action that sends, posts, charges or writes a journal entry requires an `approval_gate` before it, unless `agents.approval_mode='auto'` AND the action is on an allowlisted target (same idea as Inbox `send_auto`). `approval_mode` values are `auto | ask | always_ask`: `ask` = gate send-class actions (default); `always_ask` = gate every `action` step; `auto` = only the allowlist skips the gate. Enforce in the runner, not the prompt.

## 4. Runner rules (Cloudflare "Rules of Workflows")

- Every side effect inside `step.do`. Code outside steps re-runs on every replay.
- Step names deterministic and unique: `${step.id}` from `flow_steps`, `agent-turn-${n}` for the autonomous loop. Never include timestamps or random values.
- Every `step.do` must be safe to run twice (a step can retry after its side effect landed). Use idempotency keys on writes (`<instanceId>-<stepId>`).
- Instance ID = `agent_tasks.id`. Pattern `^[a-zA-Z0-9_][a-zA-Z0-9-_]*$`, max 100 chars. **The old plan's `cron:<agent_id>:<slot_ts>` is invalid (colons).** Use `cron-<agent_id>-<slot_ts>`; store the same string in `agent_tasks.idempotency_key`. IDs are unique per Workflow and not reused. A duplicate `create()` with an existing ID fails; that is a second line of defence, the Turso claim in §4b is the primary one.
- Params carry IDs only (`profileId`, `agentId`, `taskId`, trigger payload ≤ a few KB). Load everything else from Turso inside the first step. Step results < 1 MiB.
- No per-tenant DB client as a module-level singleton.
- `approval_gate` = `step.waitForEvent(name, { type: 'human-approval', timeout: '7 days' })`. **Set the timeout explicitly** (CF default is 24 h, max 365 d). On timeout the call throws and the instance fails: wrap in `try/catch`, set `status='rejected'`, `error='approval_timeout'`. Verified: the option is `type` (the docs overview example's `event` key is not the API). Event `type` must match `^[a-zA-Z0-9_][a-zA-Z0-9-_]*$`, max 100 chars, **no periods**. An event sent before the instance reaches the wait is buffered, so approve-while-running cannot be lost. Never nest `waitForEvent`/`sleep` inside a `step.do`.
- **Approval state lives in Turso, not in the Workflow.** Spike-verified: `instance.status()` reports `running` while a run waits on `waitForEvent`. `agent_tasks.status='awaiting_approval'` is the source of truth for the UI, the NotificationBell and the dispatcher. `/approve` does a compare-and-set first (`UPDATE agent_tasks SET status='approved' WHERE id=?1 AND status='awaiting_approval'`, proceed only if 1 row changed), then `sendEvent`. A double click or retried call is then harmless.
- Code between steps must be deterministic: no `Date.now()` or `Math.random()` outside a `step.do`. Resolve `{{...}}` templates from step results only.
- Secrets: the Turso token and the signing secret come from Worker `secret_text` bindings. **LLM keys are not Worker secrets**: the runner reads them from the profile's `connections` rows in Turso at call time (never `.env`, `.dev.vars` or Worker env; no fallback). Neither kind goes in params, instance metadata or step results (all persisted, readable via `instance.status()`). Load an LLM key inside the step that makes the call and never return it.

## 4b. Run ownership (no double runs)

Possible runners: cloud Workflow, desktop app (Inbox scheduled send, CRM jobs), and the user's own agent via `businesskit-agent` (Antigravity / Claude Code). Any two firing the same schedule = double email, double stock adjustment, double journal entry.

- **One scheduler of record per agent: the existing `agents.is_published` column.** `0` = runs locally (desktop / mobile tick, only while the app or background tick is alive); `1` = published to run 24/7 on the Worker (dispatcher), skipped by the local ticker. The code already uses it this way; do not add a second `trigger_config.runner` flag. Publishing = deploy + set `1`; pausing a routine never changes it (below).
- **Atomic claim before every run, wherever it runs.** Slot = the scheduled time, not "now" (`cron-<agent_id>-<slot_ts>`). `INSERT INTO agent_tasks (... idempotency_key) ... ON CONFLICT DO NOTHING`, then check `affected_row_count` from the Turso pipeline. 0 rows = someone else owns this run, exit. Turso is single-writer, so the unique index is the lock.
- **Compare-and-set for queued sends.** `UPDATE inbox_messages SET send_status='sending' WHERE id=?1 AND send_status='scheduled'`; send only if 1 row changed. Same pattern for any "due" queue.
- **Agent-side schedulers exist now.** Antigravity `/automation` and `/schedule`, Claude Code scheduled tasks, Cursor and Factory Automations can all call our MCP tools unattended, on their own cron, outside our claim. Assume it will happen. Therefore:
  - Every `write` tool takes an optional `idempotency_key` and is safe to repeat (upsert / insert-if-absent).
  - `send` tools never execute (MCP-SURFACES §3). They return `pending_approval`, which also works unattended (Antigravity auto-denies tool approvals in unattended runs; our approval is a row the human resolves later).
  - Tool descriptions steer the agent: *"For recurring or scheduled work, call `automation_create`; do not schedule this yourself."* We cannot stop a user scheduling a prompt elsewhere, only make the safe path the obvious one.
- **Manual "Run now" / test** gets a unique id (`manual-<uuid>`) and never collides with slots.
- Every write step stays idempotent (§4) because retries inside one runner can still repeat a side effect.

## 4c. Failures

- **Auto-pause after 5 consecutive failed runs.** Only `agent_tasks.status='failed'` counts. `rejected` (including `approval_timeout`) and `completed` don't. A run stopped by a `filter` step ends `completed` with that step logged as `filtered` (there is no `skipped` status). Runner sets `is_active=0`, sets `is_read=0` on the latest failed run and prefixes its `error` with `auto_paused:` so it shows in the NotificationBell; no extra notification row. Count the last 5 runs of that agent (`idx_agent_tasks_agent`) since `trigger_config.activated_at` (set by the app on activation); no new column.
- Per-step retries stay inside the Workflow (`step.do` retry config). A run fails only after step retries are exhausted.
- Errors stored in `agent_tasks.error` are short and credential-free.

## 5. Run log

- `agent_tasks`: one row per run. `status`, `tokens_in/out`, `cost`, `provider_used`, `model_used`, `error`, `started_at`, `completed_at`.
- Per-step log: compact JSON array in `agent_tasks.output` (`[{id, status, ms, summary}]`, summaries truncated). Cloudflare keeps instance state only 3 days (Free) / 7 days default (Paid), so Turso is the history.
- Rollups on `agents` (`total_runs`, `total_tokens`, `total_cost`, `last_run_at`, `next_run_at`) in the final step.
- Notifications: existing `is_read` + `NotificationBell`. No new feed.

## 6. Agent modes in the cloud

- Cloud runner supports `mode='chat'` (hosted API providers) only. `mode='cli'` (claude / agy / codex subprocess) and PTY cannot run in a Worker. UI disables cloud triggers for CLI agents and says why.
- Provider keys the cloud may use are the profile's `connections` rows in Turso, opt-in per provider (no row = provider unavailable in the cloud). No LLM keys as Worker secrets and no env fallback; remove any deploy step that pushes them. Ollama / local models and `cli:*` providers: not available in the cloud.

## 7. Frontend

- Register in `ALL_APPS`: `id: "automation"`, category "AI & Customer Engagement", installable, paid unless plan rules say otherwise. Route `src/routes/dashboard/automations/`.
- List of automations (on/off toggle, last run, runs, cost). Editor in a SlideOver: trigger picker, vertical step list (add / reorder / delete), test run. No canvas.
- "Describe it": user types a sentence, an agent turn returns `flow_steps` JSON validated against the schema, shown in the editor for review. Nothing activates until the user saves and toggles on.
- Run history SlideOver from `agent_tasks` (step log, cost, approve/reject inline). Failed/auto-paused automations show a banner with the reason.
- New and agent-created automations start **inactive** ("Paused"). The Activate review shows: trigger and timezone, every step, which steps will ask for approval, and the cost note. Activation sets `is_active=1` and `trigger_config.activated_at`.
- "Test run" (`manual-<uuid>`) runs the real steps; `send`-class steps still stop at their approval gate, so a test never sends.
- Usual rules: SSG only, `useVisibleTask$` tracking `activeProfileId`, `safeInvoke` 1500 ms, module-level session cache, `useNavigate()`, file-header banners, types in `types.ts`.

## 7b. Build in your agent, run in BusinessKit

Antigravity / Claude Code (via App, Repo or Worker MCP) is where the user builds and asks. Automation is where it keeps running when the laptop is closed.

New tools in `tools.json` (all surfaces):

- `automation_create` — writes an `agents` row with `flow_steps` + trigger, `is_active = 0`. Risk `write`. The agent can draft; it can never switch it on.
- `automation_list`, `automation_get`, `automation_runs` — read.
- `automation_update` — edits a draft or an inactive automation only.
- `automation_run_now` — one manual test run (`manual-<uuid>`), result returned to the agent. Rate-capped per automation (suggest 30/hour, same order as Claude's routines).
- Agents cannot mint, read or rotate webhook tokens; that is app-only.
- Activation (`is_active = 1`) happens only in the app, by the human, after reviewing the steps. Same rule for any change to an active automation: it goes back to inactive until re-approved.

Flow: user says in Antigravity "every morning, chase unpaid invoices older than 7 days" → agent calls `automation_create` → app shows "1 automation waiting for review" → user taps Activate → runs in their Cloudflare from then on.

## 8. Starter templates (rule-only unless marked)

All templates set `schedule_tz` from the profile's timezone, not UTC.

1. Stock below reorder level (`shop_items`) → draft PO email to linked vendor → approval → send. (Digital-store `products` have no stock; don't target them.)
2. Invoice unpaid N days (cron) → reminder 1 → delay 3d → reminder 2 → approval before 3rd.
3. Form submitted → create CRM contact → tag → welcome email template.
4. Daily 9 pm → sales summary (today's bills, top items, cash variance) → notification. (`ai` optional for the summary text.)
5. New Inbox enquiry → `ai` classify → CRM contact + draft reply. (`ai`)
6. Hotel check-out → delay 1d → review request email.
7. Domain expiring in 30 days → notification + agent note.
8. Weekly blog draft from brand foundation → draft row in `content` (status draft) → approval → publish. (`ai`) Check in code the exact `cms`/`content` columns and publish path; do not use `cms_tables`, `cms_content` or `posts`.

**Vertical packs (P2+).** type.com sells industry packs, so group templates the same way. A pack is a named list of template ids plus the few settings it needs (no new tables): Restaurant (daily summary, low-stock PO, review request), Retail (1, 2, 4), Hotel/stays (6, 4, 7), Agency/freelance (2, 3, 5, 8). Ship the first two packs only.

## 9. Cloudflare facts (verify before relying on them)

| | Workers Free | Workers Paid |
| --- | --- | --- |
| CPU per step | 10 ms | 30 s default, up to 5 min |
| Steps per instance | 1,024 | 10,000 (up to 25,000) |
| Concurrent running instances | 100 | 50,000 |
| Subrequests | 50 external / invocation | 10,000 default |
| Instance state retention | 3 days | 7 days default, up to 30 |
| Sleep max | 365 days | 365 days |
| Step result / event payload | 1 MiB | 1 MiB |

- Waiting/sleeping instances don't count toward concurrency.
- `waitForEvent`: option `type`; timeout default 24 h, 1 s to 365 d; throws on timeout; event buffered if sent before the wait; event type ≤ 100 chars, `^[a-zA-Z0-9_][a-zA-Z0-9-_]*$`, no periods. Events can be sent via the Workers binding (`instance.sendEvent({ type, payload })`) or the Workflows REST API Events endpoint.
- Instance IDs must be unique and are not reused. `create()` with an existing ID throws; `createBatch` skips existing and reports them in `errors`.
- Keep each step's own timeout ≤ 30 min; use `waitForEvent` for longer waits.
- Workflows can't deploy to Workers for Platforms namespaces. Fine: each user deploys to their own account.
- Workflow-level `schedules` (cron on the workflow binding) exist but are static config and capped at 100 per account. Use them at most for the single dispatcher, never per agent.
- Pricing (Paid): $0.30 / M requests, $0.02 / M CPU ms, $0.20 / GB-month storage. Waiting costs nothing.

## 10. Phases

P1 build order (each step shippable and testable):
0. **Spike on a Workers Free account, no UI:** hardcoded `action → approval_gate → action` flow, signed `/trigger`, signed `/approve` → `sendEvent`, one Turso `/v2/pipeline` call per step. Proves the deploy path (crons + `workflows` binding written by `deploy.rs`), the CPU/subrequest limits, and the approval round trip before anything else is built on them.

1. Worker runner in `businesskit-web` (`src/automation/`) + Turso adapter + dispatcher inside `handleScheduled` + `deploy.rs` changes + signing-secret push/rotation + automation-only deploy for users with no site.
2. Rust backend: automation CRUD (`is_active=0`, profile tz), signed calls, 3 desktop event triggers, `resolve_agent_approval` notifies the Workflow for `automation_approval`.
3. Frontend: `ALL_APPS` entry, Cloudflare connect gate, list + templates 1–4, SlideOver editor, Activate review, run history.

- **P1:** automation routes + `AgentRunnerWorkflow` added to the `businesskit-web` Worker (workflows binding, dispatcher in the existing `scheduled()`), deploy path, signed `/trigger` + `/approve`, `AgentRunnerWorkflow` with `action` / `filter` / `delay` / `approval_gate`, cron dispatcher, desktop event triggers for 3 events (stock low, invoice created, form submitted), run log, templates 1–4, editor UI.
- **P2:** `ai` step, autonomous loop (`flow_steps = NULL`) in cloud, "Describe it", webhook trigger, Inbox `run_agent`, handoffs, templates 5–8.
- **P3:** only on user demand: loops / parallel paths, Workflow REST API for approvals (if it avoids the public `/approve` endpoint). Branching, `http.request`, handoffs, autonomous loop and inbound-email triggers already shipped with P1/P2.

## 11. Dropped from the old plan

- Phase 5 (central multi-tenant dispatcher, `has_active_workflows` column): not needed with per-user Workers.
- Phase 6 (Durable Objects live streaming, Agents SDK, `@cloudflare/codemode`): desktop reads progress from `agent_tasks`; add streaming only if users complain runs feel invisible.
- Dynamic Workflows / Dynamic Workers: built for tenants writing their own code. Our steps are data interpreted by one fixed class, which is safer and simpler.

## 11b. Checked against (Dec 2026)

| Product | What it does | What we took |
| --- | --- | --- |
| Claude Code scheduled tasks (routines) | Cloud runs on schedule / API / GitHub event. Per-task token shown once. Payload text labelled untrusted. A saved prompt "can't act as approval". Run now. Run caps. | Webhook token model, untrusted payload, never-approval rule, run-now cap |
| Antigravity `/automation` | Local (`~/.gemini/config/sidecars/`), fresh conversation each run, cron + `CRON_TZ`, starts Paused, unattended runs auto-deny approvals. Docs don't say whether it runs with the machine off. | Paused by default, pinned tz, stateless `ai` steps. Our edge: cloud runs with the laptop closed. Say "keeps running when your laptop is closed", never claim Antigravity can't. |
| Cursor Automations | Schedule/event triggers, template marketplace, mostly dev workflows. | Nothing new; templates already planned |
| Factory Automations | Schedule, Slack, GitHub, webhook triggers. Run-health feed. Auto-pause after 5 consecutive scheduled failures. Templates default UTC. | Auto-pause (§4c), explicit tz |
| type.com use-cases | Industry packs (e-commerce, hospitality, field services…) with scheduled and event-driven automations, 70 templates. | Vertical packs (§8). We don't chase the count. |

Positioning stays: they are general-purpose; ours already knows the user's shop, bills, CRM and Inbox, and the data stays in the user's Turso.

## 12. Check in code / verify before starting

1. Add the runner to the existing `businesskit-web` Worker (decision in §2): where the current `scheduled()` and email handler live, how wrangler config + `secret_text` secrets are deployed per user today, and how to add the `workflows` binding without touching site routes. Confirm what happens to in-flight instances on redeploy.
2. `agent_tasks` schema is confirmed (idempotency_key unique partial index `idx_agent_tasks_idem`, `workflow_instance_id`, `wait_event_type`, `task_type`, `source_id`, `input`, `output`, `next_run_at`). Still check: `output` size budget, and how existing code uses `task_type` / `source_id` so the actor strings (`mcp:*`) don't clash.
3. `agents.approval_mode` values beyond the default `'ask'` (is `'auto'` the only other?).
4. `businesskit-agent` tool module: can it run in a Worker (no Node-only APIs, `fetch`-based Turso client)?
5. Turso HTTP from Workers: reuse the same `/v2/pipeline` contract as `TursoConn`.
6. Whether the Workflows REST API exposes send-event, so desktop can approve with the CF token it already holds.
7. Cross-script workflow binding (`script_name`) so the Inbox Email Worker can create automation instances.
8. Free-plan test: one `ai` step + 3 Turso calls stays under 10 ms CPU per step and the 50-subrequest cap.
9. Signed-request secret storage in the Connections row and rotation on sign-out.
10. `wait_event_type` must equal the `sendEvent` type exactly. Limits verified (§9); store the string `human-approval`.
11. Claim insert shape: `agent_tasks` requires `id`, `agent_id`, `profile_id`, `title` (NOT NULL). `agent_id` is not a declared foreign key (the schema comment says it may be a logical id like `'crm'`), so the claim must use the real `agents.id` of the automation and always set `profile_id`. Use `status='pending'`, `idempotency_key=<slot id>`, `workflow_instance_id=<same string>`.
12. `agents.trigger_config` JSON keys by convention (no new column): `activated_at`, `webhook_token_hash`, `auto_paused_at`, `auto_paused_reason`, routine cost keys. The runner choice is `agents.is_published`, not a JSON key.
13. `agent_kb` is gone (Dec 2026). Ignore any mention of it (e.g. the businesskit-agent README); nothing in the runner may read it.
14. Whether `agents.is_active` plus `trigger_config.activated_at` is enough for the auto-pause count, or an existing column already tracks consecutive failures.

## 12b. Verified in code (Dec 2026, Claude Code pass)

- `businesskit-web` entry exports `{ fetch, queue, email, scheduled }`; `handleScheduled` (email-worker) already promotes scheduled `inbox_messages`. Add the dispatcher there.
- `deploy.rs` writes `wrangler.json` dynamically in `deploy_frontend` and runs `npx wrangler deploy`. It currently omits `triggers.crons` (`*/5 * * * *`) and `workflows` bindings (also missing in `wrangler.jsonc`). P1 must add both, plus a lightweight automation-only deploy for users without a website.
- `agent_tasks` has every column the spec needs. Existing `task_type` values: `crm_approval`, Inbox, Social. Use `'automation'` and `'automation_approval'`; no clash.
- `create_agent` (tasks.rs) hardcodes `is_active = 1` and `schedule_tz = 'UTC'`. Automation create paths must pass `is_active = 0` and the profile tz.
- No `consecutive_failures` column; the 5-run count in §4c needs no schema change.
- `businesskit-agent` is Worker-ready after two changes: `db.ts` (`@libsql/client`, `dotenv`, `node:crypto`) gets a `fetch`-based `/v2/pipeline` adapter, and `pages.ts` (`fs` + `path` loading `sections-catalog.json`) static-imports the JSON or gates `fs`. All other tool files only use `query` / `execute` / `generateId` from `../db.js`.

## 12c. Spike results (Workers Free, Dec 2026)

- Passed end to end: unsigned `/trigger` → 401, signed → 202, action → Turso, set `awaiting_approval`, `waitForEvent`, signed `/approve` → resume, final action → `completed`. About 2 s total. Full `businesskit-web` SSR bundle (709.83 KiB gzip) plus the Workflow deployed and ran on Free.
- Fresh `secret_text` values take a few seconds to reach every edge isolate. Desktop callers retry a `401` briefly after a deploy, and secret rotation must not happen on every deploy.
- Some older dev UserDBs still have a legacy `agent_tasks` shape (`agent`, `description`, `command`, `params`). P1's Rust backend needs a `schema_version.rs` migration for them before the runner touches `agent_tasks`. Do not run the runner against an unmigrated UserDB.

## 12d. Verified live (Dec 2026)

- Parity: `tools.json` is generated from the TS tools (102 tools). TS test checks it against live schemas and against the 100 Rust `ToolSpec`s; a `cargo test` checks name, domain and `required` fields. Only `profile_list` and `profile_switch` are TS-only (CLI). They must not be exposed on the Worker MCP, which is single-profile.
- Workers Free: a live `ai` step (8.3 s wall) and a 3-step autonomous loop (10.8 s, one Turso tool call returning 36 items) ran with no CPU or subrequest limit hit.
- Bundles: automation-only Worker 123 KiB gzip; unified site + email + automation Worker 790 KiB gzip.
- Autonomous loop: tool results fed back to the model must be truncated with a cursor. The second turn took 2,922 input tokens from 36 items; a big table would hit the 1 MiB step-result cap or the model's context.
- Not yet verified: running `deploy_automation_worker` / `deploy_to_cloudflare` from the desktop UI on a fresh Cloudflare account (`put_worker_secret` + CentralDB registration), the interactive Tauri UI pass, and live Email Routing.

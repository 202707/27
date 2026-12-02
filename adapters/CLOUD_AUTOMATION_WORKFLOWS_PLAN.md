# Cloud Automation & Cloudflare Workflows Plan (`businesskit-web`)

Durable background agents, multi-agent handoffs, scheduled runs, and human-in-the-loop pause/resume built on **Cloudflare Workflows** (`WorkflowEntrypoint`) + per-user **Turso (`UserDB`)**, synced with the BusinessKit desktop app.

---

## 0. Current Usage & Comparison with Cloudflare OS (`os.cloudflare.app`)

- **Are we using Cloudflare OS (`os.cloudflare.app` / `cloudflare/cloudflare-os`) or Cloudflare Agents SDK today?**
  - **No.** Checked `businesskit-web/package.json` and Wrangler configs (`wrangler.jsonc`, `wrangler.in.jsonc`, `wrangler.email.jsonc`): `businesskit-web` currently uses `wrangler`, `@cloudflare/workers-types`, `partysocket` (legacy chat scaffold), D1/R2, and `@libsql/client` (Turso). Neither `cloudflare-os`, `@cloudflare/agents`, Durable Object agents, nor Cloudflare Workflows are installed or bound yet. Note that `wrangler.email.jsonc` already uses Cloudflare Cron Triggers (`*/5 * * * *`) for inbound/scheduled email state ticks.
- **How Cloudflare OS works vs BusinessKit:**
  - **Cloudflare OS** combines:
    1. **Cloudflare Workflows (`WorkflowEntrypoint` / `AgentWorkflow`)** for durable multi-step runs, retries, `step.sleep`, and human-in-the-loop `step.waitForEvent`.
    2. **Cloudflare Agents SDK + Durable Objects** (embedded DO SQLite + WebSocket hibernation + RPC) for per-agent stateful actors and live progress streaming.
    3. **Dynamic Worker Facets ("Gadgets")** + **Zero Trust Gatekeepers** for sandboxed micro-apps and enterprise auth.
- **What BusinessKit should adopt in `businesskit-web`:**
  - **Keep BusinessKit's UI & Turso `UserDB` (`agents` + `agent_tasks`):** Desktop + Web already share Turso over HTTP (`centraldb.rs` -> `userdb`), so storing agent definitions and task/approval history in Turso keeps Tauri desktop and `businesskit-web` 100% synced (unlike DO SQLite which isolates state inside Cloudflare).
  - **Adopt Cloudflare Workflows (`WorkflowEntrypoint`) first (Phases 1–4 below):** Directly powers Type.com-style cron/webhook/email triggers, bounded multi-step retries, agent handoffs, and zero-cost approval pauses (`waitForEvent` + `sendEvent`).
  - **Optional Phase 6 — Cloudflare Agents SDK / Durable Objects (`agents` package + `AgentWorkflow`):** Only add if you want real-time WebSocket token/step streaming and bidirectional RPC from a running cloud Workflow straight into the web/desktop dashboard (using DO only as an ephemeral live-stream/RPC coordinator backed by Turso `UserDB`, not replacing Turso). Skip Dynamic Worker "Gadgets" unless you later want AI-generated user mini-apps.

---

## 1. Architecture Fit (Confirmed)

1. **Tenant Isolation Model (`businesskit-web`)**:
   - Each deployed user site/workspace runs in its own isolated Cloudflare Worker (`businesskit-web`, see `wrangler.jsonc`) with its own `TURSO_DATABASE_URL` + `TURSO_AUTH_TOKEN` pointing to that user's `UserDB` (tracked in `centraldb.rs` -> `userdb` & `deployments`).
   - Because `agents` and `agent_tasks` live inside `UserDB` partitioned by `profile_id`, **the Cloudflare Worker & Workflows read/write the exact same tables as the Tauri desktop app**, with zero sync lag.

2. **Cloudflare Workflows Alignment (`agents` + `agent_tasks`)**:
   - **`agents` (Definition / Blueprint)**:
     - Identity & Prompts: `id`, `profile_id`, `name`, `description`, `role`, `domain`, `mode` (`chat` | `cli`), `system_prompt`, `user_prompt`
     - Model, Guardrails & Hybrid Flow: `provider`, `model`, `temperature`, `allowed_tools` (JSON), `approval_mode` (`auto` | `ask` | `always_ask`), `max_steps`, `handoff_targets` (JSON), `flow_steps` (nullable JSON array of `{ type: "code" | "ai" | "delay" | "approval_gate", ... }` — runs deterministic rule/code pipelines without LLM calls when present, falling back to autonomous LLM tool-calling when `null`)
     - Cloud Scheduling & Triggers: `trigger_type` (`manual` | `cron` | `event` | `webhook` | `handoff`), `schedule_cron`, `schedule_tz`, `trigger_config`, `workflow_name` (Wrangler binding name)
     - Lifecycle & Lifetime Cost Rollups: `is_active`, `is_archived`, `total_runs`, `total_tokens`, `total_cost`, `last_run_at`, `next_run_at`
   - **`agent_tasks` (Execution Instance, Handoff Ledger & Notification Queue)**:
     - Workflow Binding: `workflow_instance_id`, `wait_event_type` (<= 100 chars for `step.waitForEvent`), `parent_task_id` (handoff chain), `idempotency_key` (unique partial index -> maps 1:1 to deterministic Workflow instance IDs)
     - Run & Spend Telemetry: `status` (`pending` | `running` | `completed` | `failed` | `awaiting_approval` | `approved` | `rejected`), `provider_used`, `model_used`, `tokens_in`, `tokens_out`, `cost`, `error`, `started_at`, `completed_at`, `next_run_at`
     - Inbox/UI Notification State: `is_read`, `title`, `input`, `output`, `task_type`, `source_id`

3. **Cloudflare Workflows Limits Respected**:
   - Step payloads & return values stay compact (`< 1 MiB` by storing full context in Turso and passing `agentId`, `taskId`, `profileId` in `params`).
   - `step.sleep` (up to 365 days) and `step.waitForEvent` (unlimited paused instances, configurable `timeout` such as `"7 days"`) do not consume active concurrency slots.

---

## 2. Implementation Phases (in `businesskit-web`)

### Phase 1 — Wrangler Bindings & Workflow Entrypoints
- Add `"workflows"` binding in `businesskit-web/wrangler.jsonc`:
  - Binding: `AGENT_WORKFLOW`, `name: "agent-runner"`, `class_name: "AgentRunnerWorkflow"`
- Add Cron Trigger (`triggers.crons: ["*/5 * * * *"]`) to dispatch due agents.
- Export `AgentRunnerWorkflow extends WorkflowEntrypoint<Env, AgentRunParams>` from the Worker entry module.

### Phase 2 — `AgentRunnerWorkflow` Durable Execution Loop
Inside `run(event, step)`:
1. **`step.do("load-agent-and-task")`**:
   - For isolated single-tenant deployments (`businesskit-web`), connect directly using Worker `env.TURSO_DATABASE_URL` + `env.TURSO_AUTH_TOKEN`.
   - **Shared/Multi-Tenant Worker Rule:** If any deployed `businesskit-web` worker serves multiple profiles via `centraldb` (`userdb` table) instead of single-tenant env vars, decrypt `userdb` credentials **inside the step** using `crypto.subtle` + `ENCRYPTION_SECRET` — **never store per-tenant DB clients as module-level singletons**.
   - Fetch agent definition from `agents` (`profile_id`, `system_prompt`, `user_prompt`, `provider`, `model`, `allowed_tools`, `approval_mode`, `max_steps`, `handoff_targets`, `flow_steps`).
   - Update `agent_tasks` row (`status = 'running'`, `workflow_instance_id = event.instanceId`, `started_at = now`).
2. **Hybrid Mode Dispatch (`flow_steps` vs Autonomous LLM Loop)**:
   - **When `flow_steps` is set (deterministic hybrid pipeline):** Execute ordered steps sequentially without burning LLM tokens on deterministic nodes:
     - `code`: deterministic transform/DB/email-template step wrapped in `step.do(\`code-${stepIdx}\`, ...)` (e.g., Form submitted -> send SES template / tag contact).
     - `delay`: durable timer via `await step.sleep(\`delay-${stepIdx}\`, stepConfig.duration)` (up to 365 days at zero CPU cost for drip sequences & follow-up timers).
     - `ai`: bounded LLM + tool turn wrapped in `step.do(\`ai-${stepIdx}\`, { retries })`.
     - `approval_gate`: set `agent_tasks.status = 'awaiting_approval'`, `wait_event_type = 'human-approval'`, `is_read = 0`, then suspend with `step.waitForEvent(...)`.
   - **When `flow_steps` is `null` (autonomous loop):** Execute bounded LLM turns (`max_steps` cap) in `step.do("agent-step-N", { retries })` with tools scoped to `allowed_tools` (optionally batched inside a `@cloudflare/codemode` V8 sandbox if tool count grows large).
   - Accumulate `tokens_in`, `tokens_out`, `cost`, `provider_used`, `model_used` on every AI step; any approval-gated write pauses via `step.waitForEvent`.
3. **`step.waitForEvent("wait-for-approval", { type: "human-approval", timeout: "7 days" })`** (when paused for approval):
   - Suspends at zero CPU cost until the human approves/rejects from `NotificationBell` (`/dashboard/agents/notifications/`) or `/dashboard/crm/today/`.
   - On approval payload `{ approved: true }`, run `step.do("execute-approved-action")` and resume; on rejection or timeout, mark `rejected` + cooldown (`crm_config`) and exit.
4. **Handoff Support (`trigger_type = 'handoff'` / `handoff_targets`)**:
   - When an agent delegates to a target agent in `handoff_targets`, create a child `agent_tasks` row (`parent_task_id = currentTaskId`) and trigger `await env.AGENT_WORKFLOW.create({ id: childId, params: { ... } })`, optionally waiting or continuing asynchronously.
5. **`step.do("finalize-and-rollup")`**:
   - Update `agent_tasks` (`status = 'completed' | 'failed'`, `completed_at`, `output`, `tokens_in`, `tokens_out`, `cost`, `is_read = 0`).
   - Atomically increment `agents.total_runs`, `agents.total_tokens`, `agents.total_cost`, `agents.last_run_at`, and compute next `next_run_at` from `schedule_cron` + `schedule_tz`.

### Phase 3 — Schedulers, Event Webhooks & Approval Callback APIs
- **Cron Handler (`scheduled`)**:
  - Query `SELECT * FROM agents WHERE is_active = 1 AND is_archived = 0 AND trigger_type = 'cron' AND (next_run_at IS NULL OR next_run_at <= ?)` in `UserDB`.
  - Use deterministic `idempotency_key` (`cron:<agent_id>:<slot_ts>`) -> insert `agent_tasks` -> `env.AGENT_WORKFLOW.create({ id: taskId, params })` -> advance `next_run_at`.
- **Event / Email Hooks**:
  - Inbound email (`wrangler.email.jsonc` / `inbox_sync`) and webhooks match `agents WHERE is_active = 1 AND is_archived = 0 AND trigger_type IN ('event', 'webhook')` via `trigger_config` and spawn `AGENT_WORKFLOW` instances.
- **Human Approval Bridge (`POST /api/agents/approvals/:taskId`)**:
  - Updates `agent_tasks` / executes approval side-effects AND, if `agent_tasks.workflow_instance_id` is present, calls:
    ```ts
    const instance = await env.AGENT_WORKFLOW.get(task.workflow_instance_id);
    await instance.sendEvent({ type: task.wait_event_type || "human-approval", payload: { approved, reason } });
    ```
  - Mirroring this endpoint in Tauri (`resolve_agent_approval`) means approving on Desktop also wakes a sleeping Cloud Workflow via HTTPS call to the user's deployed `businesskit-web` Worker!

### Phase 4 — Agent Automation Builder UI (Desktop + Web)
- Add `/dashboard/agents/automations/` (or extend Agents builder drawer) using `agents` table columns (`name`, `description`, `domain`, `mode`, `provider`, `model`, `system_prompt`, `user_prompt`, `allowed_tools`, `approval_mode`, `handoff_targets`, `trigger_type`, `schedule_cron`, `schedule_tz`, `is_active`, `is_archived`, plus lifetime `total_runs` / `total_tokens` / `total_cost` badges).
- Wire run history & live step status viewer from `agent_tasks` (including `parent_task_id` handoff tree).

### Phase 5 — Multi-Tenant CentralDB Optimization (Only If Shared Dispatch Needed)
- Not needed for isolated per-user `businesskit-web` deployments (each deployment polls its own `UserDB`).
- Only if a central scheduler on BusinessKit Cloud sweeps across tenants: add `has_active_workflows INTEGER DEFAULT 0` to `userdb` in `centraldb.rs` to index active databases without opening idle Turso DBs, and always decrypt tenant credentials per-step via `crypto.subtle` + `ENCRYPTION_SECRET` (zero module-level DB singletons).

### Phase 6 — Optional Live Streaming & Code Mode (`@cloudflare/agents` & `@cloudflare/codemode`)
- **Live Streaming / RPC (`@cloudflare/agents` + `AgentWorkflow`):** Add a lightweight Durable Object bridge solely for real-time WebSocket progress/token streaming into open dashboards while `AgentRunnerWorkflow` runs, keeping **Turso `UserDB` (`agents` + `agent_tasks`)** as the source of truth.
- **Tool Batching (`@cloudflare/codemode`):** When catalog/connector count scales, use `@cloudflare/codemode` (`codeMcpServer` / `McpConnector`) inside Dynamic Worker V8 isolates (`search`/`execute`) so multi-step loops filter and chain tools locally without intermediate payload bloat.

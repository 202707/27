Start with Worker runner and deploy (its Step 1), but put a small spike in front of it. I added this to the specs as "P1 build order".

**Step 0, the spike, no UI**

- Run one hardcoded flow of `action → approval_gate → action` on a Workers Free account.
- Trigger it with a signed `/trigger`, approve it with a signed `/approve` that sends the event, and make one Turso `/v2/pipeline` call per step.
- Everything else sits on top of this, and it has the real unknowns:
  - `deploy.rs` doesn't write `crons` or `workflows` bindings yet.
  - The 10 ms CPU and 50-subrequest limits are untested.
  - The approval round trip is unproven.
- The Rust and UI steps are known patterns. If the spike fails, you want to learn that before building them.

**Then, in order:**

1. The Worker runner in `businesskit-web`, with the Turso adapter, the dispatcher inside `handleScheduled`, and the `deploy.rs` changes. Also the signing-secret push and rotation, and the automation-only deploy for users with no site.
2. The Rust backend.
3. The frontend.

**Folded into the specs from Claude Code's check**

- **Connect gate:** it reads the `connections` row with `service='cloudflare'`, not `connect_cloudflare`.
- **Approval modes:** `auto | ask | always_ask`. `always_ask` gates every action step, `ask` gates send-class actions, and `auto` skips the gate only for allowlisted targets.
- **Task types:** runs use `automation` and `automation_approval`, which don't clash with the existing ones.
- **MCP actor string:** it now goes in `source_id`, since `task_type` stays descriptive. Claude Code should check how existing rows use `source_id` first. If it's already a record reference, the actor goes inside the `input` JSON instead.
- **Worker readiness:** the agent repo's tool code is Worker-ready after two changes. Replace `db.ts` with a `fetch`-based Turso adapter, and static-import the JSON in `pages.ts` instead of using `fs`.

______

Yes, go ahead with P1 Step 1. The spike passed everything the plan depended on. I'd split Step 1 into three smaller pieces so each is testable on its own:

- **1a:** the `fetch`-based Turso adapter and the static JSON in `pages.ts`, then the `flow_steps` runner with `action`, `filter`, `delay` and `approval_gate`. Test it with the spike's flow plus one `delay` and one `filter`.
- **1b:** the cron dispatcher inside `handleScheduled`, the Turso claim (`ON CONFLICT DO NOTHING` plus the affected-row check), and auto-pause. Test that two dispatcher ticks for the same slot produce one run.
- **1c:** the `deploy.rs` changes (crons and `workflows` binding), signing-secret push and rotation, and the automation-only deploy. Test it on a fresh account with no site.

Do the legacy `agent_tasks` migration (`schema_version.rs`) before 1b. The dispatcher and claim insert write to `agent_tasks`, so they shouldn't run against an unmigrated UserDB.

All four spike findings are now in AUTOMATION-spec.md.

- **Approval state:** Cloudflare reports `running` while a run waits, so Turso `awaiting_approval` is the source of truth for the UI and bell. `/approve` now does a compare-and-set in Turso before sending the event, so a double click or retry is harmless. This is in §4.
- **Secret propagation:** retry a brief `401` after a deploy, and don't rotate the secret on every deploy. This is in §12c.
- **Legacy `agent_tasks`:** the migration is in §12c.
- **Spike pass:** the spike result itself is in §12c.

Run the spike Worker's cleanup against production `qwik-claw` in the same session. Make sure the spike Worker and its secrets are deleted from the personal account once 1c deploys through the real path, so there's no stale signing secret lying around.

The updated file is in this chat: AUTOMATION-spec.md.

___

This looks solid. Everything the spec calls a hard rule was checked live against real Turso:

Dispatcher: it claimed once across two ticks.
Approvals: a duplicate /approve returned 409, and a rejection was handled cleanly.
Auto-pause: it kicked in after 5 failures.
Safety: the mode='cli' guard fired, automation_create came back with is_active: 0, and SSRF was rejected.
Secrets: nothing leaked into agent_tasks.error.

I'd check four things before calling P1/P2 done.

Scope drifted past the spec. The report mentions branch → http.request, handoffs, the autonomous loop and the inbound-email workflows. The spec had branching and a generic HTTP action as P3, "only on user demand". Either you chose to pull them in, or Claude Code did it on its own. A generic HTTP action is the riskiest new surface, so it needs the same approval-gate treatment as send. I can update the spec to match whatever you decide.
Tool parity needs a real test. /mcp lists 102 tools, but the only automated checks mentioned are npm test (3 tests) and the Rust agent tests. I don't see the tools.json vs Rust registry parity test from MCP-SURFACES §2. Without it, the three surfaces will drift again.
Untested limits on Workers Free. The only AI step ran was the 403 failure. The CPU-per-step and 50-subrequest limits for a real ai step with Turso calls are still unproven (§12 #8). Run one live completion with a funded key on a Free account.
Deployment path. The live checks used an ephemeral Worker. Confirm one run goes through the app's real deploy.rs on a fresh account, including the automation-only deploy. Also re-check the gzipped size of the final bundle. The 709 KiB spike figure predates the 618 kB automation worker.

______

All four points are closed, and I've updated AUTOMATION-spec.md to match what shipped. Yes, update it.

Scope: http.request is gated correctly. The live run paused for approval with no approval_gate step in the flow, then returned 200 on /approve and 409 on a duplicate. The spec now lists branch, http.request, handoffs, the autonomous loop and inbound-email triggers as shipped, and keeps http.request approval-gated.
Parity: it's now enforced in both TS and Rust. The Rust test checks name, domain and required, not the full input schema. That's enough to catch drift, so I wouldn't tighten it yet.
Free plan: a live ai step and a 3-step autonomous loop ran with no CPU or subrequest limit hit. Bundle sizes are fine: 123 KiB gzipped for the automation-only Worker and 790 KiB for the unified one.

Two things to hand back to Claude Code:

Truncate the tool results fed back into the autonomous loop, with a cursor. The second turn took about 2.9k input tokens from just 36 items. A real shop table will hit the 1 MiB step-result cap or the model's context.
Keep profile_list and profile_switch (the TS-only CLI tools) off the Worker MCP surface.

The one real gate left: run deploy_automation_worker and deploy_to_cloudflare from the running desktop app against a fresh Cloudflare account. That exercises put_worker_secret and the CentralDB registration, which the tests haven't covered. Do the interactive UI pass in the same sitting, since it's the dark-mode button contrast and the "Waiting review" badges. After that, I'd call P1/P2 ready to ship. Live Email Routing can follow with the first profile that has inbox_mailboxes.

The updated file is in this chat: AUTOMATION-spec.md.

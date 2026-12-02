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

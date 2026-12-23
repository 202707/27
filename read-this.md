Go ahead with Step 1. The merge covers everything in the addendum. Your read of resolve_agent_approval is the useful part: approving a bot_approval runs the tool but never posts back into the session, so "task done" would never close. That's now in the plan.

Gate parallel fan-out on the idempotency gaps. Don't turn on parallel delegation, or any retried routine, until the money-touching write tools dedupe on idempotency_key. Two bots, or a retried routine, could otherwise double-write:

First priority: shop_create_new_bill, invoice_create, inventory_add_stock, inventory_receive_purchase_invoice.
Next: contact_create, crm_create_proposal_draft, blog_post_create, page_create. The remaining crm_*, collection_* and component_* tools can wait.
Interim guard: until they're fixed, the runner runs any write tool without a key sequentially, and rejects a second identical write call within the same root task.

This doesn't block Steps 1–3 (schema, summaries, the runner). It blocks only the fan-out and routine steps.

Order after Step 1: Keep local routines before cloud routines. Cloud bot routines still wait on the Automation desktop-deploy gate (the fresh-account deploy and UI pass).

--

one table only bot_groups = only one need as agents table is bots table and agent_id = bot group member

___

Good progress, and the tests and build are green. But the report only describes the frontend and Step 2 in detail. It doesn't confirm the safety work from the addendum, and that's what to check before you rely on this. One item is a likely leak I'd check first.

**1. Bot tools may have leaked onto the Worker MCP.** Last time the Worker's `/mcp` list was built from the shared tool set minus a two-name deny-list (`profile_list`, `profile_switch`). Now `bot_context_get` and `session_history_lookup` are in that TS set, and `tools.json` has grown to 132 tools. `tools.json` marks them as not for the Worker, but that file may not be what the Worker actually reads. If the Worker still uses the deny-list, remote MCP clients can now call tools that read bot memory. The fix is to drive the Worker's list from the `surfaces` field in `tools.json` (an allow-list that includes "worker"). Add a test that no bot, group or session tool appears on the Worker `/mcp`.

**2. Repo MCP and `handoff_targets`.** `bot_context_get` is mirrored on the repo MCP, where the caller is an external agent with no bot id. Ask what the `handoff_targets` check does when there's no caller. It must not mean "unrestricted".

**3. Items from the addendum with no named confirmation or test:**

- A delegation chain that reaches an `auto` bot still asks for approval.
- A bot-created bot comes out inactive, no `auto`, tools no wider than the creator's. `agent_bot_update` can't widen.
- The fan-out and total-turn caps, and one delegate's 429 not failing the task.
- Injected text in a delegate's reply is not obeyed.
- The delegation tree: `bot_delegation` rows linked by `parent_task_id`.
- The post-approval follow-up message into the original session.
- The idempotency gate. Either the money-touching write tools now dedupe, or the runner runs keyless writes sequentially. Don't enable parallel fan-out without one of them.

**4. Only compiled, not driven:** the UI work (group threads, delegation cards, approval cards, @mentions) has only passed `tsc` and the build. Run it live in the app: a group with 2–3 bots, an @mention handoff, Stop mid-turn, and an approval raised inside a delegation.

You can paste this to Claude Code:

```
Before Step 6, confirm with test names + results for each: (1) Worker /mcp tools/list contains no bot_*/group/session tools, driven by tools.json surfaces not a deny-list; (2) bot_context_get on repo MCP with no caller bot id; (3) addendum items A1–A4, A6 and B7–B9; (4) which write tools dedupe on idempotency_key now, and whether keyless writes run sequentially under fan-out.
```

After those checks, the next step is local routines on the roster (BOTS-spec P2). Cloud bot routines stay behind the Automation desktop-deploy gate.

_____

Steps 2 to 5 are in good shape. Closing both leaks properly is the part I care about most:

- The Worker `/mcp` list now comes from an allow-list read from `tools.json`.
- `bot_context_get` and `session_history_lookup` fail closed when there's no caller bot.
- A delegation chain that reaches an `auto` bot still queues for approval.
- The 429 retry stays isolated to the delegate that hit it.

Before local routines, I'd ask Claude Code to fix three things.

1. **Possible double-run bug in cron keys.** The report refers to the cron slot as `cron:{agent_id}:{slot_ts}`, with colons. The spec uses `cron-<agent_id>-<slot_ts>`, because Cloudflare Workflow instance ids reject colons. Local and cloud runners only dedupe if they build the identical key. If the local claim uses colons and the Worker uses dashes, a bot routine runs twice. Pick one format (the dash form), use it in both, and write the cross-runner test: a local claim, then a Worker claim for the same slot, gives one run. The current test only covers a duplicate local claim.
2. **The injection test stops one step too early.** It confirms hostile delegate text is wrapped and queues no approval tasks, but then stops. The real risk is the coordinator's second LLM round after it has seen that text. Run that round with a mock that tries to call `invoice_send`, and confirm it ends up queued for approval and nothing is sent.
3. **Check where delegated cost is counted.** Delegation rows are excluded from the `agent_tasks` rollups so costs aren't counted twice. Confirm each delegate's own LLM cost still lands exactly once, and that the total shown under the coordinator's reply matches the sum.

Everything else on their remaining list is fine to defer:

- Cloud delegation from `ai` steps stays behind the Automation deploy gate.
- The remaining keyless write tools stay on the interim guard (serialized, duplicate calls rejected).

**Manual UI pass for you** in the running app, since I can't do it:

- A group of 2–3 bots with an @mention handoff.
- Stop mid-turn.
- A delegation card and its "Open @bot session →" link.
- An approval raised inside a delegation, clicked and resolved, then the follow-up message appearing in the original thread.
- Editing a session summary, and clicking "New session" on a thread with 6+ messages to see an auto-summary.

Paste to Claude Code:

```
Before local routines: (1) unify the bot-routine cron claim key to cron-<agent_id>-<slot_ts> (no colons) across the local tick, mobile tick and Worker dispatcher, and add a test where a local claim and a Worker claim for the same slot produce exactly one agent_tasks row. (2) Extend the injection test to run the coordinator's second LLM round with a mock that attempts invoice_send after seeing the wrapped hostile reply; assert it queues awaiting_approval and nothing sends. (3) Confirm delegate LLM cost is counted exactly once and the per-prompt total equals the sum. Then start BOTS-spec P2 §7: local bot routines on the roster (bot-first message into the newest session, unread dot from agent_tasks is_read=0, task_type='bot_routine', shared claim, auto-pause after 5 failures, send-class actions queue for approval). Cloud routines stay deferred.
```

______

All three prerequisites passed, and local bot routines are in.

Cron claim key: one format for local and cloud now, tested in both directions: a local claim then a Worker claim, and the reverse. Each gives one row.
Injection: the two-round test passes. The coordinator sees the hostile text wrapped, and invoice_send queues for approval with the invoice still a draft.
Cost: it's counted once, and I also like that they caught the UI double-adding delegated cost.

One change to make before more features. The report says auto-pause sets is_active = 0 on the bot. I'd change that, because is_active = 0 already means "not activated by the human", the state a bot created by another bot starts in. Delegation and chat check is_active = 1. So five failed routine runs would make the bot unreachable for your CEO bot and look the same as a never-activated bot. Auto-pause should only stop the routine: clear next_run_at, set trigger_config.auto_paused_at and a reason, and leave is_active alone. I put this in BOTS-spec §7 and §9 #9.

One thing to confirm: missed slots. If the app is closed all weekend, opening it should run the routine once for the latest missed slot, not once per missed slot. That's six morning briefs and six LLM bills otherwise. The automations' catch-up already works this way, so check that bot routines use it.

Routine budgets: confirm routine turns obey the same delegation budgets as chat (fan-out, turns, cost). A "CEO checks every bot each morning" routine is where those caps matter most.

Left to do, in order:

Your manual pass in the running app: a group with an @mention handoff, Stop mid-turn, a delegation card and approval, summary edit, and now a routine landing as a bot-first message with its unread dot (set a 1-minute cron to test). This surface has grown a lot with no hands-on check, so I'd do it before building more.
The Automation desktop-deploy gate on a fresh Cloudflare account. Has that been done? Cloud bot routines wait on it.
Cloud bot routines, last.

Paste to Claude Code:

Change bot routine auto-pause: do not set is_active=0. Clear next_run_at and set trigger_config.auto_paused_at + reason; keep is_active unchanged so the bot stays chat/delegation reachable. Re-enabling the routine clears the pause and sets activated_at. Update apply_bot_routine_auto_pause_if_needed, roster "(Paused)" tag (show "Routine paused" separately from inactive), and tests. Also confirm: (a) missed cron slots catch up once, not per slot, using the same policy as local automations; (b) routine turns obey MAX_DELEGATION_FANOUT / MAX_DELEGATED_TURNS_PER_PROMPT / cost cap, with a test.

The updated file is in this chat: BOTS-spec.md.

___

The fix is what I asked for. Auto-pause now stops only the routine and keeps the bot reachable for chat and delegation. Editing a paused bot's memory no longer re-enables the routine, and the roster separates "(Inactive)" from "(Routine paused)". Two further wins: 288 missed slots collapse into one run, and a routine's 6-delegate fan-out stops at 5.

Two things I'd still check or change:

is_published = 0 on pause. The report says pause also sets is_published, and I don't see that column in the agents schema you shared. Ask Claude Code whether it's an existing column and what it means. If it's new, it breaks the five-column limit in BOTS-spec, and I'd like to know why it's there.
Routine spend, which the 5-failure pause doesn't cover. The delegation cost ceiling is $2.50 per prompt, which is fine when you're watching a chat. For an unattended routine, a bot with a 15-minute cron that always succeeds could spend up to $2.50 × 96 runs a day. Suggest a lower per-run ceiling for routines (for example $0.50) and a daily spend cap per bot that pauses the routine, with the reason shown in the same banner. Pick the numbers yourself.

Paste to Claude Code:

(1) Is agents.is_published an existing column? What does it mean for bot routines, and why does auto-pause set it to 0? If I'm unaware of it and it was added for routines, explain before keeping it. (2) Add an unattended-run cost policy for bot routines: a per-run cost ceiling lower than chat (default $0.50, configurable) and a per-bot daily spend cap that sets the routine-paused state (reason 'daily_cap') without touching is_active. Show spend today in the Routine tab. Tests for both.

What's left is your manual pass in the running app. Everything so far has passed tsc, builds and unit tests, but none of it has been driven by hand, and the untested surface keeps growing. The shortest script, about 15 minutes:

Create two bots, then a group with both. Send @bot1 … @bot2 … and check both reply with name badges and that Stop works.
In a 1:1 chat, ask a bot to delegate something that needs a send. Check the delegation card, approve inline, and look for the follow-up message in the original thread.
Set a bot routine to run every minute. Check the bot-first message and unread dot, then force failures to see "Routine paused" and confirm you can still chat with that bot.
Click "New session" on a 6+ message thread. Check the auto-summary, and edit it.
Tell a bot a preference in one session and check it remembers in a fresh one.

Then check whether the Automation desktop-deploy gate (fresh Cloudflare account) has been run. Cloud bot routines stay blocked until it has, so tell me when it's done.

___

Yes, is_published = 0 means local only, and 1 means published to the Cloudflare Worker. Claude Code is right that it's an existing column, so it doesn't count against the "five columns" limit in BOTS-spec. My specs used a separate trigger_config.runner flag for the same thing, so I switched both to is_published. One flag is enough.

One change before cloud routines: auto-pause and the daily cap should not set is_published = 0.

It's harmless today, because every routine is local.
Once cloud routines exist, it would silently move a cloud routine to local. When you raise the cap and re-enable it, it would only run while the app is open, and you'd think it was still running 24/7.
It isn't needed. Both schedulers skip rows where next_run_at is NULL, and the UI can show "paused" from auto_paused_at. I put this in BOTS-spec §7.

The daily cap resets at 00:00 UTC. That's 5:30 am in India. Reset it at midnight in the profile's timezone (schedule_tz). Also confirm the spend query is scoped to the bot's own agent_id. Including task_type 'automation' is odd for a bot.

Paste to Claude Code:

(1) Stop setting is_published = 0 in pause_bot_routine_with_reason / apply_bot_routine_auto_pause_if_needed. Pause = next_run_at NULL + trigger_config.auto_paused_at/reason only. Confirm local ticker and Worker dispatcher both skip next_run_at IS NULL, and show "paused" in the UI from auto_paused_at. Update tests. (2) Reset the daily spend window at local midnight in the profile timezone, not UTC. Confirm query_bot_routine_spend_today filters by this bot's agent_id, and explain why task_type 'automation' is included. (3) Use agents.is_published as the single local/cloud flag everywhere; no trigger_config.runner.

The updated files are in this chat: AUTOMATION-spec.md and BOTS-spec.md. The manual UI pass and the Automation deploy gate are still the next two things.

____

All three fixes landed, and is_published as the single local/cloud flag is now settled. I've updated the specs to match what you said: 0 is local only, and 1 also runs the bot's routine and schedule on the cloud. Pausing leaves both is_active and is_published alone, and both schedulers skip next_run_at IS NULL. The daily cap now resets at midnight in your timezone, and spend is scoped to that bot.

Two things to ask Claude Code about.

The Worker dispatcher may already run bots. The report says dispatcher.ts inserts scheduled runs, including is_bot = 1 ones, with task_type = 'automation'. Cloud bot routines aren't built yet. The Worker has no bot prompt builder, no memory or summaries, no untrusted-data wrapping for bot memory and summaries, no bot_approval handling, and no session append. If a bot with is_published = 1 reaches the dispatcher, it runs as a plain cloud agent without those protections. Until cloud bot routines ship, the dispatcher should skip is_bot = 1 and the UI shouldn't offer "publish" on bots. When the cloud bot runner is built, that skip comes out. That's P3.
Hand-rolled timezone code. The daily-cap reset parses /usr/share/zoneinfo directly, with fixed-offset and US/EU fallbacks. That file doesn't exist on Windows, and the fallbacks are wrong for places like Brazil and Australia. The effect is small (the cap's day boundary drifts), but it's easy to avoid. Use a maintained crate (chrono-tz or jiff), or reuse whatever the local cron code already uses. "No new dependency" isn't worth hand-parsing zoneinfo.

Paste to Claude Code:

(1) Does dispatcher.ts currently dispatch is_bot=1 rows? If yes, exclude is_bot=1 from the Worker dispatcher until cloud bot routines (BOTS-spec §7 cloud runner) ship, and hide/disable "publish to cloud" for bots in the UI with a "coming soon" note; add a test that a published bot is skipped by the dispatcher. (2) Replace the hand-rolled zoneinfo/TZif + fixed-offset logic with a maintained timezone crate (or reuse existing tz code), and make sure it works on Windows. Keep the Asia/Kolkata midnight test.

The checks that remain are the same as before, both yours: the 15-minute manual pass in the running app, and the Automation desktop-deploy gate on a fresh Cloudflare account. When the gate passes, tell me and I'll write the cloud bot routines (P3) prompt for Claude Code. The design for it is already in BOTS-spec §7.

__________

Claude Code's answer is right: bots don't run on the cloud yet. What's built is the cloud runner for automations, and bots have only local routines. Cloud bot routines were always the last step, and they're missing the bot prompt builder, bot tools, session append, bot approvals and cost caps. That's why the exclusion is correct. It stops a published bot running as a plain automation without those protections.

You're right on the Worker model, and the specs now say it: users deploy one Worker per profile, the full `businesskit-web` bundle. `src/automation/` is an internal module and dev-test bundle, not a second Worker.

**Start building cloud bot routines (P3) now.** I earlier said to wait for the Automation deploy gate, but only turning it on needs the gate. Claude Code can build and test the code on an ephemeral Worker, as it did for the automation runner. Keep it behind a flag that is off. Re-enable the Publish switch for bots only after the deploy gate and your manual UI pass both pass. BOTS-spec §8 says this now.

Paste to Claude Code:

```
Build BOTS-spec P3 (cloud bot routines) in the single businesskit-web Worker, behind CLOUD_BOT_ROUTINES_ENABLED=false (UI Publish switch stays disabled until I flip it).
1. Dispatcher/runner: include is_bot=1 only when is_published=1 AND trigger_type='cron'; keep bots out of /webhook, the Automation list, automation_* MCP, and Worker MCP tools. Claim with cron-<agent_id>-<slot_ts>; is_published is never changed by pause.
2. TS port of the bot prompt builder (role/system_prompt → brand_foundation → <bot_memory> → <recent_session_summaries>, same caps and untrusted labels). Add a shared fixture test proving Rust and TS output match.
3. Runner-internal bot tools (not MCP): bot_memory_update, session_summary_update, session_history_lookup (scoped), bot_context_get (fail-closed, handoff_targets), bot_activity_list.
4. Run flow: autonomous loop with the bot's allowed_tools/approval_mode; no-human so send-class actions queue awaiting_approval (bot_approval); append the bot-first message to the bot's newest session; task_type='bot_routine', is_read=0, tokens/cost; summary fallback; 5-failure auto-pause; $0.50 per-run ceiling; daily cap in the profile timezone via Intl; keyless-write sequential guard + duplicate rejection as in the Rust runner. Reject cli:* providers with NonRetryableError. Provider keys only from opt-in Worker secrets.
5. Milestone 2, after single-bot works: bot_send_message via child Workflow (automation.handoff) with MAX_FANOUT 5, 12 turns, cost cap, strictest-chain approval, untrusted wrapping, bot_delegation rows with parent_task_id, partial failure isolation, step results under 1 MiB.
6. Tests: mock-LLM run against real DDL/Turso, cross-runner claim, injection wrap, cap pause, approval queue, memory + session append readable from the Rust side, Free-plan CPU/subrequest check on an ephemeral Worker, then clean up.
```

**Still yours before users see it:** the 15-minute manual pass in the running app, and the Automation desktop-deploy gate on a fresh Cloudflare account. Both stay required. The flag is only there so the build doesn't wait on them.

The updated files are in this chat: BOTS-spec.md and AUTOMATION-spec.md.

__________

Live testing is paying off. The manual pass found real bugs (@all, the Gemini thought_signature 400, the empty @new thread) that unit tests missed. P3 is built behind the flag as asked. Four things I'd raise.

A failed delegate caused a duplicate post. @new created post_8e36…, then hit the 400 on its second turn and returned "failed". @test didn't know the post already existed, so it created post_97fb… itself. Preserving tool_calls_json in @new's session doesn't fix this. The coordinator needs the information. When a delegate fails after side effects, return status: "partial" with the tools it already ran and their result ids, and tell the coordinator not to redo those. Check whether that's in the payload @test receives.
Cloud delegation currently reaches bots marked local-only. A published coordinator can delegate to any active non-CLI bot, even one with is_published = 0. You said is_published = 0 means "if user only wants local". I'd make is_published = 1 mean "this bot may run in the cloud at all", for its routine and as a delegation target. Local runs can still reach everyone. It's your call, but it's the cleaner rule.
P3 hasn't had a live run. I asked for an ephemeral Cloudflare Worker with real Turso and one real LLM call, to measure CPU and subrequests, then cleanup. What ran was wrangler dev --local with mocks. 16 Turso subrequests on /trigger is not a real bot loop. Keep the flag off until a live run happens.
The brand_foundation fix is a warning. The cloud runner was querying columns that don't exist, and the earlier cloud tests didn't catch it. Other SQL in businesskit-web/src/automation/ may have the same problem. Add a schema-lint test that prepares every SQL string in the Worker against the real Rust DDL.

Smaller notes:

Fence rows: idempotency_fence rows now hide from notifications. Confirm every other agent_tasks query also ignores them: run history, the auto-pause failure count, analytics, and the spend-cap query. Also confirm a failed write releases its fence, so a corrected retry isn't blocked.
Enabling the flag: with the flag gone from deploy.rs, turning cloud bots on is now a code change plus redeploy. Put it on the launch checklist, and remove the flag entirely once verified.
blog_post_create aliases: it now accepts html, body_html, content and body. Keep one canonical name in tools.json, and mirror the aliases in the businesskit-agent TS tool for parity.

Paste to Claude Code:

(1) When a delegate (run_bot_delegation_call and cloud child workflow) errors after running tools, return to the coordinator status:"partial" with tools already executed + result ids, with an instruction not to redo them; add a test mirroring the blog_post_create duplicate. (2) Cloud delegation targets must have is_published=1 (and be non-CLI, in handoff_targets); local runs unchanged. Test it. (3) Add a schema-lint test that runs every SQL string in businesskit-web/src/automation/ against the real Rust DDL and fails on unknown tables/columns. (4) Confirm all agent_tasks readers ignore task_type='idempotency_fence' (run history, auto-pause count, analytics, spend cap, dispatcher), and that a failed idempotent write releases its fence. (5) Run P3 on an ephemeral Cloudflare Worker with a test Turso profile and one real LLM call: record CPU, subrequests, wall time for one single-bot routine and one 2-bot delegation; then delete the Worker, Workflows and test rows.

Your side: finish the manual pass after restarting the app (@test → @new again, plus the approval-card case with @new on Always Ask), and run the deploy gate on a fresh Cloudflare account.

_____

All five items are done and tested, and the ephemeral Worker was deleted afterwards. The partial-delegation fix is the important one. A delegate that fails after side effects now returns status: "partial" with the record ids it already created and an instruction not to redo them, in both Rust and the cloud runner. Cloud delegation now requires is_published = 1, a failed idempotent write releases its fence so a retry works, and the new schema-lint test checks every Worker SQL string against the real DDL.

The live check is only half done. It proved the deploy and the early workflow steps against real Turso (load, prepare context, a call out to OpenRouter, finalize-as-failed, 20 s total). But both OpenRouter keys are over their limit ($50.10 of $50.00), so there's still no measured CPU or subrequest count for a completed multi-turn bot run or a 2-bot delegation. Keep the flag off until that run happens.

To unblock it, create a dedicated test key in OpenRouter with a small credit limit, for example $5. Use it for ephemeral Worker runs and Claude Code tests, and keep it separate from the key your app uses. Then the next run can't hit the $50 wall again, and it can use a free-tier model for the timing check.

Before cloud bots go live, still open:

Your manual pass after restarting the app: @test → @new, the Always Ask approval card, and the routine, group and summary checks.
The Automation desktop-deploy gate on a fresh Cloudflare account.
The live multi-turn and 2-bot timing run, using the new test key.
Turning the feature on. With the flag removed from deploy.rs, that's a small code change plus a redeploy, so put it on the launch list. Delete the flag once verified.

Paste to Claude Code once the key is ready:

Re-run the ephemeral Cloudflare Worker benchmark with the new low-limit test key: (a) one single-bot routine to completion (multi-turn with tool calls), (b) one 2-bot delegation via child Workflow. Record per run: Worker CPU time, subrequest count, wall time, tokens, cost, and step count. Confirm the Free-plan limits hold (CPU per step, 50 subrequests per invocation). Then delete the Worker, Workflows and test rows, and report the numbers.

________

You're right: the Worker reads LLM keys only from the Turso connections table. I've fixed the specs that said otherwise and saved the rule to memory.

Cost: you don't need the $50. The live test on a Workers Free ephemeral Worker, using Gemini 3.5 flash lite, cost $0.0044 in total:

Single-bot routine: $0.00041.
Two-bot delegation: $0.004017.

A full manual pass of the Bots UI and routines would cost cents. Use the Gemini key from .dev.vars for local testing only. Never push it to a deployed Worker.

Specs: AUTOMATION-spec, BOTS-spec and MCP-SURFACES-spec are re-sent above. Each now says the Turso token and the signing secret are Worker secrets, and LLM keys are connections rows only, with no env fallback.

Still open in code, in priority order:

push_synced_ai_secrets_to_worker still exists in deploy.rs. It contradicts your rule. Remove it, and delete any LLM secrets already pushed to existing Workers.
Check that keys never leave the step that uses them. Workflow step results are persisted and readable through instance.status(). The key must be loaded inside the step.do that makes the LLM call and must not be returned. Check that bot-prepare-context doesn't return it.
Empty allowed_tools means "all tools". The helper bot with [] was sent all 23k tokens of tool definitions every turn. That was $0.0035 on flash-lite and would cost far more on a pricier model. An empty list should mean least privilege.
The parent polls the child Workflow every 2 s, one step per poll. That burns Free-plan steps (1,024 per instance) and Turso subrequests on long delegations. Use a child→parent sendEvent with a waitForEvent timeout instead, or back off and cap the wait, then return partial.

Paste-ready prompt for Claude Code:

Follow-ups after the connections-only LLM key change. Specs updated: LLM keys come only from the profile's Turso `connections` table, never Worker secrets, .env or .dev.vars, and there is no fallback.

1. deploy.rs: remove push_synced_ai_secrets_to_worker and any other path that pushes LLM keys as Worker secrets. On deploy, delete previously pushed LLM secrets (OPENROUTER_*, GEMINI_*, etc.) from existing Workers. Only the Turso token and the signing secret remain as secret_text. Add a test or grep guard so no LLM key name can be pushed as a secret.

2. Worker: verify the LLM key is loaded inside the same step.do that makes the LLM call and is never returned from a step, put in params, or put in instance metadata (all persisted and readable via instance.status()). Check bot-prepare-context and every step return value. Add a test that asserts no step output contains the key.

3. Empty allowed_tools: today a bot with allowed_tools = [] gets every Worker tool definition (about 23k input tokens per turn). Make empty mean least privilege. Recommended: when empty, scope to the bot's `domain` tools; bots created by bots (agent_bot_create) must have an explicit list that is a subset of the creator's. Keep Rust and Worker semantics identical, and add a parity test.

4. Cloud delegation: stop polling the child with step.sleep every 2 s. Preferred: child sends an event to the parent on completion, and the parent uses waitForEvent with a timeout (event type must match ^[a-zA-Z0-9_][a-zA-Z0-9-_]*$, no periods). Fallback: exponential backoff with a hard total cap. On timeout return status "partial" with the child instance id so the parent can report it. Keep the $2.50 cost cap and depth/fanout limits, and re-run the Free-plan live test.

Keep CLOUD_BOT_ROUTINES_ENABLED off. Report what changed, test results, and the live cost.

Your gates, unchanged:

The 15-minute manual pass in the app: @test → @new, the Always Ask approval card, routines, groups and summaries.
The Automation desktop-deploy gate on a fresh Cloudflare account.
Only then enable CLOUD_BOT_ROUTINES_ENABLED, which is now a code change plus a redeploy.

_______

Verdict: accept. All four follow-ups are done, and the live run on Workers Free confirms them. The flag stays off.

What the report shows

Secrets: The live Worker had only TURSO_AUTH_TOKEN, AUTOMATION_SIGNING_SECRET and the flag. No Gemini key appeared in any step output, event or instance.status().
Leak test: The new test records every step return, the Workflow create params, the sendEvent payloads and the final output. It includes a 401 that echoes the key back. That is the right test.
Delegation: The parent now waits on waitForEvent with 0 polling steps. The helper bot's input dropped from 23,103 to 1,355 tokens (94% less).
Cost: The whole live run cost $0.0022.
Tests: 20/20 in the agent repo, 23 bot tests and 5 deploy tests in Rust, and both web builds pass.

Check these before the manual pass (all small):

Legacy secret deletion must not use prefix matching. The refusal check in put_worker_secret can be broad. The deletion in cleanup_legacy_llm_worker_secrets must use only the exact names BusinessKit itself used to push. Otherwise a user's own GOOGLE_API_KEY for Maps or similar would be deleted on every deploy. Cleanup failures must also never fail the deploy. Confirm the "clears legacy automation_ai_sync rows" step deletes only those marker rows, never real provider connections.
Timeout partial is a different state from side-effect partial. After the 3-minute wait the child may still be running. If the parent model sees a plain partial, it may re-delegate and duplicate the work. Return something like status:"pending" with child_instance_id and "do not retry, still running".
A failed sendEvent must not break the child. The parent may have already timed out or ended. Write the child's Turso final status first, then sendEvent inside try/catch. Test the case where the child finishes before the parent reaches waitForEvent (events are buffered) and the case where the parent is already gone.
Empty allowed_tools now means domain tools only. For domain=all it means system tools only, plus the memory, summary and delegation tools.
Check that bot_context_get and session_history_lookup are always available to coordinator bots.
Check that nothing in the system domain can write or send. Approvals still apply.
In the app, @test and @new will have fewer tools than before. Show "No tools selected = domain tools only" in the bot editor so it doesn't look like a bug in your GUI pass.
Delegation depth. The report says MAX_BOT_DELEGATION_DEPTH = 2. The addendum said 3. Either is fine. Confirm it is what you want, and I'll align the spec to the code.

Paste-ready prompt for Claude Code:

Review follow-ups (no new features, flag stays off):

1. cleanup_legacy_llm_worker_secrets: delete only the exact names in LEGACY_LLM_WORKER_SECRET_NAMES (what BusinessKit itself pushed), never by prefix, so a user's own secrets like GOOGLE_API_KEY survive. Failures are non-fatal and logged. Confirm the automation_ai_sync cleanup deletes only those marker rows, never real provider connections. Add tests for both.

2. Delegation timeout: on waitForEvent timeout (and after the backoff fallback) return status "pending" with child_instance_id and a message "still running, do not retry or re-delegate". Keep "partial" only for failure-after-side-effects. Update the bot_send_message tool description so the model knows the difference.

3. Child completion: write the final Turso status first, then sendEvent to the parent inside try/catch (parent may have timed out or ended). A sendEvent failure must never fail the child. Tests: child finishes before the parent reaches waitForEvent; parent already gone.

4. Least-privilege tools: confirm bot_context_get and session_history_lookup are always available to bots (read-only, scoped as designed), and list every tool with domain "system" so we can confirm none writes or sends. In BotEditorSlideOver, show a hint when the Tools picker is empty: "No tools selected: this bot gets only its domain's tools."

5. Report the actual MAX_BOT_DELEGATION_DEPTH and what depth 2 means (is the user's bot depth 0?).

Run the tests, then stop.

Your gates are the same as before:

The 15-minute manual pass in the app: @test → @new, the Always Ask approval card, routines, groups and summaries.
The Automation desktop-deploy gate on a fresh Cloudflare account.
Only then flip CLOUD_BOT_ROUTINES_ENABLED.

______

Verdict: accept. Items 1–3 are fixed, with the tests I asked for, and the flag stays off. Two real problems came out of the audit.

Fix before the manual pass:

The system domain scope is too broad. Empty allowed_tools now gives a bot all system tools. On desktop that includes system_repair_db, system_deploy_site and profile_switch. A domain=all bot with no tools can therefore deploy your site, run DDL repairs or switch the active profile. profile_switch is the worst one, because it changes which profile's data the session touches. Making these approval-gated for always_ask bots isn't enough, because auto and ask bots still reach them.
The default scope should include only the read-only system tools: system_get_capabilities, system_get_db_status and system_get_deploy_status.
system_repair_db and system_deploy_site should be available only when you list them explicitly in allowed_tools, and should always be approval-gated.
profile_switch should never be available to bots.
Bots creating bots must never be able to grant any of these three.
The depth limit differs between desktop and cloud. Desktop allows 3 hops and the cloud Worker allows 2, so the same bot chain works in the app and fails in the cloud. Align both to 3, as the addendum says, and put the constant in the shared parity fixture. Nested 3-minute timeouts are fine, because an outer timeout just returns pending.

What's good:

Legacy cleanup matches exact names only. Tests cover user secrets surviving, a simulated HTTP 500 not failing the deploy, and only automation_ai_sync rows being deleted.
pending and partial are now separate, so the parent won't re-delegate while a child is still running.
The child writes Turso first and then calls sendEvent in try/catch. Both the early-finish and the parent-gone cases are tested.
bot_context_get and session_history_lookup are read-only and always available.
The editor hint for an empty tool list is in.

Paste-ready prompt for Claude Code:

Two fixes, then stop (flag stays off):

1. Least-privilege system tools. Empty allowed_tools must NOT grant all domain=system tools. Default scope includes only read-only system tools: system_get_capabilities, system_get_db_status, system_get_deploy_status (+ the universal memory/summary/history/delegation tools). system_repair_db and system_deploy_site are available only when explicitly listed in allowed_tools, and are always approval-gated (in ask, always_ask and auto modes). profile_switch is never available to bots. agent_bot_create / agent_bot_update can never grant any of these three. Apply the same rules in Rust (bots.rs) and Worker (bot-tools.ts), update bot-tool-scoping-parity.json, and add tests for: empty tools + domain=all, empty tools + domain=system, explicit grant, a bot-created bot trying to grant them. Update the editor hint if the wording changes.

2. Delegation depth parity: set MAX_BOT_DELEGATION_DEPTH = 3 in both bots.rs and bot-tools.ts, and put it in the shared parity fixture so a mismatch fails a test. Keep fanout 5, 12 turns per prompt and the $2.50 cap.

Run all tests and report.

Your gates, unchanged:

The 15-minute manual pass in the app.
The Automation desktop-deploy gate on a fresh Cloudflare account.
Then enable CLOUD_BOT_ROUTINES_ENABLED.

I'd run the manual pass after these two fixes. They change what @test and @new can do.

-------

Verdict: accept. This fixes the bug you hit: a new session in @test now starts a fresh "From @test" thread on @new.

Why it works now:

The lookup matches on the caller_session_id stored in the bot_delegation task. A new @test session has a new id, so nothing matches and @new gets a fresh thread.
Follow-ups in the same @test chat reuse the thread.
Routine runs each get their own thread, keyed by task id. Retries of the same routine task reuse that thread.
Opening a bot loads its newest direct session. Delegation threads and group threads are excluded but stay visible in the session picker and in session_history_lookup.
There are no new columns or tables. Desktop and cloud are mirrored. Rust bot tests pass (24/24), agent tests pass (21/21), and both web builds pass. The flag stays off.

Two small checks, neither blocking:

json_extract on agent_tasks.input. SQLite throws on malformed JSON, so one old bot_delegation row with a plain-text input would break the whole lookup. The query should filter task_type='bot_delegation' AND json_valid(input). Old "From @test" threads from before this change will simply stop being reused. That's fine, because they stay in the picker.
The direct-session filter uses title prefixes ("From @", "Delegated:"). A direct chat that happens to be titled that way would be hidden from "open bot". It's unlikely, so exclude by the known child_session_id set if that's cheap, and otherwise accept it.

Paste-ready prompt for Claude Code (optional, small):

Small hardening, then stop (flag stays off):

1. Delegation session lookups (Rust find_or_create_delegation_session and TS findOrCreateDelegationSession): filter task_type='bot_delegation' AND json_valid(input) before json_extract. Add a test with a legacy plain-text bot_delegation input row; the lookup must not error and must create a fresh thread.
2. Direct-session filter: prefer excluding sessions whose id appears as child_session_id in a bot_delegation task (plus group_id IS NOT NULL) over title-prefix matching. Keep the title prefix only as a fallback for legacy rows.
Run tests and report.

Manual GUI pass (about 15 minutes):

In @test, ask @new to draft a blog post. Check @new opens on its direct session and shows a "From @test" thread in the picker.
In the same @test chat, send a follow-up to @new. Check it lands in the same thread.
Click "New session" in @test and ask @new for something else. Check it creates a fresh "From @test" thread.
Try an Always Ask bot and check the approval card appears.
Run a routine and check its unread message and approval handling.
Run a group chat and @all.
Start a new session on a bot with 6 or more messages and check the summary appears.
Give a bot an empty Tools picker and check the editor hint shows. Ask it to deploy and check it can't.

Then do the Automation deploy gate on a fresh Cloudflare account, and only after that flip CLOUD_BOT_ROUTINES_ENABLED.

_____

Verdict: accept. All three of your issues are fixed. One of them is a reversal of my advice, and I was wrong on that point.

The session reversal. I recommended that opening a bot should skip delegation threads. You want clicking @new to open the newest session, including the "From @test" thread that @test just started. Claude Code removed the exclusion in both Rust and the Worker, and the left-rail dot and preview now point at that fresh session. The 0 ms optimistic switch in selectBot$ also prefers last_session_id over a stale cached session when last_session_at is newer. That was the cause of your "dot appears, then opening shows the old session" problem. Follow-ups in the same @test chat still continue the same thread, "New session" in @test still starts a new thread, and routines stay isolated per run.

Approval cards. Approving or rejecting from the Approvals page or the bell now replaces the Approve/Reject buttons with Approved and executed, Rejected, or Approval failed. This also works after an app restart, because the state is merged from the bot_approval_followup message metadata. The json_valid(input) guard is in as well, with a legacy-row test on both sides. Rust bot tests pass (24/24), agent tests pass (21/21), and the web builds and the desktop type-check pass. The flag stays off.

Two things to watch in your GUI pass. Neither needs a new prompt unless you see the symptom.

A new thread arriving while you're mid-chat.
Open @new on session A and let @test delegate, which creates thread B.
Check that your view stays on A and only the dot appears.
Check that what you type next goes to A. Sending should use the session id shown on screen, not look up the newest session at send time. If it re-resolves, your message could land in B.
Refresh loops. The new agent-notifications-updated listener calls refreshBots$(). Make sure refreshing never dispatches that event itself. If the bots list flickers or the CPU spikes while idle, that's the symptom.

If either shows up, paste it and I'll write the fix prompt.

What's left, in order:

Finish the GUI pass checklist from my last message. The delegation session and approval-card items are now verified by your own testing. Still to run are Always Ask, routines, groups, @all, summaries and the empty-tools hint.
Run the Automation deploy gate on a fresh Cloudflare account.
Flip CLOUD_BOT_ROUTINES_ENABLED, delete the flag after it's verified, and re-enable the Publish toggle in BotEditorSlideOver.tsx.

________

Verdict: cloud bots work on a real deployed Worker. The flag is gone, and is_published = 1 plus is_active = 1 is now the only gate.

What passed live (your Worker businesskit-alexhormozi, Gemini key read from the Turso connections table, test rows cleaned up):

Single-bot routine: completed with task_type: "bot_routine" and 4 turns, for $0.0013. It read inventory, updated bot memory and wrote the session summary.
Two-bot delegation: completed in 18 s through a child Workflow, with the bot_delegation row linked to its parent, for $0.0012.
Keys: none appeared in any step or Workflow output.
Single Worker: the full businesskit-web bundle ran the bots. The standalone automation bundle was not needed.
Dashboard variable: delete the leftover CLOUD_BOT_ROUTINES_ENABLED variable you set in the Cloudflare dashboard. The code no longer reads it.

Your release.zip question: you only need dist/ and server/ at the archive root. The extra release/ folder was the real problem. automation-worker/ isn't used by the deploy, and it's half the zip size, so drop it from package.release. deploy_automation_worker has no UI callers left, so delete it too.

Real issues this exposed:

The first v0.0.6 deploy did nothing, and the app showed no error. The zip had the wrong layout, and the Worker kept running the Dec 6 script until you redeployed. deploy.rs should check the zip layout and fail loudly, or accept one top-level folder and strip it. A deploy that silently does nothing is a bad failure for a user to hit.
Old deployed Workers will treat bots as automations. The Dec 6 Worker ran a bot as task_type: "automation" and failed with Unknown automation action 'bot_send_message'. Now that the Publish toggle is live, a user with an older Worker could publish a bot and watch it fail. The app must check that the deployed Worker reports a bot-routines capability, and refuse to publish until it does ("Redeploy your Worker first"). I added this to BOTS-spec as a required guard and re-sent it above.
Three paths are still unverified live:
A real cron slot picked up by the dispatcher. Both live runs used /trigger.
A cloud approval round trip for a bot.
No double run when the desktop app is open on a published bot.
The fresh-account deploy gate is still open. This was an upgrade of an existing Worker. Confirm that the legacy-secret cleanup ran on this deploy (the Worker should now have only TURSO_AUTH_TOKEN, ENCRYPTION_SECRET and AUTOMATION_SIGNING_SECRET), and that the cron trigger is registered. A first-time deploy on a clean Cloudflare account is still untested.

Paste-ready prompt for Claude Code:

Cloud bots are live (flag removed). Follow-ups, then stop:

1. deploy.rs: validate the release.zip layout before deploying (dist/ and server/entry.cloudflare-pages.js at the archive root). If there is exactly one top-level folder, strip it; otherwise return a clear error shown on the deploy page. A deploy must never silently leave the old script running. Add a test with the old release/ layout.
2. package.release: zip only dist and server. Delete deploy_automation_worker, its ipc/types wiring and the automation-worker fallback. Keep build.automation-worker as a dev-test script only.
3. Version-skew guard: add a bot-routines capability to the signed health/capabilities endpoint on the Worker. In the app, BotEditorSlideOver must refuse is_published = 1 unless the deployed Worker reports it, with the message "Redeploy your Worker to enable cloud bots". Handle an unreachable Worker with a clear message too. Tests on both sides.
4. Live-verify on businesskit-alexhormozi (clean up afterward, tell me what you will create first):
   a. a bot with schedule_cron every 5 minutes and is_published = 1: confirm the Worker dispatcher runs it once for a slot, with an agent_tasks row keyed cron-<agent_id>-<slot_ts>;
   b. with the desktop app running and the same bot published, confirm no second run for that slot;
   c. a cloud bot routine hitting a send-class action: confirm awaiting_approval, approve it in the app, and confirm it resumes and the task completes;
   d. list Worker secrets and confirm only TURSO_AUTH_TOKEN, ENCRYPTION_SECRET and AUTOMATION_SIGNING_SECRET remain.
Report results and live cost.

What's left for you:

The remaining GUI checks: Always Ask, routines, groups, @all, summaries and the empty-tools hint.
A first-time deploy on a clean Cloudflare account, once the deploy validation above is in.

______

Verdict: accept. Cloud bots are now verified end to end on your real Worker, and the version-skew guard is in. I re-sent BOTS-spec with these results.

**What `AUTOMATION_SIGNING_SECRET` is:** it's a per-profile random key. The desktop app uses it to sign its calls to your Worker (`/trigger`, `/approve`, `/automation/*`), so only your app can start runs or approve things. It is not an LLM key, so it's one of the three allowed Worker secrets. The other two are `TURSO_AUTH_TOKEN` and `ENCRYPTION_SECRET`.

**What passed live:**

- **Cron:** a real `*/5` Cloudflare cron slot was claimed once, with key `cron-<agent_id>-<slot_ts>`. `next_run_at` advanced correctly.
- **No double run:** with the desktop app open, there was still exactly one run for that slot.
- **Approval:** a cloud bot queued an `awaiting_approval` draft. You approved it in the app, it executed, and the follow-up message appeared in the chat as Approved.
- **Secrets and cleanup:** only the three allowed secrets remain, the flag is gone, and all test rows were deleted.
- **Guard and deploy fixes:** `GET /automation/capabilities` returns `bot_routines: true`, and the app refuses to publish a bot to an older Worker. `deploy.rs` now validates the zip layout and strips a single outer folder. `deploy_automation_worker` is deleted. Rust tests pass (25 bots, 7 deploy), agent tests pass (21), and the web package builds with `dist/` and `server/` only.

**Things to do or watch:**

1. **Cut a new release, v0.0.7.** The v0.0.6 zip on GitHub predates `/automation/capabilities`. Anyone who deploys from it will fail the app's capability check and get "Redeploy your Worker" in a loop. Upload the rebuilt `release.zip` (`dist/` and `server/` at the root) and ship the app build with it, so the app and the Worker versions match.
2. **A published bot with a dead Worker fails silently.** The desktop deliberately skips `is_published = 1` bots, so if the Worker is offline, mis-deployed or out of Cloudflare limits, the routine runs nowhere. Show a warning on a published cron bot when its slot is overdue by more than 10 minutes with no cloud claim, for example "Cloud run overdue, check your Worker". I'd call this the main remaining product risk.
3. **Signature replay window.** Check that the Worker rejects stale `X-BK-Timestamp` values (about 5 minutes) on `/trigger` and `/approve`.

**Paste-ready prompt for Claude Code (optional, small):**

```
Two small follow-ups, then stop:
1. Overdue cloud-run warning: for bots with is_published = 1 and a cron trigger, show a warning chip on the bot card and in the editor when next_run_at is more than 10 minutes in the past and no agent_tasks row exists for that slot ("Cloud run overdue. Check your Worker."). Do not run the bot locally as a fallback. Test the threshold logic.
2. Confirm the signed endpoints (/trigger, /approve, /automation/*) reject X-BK-Timestamp older or newer than 5 minutes, with a test. If they don't, add it.
```

**What's left for you, in order:**

1. Release v0.0.7 as above.
2. The remaining GUI checks: Always Ask, groups, `@all`, auto-summary and the empty-tools hint.
3. A first-time deploy on a clean Cloudflare account, using the v0.0.7 zip. This is the last unverified gate.

After that, bots and automation are ready for users. The next sensible work is either the MCP Worker surface (`MCP-SURFACES-spec`) or the type.com-style use-case templates. Say which you want first.

___

Verdict: accept. Both follow-ups are done and tested. Nothing else is open on the code side for bots and cloud routines.

Overdue warning. The rule is sound. A claimed slot advances next_run_at, as the live run showed. A dead or mis-deployed Worker leaves it stale with no matching cron-<agent_id>-<slot_ts> row, so the card, header and Routine tab warn "Cloud run overdue. Check your Worker." There is no local fallback, and the threshold test covers 600 s vs 601 s. Two limits to know about:

The warning is computed in the app, so you only see it when the app is open. It's a "check your Worker" hint, not an alert.
A run whose Worker crashed after the claim but before finishing won't flag as overdue. It will show up as a stuck or failed task instead.

Replay window. The Worker already rejects timestamps more than 5 minutes old or more than 60 s in the future. The new tests cover /trigger, /approve and /automation/capabilities. One thing to confirm in auth.ts, with no new prompt needed unless it's missing: the HMAC should cover the method, the path and a hash of the body, not just the timestamp. Otherwise a captured signature could be reused on a different request inside the 5-minute window.

Test status: Rust bots 26/26, Rust deploy 7/7, agent tests 21/21, and the web build and desktop type-check pass.

What's left, all on your side:

Cut v0.0.7 with the rebuilt release.zip (dist/ and server/ at the root) and ship the matching app build.
Finish the remaining GUI checks: Always Ask, groups, @all, auto-summary and the empty-tools hint.
Run a first-time deploy on a clean Cloudflare account from the v0.0.7 zip. Confirm the secrets, the cron trigger and the capabilities check pass.

Once those are done, bots and automation are ready for users. For the next build, I'd start with the MCP Worker surface (MCP-SURFACES-spec). That's what lets Claude or type.com run the business against the user's Worker. The use-case templates can follow. Say which you want.

____

Verdict: accept. The end-to-end pass is clean, and the signing fix closes a real gap. Bots and cloud routines are done on the build side.

Signing fix. The signature used to cover only the timestamp and body, so a signature on an empty-body GET could be replayed against another GET route within 5 minutes. It now covers the timestamp, method, path with query, and a hash of the body, on both the Rust and Worker sides. Live on your Worker, a valid call to /automation/capabilities returned 200. The same signature replayed on /automation/cron-next returned 401. I updated AUTOMATION-spec to document this and re-sent it.

End-to-end result:

Rust: 113/113 tests, including delegation session scoping, the overdue guard, the version-skew guard, HMAC signing, budgets and auto-pause.
Agent repo: 21/21 tests. They cover tools parity, the Worker /mcp exclusion of bot tools, and the SQL schema lint.
Builds: the desktop and businesskit-web builds pass. release.zip has dist/ and server/ at the root.
Live Cloudflare checks: signed 200s, cross-path replay 401, stale timestamp 401, and an unpublished bot returning 403.
Live Workflow runs: a single-bot routine in 11 s for $0.00096, and a 2-bot delegation in 18 s for $0.00123. Cleanup left 0 test rows.
Session log: 2026-12-22-cloud-bot-routines-delegation-and-hardening.md is created.

One consequence of the signing change. The app and the Worker must now be the same version. An older app against this Worker gets 401, and so does a new app against an older Worker. So:

Restart the desktop app before anything else today.
Ship v0.0.7 with the app build and the zip together.
Make sure a 401 from /automation/capabilities reads as "App and Worker versions don't match. Update the app and redeploy," not "unreachable" or "Redeploy your Worker". If the check can't tell them apart, tell me and I'll write the prompt.

Honest "done" status.

Area Status
Bot features, delegation, routines, approvals, sessions Done
Cloud routines on a real Worker (cron, approval, no double run) Done
Security (LLM keys from connections only, least-privilege tools, signed requests) Done
v0.0.7 release (app and zip together) You
Remaining GUI checks: Always Ask, groups, @all, auto-summary, empty-tools hint You
First-time deploy on a clean Cloudflare account You

The last row is the only unverified gate. Everything so far ran on your existing Worker.

After v0.0.7, the next build is the Worker MCP surface (MCP-SURFACES-spec), unless you'd rather do the use-case templates first. Tell me which.

# Bot Collaboration Plan — Required Changes (Addendum for Claude Code)

Applies to: "Bot-to-Bot Collaboration, Group Bots & Session Summaries Plan". The plan's structure stays. These changes close safety, cost and "is it actually done" gaps. Verify every "check in code" item.

Flow this must support: the user talks to ONE bot (any bot they named, e.g. "CEO"); it briefs the other bots, collects results, reports one answer. No hardcoded coordinator bot (plan constraint stays).

## A. Must fix before shipping (safety)

1. **Delegation never loosens authority.** Bot-originated messages carry no authority of their own; only the human's request does (Grok's handoffs work the same way: a bot acts for the person who asked).
   - Effective approval mode for a delegated turn = the strictest of every bot in the chain and the target (`always_ask` > `ask` > `auto`). A `auto` target reached through a bot-to-bot call still asks.
   - Turns started with no human present (routine ticks) never execute send-class actions; they queue `awaiting_approval`.
2. **Bot-created bots (`agent_bot_create` / `agent_bot_update`) are a privilege-escalation path.** Same rule as `automation_create`: the bot drafts, the human activates.
   - Created with `is_active = 0` until the user activates in the app.
   - Tool cannot set `approval_mode = 'auto'`; `allowed_tools` must be a subset of the creator's.
   - `agent_bot_update` cannot raise `approval_mode` laxness or widen `allowed_tools` on any bot. Tightening is fine.
3. **Inter-bot replies are untrusted data.** A reply from bot B back to bot A is a tool result: wrap and label it, never treat it as instructions. Reason: an Inbox bot reads a hostile email, its reply to the coordinator carries the injected text. Same for `<bot_memory>` and `<recent_session_summaries>`: label as data, since both persist model-written text into later prompts.
4. **Budgets, not just depth.** Depth 3 and 6 group turns don't bound "talk to all other bots".
   - `MAX_FANOUT` = 5 delegates per coordinator turn. `MAX_DELEGATED_TURNS` = 12 per user prompt (all depths). A per-prompt token/cost ceiling. Over a cap: tool returns a clear "budget reached" result, the coordinator reports what finished.
   - Provider errors (429, 5xx) on one delegate are that delegate's partial failure, retried once with backoff, never a failed whole task.
   - Show total tokens/cost under the final reply.
5. **Cross-bot reading, scoped.** A coordinator (the user's "CEO") may read other bots' `agents.memory` and `agent_chat_sessions.summary` through one read-only tool, `bot_context_get(bot, sessions_limit?)` (BOTS-spec §5b), allowed for any target in its `handoff_targets` (empty = any active bot). Memory is still never injected into another bot's prompt automatically. The returned text is wrapped as untrusted data. `session_history_lookup` (raw messages) keeps the narrow scope: own sessions, groups the bot belongs to, and delegation sessions it created (`metadata.delegated_from_agent_id = self`).
6. **Writes in parallel fan-out must be idempotent.** Two bots may touch the same record. Write tools use idempotency keys (`<root_task_id>-<bot_id>-<tool>-<n>`); check which existing write tools are not safe to repeat.

## B. "Task done" must be real

7. **Track each delegation as an `agent_tasks` row.** No new table. `task_type='bot_delegation'`, `agent_id` = target bot, `parent_task_id` = the caller's delegation row (root row: NULL, `source_id` = originating session id), `input` = brief, `output` = result summary, plus status, tokens, cost, error. `bot_approval` rows set `parent_task_id` to their delegation row. This gives the delegation tree, cost per branch, and bell/history for free.
8. **Final answer contract.** The coordinator's reply lists each delegate as `done`, `failed` or `waiting approval` (with task ids). Delegates reply with: short result, ids/links of records created or changed, pending approvals, open questions.
9. **Close the loop after approvals.** When the user approves later, post a follow-up message into the session where the request started ("Approved: PO email sent to vendor") with sender attribution. Check in code what `resolve_agent_approval` does for `bot_approval` today and where its result goes.
10. **Show the work in the 1:1 thread too**, not only in groups: a collapsed card per delegate (avatar, brief, status, tokens, link to the target's session) and a live line ("Asking Scout…"). Approval cards raised inside a delegation appear inline in the thread the user is in, attributed to the bot.

## C. Continuity

11. **Auto-summarize on "New session".** When the user starts a fresh session and the previous one has ≥ 6 messages and an empty `summary`, run one cheap summarizer call and save it (≤ 4,000 chars). Don't rely on the model remembering to call `session_summary_update`. Keep the tool and the routine auto-summary as additions.

## D. Parity and surfaces (decide, don't "check")

12. `bot_send_message` runs in the app (Rust) and in the cloud runner (child Workflow via `automation.handoff`, same budgets). It is not exposed on the repo MCP or Worker MCP: neither has the bot runner, and an external agent shouldn't spend the user's provider keys through it. Exempt from MCP surfaces in `test_registry_parity_with_agent_tools_json`, like `bot_memory_update`.
13. No bot, group or session tool is exposed on the Worker MCP. Repo MCP may mirror only the read-only ones: `bot_activity_list`, `session_history_lookup`, `bot_context_get`, `agent_bot_group_list`. The cloud runner imports bot tools internally for bot routines; that is not MCP exposure.

## E. Schema trims (your own "no speculative tables" rule)

14. `bot_group_members` → a `member_ids` JSON array on `bot_groups` (same pattern as `handoff_targets`; groups are small). One new table instead of two.
15. Drop `bot_groups.is_active`; keep `is_archived`. Cap members at 6. `routing_mode`: ship `mentions_or_lead` and `mentions_only`; `round_robin` waits for a user ask.

## F. Add to the test plan

- Delegation to an `auto` bot still produces `awaiting_approval`.
- Bot-created bot comes out inactive, no `auto`, tools ⊆ creator's; `agent_bot_update` cannot widen.
- Fan-out cap and total-turn cap stop a "message everyone" prompt; one delegate's 429 doesn't fail the task.
- Injected text in a delegate's reply is not obeyed by the coordinator.
- `session_history_lookup` refuses another bot's private session.
- New session with a long previous thread writes a summary.
- Approval resolved later posts the follow-up message.
- Delegation tree: `parent_task_id` chain and costs add up to the prompt total.
- A local routine and a cloud routine for the same slot produce exactly one run (shared `idempotency_key` claim).
- `bot_context_get` returns another bot's memory + summaries, wrapped as untrusted, and refuses a target outside `handoff_targets`.

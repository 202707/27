---
title: "Bot Delegation"
subtitle: "Delegate work across bots with safety caps and session summaries"
seo_title: "Bots: Bot-to-Bot Delegation, Safety Caps, and Session Summaries"
slug: bot-delegation-and-sessions
description: "Delegate subtasks between bots via bot_send_message, keep threads cleanly scoped with From @caller sessions, enforce depth and spend caps, and use auto-summaries."
app: bots
collection: "Groups & Collaboration"
type: concept
order: 6
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/agents/bots.rs
  - businesskit-web/src/automation/bot-tools.ts
  - businesskit-web/src/automation/bot-runner.ts
related:
  - bot-collaboration/bot-groups-and-mentions
  - ag-bots/bot-memory-and-approvals
  - ag-bots/bot-routines-and-tools
faq:
  - q: "Which session does a delegated task appear in inside the target bot?"
    a: "Delegated messages create or reuse a From @caller thread scoped to your active caller chat session (or parent routine task). Starting a New Session on the caller bot starts a fresh From @caller thread on the callee."
  - q: "Can a cloud-published bot routine delegate to a local-only bot?"
    a: "No. Inside Cloud Bot Routines, child-Workflow delegation requires the target bot to also be published (is_published = 1) and active."
  - q: "How do session summaries work when switching sessions?"
    a: "Clicking New Session auto-summarizes transcripts with 6 or more messages into session history so bots can recall past work via session_history_lookup, and you can edit summaries anytime in the Memory tab."
---

Bots can ask other bots to perform specialized subtasks via `bot_send_message`—both interactively in the desktop app and inside published Cloud Bot Routines via child Workflows.

## Safeguards and Authority Boundaries

| Guardrail | Limit / Rule |
| --- | --- |
| **Recursion Depth & Loops** | Max depth `3`, cycle detection blocks repeating `bot_id` chains |
| **Fan-Out & Turn Budget** | Max `5` child delegations per parent; max `12` delegated turns per prompt |
| **Cost Ceilings** | `$2.50` cap per interactive prompt; `$0.50` default ceiling per routine run |
| **Non-Loosening Authority** | Delegated turns always run under at least `ask` (never auto-send, even if the child bot uses `auto`) |
| **Cloud Target Rule** | Cloud routines only delegate to other published (`is_published = 1`), active bots |

Delegated outputs are fenced with `<untrusted_external_data>` before returning to the caller so malicious external text inside an email or record cannot hijack downstream prompts.

## Session Scoping and Auto-Summaries

- **Scoped `"From @caller"` Threads**: Follow-ups in the caller chat reuse the same `"From @caller"` thread on the target bot; clicking **New Session** in the caller starts a fresh `"From @caller"` thread on the callee. Opening the target bot loads its newest session right away.
- **Session Summaries**: Starting a **New Session** on threads with `6+` messages automatically generates a summary (`agent_chat_sessions.summary`) visible and editable under **Memory** > **Sessions & Summaries**. Bots can inspect summaries across threads with `session_history_lookup`.

## Next

- [Bot Groups](/docs/bot-collaboration/bot-groups-and-mentions): Collaborate with multiple bots in one room.
- [Bot Routines](/docs/ag-bots/bot-routines-and-tools): Schedule local and cloud runs with spend limits.

## Content / CMS HTML Export

```html
<p>Bots can ask other bots to perform specialized subtasks via <code>bot_send_message</code>—both interactively in the desktop app and inside published Cloud Bot Routines via child Workflows.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Strictest Authority Wins:</strong> Delegated turns and unattended routines never inherit permissive <code>auto</code> sending rights. Send-class tools, deletes, and live publishes still wait for human approval and post follow-ups back to the originating thread.</p>
  </div>
</div>

<h2>Built-In Delegation Guardrails</h2>
<table>
  <thead>
    <tr>
      <th>Safeguard</th>
      <th>Rule / Default Limit</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Recursion &amp; Cycles</strong></td>
      <td>Max depth <code>3</code>; cyclic bot chains are blocked automatically</td>
    </tr>
    <tr>
      <td><strong>Fan-Out &amp; Turns</strong></td>
      <td>Max <code>5</code> delegated calls per parent turn; max <code>12</code> delegated turns per prompt</td>
    </tr>
    <tr>
      <td><strong>Cost Ceilings</strong></td>
      <td><code>$2.50</code> per interactive prompt; <code>$0.50</code> default per scheduled routine run</td>
    </tr>
    <tr>
      <td><strong>Cloud Delegation</strong></td>
      <td>Uses Cloudflare <code>sendEvent</code> / <code>waitForEvent</code>; requires active, published target bots</td>
    </tr>
  </tbody>
</table>

<h2>Session Scoping &amp; Auto-Summaries</h2>
<ul>
  <li><strong><code>From @caller</code> Thread Scoping:</strong> Follow-up prompts reuse the matching child thread for that caller session, while clicking <strong>New Session</strong> on the caller opens a fresh thread on the callee.</li>
  <li><strong>Session Summaries:</strong> Conversations with <code>6+</code> messages auto-summarize when you start a <strong>New Session</strong>, editable anytime under <strong>Memory &gt; Sessions &amp; Summaries</strong> and searchable via <code>session_history_lookup</code>.</li>
</ul>

<p>Next, set up team chats in <a href="/docs/bot-collaboration/bot-groups-and-mentions">Bot Groups</a> or configure scheduled runs in <a href="/docs/ag-bots/bot-routines-and-tools">Bot Routines</a>.</p>
```
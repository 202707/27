---
title: "Bot Memory"
subtitle: "Edit bot memory, session summaries, and approvals"
seo_title: "Bots: Manage Bot Memory, Summaries, and Inline Approvals"
slug: bot-memory-and-approvals
description: "Inspect and edit a bot's 4,000-character markdown memory, clear it with Forget Everything, view session summaries, and resolve inline or queue approvals."
app: bots
collection: "Get Started & Config"
type: how-to
order: 3
created: 2026-12-07
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/agents/bots/index.tsx
  - src/components/agents/BotEditorSlideOver.tsx
  - src-tauri/src/commands/agents/bots.rs
related:
  - ag-bots/what-are-bots
  - ag-bots/create-configure-bots
  - ag-bots/bot-routines-and-tools
  - bot-collaboration/bot-delegation-and-sessions
faq:
  - q: "What should a bot store in its memory?"
    a: "Bots store stable preferences, recurring workflow rules, and formatting preferences in markdown up to 4,000 characters. Secrets and live stock numbers are excluded so the bot queries live tools instead."
  - q: "Does a published Cloud Bot routine read my bot memory and past session summaries?"
    a: "Yes. When you publish a bot's scheduled routine to your Cloudflare Worker, both its private memory and recent session summaries are loaded from your profile database during execution."
  - q: "Can I approve a bot task from the Approvals tab instead of inside the chat?"
    a: "Yes. Resolving an action card in chat, in the Approvals dashboard tab, or from the Notification Bell updates the task status across every surface and posts a follow-up update in the originating chat thread."
---

Every bot maintains up to `4,000` characters of private markdown memory, auto-generates session summaries for cross-session lookup, and queues gated actions into inline **Approval needed** cards. Configure approval defaults in [Create Custom Bots](/docs/ag-bots/create-configure-bots).

## View, Edit, or Clear Bot Memory

1. In `/dashboard/agents/bots/`, when a bot saves a new preference during chat or a routine, an inline **Updated memory** marker appears in the thread.
2. Click the bot's avatar or name in the top chat header and open the **Memory** tab inside the **Bot Editor**.
3. Edit the markdown notes directly (watching the `4,000`-character limit) and click **Save Bot**, or click **Forget Everything** to clear saved memory immediately.

Inside the same **Memory** tab, **Sessions & Summaries** lists recent chat threads for that bot so you can review or edit any stored summary.

## Approve or Reject Gated Actions

1. Whenever a bot proposes an approval-gated tool (such as sending emails, releasing held inbox messages, deleting content or collections, publishing content updates, or publishing live website pages), an inline **Approval needed** card appears in the thread with the tool name and JSON arguments.
2. Even in **Auto** mode, destructive deletes (`content_delete`, `collection_delete`), publishing `content_update` calls, and live `page_publish` updates pause for human approval, and no agent tool can pass a self-approval flag.
3. Click **Approve** or **Reject** directly in the chat card, in `/dashboard/agents/notifications/` (**Approvals**), or in the **Notification Bell**. All surfaces stay synced, and approved actions execute immediately and post a follow-up message in the original thread.

> **Note:** Unread pending approvals and completed bot routines place a blue indicator dot below the timestamp on the bot row in the left rail until you open or mark them read.

## Next

- [Bot Routines](/docs/ag-bots/bot-routines-and-tools): Schedule local and cloud runs with spend limits.
- [Bot Delegation](/docs/bot-collaboration/bot-delegation-and-sessions): Learn how delegation preserves the strictest approval mode across bots.

## Content / CMS HTML Export

```html
<p>Every bot maintains up to <code>4,000</code> characters of private markdown memory, auto-generates session summaries for cross-session lookup, and queues gated actions into inline <strong>Approval needed</strong> cards. Configure approval defaults in <a href="/docs/ag-bots/create-configure-bots">Create Custom Bots</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Isolated &amp; Cloud-Consistent Memory:</strong> Each bot's <code>4,000</code>-character memory stays separate from other bots inside your profile Turso database. Both local turns and published Cloud Bot Routines load the bot's memory and recent session summaries at runtime.</p>
  </div>
</div>

<h2>Manage Bot Memory and Summaries</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Memory Tab</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the selected bot's avatar, name, or handle in the top chat header and switch to the <strong>Memory</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Edit Memory or Inspect Summaries</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Edit the markdown memory directly and click <strong>Save Bot</strong>, click <strong>Forget Everything</strong> to clear it, or review and update stored threads under <strong>Sessions &amp; Summaries</strong>.</p>
    </div>
  </div>
</div>

<h2>Human-Only Approval Gates</h2>
<p>When a bot proposes outbound mail, <code>content_delete</code>, <code>collection_delete</code>, publishing <code>content_update</code>, or live <code>page_publish</code> actions, an inline card shows the tool and payload. Clicking <strong>Approve</strong> or <strong>Reject</strong> in chat, on the <strong>Approvals</strong> page, or in the Notification Bell syncs every card and posts the result back into the originating thread. No agent tool can self-approve.</p>
<p>Next, schedule routines in <a href="/docs/ag-bots/bot-routines-and-tools">Bot Routines</a> or review multi-bot chains in <a href="/docs/bot-collaboration/bot-delegation-and-sessions">Bot Delegation</a>.</p>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What should a bot store in its memory?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Bots store stable preferences, recurring workflow rules, and formatting preferences in markdown up to 4,000 characters. Secrets and live stock numbers are excluded so the bot queries live tools instead.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does a published Cloud Bot routine read my bot memory and past session summaries?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When you publish a bot's scheduled routine to your Cloudflare Worker, both its private memory and recent session summaries are loaded from your profile database during execution.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I approve a bot task from the Approvals tab instead of inside the chat?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Resolving an action card in chat, in the Approvals dashboard tab, or from the Notification Bell updates the task status across every surface and posts a follow-up update in the originating chat thread.</p>
    </div>
  </div>
</div>
```
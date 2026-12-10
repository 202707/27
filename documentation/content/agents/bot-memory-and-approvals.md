---
title: "Bot Memory"
subtitle: "Edit bot memory and approve inline actions"
seo_title: "Agents: Manage Bot Memory and Inline Action Approvals"
slug: bot-memory-and-approvals
description: "View and edit a bot's 4,000-character markdown memory, clear it with Forget Everything, and approve or reject inline action cards in BusinessKit Bots."
app: agents
collection: "Bots"
type: how-to
order: 41
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/agents/bots/index.tsx
  - src/components/agents/BotEditorSlideOver.tsx
  - src-tauri/src/commands/agents/bots.rs
related:
  - agents/what-are-bots
  - agents/create-configure-bots
  - agents/bot-routines-and-tools
  - agents/keep-agents-away-from-account-credentials
faq:
  - q: "What should a bot store in its memory?"
    a: "Bots store stable preferences, recurring workflow rules, and context in markdown up to 4,000 characters. Secrets and live stock numbers are excluded so the bot checks live tools instead."
  - q: "Can I reset a bot's memory completely?"
    a: "Yes. Open the Bot Editor, switch to the Memory tab, and click Forget Everything to wipe the saved memory."
---

Every bot keeps its own private markdown memory (up to `4,000` characters) and surfaces inline approval cards whenever a write or send action requires confirmation. You configure which actions require approval in [Create Custom Bots](/docs/agents/create-configure-bots).

## View, Edit, or Clear Bot Memory

1. In `/dashboard/agents/bots/`, when a bot updates its memory during chat, an inline **Updated memory** marker appears in the conversation stream.
2. To inspect or edit what the bot remembers, click the bot's avatar or gear icon and open the **Memory** tab.
3. Review the character counter (`4,000` max), edit the markdown notes directly, and click **Save Bot**, or click **Forget Everything** to wipe saved memory right away.

## Approve or Reject Inline Action Cards

1. When a bot with `ask` or `always_ask` approval mode calls a gated tool (such as sending an invoice, proposing an email send, or publishing a page), an inline **Approval needed** card appears in the chat thread showing the tool name and JSON arguments.
2. Click **Approve** to execute the task, or **Reject** to cancel it.
3. Unresolved pending approvals show an indicator dot next to the bot in the left roster rail so you can spot waiting actions across bots.

> **Note:** Private bot memory stays inside your app and profile database; it is not shared between bots or sent to Cloud Workers, and bots remain isolated from central credentials as described in [Keep Agents Away from Account Credentials](/docs/agents/keep-agents-away-from-account-credentials).

## Next

- [Bot Routines](/docs/agents/bot-routines-and-tools): Customize allowed tools and scheduled runs.
- [What Are Bots](/docs/agents/what-are-bots): Review starter bots and workspace layout.

## Content / CMS HTML Export

```html
<p>Every bot keeps its own private markdown memory (up to <code>4,000</code> characters) and surfaces inline approval cards whenever a write or send action requires confirmation. You configure which actions require approval in <a href="/docs/agents/create-configure-bots">Create Custom Bots</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Isolated Memory:</strong> Bot memory is limited to <code>4,000</code> characters per bot, stays strictly inside your active profile database, and is not shared across bots or pushed to Cloud Workers. Credential boundaries are covered in <a href="/docs/agents/keep-agents-away-from-account-credentials">Keep Agents Away from Account Credentials</a>.</p>
  </div>
</div>

<h2>Manage Bot Memory</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Memory Tab</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the settings gear button for the selected bot and switch to <strong>Memory</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Edit or Forget Everything</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Modify the markdown notes directly and click <strong>Save Bot</strong>, or click <strong>Forget Everything</strong> to wipe all saved memory.</p>
    </div>
  </div>
</div>

<h2>Resolve Inline Approvals</h2>
<p>When a bot proposes a send-class or gated write tool under <code>ask</code> or <code>always_ask</code> mode, an inline card displays the tool name and JSON payload with <strong>Approve</strong> and <strong>Reject</strong> actions. Next, configure tool scopes and schedules in <a href="/docs/agents/bot-routines-and-tools">Bot Routines</a> or review starter roles in <a href="/docs/agents/what-are-bots">What Are Bots</a>.</p>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What should a bot store in its memory?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Bots store stable preferences, recurring workflow rules, and context in markdown up to 4,000 characters. Secrets and live stock numbers are excluded so the bot checks live tools instead.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I reset a bot's memory completely?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Open the Bot Editor, switch to the Memory tab, and click Forget Everything to wipe the saved memory.</p>
    </div>
  </div>
</div>
```

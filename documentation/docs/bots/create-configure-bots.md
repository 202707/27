---
title: "Create Custom Bots"
subtitle: "Set identity, domain scope, approvals, and spend caps"
seo_title: "Bots: Create and Configure Custom BusinessKit Bots"
slug: create-configure-bots
description: "Create or edit custom bots in BusinessKit with an avatar, @handle, domain tool scope, handoff targets, approval mode, spend limits, and system instructions."
app: bots
collection: "Get Started & Config"
type: how-to
order: 2
created: 2026-12-07
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/agents/bots/index.tsx
  - src/components/agents/BotEditorSlideOver.tsx
related:
  - ag-bots/what-are-bots
  - ag-bots/bot-memory-and-approvals
  - ag-bots/bot-routines-and-tools
  - bot-collaboration/bot-delegation-and-sessions
faq:
  - q: "How do I open the Bot Editor for an existing bot?"
    a: "Select the bot in the left rail and click its avatar, name, or handle in the top chat header bar to open the Bot Editor slideover."
  - q: "What happens when I leave all checkboxes empty in the Tools tab?"
    a: "Leaving allowed tools empty restricts the bot to tools matching its configured domain (plus read-only system status checks), keeping tool prompts lean and least-privilege."
  - q: "What happens when I archive a bot?"
    a: "Clicking Archive in the Bot Editor removes the bot from your active roster. You can also toggle Active in Bots Roster off to pause the bot while preserving its settings and history."
---

You can create a custom bot or adjust any starter bot from [What Are Bots](/docs/ag-bots/what-are-bots) using the **Bot Editor** slideover.

## Profile and Role Fields

Each bot stores identity, tool scope, handoff targets, and safety preferences under **Profile & Role**:

| Field | Options & Format | Purpose |
| --- | --- | --- |
| **Avatar Image** | Media Library picker or `https://` URL | Displays a custom icon; generates an SVG avatar when blank |
| **Name & Handle** | Display name + `@slug` | Identifies the bot in the roster, groups, and `@mention` routing |
| **Domain** | `All Domains`, `Inbox`, `CRM`, `Shop & Inventory`, `Content`, `Pages`, `Social`, `Domains`, `Forms` | Filters bots and scopes default tools when `allowed_tools` is empty |
| **App Tag** | `None`, `Shop`, `CRM`, `Inbox`, `Social`, `Blog`, `Docs`, `Guides`, `Forms`, or custom hub | Links the bot to a CMS hub filter |
| **Approval Mode** | `ask`, `always_ask`, or `auto` | Controls whether writes pause for confirmation (delete/publish gates still require approval) |
| **Allowed Handoff Targets** | All bots, none, or selected `@bots` | Controls which bots this bot may delegate to via `bot_send_message` |

## Create or Edit a Bot

1. Open `/dashboard/agents/bots/` and click `+` (**New Bot**) in the left rail, or select an existing bot and click its **avatar / `@handle` identity in the top chat header**.
2. Click **Select Image** to choose an avatar from [Media Library](/docs/cms-media/upload-manage-media), paste an `https://` URL, or leave blank.
3. Enter a **Name**, confirm the `@slug` handle, and add a **One-line Role** and **Short Description**.
4. Pick a **Domain**, optional **App Tag**, **Approval Mode** (`Ask before sending / publishing (Recommended)`, `Always ask on every write`, or `Auto-run all permitted tools`), **Provider**, and **Model**.
5. Write **Instructions (System Prompt)** describing the bot's priorities, and optionally adjust **Tools**, **Routine** schedules/spend limits, or **Memory**.
6. Confirm **Active in Bots Roster** is turned on, then click **Create Bot** or **Save Bot**.

> **Tip:** Open **Allowed Tools** in the **Tools** tab if you want to pin an exact list of permitted tools. When no tools are checked, BusinessKit automatically scopes the bot to tools matching its selected **Domain**.

## Next

- [Bot Memory](/docs/ag-bots/bot-memory-and-approvals): Manage 4,000-character memory, session summaries, and inline approvals.
- [Bot Routines](/docs/ag-bots/bot-routines-and-tools): Schedule local or 24/7 cloud routines with spend limits.
- [Bot Delegation](/docs/bot-collaboration/bot-delegation-and-sessions): Configure `handoff_targets` and track delegated threads.

## Content / CMS HTML Export

```html
<p>You can create a custom bot or adjust any starter bot from <a href="/docs/ag-bots/what-are-bots">What Are Bots</a> using the <strong>Bot Editor</strong> slideover.</p>

<h2>Configure Profile &amp; Role</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Bot Editor</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+</strong> in the left roster rail to create a new bot, or select an existing bot and click its avatar, name, or <code>@slug</code> in the top chat header.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Set Handle, Avatar, and Domain</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Select Image</strong> to pick from <a href="/docs/cms-media/upload-manage-media">Media Library</a> or paste an <code>https://</code> URL, enter a <strong>Name</strong> and <code>@slug</code>, and choose a <strong>Domain</strong> (including <code>Forms</code>) and optional <strong>App Tag</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Pick Approval Mode, Model, and Instructions</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose an <strong>Approval Mode</strong>, select the AI <strong>Provider</strong> and <strong>Model</strong>, write <strong>Instructions (System Prompt)</strong>, confirm <strong>Active in Bots Roster</strong> is on, and click <strong>Create Bot</strong> or <strong>Save Bot</strong>.</p>
    </div>
  </div>
</div>

<h2>Approval Modes</h2>
<table>
  <thead>
    <tr>
      <th>Option</th>
      <th>Behavior</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Ask before sending / publishing</strong></td>
      <td>Recommended default; queues outbound emails, publishing, deletes, and gated writes into inline approval cards</td>
    </tr>
    <tr>
      <td><strong>Always ask on every write</strong></td>
      <td>Requires confirmation before any write tool executes</td>
    </tr>
    <tr>
      <td><strong>Auto-run all permitted tools</strong></td>
      <td>Executes allowed tools directly, while destructive deletes and live publishing updates still require human approval</td>
    </tr>
  </tbody>
</table>

<h2>Next Steps</h2>
<p>Manage saved context and approvals in <a href="/docs/ag-bots/bot-memory-and-approvals">Bot Memory</a>, schedule routines in <a href="/docs/ag-bots/bot-routines-and-tools">Bot Routines</a>, or configure bot-to-bot handoffs in <a href="/docs/bot-collaboration/bot-delegation-and-sessions">Bot Delegation</a>.</p>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do I open the Bot Editor for an existing bot?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Select the bot in the left rail and click its avatar, name, or handle in the top chat header bar to open the Bot Editor slideover.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when I leave all checkboxes empty in the Tools tab?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Leaving allowed tools empty restricts the bot to tools matching its configured domain (plus read-only system status checks), keeping tool prompts lean and least-privilege.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when I archive a bot?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Clicking Archive in the Bot Editor removes the bot from your active roster. You can also toggle Active in Bots Roster off to pause the bot while preserving its settings and history.</p>
    </div>
  </div>
</div>
```
---
title: "Create Custom Bots"
subtitle: "Set identity, avatar, domain, model, and role"
seo_title: "Agents: Create and Configure Custom BusinessKit Bots"
slug: create-configure-bots
description: "Create or edit custom bots in BusinessKit Agents with an avatar, @handle, domain filter, approval mode, AI provider and model, and custom instructions."
app: agents
collection: "Bots"
type: how-to
order: 40
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/agents/bots/index.tsx
  - src/components/agents/BotEditorSlideOver.tsx
related:
  - agents/what-are-bots
  - agents/bot-memory-and-approvals
  - agents/bot-routines-and-tools
  - content/upload-manage-media
faq:
  - q: "Can I use a custom image for a bot avatar?"
    a: "Yes. Click Select Image in the Bot Editor to pick an image from your Media Library or paste an HTTPS image URL, or leave it blank for an auto-generated SVG avatar."
  - q: "What happens when I archive a bot?"
    a: "Clicking Archive in the Bot Editor removes the bot from your active roster. You can also toggle Active in Bots Roster off to pause it while keeping its configuration."
---

You can create a custom bot or adjust any starter bot from [What Are Bots](/docs/agents/what-are-bots) using the **Bot Editor** slideover.

## Profile and Role Fields

Each bot stores identity, routing, and safety preferences under **Profile & Role**:

| Field | Options & Format | Purpose |
| --- | --- | --- |
| **Avatar Image** | Media Library picker or `https://` URL | Displays a custom icon; leaves an SVG avatar when blank |
| **Name & Handle** | Display name + `@slug` | Identifies the bot in the left roster rail |
| **Domain** | `All Domains`, `Inbox`, `CRM`, `Shop & Inventory`, `Content`, `Pages`, `Social`, `Domains` | Filters bots and scopes default tools |
| **App Tag** | `None`, `Shop`, `CRM`, `Inbox`, `Social`, `Blog`, `Docs`, `Guides`, or custom hub | Links the bot to a CMS hub filter |
| **Approval Mode** | `ask`, `always_ask`, or `auto` | Controls whether writes pause for confirmation |

## Create or Edit a Bot

1. Open `/dashboard/agents/bots/` and click `+` (**New Bot**) in the left rail (or click an existing bot's avatar or gear icon to edit it).
2. Click **Select Image** to choose an avatar uploaded via [Upload and Manage Media](/docs/content/upload-manage-media), paste an `https://` URL, or leave the field blank.
3. Enter a **Name**, confirm the auto-generated **Handle (`@slug`)**, and add a **One-line Role** and **Short Description**.
4. Pick a **Domain**, optional **App Tag**, **Approval Mode** (`Ask before sending / publishing (Recommended)`, `Always ask on every write`, or `Auto-run all permitted tools`), **Provider**, and **Model**.
5. Write the bot's **Instructions (System Prompt)** describing its priorities and checks.
6. Confirm **Active in Bots Roster** is switched on, then click **Create Bot** or **Save Bot**.

## Next

- [Bot Memory](/docs/agents/bot-memory-and-approvals): Inspect and clear bot memory, and approve inline tasks.
- [Bot Routines](/docs/agents/bot-routines-and-tools): Restrict tool access and set cron routines.
- [What Agent Tools Can Do](/docs/agents/what-agent-tools-can-do): Review available profile tools.

## Content / CMS HTML Export

```html
<p>You can create a custom bot or adjust any starter bot from <a href="/docs/agents/what-are-bots">What Are Bots</a> using the <strong>Bot Editor</strong> slideover.</p>

<h2>Configure Profile &amp; Role</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Bot Editor</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+</strong> in the left roster rail to create a new bot, or click a bot's avatar or gear button to edit an existing teammate.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Set Handle, Avatar, and Domain</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Select Image</strong> to pick from <a href="/docs/content/upload-manage-media">Media Library</a> or paste an <code>https://</code> URL, enter a <strong>Name</strong> and <code>@slug</code>, and assign a <strong>Domain</strong> and optional <strong>App Tag</strong>.</p>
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
      <td>Recommended default; pauses send-class actions into inline approval cards</td>
    </tr>
    <tr>
      <td><strong>Always ask on every write</strong></td>
      <td>Requires confirmation before any write tool executes</td>
    </tr>
    <tr>
      <td><strong>Auto-run all permitted tools</strong></td>
      <td>Executes allowed tools directly without pausing for approval</td>
    </tr>
  </tbody>
</table>

<h2>Next Steps</h2>
<p>Continue to <a href="/docs/agents/bot-memory-and-approvals">Bot Memory</a> to manage saved memory and inline approvals, or set up tool permissions and schedules in <a href="/docs/agents/bot-routines-and-tools">Bot Routines</a>.</p>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use a custom image for a bot avatar?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Click Select Image in the Bot Editor to pick an image from your Media Library or paste an HTTPS image URL, or leave it blank for an auto-generated SVG avatar.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when I archive a bot?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Clicking Archive in the Bot Editor removes the bot from your active roster. You can also toggle Active in Bots Roster off to pause it while keeping its configuration.</p>
    </div>
  </div>
</div>
```

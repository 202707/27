---
title: "Bot Groups"
subtitle: "Run multi-bot team rooms with @mentions and turn caps"
seo_title: "Bots: Multi-Bot Group Chats, @Mentions, and Lead Routing"
slug: bot-groups-and-mentions
description: "Create shared Bot Group rooms for up to 8 bots, route prompts using @slug or @all mentions, pick an optional Lead Bot, and cap chained auto-turns."
app: bots
collection: "Groups & Collaboration"
type: how-to
order: 5
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/components/agents/BotGroupEditorSlideOver.tsx
  - src/routes/dashboard/agents/bots/index.tsx
  - src-tauri/src/commands/agents/bots.rs
related:
  - ag-bots/what-are-bots
  - bot-collaboration/bot-delegation-and-sessions
  - ag-bots/create-configure-bots
faq:
  - q: "How many bots can join a single Bot Group?"
    a: "A Bot Group holds up to 8 member bots, and you can cap chained @mention handoffs between 1 and 8 auto-turns per user prompt."
  - q: "What is the difference between @Mentions or Lead Bot and Only @Mentioned Bots routing?"
    a: "In @Mentions or Lead Bot mode, messages without an @mention route to your chosen Lead Bot (or first active member). In Only @Mentioned Bots mode, unmentioned messages prompt you to tag a bot."
  - q: "Do group messages appear in the main Agent Hub chat list?"
    a: "No. Group conversations stay scoped to their group session and are excluded from standalone Agent Hub history."
---

**Bot Groups** combine up to `8` bots inside one shared conversation room at `/dashboard/agents/bots/` so teammates can respond together via `@slug` or `@all` mentions.

## Create a Bot Group

1. Open `/dashboard/agents/bots/` and click **New Group** in the left rail (make sure you have at least one bot created first).
2. Enter a **Group Name** and optional **Description** (shown as shared context to member bots).
3. Select up to `8` **Member Bots** (click the group header anytime later to edit members or **Archive** the group).
4. Choose a **Routing Mode**:
   - **@Mentions or Lead Bot**: Messages without an `@slug` automatically route to the configured **Lead Bot** (or first active member).
   - **Only @Mentioned Bots**: Every message must tag `@slug` or `@all`.
5. Set **Max Auto-Turns per Prompt** (`1` to `8`, default `6`) to cap how many `@mention` handoffs can chain on one prompt, then click **Create Group**.

## Chatting with `@mention`, `@all`, and Stop

- Tag one or more bots directly (`@inbox-triage check unread quotes and ask @crm-followup to log leads`) or address everyone with `@all`.
- Each reply displays the responding bot's avatar, name badge, and per-bot cost attribution.
- Click **Stop** anytime during a multi-bot wave to cancel pending queued turns immediately.

## Next

- [Bot Delegation](/docs/bot-collaboration/bot-delegation-and-sessions): Use `bot_send_message` in 1:1 chats and cloud routines.
- [Bot Memory](/docs/ag-bots/bot-memory-and-approvals): Manage individual bot memory and approvals.

## Content / CMS HTML Export

```html
<p><strong>Bot Groups</strong> combine up to <code>8</code> bots inside one shared conversation room at <code>/dashboard/agents/bots/</code> so teammates can respond together via <code>@slug</code> or <code>@all</code> mentions.</p>

<h2>Create and Configure a Bot Group</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Click New Group</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <code>/dashboard/agents/bots/</code>, click <strong>New Group</strong> in the left rail, and enter a name and optional group context description.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Members and Routing Mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Pick up to <code>8</code> <strong>Member Bots</strong>, choose <strong>@Mentions or Lead Bot</strong> or <strong>Only @Mentioned Bots</strong>, and assign an optional <strong>Lead Bot</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Cap Auto-Turns and Save</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set <strong>Max Auto-Turns per Prompt</strong> (<code>1–8</code>) to limit sequential bot handoffs, then click <strong>Create Group</strong>. Group threads remain excluded from standalone Agent Hub history.</p>
    </div>
  </div>
</div>

<h2>Mentions, @all &amp; Stop Controls</h2>
<ul>
  <li><strong>Targeted Routing:</strong> Tag <code>@slug</code> for sequential handoffs across bots or <code>@all</code> to run every active member.</li>
  <li><strong>Live Cancellation:</strong> Click <strong>Stop</strong> mid-wave to halt remaining chained bot turns immediately.</li>
</ul>

<p>Learn about 1:1 and cloud delegation in <a href="/docs/bot-collaboration/bot-delegation-and-sessions">Bot Delegation</a> or review starter roles in <a href="/docs/ag-bots/what-are-bots">What Are Bots</a>.</p>
```
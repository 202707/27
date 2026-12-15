---
title: "Bot Routines"
subtitle: "Scope bot tools and schedule routines"
seo_title: "Agents: Bot Tool Permissions and Scheduled Routines"
slug: bot-routines-and-tools
description: "Configure allowed tools for each BusinessKit bot and set up local app-background or 24/7 Cloudflare cron routines with custom prompts and timezone settings."
app: agents
collection: "Bots"
type: how-to
order: 42
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/components/agents/BotEditorSlideOver.tsx
  - src/routes/dashboard/agents/bots/index.tsx
related:
  - agents/what-are-bots
  - agents/create-configure-bots
  - agents/what-agent-tools-can-do
  - automations/what-is-automations
faq:
  - q: "What happens if I leave all tools unchecked in the Tools tab?"
    a: "When no specific tools are checked, the bot can use tools matching its selected domain, and bot_memory_update stays included by default."
  - q: "Can a bot's scheduled routine run when the desktop app is closed?"
    a: "Yes, if you enable Publish to Cloud Workflows for a hosted-model bot. Local-only routines and CLI bots run only while the BusinessKit app is open, and private bot memory stays app-only."
---

In the **Bot Editor** slideover, the **Tools** and **Routine** tabs control what actions a bot can call and whether it runs only on demand or on a recurring cron schedule. Before enabling routines, review the bot's identity and approval mode in [Create Custom Bots](/docs/agents/create-configure-bots).

## Scope Bot Tools

1. Open the **Bot Editor** and switch to the **Tools** tab.
2. Check the specific tools this bot may invoke (or leave all unchecked to allow tools in the bot's selected domain).
3. Keep in mind that `bot_memory_update` stays included by default so the bot can update [Bot Memory](/docs/agents/bot-memory-and-approvals).
4. Click **Save Bot**.

## Set Up a Scheduled Routine

1. Switch to the **Routine** tab inside the **Bot Editor**.
2. Change **Routine Schedule Mode** from **Manual only (chat on demand)** to **Scheduled Routine (Cron)**.
3. Optionally enter a **Timezone** (defaults to your profile timezone).
4. Pick a preset or enter a 5-field **Cron Expression** (such as `0 9 * * *`).
5. Write the **Routine Prompt** sent on each scheduled run.
6. Choose where the routine runs:
   - **Local App-Background mode** (default, **Publish to Cloud Workflows** off): Runs automatically while the BusinessKit desktop app is open using the bot's full instructions and private memory.
   - **Cloud mode** (**Publish to Cloud Workflows** on, hosted providers only): Runs 24/7 on your deployed Cloudflare Worker without needing the desktop app open; private bot memory remains app-only and is not sent to Cloud Workers.
7. Confirm **Active in Bots Roster** is turned on, then save.

## Next

- [What Agent Tools Can Do](/docs/agents/what-agent-tools-can-do): Review available profile tools.
- [What Is Automations](/docs/automations/what-is-automations): Build multi-step Cloudflare workflows.
- [What Are Bots](/docs/agents/what-are-bots): Overview of starter bots.

## Content / CMS HTML Export

```html
<p>In the <strong>Bot Editor</strong> slideover, the <strong>Tools</strong> and <strong>Routine</strong> tabs control what actions a bot can call and whether it runs only on demand or on a recurring cron schedule. Before enabling routines, review the bot's identity and approval mode in <a href="/docs/agents/create-configure-bots">Create Custom Bots</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Local vs. Cloud Routines:</strong> Keeping <strong>Publish to Cloud Workflows</strong> off runs the routine locally while the app is open with full private memory. Turning it on runs the cron 24/7 on Cloudflare (hosted models only, without private bot memory).</p>
  </div>
</div>

<h2>Configure Tools and Routine</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Pick Allowed Tools</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <strong>Tools</strong> tab in the Bot Editor and select specific tools from <a href="/docs/agents/what-agent-tools-can-do">What Agent Tools Can Do</a>, or leave none checked to permit tools in the bot's assigned domain (<code>bot_memory_update</code> stays included for <a href="/docs/agents/bot-memory-and-approvals">Bot Memory</a>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Enable Scheduled Routine (Cron)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <strong>Routine</strong> tab, switch mode to <strong>Scheduled Routine (Cron)</strong>, pick a preset or 5-field cron expression, and write the <strong>Routine Prompt</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Choose Local or Cloud Execution</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Keep <strong>Publish to Cloud Workflows</strong> off for local app-background runs with private memory, or toggle it on for 24/7 Cloudflare Worker execution (see <a href="/docs/automations/what-is-automations">What Is Automations</a> for multi-step flows).</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if I leave all tools unchecked in the Tools tab?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>When no specific tools are checked, the bot can use tools matching its selected domain, and <code>bot_memory_update</code> stays included by default.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a bot's scheduled routine run when the desktop app is closed?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, if you enable Publish to Cloud Workflows for a hosted-model bot. Local-only routines and CLI bots run only while the BusinessKit app is open, and private bot memory stays app-only.</p>
    </div>
  </div>
</div>
```

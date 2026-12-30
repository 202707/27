---
title: "Bot Routines"
subtitle: "Schedule local or cloud routines with spend limits"
seo_title: "Bots: Tool Permissions, Cloud Routines, and Spend Limits"
slug: bot-routines-and-tools
description: "Scope bot tools and schedule local app-background or 24/7 Cloudflare Worker routines with per-run ceilings, daily spend caps, and auto-pause protection."
app: bots
collection: "Get Started & Config"
type: how-to
order: 4
created: 2026-12-07
updated: 2026-12-30
status: published
verified_from:
  - src/components/agents/BotEditorSlideOver.tsx
  - src/routes/dashboard/agents/bots/index.tsx
  - src-tauri/src/commands/agents/bots.rs
  - businesskit-web/src/automation/bot-runner.ts
related:
  - ag-bots/what-are-bots
  - ag-bots/create-configure-bots
  - bot-collaboration/bot-delegation-and-sessions
  - auto-setup/connect-cloudflare-automation-worker
faq:
  - q: "What happens if I leave all tools unchecked in the Tools tab?"
    a: "Leaving allowed tools empty restricts the bot to tools in its assigned Domain plus read-only system status checks, keeping prompts focused and least-privilege."
  - q: "Can a bot's scheduled routine run 24/7 on Cloudflare when my computer is off?"
    a: "Yes. Enable Publish to Cloud Workflows on a hosted-model bot after deploying your unified Cloudflare Worker and adding at least one AI provider key in Settings > Connections."
  - q: "What happens when a bot hits its daily spend cap or fails repeatedly?"
    a: "BusinessKit pauses only the scheduled routine (showing Routine paused in the UI) while leaving the bot active for manual chat and delegation."
---

In the **Bot Editor** slideover, the **Tools** and **Routine** tabs control which tools a bot can invoke, whether it runs on a recurring schedule locally or on your Cloudflare Worker, and how much it may spend per run or per day.

## Scope Bot Tools

1. Click the bot's header identity in `/dashboard/agents/bots/` to open the **Bot Editor**, then select **Tools**.
2. Check the specific tools this bot may use, or leave all unchecked to restrict the bot automatically to its configured **Domain** (plus read-only `system_*` capabilities/status checks).
3. Select **Allowed Handoff Targets** if this bot should delegate tasks to other bots via `bot_send_message`.
4. Click **Save Bot**.

## Set Up a Scheduled Routine

1. Switch to the **Routine** tab inside the **Bot Editor**.
2. Change **Routine Schedule Mode** from **Manual only (chat on demand)** to **Scheduled Routine (Cron)**.
3. Confirm the **Timezone** (defaults to your profile timezone; daily spend resets at midnight in this timezone) and set a 5-field **Cron Expression** (such as `0 9 * * *`).
4. Write the **Routine Prompt** executed on each scheduled run.
5. Set optional spend guardrails:
   - **Max Cost Per Run (USD)**: Defaults to `$0.50` (`$0.001–$100.00`), tracked across both root and delegated child turns.
   - **Daily Spend Cap (USD)**: Defaults to `$5.00` (`$0.001–$1,000.00`), checked before and after each run and reset at profile midnight.
6. Choose local or cloud execution:
   - **Local App-Background mode** (**Publish to Cloud Workflows** off): Runs while the desktop app is open. If your device was asleep, BusinessKit catches up the latest missed slot once without replaying old backlog runs.
   - **Cloud mode** (**Publish to Cloud Workflows** on, hosted models only): Runs 24/7 on your profile's unified Cloudflare Worker using AI keys saved in **Settings** > **Connections**. BusinessKit verifies your deployed Worker supports cloud bots (`/automation/capabilities`) before publishing.

## Safeguards and Status Banners

- **Isolated routine sessions**: Every scheduled run writes into its own routine session (`open_or_create_routine_run_session`), keeping normal manual chats clean and flagging unread completion dots in the roster.
- **Routine paused**: Hitting the daily spend cap (`daily_cap`) or 5 consecutive failures pauses future scheduled runs without disabling manual chat or delegation.
- **Cloud run overdue**: If a published cloud routine is more than 10 minutes past `next_run_at` with no recorded run, the UI warns you to check your Worker rather than running a duplicate local copy.

## Next

- [Bot Groups](/docs/bot-collaboration/bot-groups-and-mentions): Route team conversations across bots.
- [Bot Delegation](/docs/bot-collaboration/bot-delegation-and-sessions): Chain cloud or local work safely across bots.
- [Cloudflare Worker Setup](/docs/auto-setup/connect-cloudflare-automation-worker): Deploy and verify your unified Worker.

## Content / CMS HTML Export

```html
<p>In the <strong>Bot Editor</strong> slideover, the <strong>Tools</strong> and <strong>Routine</strong> tabs control which tools a bot can invoke, whether it runs on a recurring schedule locally or on your Cloudflare Worker, and how much it may spend per run or per day.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Cloud Routines &amp; Spend Guardrails:</strong> Published routines run 24/7 on your unified Cloudflare Worker using AI keys from <strong>Settings &gt; Connections</strong> (never Worker secrets). Default limits cap each run at <code>$0.50</code> and daily routine spend at <code>$5.00</code> in your profile timezone.</p>
  </div>
</div>

<h2>Configure Tools, Schedule, and Spend Caps</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Scope Allowed Tools &amp; Handoffs</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Tools</strong> tab, pick specific tools or leave all unchecked to restrict the bot to its assigned <strong>Domain</strong> plus read-only system status checks. Configure <strong>Allowed Handoff Targets</strong> if it may delegate tasks.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Configure Cron &amp; Spend Caps</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Routine</strong> tab, enable <strong>Scheduled Routine (Cron)</strong>, enter a timezone and 5-field cron expression, write the <strong>Routine Prompt</strong>, and review <strong>Max Cost Per Run</strong> (<code>$0.50</code> default) and <strong>Daily Spend Cap</strong> (<code>$5.00</code> default).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Choose Local or Cloud Execution</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Keep <strong>Publish to Cloud Workflows</strong> off for local app-background execution, or toggle it on for 24/7 Cloudflare Worker execution after completing <a href="/docs/auto-setup/connect-cloudflare-automation-worker">Cloudflare Worker Setup</a>. Note that <code>cli:*</code> providers stay local-only.</p>
    </div>
  </div>
</div>

<h2>Safeguards &amp; Status Banners</h2>
<table>
  <thead>
    <tr>
      <th>Status</th>
      <th>Meaning</th>
      <th>Behavior</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Routine paused</strong></td>
      <td>Hit <code>daily_cap</code> or 5 consecutive failures</td>
      <td>Stops scheduled runs while keeping interactive chat and delegation active</td>
    </tr>
    <tr>
      <td><strong>Cloud run overdue</strong></td>
      <td>Published cloud slot &gt; 10m late with no run row</td>
      <td>Warns you to inspect your Worker without duplicating the run locally</td>
    </tr>
  </tbody>
</table>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if I leave all tools unchecked in the Tools tab?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Leaving allowed tools empty restricts the bot to tools in its assigned Domain plus read-only system status checks, keeping prompts focused and least-privilege.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a bot's scheduled routine run 24/7 on Cloudflare when my computer is off?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Enable Publish to Cloud Workflows on a hosted-model bot after deploying your unified Cloudflare Worker and adding at least one AI provider key in Settings &gt; Connections.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when a bot hits its daily spend cap or fails repeatedly?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit pauses only the scheduled routine (showing Routine paused in the UI) while leaving the bot active for manual chat and delegation.</p>
    </div>
  </div>
</div>
```
---
title: "What Is Automations"
subtitle: "Run scheduled and event workflows in Cloudflare"
seo_title: "Automations: Cloud Workflows, Schedules, and Event Triggers"
slug: what-is-automations
description: "Cloud Automations run scheduled cron jobs, business event workflows, webhooks, and AI turns on your Cloudflare Worker inside your BusinessKit profile."
app: automations
collection: "Get Started"
type: concept
order: 1
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/apps/index.tsx
  - src/routes/dashboard/automations/index.tsx
  - src/components/automations/templates.ts
  - src-tauri/src/commands/agents/automations.rs
related:
  - automations/connect-cloudflare-automation-worker
  - automations/use-templates-and-packs
  - automations/build-step-workflows
  - automations/review-activate-run-history
faq:
  - q: "Do Cloud Automations run when my desktop app is closed?"
    a: "Yes. Activated automations run on your deployed Cloudflare Worker using your profile timezone, so cron schedules, webhooks, and events execute in the cloud."
  - q: "Can an automation send emails or publish pages without approval?"
    a: "By default, automations use Ask approval mode and pause on send-class actions or approval gates until you approve or reject the task in Run History."
  - q: "Are Cloud Automations different from local Bots?"
    a: "Yes. Cloud Automations run on your Cloudflare Worker in the background, whereas Bots stay inside the desktop app with interactive chat sessions and memory."
---

Cloud Automations runs durable schedules, event-triggered workflows, webhooks, and autonomous AI loops on your profile's Cloudflare Worker, using your configured profile timezone. Open it from [Browse Apps](/docs/apps/browse-apps) or `/dashboard/automations/`.

Unlike interactive assistants in [What Are Bots](/docs/agents/what-are-bots), Cloud Automations execute in the background even when your desktop app is closed.

## Execution Modes

Automations support two execution models stored per workflow:

| Mode | How It Runs | Best For |
| --- | --- | --- |
| **Workflow Steps** | Runs an ordered list of `action`, `ai`, `filter`, `branch`, `delay`, and `approval_gate` steps | Deterministic sequences such as low-stock tasks or unpaid invoice follow-ups |
| **Autonomous Cloud Agent** | Runs an open AI loop driven by a system prompt, user prompt, and allowed tools | Open-ended triage or drafting tasks without fixed step wiring |

## Trigger Types

- **Manual**: Triggered on demand via **Test Run** or manual invocation.
- **Schedule (Cron)**: Standard 5-field cron expression evaluated in your profile timezone (such as `0 9 * * *` or `0 21 * * *`).
- **Event**: Fires on business events such as `invoice_created`, `form_submitted`, `stock_below_reorder`, `inbox_message_received`, or `stay_checked_out`.
- **Webhook**: Accepts external HTTPS requests authenticated by a per-automation webhook token.

> **Note:** New automations and template installs start as **Paused** (`Waiting review`) until you review their steps and click **Activate**.

## Next

- [Cloudflare Worker Setup](/docs/automations/connect-cloudflare-automation-worker): Connect Cloudflare and deploy your unified Worker.
- [Templates and Packs](/docs/automations/use-templates-and-packs): Start from the 8 starter templates or 4 industry packs.
- [Build Step Workflows](/docs/automations/build-step-workflows): Configure steps, webhooks, and AI prompts.
- [Activate and Runs](/docs/automations/review-activate-run-history): Review drafts and monitor Run History.

## Content / CMS HTML Export

```html
<p>Cloud Automations runs durable schedules, event-triggered workflows, webhooks, and autonomous AI loops on your profile's Cloudflare Worker, using your configured profile timezone. Open it from <a href="/docs/apps/browse-apps">Browse Apps</a> or <code>/dashboard/automations/</code>, or compare with local teammates in <a href="/docs/agents/what-are-bots">What Are Bots</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Safety by Default:</strong> Newly created, AI-drafted, and template-installed automations stay <strong>Paused</strong> until you inspect their steps and confirm activation in <a href="/docs/automations/review-activate-run-history">Activate and Runs</a>.</p>
  </div>
</div>

<h2>Execution Modes</h2>
<table>
  <thead>
    <tr>
      <th>Mode</th>
      <th>How It Runs</th>
      <th>Best For</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Workflow Steps</strong></td>
      <td>Executes ordered <code>action</code>, <code>ai</code>, <code>filter</code>, <code>branch</code>, <code>delay</code>, and <code>approval_gate</code> steps</td>
      <td>Predictable multi-step flows such as low-stock tasks and invoice reminders</td>
    </tr>
    <tr>
      <td><strong>Autonomous Cloud Agent</strong></td>
      <td>Runs an AI loop using your system prompt, user prompt, and allowed tools</td>
      <td>Flexible triage or drafting tasks without rigid step wiring</td>
    </tr>
  </tbody>
</table>

<h2>Supported Triggers</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p><strong>Manual:</strong> Triggered on demand with <strong>Test Run</strong></p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p><strong>Schedule (Cron):</strong> 5-field cron schedules evaluated in your profile timezone</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p><strong>Event:</strong> Fires on <code>invoice_created</code>, <code>form_submitted</code>, <code>stock_below_reorder</code>, <code>inbox_message_received</code>, and <code>stay_checked_out</code></p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p><strong>Webhook:</strong> External HTTPS endpoint guarded by a revocable webhook token</p></div></li>
</ul>

<h2>Get Started</h2>
<p>First complete <a href="/docs/automations/connect-cloudflare-automation-worker">Cloudflare Worker Setup</a>, then install a workflow from <a href="/docs/automations/use-templates-and-packs">Templates and Packs</a> or wire custom actions in <a href="/docs/automations/build-step-workflows">Build Step Workflows</a>.</p>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do Cloud Automations run when my desktop app is closed?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Activated automations run on your deployed Cloudflare Worker using your profile timezone, so cron schedules, webhooks, and events execute in the cloud.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an automation send emails or publish pages without approval?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>By default, automations use Ask approval mode and pause on send-class actions or approval gates until you approve or reject the task in Run History.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are Cloud Automations different from local Bots?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Cloud Automations run on your Cloudflare Worker in the background, whereas Bots stay inside the desktop app with interactive chat sessions and memory.</p>
    </div>
  </div>
</div>
```

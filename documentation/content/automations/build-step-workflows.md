---
title: "Build Step Workflows"
subtitle: "Configure triggers, step blocks, and webhooks"
seo_title: "Automations: Build Step Workflows, Branches, and Webhooks"
slug: build-step-workflows
description: "Build custom Cloud Automations in BusinessKit using action, AI, filter, branch, delay, and approval gate steps, plus cron schedules and webhook tokens."
app: automations
collection: "Workflows"
type: how-to
order: 4
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/components/automations/AutomationEditorSlideOver.tsx
  - src/components/automations/templates.ts
  - src-tauri/src/commands/agents/automations.rs
related:
  - automations/what-is-automations
  - automations/connect-cloudflare-automation-worker
  - automations/use-templates-and-packs
  - automations/review-activate-run-history
faq:
  - q: "When can I generate a webhook token for a webhook automation?"
    a: "Save the automation once first, then reopen it or generate the webhook token inside the editor. BusinessKit displays the token once and stores only its hash."
  - q: "What template variables can I use inside step arguments?"
    a: "Step JSON arguments can reference trigger fields such as {{trigger.data.invoice_id}} or {{trigger.data.answers.email}} and earlier step outputs such as {{steps.s1.title}}."
---

The Automation editor slideover lets you configure a trigger, choose **Workflow Steps** or **Autonomous Cloud Agent**, and arrange actions, conditions, delays, and approval gates. Start from a blank flow or clone a blueprint from [Templates and Packs](/docs/automations/use-templates-and-packs) after completing [Cloudflare Worker Setup](/docs/automations/connect-cloudflare-automation-worker).

## Configure the Trigger and Approval Mode

1. Click **New Automation** on `/dashboard/automations/` (or **Edit** on an existing row).
2. Enter a **Name**, optional **Description**, and **Domain**.
3. Pick a **Trigger**:
   - **Manual**: On-demand runs only.
   - **Schedule (Cron)**: Choose a preset (such as `Every 15 minutes`, `Hourly`, `Daily at 9:00 AM`, `Daily at 9:00 PM`, `Weekdays at 9:00 AM`, or `Weekly Monday 9:00 AM`) or enter a 5-field cron expression.
   - **Event**: Pick one of the 5 business events (`invoice_created`, `form_submitted`, `stock_below_reorder`, `inbox_message_received`, `stay_checked_out`), plus an optional Form ID filter for `form_submitted`.
   - **Webhook**: Save the automation first, then click to generate a webhook token (shown once; revocable at any time).
4. Set **Approval Mode** to `ask`, `always_ask`, or `auto`.

## Six Workflow Step Types

In **Workflow Steps** mode, add and reorder any combination of these six step types:

| Step Type | Purpose |
| --- | --- |
| **action** | Runs a catalog action (`crm.create_contact`, `crm.create_task`, `shop.low_stock`, `shop.add_stock`, `invoice.send`, `inbox.draft_reply`, `inbox.propose_send`, `domains.list_expiring`, `content.create_blog`, `pages.publish`, `automation.handoff`, `http.request`, `system.noop`) |
| **ai** | Runs an AI prompt with an optional `allowedTools` list |
| **filter** | Halts the run cleanly unless a field matches an operator and value (such as `trigger.data.amount_due` `gt` `0`) |
| **branch** | Splits execution into `thenSteps` and `elseSteps` based on a condition |
| **delay** | Sleeps durably on the Worker for a duration string (such as `15 minutes` or `3 days`) |
| **approval_gate** | Pauses the workflow in `awaiting_approval` until a human approves or rejects |

> **Caution:** Actions marked as send-class (`crm.draft_payment_chase`, `invoice.send`, `inbox.propose_send`, `pages.publish`, and `http.request`) require approval under `ask` mode.

## Next

- [Activate and Runs](/docs/automations/review-activate-run-history): Activate paused drafts, trigger test runs, and approve gated steps.
- [What Is Automations](/docs/automations/what-is-automations): Review execution modes and trigger types.

## Content / CMS HTML Export

```html
<p>The Automation editor slideover lets you configure a trigger, choose <strong>Workflow Steps</strong> or <strong>Autonomous Cloud Agent</strong>, and arrange actions, conditions, delays, and approval gates. Start fresh or customize a blueprint from <a href="/docs/automations/use-templates-and-packs">Templates and Packs</a> after <a href="/docs/automations/connect-cloudflare-automation-worker">Cloudflare Worker Setup</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Webhook Tokens:</strong> Save a webhook-triggered automation once before generating its token. The plaintext token is displayed one time, while BusinessKit stores only its hash.</p>
  </div>
</div>

<h2>Step Types Reference</h2>
<table>
  <thead>
    <tr>
      <th>Step Type</th>
      <th>What It Does</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>action</code></td>
      <td>Executes a catalog action across CRM, Shop, Inbox, Domains, Content, Pages, HTTP, or Handoff</td>
    </tr>
    <tr>
      <td><code>ai</code></td>
      <td>Runs an AI prompt scoped to optional <code>allowedTools</code></td>
    </tr>
    <tr>
      <td><code>filter</code></td>
      <td>Continues only when a field condition passes (otherwise stops cleanly)</td>
    </tr>
    <tr>
      <td><code>branch</code></td>
      <td>Routes execution into nested <code>thenSteps</code> or <code>elseSteps</code></td>
    </tr>
    <tr>
      <td><code>delay</code></td>
      <td>Pauses execution durably for durations such as <code>15 minutes</code> or <code>3 days</code></td>
    </tr>
    <tr>
      <td><code>approval_gate</code></td>
      <td>Pauses in <code>awaiting_approval</code> until a human clicks Approve or Reject</td>
    </tr>
  </tbody>
</table>

<h2>Create a Custom Workflow</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Choose Trigger and Timezone</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>New Automation</strong>, pick Manual, Cron, Event, or Webhook, and verify your approval mode (<code>ask</code>, <code>always_ask</code>, or <code>auto</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Wire Steps or Autonomous Loop</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add, reorder, and configure JSON arguments with template tokens such as <code>{{trigger.data.invoice_id}}</code>, or switch to <strong>Autonomous Cloud Agent</strong> with custom instructions.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Save as Draft and Activate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Save your changes. Edited automations stay paused until you confirm them in <a href="/docs/automations/review-activate-run-history">Activate and Runs</a>. Review <a href="/docs/automations/what-is-automations">What Is Automations</a> for mode comparisons.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">When can I generate a webhook token for a webhook automation?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Save the automation once first, then reopen it or generate the webhook token inside the editor. BusinessKit displays the token once and stores only its hash.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What template variables can I use inside step arguments?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Step JSON arguments can reference trigger fields such as <code>{{trigger.data.invoice_id}}</code> or <code>{{trigger.data.answers.email}}</code> and earlier step outputs such as <code>{{steps.s1.title}}</code>.</p>
    </div>
  </div>
</div>
```

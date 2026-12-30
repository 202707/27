---
title: "What Is Automations"
subtitle: "Run scheduled and event workflows locally or in Cloudflare"
seo_title: "Automations: Cloud Workflows, Local Catch-Up, and Triggers"
slug: what-is-automations
description: "Run scheduled cron jobs, business event workflows, webhooks, and AI loops in BusinessKit locally while the app is open or 24/7 on your unified Cloudflare Worker."
app: automations
collection: "Get Started"
type: concept
order: 1
created: 2026-12-07
updated: 2026-12-30
status: published
verified_from:
  - src/routes/apps/index.tsx
  - src/routes/dashboard/automations/index.tsx
  - src/components/automations/templates.ts
  - src-tauri/src/commands/agents/automations.rs
  - src-tauri/src/commands/agents/local_runner.rs
related:
  - auto-setup/connect-cloudflare-automation-worker
  - auto-templates/use-templates-and-packs
  - auto-workflows/build-step-workflows
  - auto-run/review-activate-run-history
  - ag-bots/bot-routines-and-tools
faq:
  - q: "Do Cloud Automations run when my desktop app is closed?"
    a: "Yes. Published automations and published Cloud Bot Routines run on your profile's single Cloudflare Worker using your profile timezone, even when the desktop app is closed."
  - q: "Can an automation delete content, send emails, or publish pages without approval?"
    a: "No. Outbound mail, content_delete, collection_delete, publishing content_update, and live page_publish actions always route for human approval, and late local catch-ups over 2 hours also hold gated writes."
  - q: "What happens if my laptop was asleep during a local cron schedule?"
    a: "BusinessKit collapses skipped slots and evaluates only the latest due slot on boot or resume instead of flooding missed backlog runs."
---

Automations runs durable schedules, business event workflows, webhooks, and AI loops inside your BusinessKit profile at `/dashboard/automations/`. Local-only schedules run while the desktop app is open (with smart boot/resume catch-up), while published workflows and Cloud Bot Routines run 24/7 on your profile's unified Cloudflare Worker.

## Execution Modes

| Mode | How It Runs | Best For |
| --- | --- | --- |
| **Workflow Steps** | Runs ordered `action`, `ai`, `filter`, `branch`, `delay`, and `approval_gate` steps | Deterministic sequences such as low-stock tasks, form triage, or invoice reminders |
| **Autonomous Cloud Agent** | Runs an open AI loop with your system prompt, user prompt, and allowed tools | Flexible triage or drafting tasks without rigid step wiring |

## Trigger Types

- **Manual**: Triggered on demand via **Test Run** or manual invocation.
- **Schedule (Cron)**: Standard 5-field cron expression evaluated in your profile timezone (such as `0 9 * * *`).
- **Event**: Fires on business events such as `invoice_created`, `form_submitted`, `stock_below_reorder`, `inbox_message_received`, or `stay_checked_out`.
- **Webhook**: Accepts external HTTPS requests authenticated by a revocable per-automation webhook token.

> **Note:** New automations and template installs start as **Paused** (`Waiting review`). Destructive deletes (`content_delete`, `collection_delete`), publishing CMS updates, live page publishes, and outbound sends always hold for human approval.

## Next

- [Cloudflare Worker Setup](/docs/auto-setup/connect-cloudflare-automation-worker): Connect Cloudflare and deploy your unified Worker.
- [Templates and Packs](/docs/auto-templates/use-templates-and-packs): Start from starter workflows and industry packs.
- [Build Step Workflows](/docs/auto-workflows/build-step-workflows): Configure steps, webhooks, and AI prompts.
- [Activate and Runs](/docs/auto-run/review-activate-run-history): Review drafts, catch-up runs, and approvals.

## Content / CMS HTML Export

```html
<p>Automations runs durable schedules, business event workflows, webhooks, and AI loops inside your BusinessKit profile at <code>/dashboard/automations/</code>. Local-only schedules run while the desktop app is open (with smart boot/resume catch-up), while published workflows and Cloud Bot Routines run 24/7 on your profile's unified Cloudflare Worker.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Safety by Default:</strong> Newly created and template-installed automations start <strong>Paused</strong> until reviewed. Send-class tools, <code>content_delete</code>, <code>collection_delete</code>, publishing <code>content_update</code>, and live <code>page_publish</code> actions always queue for human approval.</p>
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

<h2>Supported Triggers &amp; Local Catch-Up</h2>
<p>Choose between <strong>Manual</strong>, <strong>Schedule (Cron)</strong>, <strong>Event</strong> (<code>invoice_created</code>, <code>form_submitted</code>, <code>stock_below_reorder</code>, <code>inbox_message_received</code>, <code>stay_checked_out</code>), or <strong>Webhook</strong> triggers. When your computer wakes after a missed local schedule, BusinessKit collapses skipped intervals to run at most the latest missed slot, and any catch-up delayed by more than 2 hours gates writes for approval.</p>

<h2>Get Started</h2>
<p>Complete <a href="/docs/auto-setup/connect-cloudflare-automation-worker">Cloudflare Worker Setup</a>, pick a starter in <a href="/docs/auto-templates/use-templates-and-packs">Templates and Packs</a>, customize steps in <a href="/docs/auto-workflows/build-step-workflows">Build Step Workflows</a>, and monitor execution in <a href="/docs/auto-run/review-activate-run-history">Activate and Runs</a>. For specialized teammates, see <a href="/docs/ag-bots/bot-routines-and-tools">Bot Routines</a>.</p>
```
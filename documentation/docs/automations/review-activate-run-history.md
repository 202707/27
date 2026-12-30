---
title: "Activate and Runs"
subtitle: "Review drafts, test runs, and approve gated tasks"
seo_title: "Automations: Review, Activate, Test Run, and Run History"
slug: review-activate-run-history
description: "Review and activate paused Automations, trigger manual test runs, inspect Run History logs, and approve or reject gated delete, publish, or send tasks."
app: automations
collection: "Run & Monitor"
type: how-to
order: 5
created: 2026-12-07
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/automations/index.tsx
  - src/components/automations/ActivateReviewModal.tsx
  - src/components/automations/RunHistorySlideOver.tsx
  - src-tauri/src/commands/agents/tasks.rs
related:
  - auto-get-started/what-is-automations
  - auto-setup/connect-cloudflare-automation-worker
  - auto-templates/use-templates-and-packs
  - auto-workflows/build-step-workflows
faq:
  - q: "Why does an automation show Waiting review or Auto-paused?"
    a: "New or edited automations show Waiting review until you confirm activation in the review modal. Auto-paused appears if repeated execution failures trip the safety pause."
  - q: "Why did an auto-mode automation pause for approval?"
    a: "Destructive deletes (content_delete, collection_delete), publishing content updates, live page publishes, outbound mail sends, and late local catch-ups over 2 hours always require human approval."
  - q: "Can I run a Test Run before activating a cron or event automation?"
    a: "Yes. As long as your Cloudflare Worker is deployed, clicking Test Run executes the automation once on demand without waiting for its schedule or event."
---

Every new, AI-drafted, or edited automation stays **Paused** until you review its trigger and steps. From `/dashboard/automations/`, you can activate workflows, trigger on-demand test runs, inspect step logs, and approve or reject gated tasks. Complete [Cloudflare Worker Setup](/docs/auto-setup/connect-cloudflare-automation-worker) before testing cloud workflows.

## Review and Activate an Automation

1. On `/dashboard/automations/`, click **Review & Activate** on the top banner, or click **Activate** on any paused row.
2. In the **Activate** confirmation modal, review the trigger summary, profile timezone, step list, and any approval-gated warning badges.
3. Confirm activation to publish the workflow to your Cloudflare Worker; the badge changes from **Paused** to **Active · Cloud Published**.
4. Click **Pause** on any active row at any time to halt future scheduled, event, or webhook runs without deleting the workflow.

## Trigger Test Runs and Resolve Approvals

1. Click **Test Run** on a cloud automation row to queue an immediate run on your Worker.
2. Click **Runs** to open the **Run History** slideover and inspect each run's status pill, timestamp, step-by-step output, and error banners.
3. When a run pauses in `awaiting_approval` (including gated deletes, live publishing updates, outbound sends, `worker_mcp_approval`, or catch-up runs delayed over 2 hours), click **Approve** to execute once cleanly or **Reject** to leave your database unchanged.

## Run Status Reference

| Status | Meaning | Next Action |
| --- | --- | --- |
| `completed` | All workflow steps finished without error | No action needed |
| `awaiting_approval` | Paused at an `approval_gate` or gated write/send | Click **Approve** or **Reject** in **Runs** or **Approvals** |
| `running` / `pending` | Currently executing or queued | Click **Refresh** in **Run History** |
| `failed` / `rejected` | Stopped due to a step error or human rejection | Review the error log and update steps in [Build Step Workflows](/docs/auto-workflows/build-step-workflows) |

## Next

- [Cloudflare Worker Setup](/docs/auto-setup/connect-cloudflare-automation-worker): Deploy your Worker or rotate HMAC secrets.
- [Templates and Packs](/docs/auto-templates/use-templates-and-packs): Install additional starter workflows.
- [What Is Automations](/docs/auto-get-started/what-is-automations): Review execution modes and triggers.

## Content / CMS HTML Export

```html
<p>Every new, AI-drafted, or edited automation stays <strong>Paused</strong> until you review its trigger and steps. From <code>/dashboard/automations/</code>, you can activate workflows, trigger on-demand test runs, inspect step logs, and approve or reject gated tasks after completing <a href="/docs/auto-setup/connect-cloudflare-automation-worker">Cloudflare Worker Setup</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--tip" role="note">
  <div class="tech-callout__content">
    <p><strong>Human-in-the-Loop Approvals:</strong> Runs paused at an <code>approval_gate</code>, gated deletes/publishes, outbound sends, or late (&gt;2h) local catch-ups display <strong>Approve</strong> and <strong>Reject</strong> actions in <strong>Run History</strong> and <strong>Approvals</strong>.</p>
  </div>
</div>

<h2>Review, Test, and Monitor</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Review and Activate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Review &amp; Activate</strong> on the top banner or <strong>Activate</strong> on a paused row to verify the trigger, profile timezone, and steps before turning it on.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Execute a Test Run</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Test Run</strong> on any cloud automation row to trigger one immediate execution on your deployed Worker.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Inspect Runs and Resolve Approvals</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Runs</strong> to inspect per-step logs and resolve <code>awaiting_approval</code> tasks via atomic <strong>Approve</strong> (executes once) or <strong>Reject</strong> (leaves data unchanged). Adjust steps in <a href="/docs/auto-workflows/build-step-workflows">Build Step Workflows</a>.</p>
    </div>
  </div>
</div>

<h2>Run Status Reference</h2>
<table>
  <thead>
    <tr>
      <th>Status</th>
      <th>Meaning</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>completed</code></td>
      <td>All workflow steps finished without error</td>
    </tr>
    <tr>
      <td><code>awaiting_approval</code></td>
      <td>Paused at an approval gate, gated write, or late catch-up waiting for your decision</td>
    </tr>
    <tr>
      <td><code>running</code> / <code>pending</code></td>
      <td>Currently executing or queued</td>
    </tr>
    <tr>
      <td><code>failed</code> / <code>rejected</code></td>
      <td>Stopped due to a step error or human rejection</td>
    </tr>
  </tbody>
</table>
```
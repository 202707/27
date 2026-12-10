---
title: "Activate and Runs"
subtitle: "Review drafts, test runs, and approve tasks"
seo_title: "Automations: Review, Activate, Test Run, and Run History"
slug: review-activate-run-history
description: "Review and activate paused Cloud Automations, trigger manual test runs, inspect per-step logs in Run History, and approve or reject gated workflow tasks."
app: automations
collection: "Run & Monitor"
type: how-to
order: 5
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/automations/index.tsx
  - src/components/automations/ActivateReviewModal.tsx
  - src/components/automations/RunHistorySlideOver.tsx
related:
  - automations/what-is-automations
  - automations/connect-cloudflare-automation-worker
  - automations/use-templates-and-packs
  - automations/build-step-workflows
faq:
  - q: "Why does an automation show Waiting review or Auto-paused?"
    a: "New or edited automations show Waiting review until you confirm activation in the review modal. Auto-paused appears if repeated failures trip the safety pause."
  - q: "Can I run a Test Run before activating a cron or event automation?"
    a: "Yes. As long as your Cloudflare Worker is deployed, clicking Test Run executes the automation once on demand without waiting for its schedule or event."
---

Every new, AI-drafted, or edited automation stays **Paused** until you review its trigger and steps. From the automations list at `/dashboard/automations/`, you can activate workflows, run on-demand tests, inspect step logs, and resolve pending approvals. Make sure your Worker is live in [Cloudflare Worker Setup](/docs/automations/connect-cloudflare-automation-worker) before testing.

## Review and Activate an Automation

1. On `/dashboard/automations/`, click **Review & Activate** on the top waiting-review banner, or click **Activate** on any paused automation row.
2. In the **Activate** confirmation modal, check the trigger summary, profile timezone, listed workflow steps, and any approval-gated warning badges.
3. Confirm activation to publish the workflow to your Cloudflare Worker; the status badge changes from **Paused** to **Active · Cloud Published**.
4. Click **Pause** on any active row at any time to stop future scheduled, event, or webhook runs without deleting the configuration.

## Trigger a Test Run and Inspect Run History

1. Click **Test Run** on a row (enabled once your Cloudflare Worker is deployed; disabled for local-only `CLI` rows).
2. Click **Runs** to open the **Run History** slideover (you can also refresh or launch another **Test Run** directly from its toolbar).
3. Review each run's status pill, execution timestamp, per-step logs, and error details if a step failed.
4. For runs paused in `awaiting_approval`, click **Approve** to resume the Worker execution or **Reject** to cancel the gated step.

## Run Status Reference

| Status | Meaning | Next Action |
| --- | --- | --- |
| `completed` | All workflow steps finished without error | No action needed |
| `awaiting_approval` | Paused at an `approval_gate` or send-class action | Click **Approve** or **Reject** in **Runs** |
| `running` / `pending` | Currently executing or queued on the Cloudflare Worker | Click **Refresh** in **Run History** |
| `failed` / `rejected` | Stopped due to a step error or human rejection | Inspect the error log and update steps in [Build Step Workflows](/docs/automations/build-step-workflows) |

## Next

- [Cloudflare Worker Setup](/docs/automations/connect-cloudflare-automation-worker): Deploy your Worker or rotate HMAC secrets.
- [Templates and Packs](/docs/automations/use-templates-and-packs): Install additional starter workflows.
- [What Is Automations](/docs/automations/what-is-automations): Review execution modes and triggers.

## Content / CMS HTML Export

```html
<p>Every new, AI-drafted, or edited automation stays <strong>Paused</strong> until you review its trigger and steps. From <code>/dashboard/automations/</code>, you can activate workflows, run on-demand tests, inspect step logs, and resolve pending approvals after completing <a href="/docs/automations/connect-cloudflare-automation-worker">Cloudflare Worker Setup</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--tip" role="note">
  <div class="tech-callout__content">
    <p><strong>Human-in-the-Loop Approvals:</strong> Runs paused at an <code>approval_gate</code> or send-class action display <strong>Approve</strong> and <strong>Reject</strong> buttons directly inside <strong>Run History</strong>.</p>
  </div>
</div>

<h2>Review, Test, and Monitor</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Review and Activate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Review &amp; Activate</strong> on the top banner or <strong>Activate</strong> on a paused row to inspect the trigger, timezone, and step list before turning it on.</p>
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
      <p>Click <strong>Runs</strong> to view step-by-step logs, error banners, and inline <strong>Approve</strong> / <strong>Reject</strong> actions for <code>awaiting_approval</code> runs. Adjust steps anytime in <a href="/docs/automations/build-step-workflows">Build Step Workflows</a> or add more from <a href="/docs/automations/use-templates-and-packs">Templates and Packs</a>.</p>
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
      <td>Paused at an approval gate or send-class action waiting for your decision</td>
    </tr>
    <tr>
      <td><code>running</code> / <code>pending</code></td>
      <td>Currently executing or queued on the Cloudflare Worker</td>
    </tr>
    <tr>
      <td><code>failed</code> / <code>rejected</code></td>
      <td>Stopped due to a step error or human rejection</td>
    </tr>
  </tbody>
</table>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why does an automation show Waiting review or Auto-paused?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>New or edited automations show Waiting review until you confirm activation in the review modal. Auto-paused appears if repeated failures trip the safety pause.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I run a Test Run before activating a cron or event automation?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. As long as your Cloudflare Worker is deployed, clicking Test Run executes the automation once on demand without waiting for its schedule or event.</p>
    </div>
  </div>
</div>
```

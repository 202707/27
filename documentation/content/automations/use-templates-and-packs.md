---
title: "Templates and Packs"
subtitle: "Install starter templates and AI drafts"
seo_title: "Automations: Starter Templates, Industry Packs, AI Drafts"
slug: use-templates-and-packs
description: "Draft automations in plain English with Describe It, install 8 starter templates, or add Restaurant, Retail, Hotel, and Agency packs inside BusinessKit."
app: automations
collection: "Templates"
type: how-to
order: 3
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/automations/index.tsx
  - src/components/automations/templates.ts
related:
  - automations/what-is-automations
  - automations/connect-cloudflare-automation-worker
  - automations/build-step-workflows
  - automations/review-activate-run-history
faq:
  - q: "Do Industry Packs turn on automations immediately?"
    a: "No. Adding an Industry Pack installs the included templates as Paused drafts so you can inspect each workflow and activate only what you want."
  - q: "Which templates use AI provider credits?"
    a: "Templates marked with the AI badge (Inbound Enquiry AI Triage and Weekly Brand Blog Draft) call your connected AI provider; deterministic templates use zero AI tokens."
---

Instead of wiring steps from scratch, you can draft a workflow from a plain-English description, pick from 8 **Starter Templates**, or install a multi-workflow **Industry Pack** in [What Is Automations](/docs/automations/what-is-automations).

## Draft with AI (Describe It)

1. Confirm your Worker is set up via [Cloudflare Worker Setup](/docs/automations/connect-cloudflare-automation-worker).
2. At the top of `/dashboard/automations/`, click the **Describe it** input box.
3. Type what you want in plain language, such as checking expiring domains every morning at 9am and creating a CRM task.
4. Click **Draft with AI** (or press `Enter`). BusinessKit creates a draft workflow and places it in **Paused** (`Waiting review`) status.

## Starter Templates (1 to 8)

Click **Use** on any starter card to open it prefilled in the slideover editor described in [Build Step Workflows](/docs/automations/build-step-workflows):

| Template | Trigger | Approval Mode |
| --- | --- | --- |
| **1. Low Stock Reorder Alert** | Event: `stock_below_reorder` | `auto` |
| **2. Unpaid Invoice Follow-up** | Event: `invoice_created` (3-day delay) | `ask` |
| **3. New Form Lead Nurture** | Event: `form_submitted` | `ask` |
| **4. Daily 9 PM Digest** | Cron: `0 21 * * *` | `auto` |
| **5. Inbound Enquiry AI Triage** | Event: `inbox_message_received` (AI) | `ask` |
| **6. Guest Check-out Review Request** | Event: `stay_checked_out` (1-day delay) | `ask` |
| **7. Expiring Domain Alert** | Cron: `0 9 * * 1` | `auto` |
| **8. Weekly Brand Blog Draft** | Cron: `0 9 * * 1` (AI + approval gate) | `ask` |

## Industry Packs

Under **Industry Packs**, click **Add Templates** on a pack to install its bundle as paused drafts:

- **Restaurant Pack** (3 templates): Daily 9 PM Digest, Low Stock Reorder Alert, and Guest Check-out Review Request.
- **Retail Pack** (3 templates): Low Stock Reorder Alert, Unpaid Invoice Follow-up, and Daily 9 PM Digest.
- **Hotel / Stays Pack** (3 templates): Guest Check-out Review Request, Daily 9 PM Digest, and Expiring Domain Alert.
- **Agency / Freelance Pack** (4 templates): Unpaid Invoice Follow-up, New Form Lead Nurture, Inbound Enquiry AI Triage, and Weekly Brand Blog Draft.

## Next

- [Build Step Workflows](/docs/automations/build-step-workflows): Customize step arguments, filters, delays, and branches.
- [Activate and Runs](/docs/automations/review-activate-run-history): Review paused templates and run tests.

## Content / CMS HTML Export

```html
<p>Instead of wiring steps from scratch, you can draft a workflow from a plain-English description, pick from 8 <strong>Starter Templates</strong>, or install a multi-workflow <strong>Industry Pack</strong> in <a href="/docs/automations/what-is-automations">What Is Automations</a>.</p>

<h2>Draft with AI</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Describe Your Workflow</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Ensure your Worker is ready via <a href="/docs/automations/connect-cloudflare-automation-worker">Cloudflare Worker Setup</a>, then type a trigger and action in the <strong>Describe it</strong> input bar on <code>/dashboard/automations/</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Draft with AI</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Press <kbd class="tech-kbd">Enter</kbd> or click <strong>Draft with AI</strong> to generate a paused draft ready for <a href="/docs/automations/build-step-workflows">Build Step Workflows</a> and <a href="/docs/automations/review-activate-run-history">Activate and Runs</a>.</p>
    </div>
  </div>
</div>

<h2>Starter Templates Catalog</h2>
<table>
  <thead>
    <tr>
      <th>Template</th>
      <th>Trigger</th>
      <th>Default Mode</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>1. Low Stock Reorder Alert</strong></td>
      <td><code>stock_below_reorder</code></td>
      <td><code>auto</code></td>
    </tr>
    <tr>
      <td><strong>2. Unpaid Invoice Follow-up</strong></td>
      <td><code>invoice_created</code> (3-day delay)</td>
      <td><code>ask</code></td>
    </tr>
    <tr>
      <td><strong>3. New Form Lead Nurture</strong></td>
      <td><code>form_submitted</code></td>
      <td><code>ask</code></td>
    </tr>
    <tr>
      <td><strong>4. Daily 9 PM Digest</strong></td>
      <td>Cron <code>0 21 * * *</code></td>
      <td><code>auto</code></td>
    </tr>
    <tr>
      <td><strong>5. Inbound Enquiry AI Triage</strong></td>
      <td><code>inbox_message_received</code> (AI)</td>
      <td><code>ask</code></td>
    </tr>
    <tr>
      <td><strong>6. Guest Check-out Review Request</strong></td>
      <td><code>stay_checked_out</code> (1-day delay)</td>
      <td><code>ask</code></td>
    </tr>
    <tr>
      <td><strong>7. Expiring Domain Alert</strong></td>
      <td>Cron <code>0 9 * * 1</code></td>
      <td><code>auto</code></td>
    </tr>
    <tr>
      <td><strong>8. Weekly Brand Blog Draft</strong></td>
      <td>Cron <code>0 9 * * 1</code> (AI)</td>
      <td><code>ask</code></td>
    </tr>
  </tbody>
</table>

<h2>Industry Packs</h2>
<ul>
  <li><strong>Restaurant Pack:</strong> 3 templates covering daily snapshots, low-stock ingredient alerts, and guest follow-ups.</li>
  <li><strong>Retail Pack:</strong> 3 templates covering low-stock reorders, unpaid invoice follow-ups, and daily digests.</li>
  <li><strong>Hotel / Stays Pack:</strong> 3 templates covering guest check-out reviews, daily digests, and expiring domains.</li>
  <li><strong>Agency / Freelance Pack:</strong> 4 templates covering unpaid invoices, form leads, AI inbox triage, and weekly blog drafts.</li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do Industry Packs turn on automations immediately?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Adding an Industry Pack installs the included templates as Paused drafts so you can inspect each workflow and activate only what you want.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Which templates use AI provider credits?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Templates marked with the AI badge (Inbound Enquiry AI Triage and Weekly Brand Blog Draft) call your connected AI provider; deterministic templates use zero AI tokens.</p>
    </div>
  </div>
</div>
```

---
title: "Cloudflare Worker Setup"
subtitle: "Connect Cloudflare and deploy your worker"
seo_title: "Automations: Connect Cloudflare and Deploy Your Worker"
slug: connect-cloudflare-automation-worker
description: "Connect your Cloudflare API token, deploy the unified Worker for BusinessKit Cloud Automations, manage AI provider keys, and rotate HMAC signing secrets."
app: automations
collection: "Setup"
type: how-to
order: 2
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/automations/index.tsx
  - src-tauri/src/commands/agents/automations.rs
related:
  - automations/what-is-automations
  - website/connect-cloudflare
  - website/deploy-site
  - automations/review-activate-run-history
faq:
  - q: "Why does Automations ask me to run a full deploy?"
    a: "Your profile's unified Cloudflare Worker handles site routes, inbound email, cron dispatching, and Workflows. Deploying once enables cloud triggers and Test Run."
  - q: "How are calls between the desktop app and the Worker secured?"
    a: "Desktop-to-Worker requests are signed with HMAC-SHA256 using a 64-character secret stored in your profile connections and synced to your Worker."
---

Cloud Automations executes schedules, webhooks, and workflows on your profile's unified Cloudflare Worker. Before activating or test-running workflows from [What Is Automations](/docs/automations/what-is-automations), connect Cloudflare and deploy your Worker.

## Prerequisites

- A Cloudflare API token and Account ID saved in your profile connections (see [Connect Cloudflare](/docs/website/connect-cloudflare))
- One full deployment completed via [Deploy Your Site](/docs/website/deploy-site) so your Worker handles site routes, email, cron dispatching, and Workflows
- At least one AI provider key in **Settings** > **Connections** if you plan to run `ai` steps or **Autonomous Cloud Agent** loops

## Connect Cloudflare and Deploy the Worker

1. Open **Automations** at `/dashboard/automations/`.
2. Wait for the top status banner to check your profile's Cloudflare connection and Worker deployment.
3. If you see **Connect Cloudflare to run Cloud Automations**, click **Connect Cloudflare** to open the Connections modal and enter your Cloudflare API token and Account ID.
4. Once connected, if your Worker is not deployed yet, click **Go to Deploy** to open `/dashboard/deploy/` and run a full site deploy.
5. Return to **Automations** and click **Refresh** to confirm the gate clears and the header shows your active profile timezone.

## Manage Worker Settings, AI Keys, and HMAC Secrets

When the Worker is active, click the gear icon in the header to toggle the **Worker Active** status bar:

| Control | What It Does | When to Use |
| --- | --- | --- |
| **AI Connections** | Opens **Settings** > **Connections** showing how many AI providers are connected | Adding or updating LLM API keys for AI steps |
| **Rotate Secret** | Generates a new 64-character HMAC-SHA256 secret in your database and pushes it to the Worker | Periodic key rotation or after credential changes |
| **Full Deploy** | Navigates to `/dashboard/deploy/` for a complete Worker redeploy | Updating Worker code or syncing configuration |

> **Note:** After rotating secrets or deploying Worker updates, BusinessKit automatically retries brief `401` responses while edge secrets propagate.

## Next

- [Templates and Packs](/docs/automations/use-templates-and-packs): Install starter workflows in one click.
- [Build Step Workflows](/docs/automations/build-step-workflows): Create custom triggers and step sequences.
- [Activate and Runs](/docs/automations/review-activate-run-history): Review drafts and run tests on your Worker.

## Content / CMS HTML Export

```html
<p>Cloud Automations executes schedules, webhooks, and workflows on your profile's unified Cloudflare Worker. Before activating or test-running workflows from <a href="/docs/automations/what-is-automations">What Is Automations</a>, connect Cloudflare and deploy your Worker.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Signed Execution:</strong> Communication between the BusinessKit app and your Cloudflare Worker is authenticated using an HMAC-SHA256 signing secret stored in your profile connections.</p>
  </div>
</div>

<h2>Setup and Deployment Steps</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Connect Cloudflare Account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Connect Cloudflare</strong> on the Automations gate banner (or follow <a href="/docs/website/connect-cloudflare">Connect Cloudflare</a>) and enter your API token and Account ID.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Deploy the Unified Worker</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Go to Deploy</strong> and complete one full deploy via <a href="/docs/website/deploy-site">Deploy Your Site</a> to publish your cron dispatcher, webhook router, and Workflow runner.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Configure AI Keys and Rotate Secrets</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the settings gear button in the Automations header to inspect <strong>AI Connections</strong>, trigger a <strong>Full Deploy</strong>, or <strong>Rotate Secret</strong>, then add workflows via <a href="/docs/automations/use-templates-and-packs">Templates and Packs</a> or <a href="/docs/automations/review-activate-run-history">Activate and Runs</a>.</p>
    </div>
  </div>
</div>

<h2>Worker Settings Controls</h2>
<table>
  <thead>
    <tr>
      <th>Control</th>
      <th>Action</th>
      <th>When to Use</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>AI Connections</strong></td>
      <td>Opens Connections settings and displays connected provider count</td>
      <td>Adding AI provider keys for <code>ai</code> steps</td>
    </tr>
    <tr>
      <td><strong>Rotate Secret</strong></td>
      <td>Generates a 64-char HMAC secret and pushes it to your Worker</td>
      <td>Rotating signing keys without redeploying</td>
    </tr>
    <tr>
      <td><strong>Full Deploy</strong></td>
      <td>Opens <code>/dashboard/deploy/</code></td>
      <td>Pushing updated Worker code and secrets</td>
    </tr>
  </tbody>
</table>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why does Automations ask me to run a full deploy?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Your profile's unified Cloudflare Worker handles site routes, inbound email, cron dispatching, and Workflows. Deploying once enables cloud triggers and Test Run.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are calls between the desktop app and the Worker secured?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Desktop-to-Worker requests are signed with HMAC-SHA256 using a 64-character secret stored in your profile connections and synced to your Worker.</p>
    </div>
  </div>
</div>
```

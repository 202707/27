---
title: "Cloudflare Worker Setup"
subtitle: "Connect Cloudflare and deploy your single unified worker"
seo_title: "Automations: Connect Cloudflare and Deploy Your Unified Worker"
slug: connect-cloudflare-automation-worker
description: "Deploy your profile's single Cloudflare Worker for Cloud Automations, Cloud Bot Routines, AI provider connections, capabilities checks, and HMAC secret rotation."
app: automations
collection: "Setup"
type: how-to
order: 2
created: 2026-12-07
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/automations/index.tsx
  - src-tauri/src/commands/agents/automations.rs
  - src-tauri/src/commands/deploy.rs
  - businesskit-web/src/automation/auth.ts
related:
  - auto-get-started/what-is-automations
  - cloudflare-pages/connect-cloudflare
  - cloudflare-pages/deploy-site
  - auto-run/review-activate-run-history
faq:
  - q: "Do I deploy a separate Worker for Automations or Cloud Bots?"
    a: "No. Each profile deploys a single unified Cloudflare Worker (from the businesskit-web release bundle containing dist/ and server/) that handles public pages, forms, email, Cloud Automations, Cloud Bot Routines, and Worker /mcp."
  - q: "Where do Cloud Automations and Cloud Bots read AI provider API keys?"
    a: "The Worker loads LLM API keys strictly from your profile's Connections table in Turso at runtime. BusinessKit never stores LLM API keys in Cloudflare Worker secrets."
  - q: "How are calls between the desktop app and the Worker authenticated?"
    a: "Desktop-to-Worker requests are signed using canonical HMAC-SHA256 bound to timestamp, HTTP method, path/query, and payload SHA-256 with replay protection."
---

Cloud Automations and Cloud Bot Routines execute schedules, webhooks, and Workflows on your profile's single unified Cloudflare Worker. Connect Cloudflare and complete a full deployment before activating cloud workflows from [What Is Automations](/docs/auto-get-started/what-is-automations).

## Prerequisites

- A Cloudflare API token and Account ID saved in your profile connections (see [Connect Cloudflare](/docs/cloudflare-pages/connect-cloudflare))
- One full deployment completed via [Deploy Site](/docs/cloudflare-pages/deploy-site) so your unified Worker serves site routes, `/api/forms/...`, cron dispatching, Workflows, and `/automation/capabilities`
- At least one AI provider key saved in **Settings** > **Connections** (OpenRouter, Gemini, Anthropic, OpenAI, or Groq)

## Connect Cloudflare and Deploy the Unified Worker

1. Open **Automations** at `/dashboard/automations/`.
2. If you see **Connect Cloudflare to run Cloud Automations**, click **Connect Cloudflare** to add your Cloudflare API token and Account ID.
3. If your Worker is not deployed yet (or needs a newer release with `/automation/capabilities`), click **Go to Deploy** and run a full site deploy at `/dashboard/deploy/`.
4. BusinessKit deploys the `dist/` and `server/` release bundle with only the three required Worker secrets (`TURSO_AUTH_TOKEN`, `ENCRYPTION_SECRET`, `AUTOMATION_SIGNING_SECRET`) and clears any legacy LLM secret names automatically.
5. Return to **Automations** and click **Refresh** to confirm the gate clears and the header shows your active profile timezone.

## Manage AI Connections and HMAC Secrets

When your Worker is active, click the gear icon in the header to toggle the **Worker Active** status bar:

| Control | What It Does | When to Use |
| --- | --- | --- |
| **AI Connections** | Opens **Settings** > **Connections** showing connected provider count | Adding or rotating LLM API keys stored in your profile database |
| **Rotate Secret** | Generates a new 64-character `AUTOMATION_SIGNING_SECRET` in your database and syncs it to Cloudflare | Periodic rotation or revoking older signing keys |
| **Full Deploy** | Navigates to `/dashboard/deploy/` for a complete Worker redeploy | Upgrading Worker capabilities (such as Cloud Bots) |

> **Note:** Desktop-to-Worker calls use canonical HMAC signatures (`timestamp`, HTTP method, request path/query, and body hash) so signed requests cannot be replayed across endpoints.

## Next

- [Templates and Packs](/docs/auto-templates/use-templates-and-packs): Install starter workflows in one click.
- [Build Step Workflows](/docs/auto-workflows/build-step-workflows): Create custom triggers and step sequences.
- [Activate and Runs](/docs/auto-run/review-activate-run-history): Review drafts and run tests on your Worker.

## Content / CMS HTML Export

```html
<p>Cloud Automations and Cloud Bot Routines execute schedules, webhooks, and Workflows on your profile's single unified Cloudflare Worker. Connect Cloudflare and complete a full deployment before activating cloud workflows from <a href="/docs/auto-get-started/what-is-automations">What Is Automations</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>One Worker &amp; Connections-Only AI Keys:</strong> Each profile runs one unified Cloudflare Worker containing your site, APIs, Automations, and Cloud Bot Routines. LLM API keys are read directly from your profile's <strong>Settings &gt; Connections</strong> table and never uploaded as Worker secrets.</p>
  </div>
</div>

<h2>Setup and Deployment Steps</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Connect Cloudflare Account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Connect Cloudflare</strong> on the Automations banner (or follow <a href="/docs/cloudflare-pages/connect-cloudflare">Connect Cloudflare</a>) and enter your API token and Account ID.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Deploy the Unified Worker</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Run a full deploy from <a href="/docs/cloudflare-pages/deploy-site">Deploy Site</a> so your Worker includes Workflows and the signed <code>/automation/capabilities</code> check required by Cloud Bots.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Configure AI Connections and Rotate Secrets</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the settings gear button in the Automations header to verify <strong>AI Connections</strong>, launch a <strong>Full Deploy</strong>, or <strong>Rotate Secret</strong> using canonical HMAC-SHA256 signing.</p>
    </div>
  </div>
</div>

<h2>Worker Controls</h2>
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
      <td>Opens <strong>Settings &gt; Connections</strong></td>
      <td>Adding or updating LLM keys in your profile database</td>
    </tr>
    <tr>
      <td><strong>Rotate Secret</strong></td>
      <td>Rotates 64-char <code>AUTOMATION_SIGNING_SECRET</code></td>
      <td>Refreshing request-bound HMAC credentials</td>
    </tr>
    <tr>
      <td><strong>Full Deploy</strong></td>
      <td>Opens <code>/dashboard/deploy/</code></td>
      <td>Deploying updated Worker code (<code>dist/</code> + <code>server/</code>)</td>
    </tr>
  </tbody>
</table>
```
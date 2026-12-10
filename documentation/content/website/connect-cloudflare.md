---
title: "Connect Cloudflare"
subtitle: "Link Cloudflare Credentials and Custom DNS Zones"
order: 1
app: "website"
category: "Publish"
slug: "connect-cloudflare"
seo_title: "Website: Connecting Cloudflare Workers and Custom Domains"
description: "Connect your Cloudflare account ID and API token to BusinessKit to deploy global edge storefronts, custom domains, and automated SSL certificates."
keywords:
  - "connect cloudflare"
  - "cloudflare api token"
  - "edge worker deployment"
  - "custom domain setup"
faq:
  - q: "What permissions does the Cloudflare API token require?"
    a: "The API token requires Account.Workers Scripts (Edit), Account.Account Settings (Read), and Zone.Workers Routes (Edit) permissions."
  - q: "Where are Cloudflare credentials stored in BusinessKit?"
    a: "Credentials are stored securely in your operating system's native encrypted keychain under profile organization service identifiers."
  - q: "Can you link custom domain names to your deployed website?"
    a: "Yes, connecting Cloudflare lists all active DNS zones in your account, allowing you to attach custom apex or subdomain URLs with automatic SSL."
status: publish
collection: "Publish"
updated: 2026-11-21
---

Connecting your Cloudflare account allows BusinessKit to publish your storefront, links, and public pages directly to Cloudflare's high-speed global edge network. By **linking your Cloudflare Account ID and scoped API token, BusinessKit automates Worker uploads, environment bindings, and custom domain routing**, eliminating manual server maintenance.

Profile organization settings are established in [create your first profile](/docs/get-started/create-first-profile).

## Required Cloudflare Credentials

To establish the deployment pipeline, obtain two identifiers from your Cloudflare dashboard:

| Credential | Source Location | Purpose |
| :--- | :--- | :--- |
| **Account ID** | Cloudflare Dashboard > Overview (right sidebar) | Identifies your organization tenant on Cloudflare Workers |
| **API Token** | My Profile > API Tokens > Create Token | Authorizes BusinessKit to upload worker scripts and bind routes |

Public websites and bio pages deploy directly from [what is link in bio](/docs/link-in-bio/what-is-link-in-bio).

## Step 1: Create a Scoped API Token in Cloudflare

1. Log into your Cloudflare account at `dash.cloudflare.com`.
2. Click the user profile icon in the upper-right corner and select **My Profile**.
3. Select **API Tokens** from the left menu and click **Create Token**.
4. Choose the **Edit Cloudflare Workers** template (or create a custom token with the following permissions):
   - **Account** > **Workers Scripts** > **Edit**
   - **Account** > **Account Settings** > **Read**
   - **Zone** > **Workers Routes** > **Edit** (if routing custom domains)
5. Under **Account Resources**, select your target Cloudflare account.
6. Click **Continue to Summary** and then **Create Token**.
7. Copy the generated token string immediately.

```text
Cloudflare Dashboard > My Profile > API Tokens > Create Token
  ├── Template: Edit Cloudflare Workers
  ├── Permissions: Workers Scripts (Edit) + Routes (Edit)
  └── Generated Token: cF_api_9821xxxxxxxxxxxxxxxxxxxx
```

## Step 2: Connect Credentials in BusinessKit

1. Open **Website** > **Deploy** from the main dashboard sidebar.
2. Under the **Cloudflare Connection** panel, click **Connect Cloudflare**.
3. Paste your 32-character **Account ID**.
4. Paste your secret **API Token**.
5. Click **Verify and Connect**.

BusinessKit communicates with the Cloudflare v4 API to validate permissions and fetch accessible DNS zones. Upon success, your credentials are saved to the OS encrypted keychain.

With your Cloudflare integration verified, you can publish edge workers in [deploy your site](/docs/website/deploy-site).

To monitor deployment versions and production status, visit [check deployment status](/docs/website/check-deployment-status).

## Content / CMS HTML Export

```html
<p>Connecting your Cloudflare account allows BusinessKit to publish your storefront, links, and public pages directly to Cloudflare's high-speed global edge network. By <strong>linking your Cloudflare Account ID and scoped API token, BusinessKit automates Worker uploads, environment bindings, and custom domain routing</strong>, eliminating manual server maintenance.</p>

<p>Profile organization settings are established in <a href="/docs/get-started/create-first-profile">create your first profile</a>.</p>

<h2>Required Cloudflare Credentials</h2>

<p>To establish the deployment pipeline, obtain two identifiers from your Cloudflare dashboard:</p>

<table>
  <thead>
    <tr>
      <th>Credential</th>
      <th>Source Location</th>
      <th>Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Account ID</strong></td>
      <td>Cloudflare Dashboard &gt; Overview (right sidebar)</td>
      <td>Identifies your organization tenant on Cloudflare Workers</td>
    </tr>
    <tr>
      <td><strong>API Token</strong></td>
      <td>My Profile &gt; API Tokens &gt; Create Token</td>
      <td>Authorizes BusinessKit to upload worker scripts and bind routes</td>
    </tr>
  </tbody>
</table>

<p>Public websites and bio pages deploy directly from <a href="/docs/link-in-bio/what-is-link-in-bio">what is link in bio</a>.</p>

<h2>Step 1: Create a Scoped API Token in Cloudflare</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Log into your Cloudflare account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Log into your Cloudflare account at <code>dash.cloudflare.com</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click the user profile icon</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the user profile icon in the upper-right corner and select <strong>My Profile</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select API Tokens from the left</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>API Tokens</strong> from the left menu and click <strong>Create Token</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Choose the Edit Cloudflare Workers template</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the <strong>Edit Cloudflare Workers</strong> template (or create a custom token with the following permissions):</p>
      <ul>
        <li><strong>Account</strong> &gt; <strong>Workers Scripts</strong> &gt; <strong>Edit</strong></li>
        <li><strong>Account</strong> &gt; <strong>Account Settings</strong> &gt; <strong>Read</strong></li>
        <li><strong>Zone</strong> &gt; <strong>Workers Routes</strong> &gt; <strong>Edit</strong> (if routing custom domains)</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Under Account Resources</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under <strong>Account Resources</strong>, select your target Cloudflare account.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Continue to Summary and then</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Continue to Summary</strong> and then <strong>Create Token</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Copy the generated token string immediately</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Copy the generated token string immediately.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Cloudflare Dashboard &gt; My Profile &gt; API Tokens &gt; Create Token
  ├── Template: Edit Cloudflare Workers
  ├── Permissions: Workers Scripts (Edit) + Routes (Edit)
  └── Generated Token: cF_api_9821xxxxxxxxxxxxxxxxxxxx</code></pre>

<h2>Step 2: Connect Credentials in BusinessKit</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Website &gt; Deploy</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Website</strong> &gt; <strong>Deploy</strong> from the main dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Under the Cloudflare Connection panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under the <strong>Cloudflare Connection</strong> panel, click <strong>Connect Cloudflare</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Paste your 32-character Account ID</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Paste your 32-character <strong>Account ID</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Paste your secret API Token</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Paste your secret <strong>API Token</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Verify and Connect</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Verify and Connect</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit communicates with the Cloudflare v4 API to validate permissions and fetch accessible DNS zones. Upon success, your credentials are saved to the OS encrypted keychain.</p>

<p>With your Cloudflare integration verified, you can publish edge workers in <a href="/docs/website/deploy-site">deploy your site</a>.</p>

<p>To monitor deployment versions and production status, visit <a href="/docs/website/check-deployment-status">check deployment status</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What permissions does the Cloudflare API token require?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The API token requires Account.Workers Scripts (Edit), Account.Account Settings (Read), and Zone.Workers Routes (Edit) permissions.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where are Cloudflare credentials stored in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Credentials are stored securely in your operating system's native encrypted keychain under profile organization service identifiers.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you link custom domain names to your deployed website?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, connecting Cloudflare lists all active DNS zones in your account, allowing you to attach custom apex or subdomain URLs with automatic SSL.</p>
    </div>
  </div>
</div>
```

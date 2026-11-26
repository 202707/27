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

```html
<p class="lead">Link your Cloudflare account to deploy serverless edge workers, attach custom domain names, and route global customer traffic.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Edge Speed & SSL</div>
  <p>Connecting Cloudflare automates free SSL certificate provisioning, CDN edge caching, and globally distributed serverless routing.</p>
</div>
```

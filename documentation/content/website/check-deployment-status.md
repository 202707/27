---
title: "Deployment Status"
subtitle: "Monitor Live Worker Status and Release Versions"
order: 3
app: "website"
category: "Publish"
slug: "check-deployment-status"
seo_title: "Website: Checking Deployment Logs and Build Status"
description: "Monitor edge worker health, active deployment versions, custom domain routes, and deployment logs in BusinessKit to ensure 100% storefront availability."
keywords:
  - "deployment status"
  - "cloudflare worker health"
  - "edge deployment logs"
  - "storefront uptime check"
faq:
  - q: "What deployment statuses are reported in BusinessKit?"
    a: "The dashboard reports Deployed (active in production), Updating (in-flight pipeline upload), Failed (error during API transmission), and Not Deployed."
  - q: "How do you verify whether a deployed worker is serving traffic?"
    a: "BusinessKit sends an automated HTTP health check probe to your worker endpoint, verifying 200 OK responses and database connectivity."
  - q: "Can you roll back to an earlier release if an issue occurs?"
    a: "Yes, you can redeploy an earlier bundle release tag from the version dropdown, restoring the previous production script within seconds."
status: publish
collection: "Publish"
updated: 2026-11-21
---

Monitoring your production website deployment guarantees that customers can browse catalog collections and execute checkout orders without disruption. In BusinessKit, the deployment status panel provides **real-time visibility over edge worker health, deployed bundle versions, active custom domains, and timestamped deployment logs**, simplifying site operations.

Deployments are triggered from [deploy your site](/docs/website/deploy-site).

## Status Dashboard Overview

To inspect current production health, navigate to **Website** > **Deploy** from the main navigation sidebar:

```text
[Website Deployment Health]
  ├── Status: Deployed (Live at Edge)
  ├── Public URL: https://businesskit-acme.workers.dev
  ├── Custom Domain: https://store.acme.com (Active SSL)
  ├── Release Version: v2.4.1 (Latest)
  └── Last Deployed: 12 minutes ago by Alex Rivera
```

| Metric / Indicator | Purpose | Expected Value |
| :--- | :--- | :--- |
| **Operational Status** | Real-time health badge | **Deployed (Green)** |
| **Worker Endpoint** | Canonical Cloudflare Workers address | `https://businesskit-{slug}.workers.dev` |
| **Custom Domain Route** | Attached apex domain or subdomain | `https://store.yourdomain.com` |
| **Bundle Version** | Release tag currently running in production | Matches latest release from GitHub releases |
| **Database Binding** | Connection status to remote Turso UserDB | Verified / Connected |

Credentials governing deployment pipelines are managed under [connect Cloudflare](/docs/website/connect-cloudflare).

## Health Checks and Automated Probes

BusinessKit executes diagnostic checks to verify storefront functionality:
1. **HTTP Availability Probe**: Verifies that your edge URL returns a `200 OK` status with fast response times.
2. **Database Pipeline Check**: Confirms that the deployed worker can read product categories and write new orders to your remote profile database.
3. **SSL Certificate Validation**: Verifies that custom domain HTTPS certificates are active and valid.

If an API token expires or Cloudflare returns an error, the status badge shifts to **Failed (Red)** with an explanatory error code, allowing your team to re-verify credentials immediately.

## Monitoring Public Traffic

Once verified active, public visitors access products configured in [what is shop](/docs/shop/what-is-shop).

Track visitor impressions, geographical locations, and device types using [read link and category analytics](/docs/link-in-bio/read-link-category-analytics).

```html
<p class="lead">Inspect real-time deployment build logs, verify DNS propagation, and diagnose build failures directly from the desktop deployment panel.</p>
<h2>Status Indicators</h2>
<ul>
  <li><code>SUCCESS</code>: Worker deployed, DNS verified, live globally.</li>
  <li><code>BUILDING</code>: Asset bundler currently compiling static pages.</li>
  <li><code>FAILED</code>: Build halted due to invalid credentials or DNS conflict.</li>
</ul>
```

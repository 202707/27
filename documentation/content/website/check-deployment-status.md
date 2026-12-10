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

## Content / CMS HTML Export

```html
<p>Monitoring your production website deployment guarantees that customers can browse catalog collections and execute checkout orders without disruption. In BusinessKit, the deployment status panel provides <strong>real-time visibility over edge worker health, deployed bundle versions, active custom domains, and timestamped deployment logs</strong>, simplifying site operations.</p>

<p>Deployments are triggered from <a href="/docs/website/deploy-site">deploy your site</a>.</p>

<h2>Status Dashboard Overview</h2>

<p>To inspect current production health, navigate to <strong>Website</strong> &gt; <strong>Deploy</strong> from the main navigation sidebar:</p>

<pre><code class="language-plaintext">[Website Deployment Health]
  ├── Status: Deployed (Live at Edge)
  ├── Public URL: https://businesskit-acme.workers.dev
  ├── Custom Domain: https://store.acme.com (Active SSL)
  ├── Release Version: v2.4.1 (Latest)
  └── Last Deployed: 12 minutes ago by Alex Rivera</code></pre>

<table>
  <thead>
    <tr>
      <th>Metric / Indicator</th>
      <th>Purpose</th>
      <th>Expected Value</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Operational Status</strong></td>
      <td>Real-time health badge</td>
      <td><strong>Deployed (Green)</strong></td>
    </tr>
    <tr>
      <td><strong>Worker Endpoint</strong></td>
      <td>Canonical Cloudflare Workers address</td>
      <td><code>https://businesskit-{slug}.workers.dev</code></td>
    </tr>
    <tr>
      <td><strong>Custom Domain Route</strong></td>
      <td>Attached apex domain or subdomain</td>
      <td><code>https://store.yourdomain.com</code></td>
    </tr>
    <tr>
      <td><strong>Bundle Version</strong></td>
      <td>Release tag currently running in production</td>
      <td>Matches latest release from GitHub releases</td>
    </tr>
    <tr>
      <td><strong>Database Binding</strong></td>
      <td>Connection status to remote Turso UserDB</td>
      <td>Verified / Connected</td>
    </tr>
  </tbody>
</table>

<p>Credentials governing deployment pipelines are managed under <a href="/docs/website/connect-cloudflare">connect Cloudflare</a>.</p>

<h2>Health Checks and Automated Probes</h2>

<p>BusinessKit executes diagnostic checks to verify storefront functionality:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. HTTP Availability Probe</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>HTTP Availability Probe</strong>: Verifies that your edge URL returns a <code>200 OK</code> status with fast response times.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Database Pipeline Check</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Database Pipeline Check</strong>: Confirms that the deployed worker can read product categories and write new orders to your remote profile database.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. SSL Certificate Validation</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>SSL Certificate Validation</strong>: Verifies that custom domain HTTPS certificates are active and valid.</p>
    </div>
  </div>
</div>

<p>If an API token expires or Cloudflare returns an error, the status badge shifts to <strong>Failed (Red)</strong> with an explanatory error code, allowing your team to re-verify credentials immediately.</p>

<h2>Monitoring Public Traffic</h2>

<p>Once verified active, public visitors access products configured in <a href="/docs/shop/what-is-shop">what is shop</a>.</p>

<p>Track visitor impressions, geographical locations, and device types using <a href="/docs/link-in-bio/read-link-category-analytics">read link and category analytics</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What deployment statuses are reported in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The dashboard reports Deployed (active in production), Updating (in-flight pipeline upload), Failed (error during API transmission), and Not Deployed.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do you verify whether a deployed worker is serving traffic?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit sends an automated HTTP health check probe to your worker endpoint, verifying 200 OK responses and database connectivity.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you roll back to an earlier release if an issue occurs?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can redeploy an earlier bundle release tag from the version dropdown, restoring the previous production script within seconds.</p>
    </div>
  </div>
</div>
```

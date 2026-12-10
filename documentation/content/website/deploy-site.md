---
title: "Deploy Site"
subtitle: "Publish Storefronts and Pages to Edge Workers"
order: 2
app: "website"
category: "Publish"
slug: "deploy-site"
seo_title: "Website: Deploying Your Static Storefront and Edge APIs"
description: "Deploy your e-commerce storefront, link portals, and custom pages to Cloudflare Workers with real-time progress indicators using BusinessKit deploy tools."
keywords:
  - "deploy website"
  - "cloudflare worker deploy"
  - "edge storefront publishing"
  - "businesskit site deployment"
faq:
  - q: "What happens during the site deployment pipeline?"
    a: "BusinessKit downloads the latest pre-compiled edge worker bundle, injects profile database bindings, and uploads the worker to your Cloudflare account."
  - q: "Do you need to install Node.js, npm, or Wrangler to deploy?"
    a: "No, BusinessKit's native Rust backend executes the entire deployment sequence directly via Cloudflare API v4 without requiring local Node or CLI tooling."
  - q: "Can visitors browse products and place orders on the deployed site?"
    a: "Yes, the deployed edge worker renders your public product catalog, processes cart checkouts, and writes order records directly to your profile database."
status: publish
collection: "Publish"
updated: 2026-11-21
---

Publishing your website to Cloudflare Workers provides international visitors with ultra-fast page loads and high reliability. In BusinessKit, the one-click deployment engine **compiles and uploads production edge workers, binds remote Turso database credentials, and configures public endpoints**, all without requiring terminal commands or web servers.

Before deploying, ensure credentials are linked under [connect Cloudflare](/docs/website/connect-cloudflare).

## The Edge Deployment Pipeline

When you trigger a deployment in BusinessKit, the native Rust backend coordinates an automated five-stage pipeline:

```text
[1. Verify Credentials] ──> [2. Fetch Worker Bundle] ──> [3. Upload to Cloudflare] ──> [4. Bind Database] ──> [5. Production Live]
(Keychain check)           (GitHub Releases API)        (Cloudflare Workers API)       (Turso DB credentials)   (Sub-second global edge)
```

| Pipeline Step | Progress % | Operational Action |
| :--- | :--- | :--- |
| **Checking Update** | 5% | Verifies latest release tag against current local worker version |
| **Downloading** | 20% | Retrieves the pre-built, optimized edge worker JavaScript bundle (~200KB) |
| **Uploading** | 60% | Transmits the script via `PUT /accounts/{id}/workers/scripts/{name}` |
| **Registering** | 85% | Binds environment variables: `TURSO_URL`, `TURSO_TOKEN`, `PROFILE_ID` |
| **Finalizing** | 100% | Updates central deployment registry and activates production routing |

The deployed site surfaces catalog merchandise created in [what is shop](/docs/shop/what-is-shop) alongside link hubs from [what is link in bio](/docs/link-in-bio/what-is-link-in-bio).

## Deploying Your Site Step-by-Step

1. Open **Website** > **Deploy** from the main dashboard sidebar.
2. Review the **Target Worker Name** (formatted as `businesskit-{profile-slug}`).
3. Select your **Deployment Mode**:
   - **Project Mode**: Deploys an independent worker dedicated solely to the active profile.
   - **Workspace Mode**: Shared multi-profile routing for agency teams.
4. If linking a custom domain, select your verified DNS zone from the dropdown.
5. Click **Deploy Frontend** to initiate the pipeline.
6. Observe the real-time progress bar as BusinessKit downloads, binds, and pushes the worker.

```text
[Deploying Storefront to Cloudflare]
  ├── Step: Uploading Worker Bundle to Edge (60%)
  ├── Target: businesskit-acme-store.workers.dev
  ├── Bindings: TURSO_URL, PROFILE_ID (Active)
  └── Status: Script uploaded successfully (200 OK)
```

## Production Activation

Once the progress bar reaches 100%, BusinessKit displays your live public production URL (`https://businesskit-{slug}.{account}.workers.dev`) along with any custom domain routes.

Click **Visit Live Site** to preview your live online storefront.

To inspect active deployments and verify edge worker status, visit [check deployment status](/docs/website/check-deployment-status).

## Content / CMS HTML Export

```html
<p>Publishing your website to Cloudflare Workers provides international visitors with ultra-fast page loads and high reliability. In BusinessKit, the one-click deployment engine <strong>compiles and uploads production edge workers, binds remote Turso database credentials, and configures public endpoints</strong>, all without requiring terminal commands or web servers.</p>

<p>Before deploying, ensure credentials are linked under <a href="/docs/website/connect-cloudflare">connect Cloudflare</a>.</p>

<h2>The Edge Deployment Pipeline</h2>

<p>When you trigger a deployment in BusinessKit, the native Rust backend coordinates an automated five-stage pipeline:</p>

<pre><code class="language-plaintext">[1. Verify Credentials] ──&gt; [2. Fetch Worker Bundle] ──&gt; [3. Upload to Cloudflare] ──&gt; [4. Bind Database] ──&gt; [5. Production Live]
(Keychain check)           (GitHub Releases API)        (Cloudflare Workers API)       (Turso DB credentials)   (Sub-second global edge)</code></pre>

<table>
  <thead>
    <tr>
      <th>Pipeline Step</th>
      <th>Progress %</th>
      <th>Operational Action</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Checking Update</strong></td>
      <td>5%</td>
      <td>Verifies latest release tag against current local worker version</td>
    </tr>
    <tr>
      <td><strong>Downloading</strong></td>
      <td>20%</td>
      <td>Retrieves the pre-built, optimized edge worker JavaScript bundle (~200KB)</td>
    </tr>
    <tr>
      <td><strong>Uploading</strong></td>
      <td>60%</td>
      <td>Transmits the script via <code>PUT /accounts/{id}/workers/scripts/{name}</code></td>
    </tr>
    <tr>
      <td><strong>Registering</strong></td>
      <td>85%</td>
      <td>Binds environment variables: <code>TURSO_URL</code>, <code>TURSO_TOKEN</code>, <code>PROFILE_ID</code></td>
    </tr>
    <tr>
      <td><strong>Finalizing</strong></td>
      <td>100%</td>
      <td>Updates central deployment registry and activates production routing</td>
    </tr>
  </tbody>
</table>

<p>The deployed site surfaces catalog merchandise created in <a href="/docs/shop/what-is-shop">what is shop</a> alongside link hubs from <a href="/docs/link-in-bio/what-is-link-in-bio">what is link in bio</a>.</p>

<h2>Deploying Your Site Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Website &gt; Deploy</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Website</strong> &gt; <strong>Deploy</strong> from the main dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Review the Target Worker Name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the <strong>Target Worker Name</strong> (formatted as <code>businesskit-{profile-slug}</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select your Deployment Mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your <strong>Deployment Mode</strong>:</p>
      <ul>
        <li><strong>Project Mode</strong>: Deploys an independent worker dedicated solely to the active profile.</li>
        <li><strong>Workspace Mode</strong>: Shared multi-profile routing for agency teams.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. If linking a custom domain</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If linking a custom domain, select your verified DNS zone from the dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Deploy Frontend to initiate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Deploy Frontend</strong> to initiate the pipeline.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Observe the real-time progress bar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Observe the real-time progress bar as BusinessKit downloads, binds, and pushes the worker.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Deploying Storefront to Cloudflare]
  ├── Step: Uploading Worker Bundle to Edge (60%)
  ├── Target: businesskit-acme-store.workers.dev
  ├── Bindings: TURSO_URL, PROFILE_ID (Active)
  └── Status: Script uploaded successfully (200 OK)</code></pre>

<h2>Production Activation</h2>

<p>Once the progress bar reaches 100%, BusinessKit displays your live public production URL (<code>https://businesskit-{slug}.{account}.workers.dev</code>) along with any custom domain routes.</p>

<p>Click <strong>Visit Live Site</strong> to preview your live online storefront.</p>

<p>To inspect active deployments and verify edge worker status, visit <a href="/docs/website/check-deployment-status">check deployment status</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens during the site deployment pipeline?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit downloads the latest pre-compiled edge worker bundle, injects profile database bindings, and uploads the worker to your Cloudflare account.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do you need to install Node.js, npm, or Wrangler to deploy?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, BusinessKit's native Rust backend executes the entire deployment sequence directly via Cloudflare API v4 without requiring local Node or CLI tooling.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can visitors browse products and place orders on the deployed site?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, the deployed edge worker renders your public product catalog, processes cart checkouts, and writes order records directly to your profile database.</p>
    </div>
  </div>
</div>
```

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

```html
<p class="lead">Publish storefront catalogue updates, blog posts, and documentation with one-click deployment pipelines to Cloudflare Workers.</p>
<h2>Deployment Pipeline Stages</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Package Static Assets</strong>
      <p>Optimizes images, compiles client scripts, and generates static route manifests.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Deploy Edge Worker</strong>
      <p>Uploads edge routing worker and syncs environment secrets.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Purge Global CDN Cache</strong>
      <p>Invalidates stale edge caches so visitors see updated content immediately.</p>
    </div>
  </div>
</div>
```

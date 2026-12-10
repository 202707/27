---
title: "Cloudflare Edge Caching"
subtitle: "Serve Cached Pages at Zero Worker Invocations on Custom Domains"
order: 4
app: "website"
category: "Publish"
slug: "cloudflare-edge-caching"
seo_title: "Deploy: Enabling Free Cloudflare Edge Caching for Your Site"
description: "Reduce Worker invocations and Turso database reads on your free Cloudflare plan by pairing BusinessKit's Cache-Control headers with a free Cloudflare Cache Rule on your custom domain."
keywords:
  - "cloudflare cache rule"
  - "cloudflare edge caching"
  - "reduce worker requests"
  - "businesskit caching"
faq:
  - q: "Do I have to create a Cloudflare Cache Rule for my site to work?"
    a: "No. BusinessKit already serves static assets at zero Worker invocations and caches public pages, docs, llms.txt, and .md endpoints inside your Worker so repeat hits make zero Turso database calls. Adding a Cache Rule is optional if you use a custom domain and want cached dynamic pages to also skip Worker invocation counts."
  - q: "Does a Cloudflare Cache Rule cost extra on a Free Cloudflare account?"
    a: "No. Every Free Cloudflare DNS zone includes free Cache Rules. You do not need KV, R2 cache storage, Durable Objects, or Cache Reserve."
  - q: "Will private dashboard, auth, or API routes ever be cached?"
    a: "No. BusinessKit sends private, no-store, no-cache, must-revalidate on /dashboard, /auth, /api, /account, and /settings, and excluding those prefixes in your Cache Rule guarantees private and mutating requests always reach your Worker."
status: publish
collection: "Publish"
updated: 2026-12-10
---

BusinessKit websites are optimized for Cloudflare's Free tier out of the box. Static assets (`/build/*`, `/assets/*`, `/fonts/*`) bypass your Worker automatically, and public routes (`/`, `/docs/...`, `/blog/...`, `/llms.txt`, `*.md`) already return `Cache-Control` headers plus Worker-side caching so repeat hits make **zero Turso database reads**.

If you attach a **custom domain** on Cloudflare DNS and want cached public pages to also consume **zero Worker invocations** from your 100,000 requests/day Free quota, you can enable a single free **Cloudflare Cache Rule**.

## Built-In Caching vs. Optional Cache Rule

| Traffic Type | Out of the Box (`*.workers.dev` or Custom Domain) | With Custom Domain + Free Cache Rule |
| :--- | :--- | :--- |
| **Static assets** (`/build/*`, `/assets/*`, fonts) | **0 Worker requests**, 0 DB calls | **0 Worker requests**, 0 DB calls |
| **Public pages, Docs, `llms.txt`, `*.md`** | 0 DB calls on cache hits; counts as 1 Worker request (~1 ms CPU) | **0 Worker requests**, 0 DB calls while cached at CDN edge |
| **Private/API paths** (`/api/*`, `/auth/*`, `/dashboard/*`) | Never cached (`no-store`); runs on Worker | Never cached; bypassed straight to Worker |

## Step-by-Step: Add a Free Cache Rule (Custom Domains Only)

> **Note:** Cloudflare Cache Rules apply to **custom domains** proxied through your Cloudflare DNS zone (orange cloud enabled). Default `*.workers.dev` URLs do not use zone Cache Rules and do not need this step.

1. Open your **Cloudflare Dashboard** and select your custom domain zone.
2. Ensure your site's DNS record (`A` / `AAAA` / `CNAME`) is **Proxied** (orange cloud).
3. In the left sidebar, go to **Caching** > **Cache Rules**.
4. Click **Create rule** and name it `BusinessKit Public Edge Cache`.
5. Under **When incoming requests match...**, select **Custom filter expression** and paste:

```text
(not starts_with(http.request.uri.path, "/api") and not starts_with(http.request.uri.path, "/auth") and not starts_with(http.request.uri.path, "/dashboard") and not starts_with(http.request.uri.path, "/account") and not starts_with(http.request.uri.path, "/settings") and not starts_with(http.request.uri.path, "/login") and not starts_with(http.request.uri.path, "/logout"))
```

6. Under **Cache eligibility**, choose **Eligible for cache**.
7. Under **Edge TTL**, choose **Use cache-control header if present, bypass cache if not**.
8. Under **Browser TTL**, choose **Respect origin**.
9. Click **Deploy** to activate the rule.

## How Origin Headers Control Cache Duration

Because the rule respects origin `Cache-Control`, BusinessKit automatically controls how long each route stays cached:

- **Profile home, categories, products, `/llms.txt`:** `s-maxage=300` (5 minutes), `stale-while-revalidate=300`
- **Blog posts, docs/guides/changelog `.md` files, static pages:** `s-maxage=3600` (1 hour), `stale-while-revalidate=300`
- **`/llms-full.txt` catalogs:** `s-maxage=600` (10 minutes), `stale-while-revalidate=300`
- **Dashboard, auth, checkout mutations, and `/api/*`:** `private, no-store, no-cache, must-revalidate` (never cached)

To verify caching is active, inspect response headers on any public page after two requests and look for `cf-cache-status: HIT`. For Worker setup and deployment status, see [deploy site](/docs/website/deploy-site) and [check deployment status](/docs/website/check-deployment-status).

## Content / CMS HTML Export

```html
<p>BusinessKit websites are optimized for Cloudflare's Free tier out of the box. Static assets (<code>/build/*</code>, <code>/assets/*</code>, <code>/fonts/*</code>) bypass your Worker automatically, and public routes (<code>/</code>, <code>/docs/...</code>, <code>/blog/...</code>, <code>/llms.txt</code>, <code>*.md</code>) already return <code>Cache-Control</code> headers plus Worker-side caching so repeat hits make <strong>zero Turso database reads</strong>.</p>

<p>If you attach a <strong>custom domain</strong> on Cloudflare DNS and want cached public pages to also consume <strong>zero Worker invocations</strong> from your 100,000 requests/day Free quota, you can enable a single free <strong>Cloudflare Cache Rule</strong>.</p>

<h2>Built-In Caching vs. Optional Cache Rule</h2>

<table>
  <thead>
    <tr>
      <th>Traffic Type</th>
      <th>Out of the Box (<code>*.workers.dev</code> or Custom Domain)</th>
      <th>With Custom Domain + Free Cache Rule</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Static assets</strong> (<code>/build/*</code>, <code>/assets/*</code>, fonts)</td>
      <td><strong>0 Worker requests</strong>, 0 DB calls</td>
      <td><strong>0 Worker requests</strong>, 0 DB calls</td>
    </tr>
    <tr>
      <td><strong>Public pages, Docs, <code>llms.txt</code>, <code>*.md</code></strong></td>
      <td>0 DB calls on cache hits; counts as 1 Worker request (~1 ms CPU)</td>
      <td><strong>0 Worker requests</strong>, 0 DB calls while cached at CDN edge</td>
    </tr>
    <tr>
      <td><strong>Private/API paths</strong> (<code>/api/*</code>, <code>/auth/*</code>, <code>/dashboard/*</code>)</td>
      <td>Never cached (<code>no-store</code>); runs on Worker</td>
      <td>Never cached; bypassed straight to Worker</td>
    </tr>
  </tbody>
</table>

<h2>Step-by-Step: Add a Free Cache Rule (Custom Domains Only)</h2>

<div data-type="callout" data-variant="info">
  <p><strong>Note:</strong> Cloudflare Cache Rules apply to <strong>custom domains</strong> proxied through your Cloudflare DNS zone (orange cloud enabled). Default <code>*.workers.dev</code> URLs do not use zone Cache Rules and do not need this step.</p>
</div>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Select your custom domain zone</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open your <strong>Cloudflare Dashboard</strong>, select your custom domain zone, and verify its DNS record is <strong>Proxied</strong> (orange cloud).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Create a new Cache Rule</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Go to <strong>Caching</strong> &gt; <strong>Cache Rules</strong>, click <strong>Create rule</strong>, and name it <code>BusinessKit Public Edge Cache</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Exclude private and API paths</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Custom filter expression</strong> and paste:</p>
      <pre><code class="language-plaintext">(not starts_with(http.request.uri.path, "/api") and not starts_with(http.request.uri.path, "/auth") and not starts_with(http.request.uri.path, "/dashboard") and not starts_with(http.request.uri.path, "/account") and not starts_with(http.request.uri.path, "/settings") and not starts_with(http.request.uri.path, "/login") and not starts_with(http.request.uri.path, "/logout"))</code></pre>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Set eligibility and TTLs</div>
    <div data-type="step-content" class="tech-step__content">
      <ul>
        <li><strong>Cache eligibility:</strong> Eligible for cache</li>
        <li><strong>Edge TTL:</strong> Use cache-control header if present, bypass cache if not</li>
        <li><strong>Browser TTL:</strong> Respect origin</li>
      </ul>
      <p>Click <strong>Deploy</strong> to activate the rule.</p>
    </div>
  </div>
</div>

<h2>How Origin Headers Control Cache Duration</h2>

<p>Because the rule respects origin <code>Cache-Control</code>, BusinessKit automatically controls how long each route stays cached:</p>

<ul>
  <li><strong>Profile home, categories, products, <code>/llms.txt</code>:</strong> <code>s-maxage=300</code> (5 minutes), <code>stale-while-revalidate=300</code></li>
  <li><strong>Blog posts, docs/guides/changelog <code>.md</code> files, static pages:</strong> <code>s-maxage=3600</code> (1 hour), <code>stale-while-revalidate=300</code></li>
  <li><strong><code>/llms-full.txt</code> catalogs:</strong> <code>s-maxage=600</code> (10 minutes), <code>stale-while-revalidate=300</code></li>
  <li><strong>Dashboard, auth, checkout mutations, and <code>/api/*</code>:</strong> <code>private, no-store, no-cache, must-revalidate</code> (never cached)</li>
</ul>

<p>To verify caching is active, inspect response headers on any public page after two requests and look for <code>cf-cache-status: HIT</code>. For Worker setup and deployment status, see <a href="/docs/website/deploy-site">deploy site</a> and <a href="/docs/website/check-deployment-status">check deployment status</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do I have to create a Cloudflare Cache Rule for my site to work?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. BusinessKit already serves static assets at zero Worker invocations and caches public pages, docs, llms.txt, and .md endpoints inside your Worker so repeat hits make zero Turso database calls. Adding a Cache Rule is optional if you use a custom domain and want cached dynamic pages to also skip Worker invocation counts.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does a Cloudflare Cache Rule cost extra on a Free Cloudflare account?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Every Free Cloudflare DNS zone includes free Cache Rules. You do not need KV, R2 cache storage, Durable Objects, or Cache Reserve.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Will private dashboard, auth, or API routes ever be cached?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. BusinessKit sends private, no-store, no-cache, must-revalidate on /dashboard, /auth, /api, /account, and /settings, and excluding those prefixes in your Cache Rule guarantees private and mutating requests always reach your Worker.</p>
    </div>
  </div>
</div>
```

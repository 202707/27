---
title: "Publish and Share"
subtitle: "Share public artifact links on your site"
seo_title: "Artifacts: Publish and Share Public Artifact Links"
slug: publish-share-artifacts
description: "Publish reports, slides, carousels, and rendered MP4 videos to public /a/{id} and /a/{slug} web links on your Cloudflare-connected BusinessKit domain."
app: artifacts
collection: "Publish & Share"
type: how-to
order: 6
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/components/artifacts/ArtifactShareModal.tsx
  - src/routes/dashboard/artifacts/index.tsx
  - businesskit-agent/skills/artifacts/SKILL.md
related:
  - artifacts/what-is-artifacts
  - artifacts/edit-comment-export-artifacts
  - website/connect-cloudflare
  - website/deploy-site
faq:
  - q: "What is the difference between /a/{id} and /a/{slug}?"
    a: "The ID link (/a/{id}) is permanent and stays valid even if you rename the artifact or change its custom slug, while /a/{slug} provides a readable alias."
  - q: "Can an agent publish an artifact without my approval?"
    a: "No. When an agent calls artifact_publish, BusinessKit queues an awaiting_approval task so a human must confirm before the artifact becomes public."
---

Publishing an artifact makes it accessible on your connected site at `/a/{id}` and an optional custom `/a/{slug}` path. You can manage publication from the **Share** modal inside [Edit and Export](/docs/artifacts/edit-comment-export-artifacts) or from **Artifact Settings** on `/dashboard/artifacts`.

## Requirements

- A Cloudflare account linked in [Connect Cloudflare](/docs/website/connect-cloudflare) and a deployed Worker from [Deploy Your Site](/docs/website/deploy-site)
- For video artifacts in [Video Compositions](/docs/artifacts/create-video-compositions), a rendered MP4 (`export_url`) generated via **Export** > **Render MP4**

## Two Public URL Paths

| Path | Behavior | When to Share |
| --- | --- | --- |
| `/a/{id}` | Permanent ID link that stays valid if you rename the artifact or change its slug | Long-lived client portals, emails, and bookmarks |
| `/a/{slug}` | Clean custom alias editable in **Share** or **Artifact Settings** | Readable campaign or social links |

## Publish from the Editor or Settings

1. Click **Share** in the editor toolbar (or click the gear icon on any row in `/dashboard/artifacts` to open **Artifact Settings**).
2. Review the **Public link notice**, especially for **Report** artifacts that snapshot customer, order, or finance numbers.
3. Set or edit the **Public URL Slug** (`/a/{slug}`).
4. Click **Publish Publicly** (or switch on **Publish Publicly** in Artifact Settings).
5. Copy the **Permanent Shareable Link** (`/a/{id}`) or the **Slug alias** (`/a/{slug}`), or click the external link icon to open the live page.

## Update, Unpublish, or Archive

- **Republish Latest**: After editing a published artifact, open **Share** and click **Republish Latest** to push the latest draft HTML into `published_html`.
- **Unpublish**: Click **Unpublish** (or toggle **Publish Publicly** off) to disable public access while preserving your draft.
- **Archive**: Click the archive icon on `/dashboard/artifacts` (or toggle archive in **Artifact Settings**) to hide older items from the main table without deleting them.

> **Caution:** Once published, anyone with the link can view the snapshot. Review report numbers before publishing.

## Next

- [Connect Cloudflare](/docs/website/connect-cloudflare): Set up your site hosting account.
- [Deploy Your Site](/docs/website/deploy-site): Deploy your Worker so `/a/{slug}` routes resolve.
- [What Is Artifacts](/docs/artifacts/what-is-artifacts): Review formats and table filters.

## Content / CMS HTML Export

```html
<p>Publishing an artifact makes it accessible on your connected site at <code>/a/{id}</code> and an optional custom <code>/a/{slug}</code> path. Manage publication from <strong>Share</strong> in <a href="/docs/artifacts/edit-comment-export-artifacts">Edit and Export</a> or from <strong>Artifact Settings</strong> on <code>/dashboard/artifacts</code>.</p>

<div data-type="info-card" class="tech-callout tech-callout--warning" role="note">
  <div class="tech-callout__content">
    <p><strong>Public Visibility:</strong> Anyone with a published <code>/a/{id}</code> or <code>/a/{slug}</code> link can view that snapshot. Video artifacts from <a href="/docs/artifacts/create-video-compositions">Video Compositions</a> also require a rendered MP4 <code>export_url</code> before publishing.</p>
  </div>
</div>

<h2>Public Link Paths</h2>
<table>
  <thead>
    <tr>
      <th>URL Path</th>
      <th>Behavior</th>
      <th>Best Use</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>/a/{id}</code></td>
      <td>Permanent ID link that stays valid even when title or slug changes</td>
      <td>Long-lived emails and client bookmarks</td>
    </tr>
    <tr>
      <td><code>/a/{slug}</code></td>
      <td>Readable alias configured in Share or Artifact Settings</td>
      <td>Campaign links and social posts</td>
    </tr>
  </tbody>
</table>

<h2>Publish an Artifact</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Verify Cloudflare &amp; Worker</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Ensure Cloudflare is connected via <a href="/docs/website/connect-cloudflare">Connect Cloudflare</a> and deployed via <a href="/docs/website/deploy-site">Deploy Your Site</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Set a Custom Slug</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Share</strong> or <strong>Artifact Settings</strong> and confirm the <code>/a/{slug}</code> alias.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Publish, Republish, or Unpublish</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Publish Publicly</strong> to go live. After later edits, click <strong>Republish Latest</strong> to update the public snapshot, or <strong>Unpublish</strong> to take it offline.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between /a/{id} and /a/{slug}?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The ID link (<code>/a/{id}</code>) is permanent and stays valid even if you rename the artifact or change its custom slug, while <code>/a/{slug}</code> provides a readable alias.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an agent publish an artifact without my approval?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. When an agent calls <code>artifact_publish</code>, BusinessKit queues an <code>awaiting_approval</code> task so a human must confirm before the artifact becomes public.</p>
    </div>
  </div>
</div>
```

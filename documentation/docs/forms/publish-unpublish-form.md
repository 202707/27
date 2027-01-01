---
title: "Publish Forms"
subtitle: "Make forms live, copy production URLs, or pause intake"
seo_title: "Forms: Publish, Unpublish, and Share Production Links"
slug: publish-unpublish-form
description: "Toggle form publication status live, manage Accepting Responses and Hidden flags, and copy your production /form/ link without localhost URLs."
app: forms
collection: "Publish & Share"
type: how-to
order: 8
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/index.tsx
  - src/components/FormModal.tsx
  - src/lib/public-site-url.ts
  - businesskit-web/src/routes/api/forms/[slug]/submit/index.ts
related:
  - forms-get-started/build-first-form
  - forms-build/edit-delete-form
  - forms-recipes/take-form-offline
  - cloudflare-pages/deploy-site
faq:
  - q: "What is the difference between Published and Accepting Responses?"
    a: "Published controls whether the form route is publicly accessible, while Accepting Responses pauses new submissions without taking the page offline or deleting saved answers."
---

Control when visitors can view and submit your form using the **Published** switch, **Accepting Responses** toggle, and one-click **Copy form link** action.

## Publish and Copy Your Production Link

1. On `/dashboard/forms/`, toggle the **Status** switch on any form row (or open **Form settings** and toggle **Published** on).
2. Confirm your profile site has been deployed via [Deploy Site](/docs/cloudflare-pages/deploy-site) so `/form/<slug>` and `POST /api/forms/<slug>/submit` serve cleanly on your domain.
3. Click **Copy form link** on the form row to copy your production URL (`https://<your-domain>/form/<slug>`).
4. Toggle **Hidden** inside **Form settings** if you want the form excluded from public listings while remaining directly linkable.

## Unpublish or Stop Intake

Switch **Published** off from the forms table at any time to return the form to **Draft**, or turn **Accepting Responses** off inside **Form settings** to pause new responses while keeping historical answers intact.

## Next

- [View Submissions](/docs/forms-responses/view-submissions): Inspect responses in the Submissions viewer.
- [Pause a Form](/docs/forms-recipes/take-form-offline): Take an active campaign form offline cleanly.

## Content / CMS HTML Export

```html
<p>Control when visitors can view and submit your form using the <strong>Published</strong> switch, <strong>Accepting Responses</strong> toggle, and one-click <strong>Copy form link</strong> action.</p>

<h2>Publish and Copy Link</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Toggle Published On</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Use the row status toggle in <code>/dashboard/forms/</code> or switch <strong>Published</strong> on inside <strong>Form settings</strong> (confirm your site is live via <a href="/docs/cloudflare-pages/deploy-site">Deploy Site</a>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Copy Production Share Link</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Copy form link</strong> on the form row to copy your live <code>/form/&lt;slug&gt;</code> URL resolved from your profile domain.</p>
    </div>
  </div>
</div>

<p>To pause intake without losing collected data, see <a href="/docs/forms-recipes/take-form-offline">Pause a Form</a> or review incoming answers in <a href="/docs/forms-responses/view-submissions">View Submissions</a>.</p>
```
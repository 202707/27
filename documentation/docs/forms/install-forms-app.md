---
title: "Install Forms App"
subtitle: "Enable Forms inside your active business profile"
seo_title: "Forms: How to Install the Forms App in BusinessKit"
slug: install-forms-app
description: "Install the Forms app from BusinessKit's Apps catalog to provision forms, questions, submissions, and analytics tables in your active profile database."
app: forms
collection: "Get Started"
type: how-to
order: 2
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/apps/index.tsx
  - src/routes/dashboard/forms/layout.tsx
related:
  - forms-get-started/what-is-forms
  - forms-get-started/build-first-form
  - browse-install/install-app
  - browse-install/upgrade-unlock-premium-apps
faq:
  - q: "Does installing Forms add agent tools too?"
    a: "Yes. Installing Form enables the forms domain across BusinessKit Agents, Bots filters, slash commands (/forms, /create-form, /form-submissions, /form-analytics), and 8 form_* tools."
---

Installing **Form** from the Apps catalog provisions the `forms`, `questions`, `submissions`, and `form_analytics` tables inside your active profile database and unlocks `/dashboard/forms/` plus agent tools in the `forms` domain.

## Install Steps

1. Open **Apps** (`/apps`) from the sidebar.
2. Locate **Form** under **AI & Customer Engagement** (note: premium app installation requires an eligible plan; see [Upgrade Premium Apps](/docs/browse-install/upgrade-unlock-premium-apps)).
3. Click **Install** to provision the Forms tables inside your active profile database.
4. Once installed, the card updates to **Open Form** (`/dashboard/forms`).

## Next

- [Build First Form](/docs/forms-get-started/build-first-form): Create your first form and add questions.
- [What Is Forms](/docs/forms-get-started/what-is-forms): Review builder and analytics capabilities.

## Content / CMS HTML Export

```html
<p>Installing <strong>Form</strong> from the Apps catalog provisions the <code>forms</code>, <code>questions</code>, <code>submissions</code>, and <code>form_analytics</code> tables inside your active profile database and unlocks <code>/dashboard/forms/</code> plus agent tools in the <code>forms</code> domain.</p>

<h2>Install the Form App</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Apps Catalog</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Apps</strong> (<code>/apps</code>) and scroll to <strong>Form</strong> under <strong>AI &amp; Customer Engagement</strong> (requires an active plan eligible for <a href="/docs/browse-install/upgrade-unlock-premium-apps">premium apps</a>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Install</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Install</strong> to initialize Forms inside your active profile database. Once complete, click <strong>Open Form</strong> to launch <code>/dashboard/forms/</code> and begin <a href="/docs/forms-get-started/build-first-form">Build First Form</a>.</p>
    </div>
  </div>
</div>
```
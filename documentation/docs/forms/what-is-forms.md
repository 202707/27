---
title: "What Is Forms"
subtitle: "Collect responses, feedback, and leads directly into your profile"
seo_title: "Forms: Online Form Builder, Submissions, and Analytics"
slug: what-is-forms
description: "Build conversational, card, or classic forms in BusinessKit, collect submissions at public /form/ links or custom components, and inspect funnel analytics."
app: forms
collection: "Get Started"
type: concept
order: 1
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/apps/index.tsx
  - src/routes/dashboard/forms/index.tsx
  - src/routes/dashboard/forms/[id]/edit/index.tsx
  - src-tauri/src/commands/forms.rs
related:
  - forms-get-started/install-forms-app
  - forms-get-started/build-first-form
  - forms-responses/view-submissions
  - forms-responses/read-form-analytics
faq:
  - q: "What layouts can I choose for a BusinessKit form?"
    a: "Form Settings supports Classic, Card, Conversational, and Minimal layouts, plus custom backgrounds, cover images, and custom thank-you behavior."
  - q: "Can AI agents or custom page components create and read forms?"
    a: "Yes. Once Forms is installed, agents have 8 form_* tools (including form_submission_to_crm) and component_create automatically creates backing forms for custom HTML forms."
  - q: "Can forms trigger Cloud Automations when submitted?"
    a: "Yes. Submitting a live form fires the form_submitted event on your deployed Cloudflare Worker so workflows can run automatically."
---

**Forms** is an installable BusinessKit app at `/dashboard/forms/` for building forms and surveys, publishing public `/form/<slug>` links, inspecting field-by-field submissions, and tracking completion funnels inside your active profile database.

## Key Capabilities

- **Visual Question Builder**: Assemble 19 question types (text, email, phone, select, ranking, date, file upload, e-signature, star rating, NPS, statement, and thank-you slide) with live preview at `/dashboard/forms/default/edit/`.
- **Public Share Links & Embedded Components**: Copy your production `/form/<slug>` URL with one click or embed custom HTML components wired automatically to `POST /api/forms/<slug>/submit`.
- **Submission Inspector & Analytics**: Inspect individual responses in the **Submission Details** drawer, review start/completion funnel metrics, and sync respondents directly into **CRM** contacts via agent tools (`/forms`, `/create-form`, `/form-submissions`, `/form-analytics`).

## Next

- [Install Forms App](/docs/forms-get-started/install-forms-app): Add Forms to your active profile.
- [Build First Form](/docs/forms-get-started/build-first-form): Create, edit, and publish your first form.

## Content / CMS HTML Export

```html
<p><strong>Forms</strong> is an installable BusinessKit app at <code>/dashboard/forms/</code> for building forms and surveys, publishing public <code>/form/&lt;slug&gt;</code> links, inspecting field-by-field submissions, and tracking completion funnels inside your active profile database.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Agent &amp; Automation Ready:</strong> Forms supports 8 dedicated agent tools (such as <code>form_create</code>, <code>form_get_summary</code>, and <code>form_submission_to_crm</code>), custom component auto-wiring, and <code>form_submitted</code> Cloud Automation triggers.</p>
  </div>
</div>

<h2>Key Capabilities</h2>
<ul>
  <li><strong>Visual Form Builder:</strong> Configure 19 field types across <strong>Classic</strong>, <strong>Card</strong>, <strong>Conversational</strong>, and <strong>Minimal</strong> layouts.</li>
  <li><strong>Public Links &amp; Native Submit:</strong> Copy production <code>/form/&lt;slug&gt;</code> URLs from the forms table or connect custom HTML components to <code>/api/forms/&lt;slug&gt;/submit</code>.</li>
  <li><strong>Submissions &amp; Analytics:</strong> Search and inspect responses field-by-field in the <strong>Submission Details</strong> slideover and monitor views, starts, completion rates, and NPS breakdowns.</li>
</ul>

<p>Get started in <a href="/docs/forms-get-started/install-forms-app">Install Forms App</a> or follow <a href="/docs/forms-get-started/build-first-form">Build First Form</a>.</p>
```
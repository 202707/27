---
title: "View Submissions"
subtitle: "Search answers and inspect every field in the detail drawer"
seo_title: "Forms: View and Inspect Form Submissions in BusinessKit"
slug: view-submissions
description: "Browse collected responses in the Submissions table, search answers, inspect every question and UTM metadata in Submission Details, and sync leads to CRM."
app: forms
collection: "Responses"
type: how-to
order: 11
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/[id]/submissions/index.tsx
  - src/components/forms/SubmissionDetailSlideOver.tsx
  - src-tauri/src/commands/agents/tools/forms.rs
related:
  - forms-responses/read-form-analytics
  - forms-get-started/what-is-forms
  - crm-contacts/add-contact
faq:
  - q: "How do I read full long-text answers without truncation?"
    a: "Click any submission row to open the Submission Details drawer, which renders every question answer in full with one-click copy buttons, clickable URLs/emails, and Next/Prev navigation."
  - q: "Can agents turn form submissions into CRM contacts?"
    a: "Yes. Agents and Bots can call form_submission_to_crm (or /form-submissions) to upsert respondents into CRM Contacts and log a timeline note idempotently."
---

Inspect every response submitted through public `/form/<slug>` links or custom components connected to `/api/forms/<slug>/submit`.

## Browse and Search Responses

1. On `/dashboard/forms/`, click the **View Submissions** inbox icon on your form row (or switch to **Submissions** inside the form builder).
2. Review up to 25 rows per page showing submission status (`submitted` or `partial`), timestamp, and the first question columns.
3. Type any answer text, status, or country in the search box to filter submissions right away.

## Inspect Full Responses in Submission Details

1. Click any table row to open the **Submission Details** drawer.
2. Read complete untruncated answers mapped directly to their question titles, copy any field value, or click detected URLs and email addresses.
3. Check attached session metadata including duration, device/OS/browser, city/country, and UTM attribution, and step between entries with **Prev** and **Next**.

## Next

- [Form Analytics](/docs/forms-responses/read-form-analytics): Measure starts, completions, and completion duration.
- [Add a Contact](/docs/crm-contacts/add-contact): Manage CRM contacts converted from submissions.

## Content / CMS HTML Export

```html
<p>Inspect every response submitted through public <code>/form/&lt;slug&gt;</code> links or custom components connected to <code>/api/forms/&lt;slug&gt;/submit</code>.</p>

<h2>Review Submissions &amp; Field Details</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Submissions</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>View Submissions</strong> on any form row in <code>/dashboard/forms/</code>, then search by answer text, status (<code>submitted</code> or <code>partial</code>), or country.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Inspect Full Field Answers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click any row to open the <strong>Submission Details</strong> slideover with full untruncated answers, one-click field copy, clickable links/emails, device/geo/UTM metadata, and <strong>Prev</strong> / <strong>Next</strong> row controls.</p>
    </div>
  </div>
</div>

<p>Analyze conversion rates in <a href="/docs/forms-responses/read-form-analytics">Form Analytics</a> or ask an agent via <code>/form-submissions</code> to sync qualified respondents to <a href="/docs/crm-contacts/add-contact">CRM Contacts</a>.</p>
```
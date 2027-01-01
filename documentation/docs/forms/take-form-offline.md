---
title: "Pause a Form"
subtitle: "Stop accepting submissions while keeping saved answers"
seo_title: "Forms: Take a Form Offline or Pause Responses cleanly"
slug: take-form-offline
description: "Close submissions at the end of a campaign by toggling Accepting Responses or Published off without deleting historical form answers or analytics."
app: forms
collection: "Recipes"
type: how-to
order: 16
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/index.tsx
  - src/components/FormModal.tsx
related:
  - forms-publish/publish-unpublish-form
  - forms-build/edit-delete-form
  - forms-responses/view-submissions
---

When an application window closes or a campaign ends, you can stop new submissions without deleting past entries or losing analytics.

## Option 1: Pause Intake (Keep Form Page Reachable)

1. Open `/dashboard/forms/` and click **Form settings** on the form row.
2. Toggle **Accepting Responses** off and click **Save**.
3. Visitors opening `/form/<slug>` cannot submit new answers, while existing submissions stay viewable.

## Option 2: Unpublish to Draft

Toggle the **Published** switch off directly in the forms table (or inside **Form settings**) to take the public `/form/<slug>` page completely offline while preserving all questions, analytics, and collected submissions.

## Next

- [View Submissions](/docs/forms-responses/view-submissions): Export or review collected answers.
- [Edit & Delete](/docs/forms-build/edit-delete-form): Reopen, rename, or permanently remove the form later.

## Content / CMS HTML Export

```html
<p>When an application window closes or a campaign ends, you can stop new submissions without deleting past entries or losing analytics.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Option 1: Turn Accepting Responses Off</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Form settings</strong> from <code>/dashboard/forms/</code>, switch <strong>Accepting Responses</strong> off, and click <strong>Save</strong>. Past responses and analytics stay intact.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Option 2: Unpublish to Draft</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle the row's <strong>Published</strong> switch off to take <code>/form/&lt;slug&gt;</code> offline while keeping every submission in <a href="/docs/forms-responses/view-submissions">View Submissions</a>.</p>
    </div>
  </div>
</div>
```
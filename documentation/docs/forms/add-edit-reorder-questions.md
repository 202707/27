---
title: "Form Questions"
subtitle: "Add, edit, duplicate, and reorder form fields"
seo_title: "Forms: Add, Edit, and Reorder Questions in the Form Builder"
slug: add-edit-reorder-questions
description: "Configure 19 question types in BusinessKit's visual form builder, set required validation, options, placeholders, and Thank You Slide redirects, and reorder steps."
app: forms
collection: "Build Forms"
type: how-to
order: 6
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/[id]/edit/index.tsx
  - src-tauri/src/commands/forms.rs
related:
  - forms-build/create-form
  - forms-build/edit-delete-form
  - forms-publish/publish-unpublish-form
faq:
  - q: "Which question types are available in the Form Builder?"
    a: "BusinessKit supports 19 types: Statement, Short Text, Long Text, Number, Email, Phone, Website URL, Address, Contact Info, Single Select, Multi Select, Dropdown, Ranking, Date, File Upload, Signature, Star Rating, NPS Scale (0-10), and Thank You Slide."
---

The visual Form Builder (`/dashboard/forms/default/edit/`) displays your question list on the left, live preview in the center, and field settings on the right.

## Supported Question Types

- **Text & Contact**: `Statement`, `Short Text`, `Long Text`, `Number`, `Email`, `Phone`, `Website URL`, `Address`, `Contact Info`
- **Choices & Ranking**: `Single Select`, `Multi Select`, `Dropdown`, `Ranking`
- **Ratings, Media & Dates**: `Date`, `File Upload`, `Signature`, `Star Rating`, `NPS Scale` (`0–10`)
- **Completion**: `Thank You Slide` (custom title, message, CTA button or redirect delay, confetti, and social share toggles)

## Add, Edit, and Reorder Questions

1. Click **Edit** on a form row from `/dashboard/forms/` to open the builder.
2. Pick a field from the question catalog to insert it, then select it to edit **Title**, **Description**, **Placeholder**, **Label**, **Button Text**, **Required**, or **Options** (for select/dropdown/ranking types).
3. Duplicate or move questions up and down to set the exact order visitors see.
4. Click **Save** to persist all question changes (`update_form_questions`) to your profile database.

## Next

- [Publish Forms](/docs/forms-publish/publish-unpublish-form): Make your finished form live.
- [View Submissions](/docs/forms-responses/view-submissions): Inspect submitted answers mapped to each question.

## Content / CMS HTML Export

```html
<p>The visual Form Builder (<code>/dashboard/forms/default/edit/</code>) displays your question list on the left, live preview in the center, and field settings on the right.</p>

<h2>Question Builder Workflow</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Insert Question Types</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose from 19 built-in blocks including text inputs, <code>Contact Info</code>, <code>Single Select</code>, <code>Multi Select</code>, <code>Dropdown</code>, <code>Ranking</code>, <code>Date</code>, <code>File Upload</code>, <code>Signature</code>, <code>Star Rating</code>, <code>NPS Scale</code>, and <code>Thank You Slide</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Configure Details &amp; Validation</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update question copy, choice options, placeholders, <strong>Required</strong> toggles, and completion redirects or confetti in the details panel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Reorder and Save</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Arrange question positions and click <strong>Save</strong>. Ready to go live? Continue to <a href="/docs/forms-publish/publish-unpublish-form">Publish Forms</a>.</p>
    </div>
  </div>
</div>
```
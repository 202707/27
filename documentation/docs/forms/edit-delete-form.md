---
title: "Edit & Delete"
subtitle: "Update form metadata, slugs, layouts, or remove a form"
seo_title: "Forms: Edit Form Settings, Slugs, Layouts, and Delete Forms"
slug: edit-delete-form
description: "Update a form's title, description, custom slug, layout style, cover media, and response settings in Form Settings, or permanently delete unused forms."
app: forms
collection: "Build Forms"
type: how-to
order: 5
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/components/FormModal.tsx
  - src/routes/dashboard/forms/index.tsx
  - src-tauri/src/commands/forms.rs
related:
  - forms-build/create-form
  - forms-build/add-edit-reorder-questions
  - forms-publish/publish-unpublish-form
faq:
  - q: "What happens if I delete a form?"
    a: "Deleting a form removes the form, its questions, and all collected submissions permanently and cannot be undone."
---

Adjust a form's title, public URL `slug`, layout preset, cover image, and notification settings from **Form Settings**, or delete forms you no longer need.

## Edit Form Settings

1. On `/dashboard/forms/`, click the **Form settings** gear icon on any row (or open settings inside the form builder toolbar).
2. Update any of the following fields:
   - **Title** & **Description**
   - **Slug**: Clean URL identifier for `/form/<slug>` (saving persists slug updates immediately)
   - **Layout**: `Classic`, `Card`, `Conversational`, or `Minimal`
   - **Image URL** & **Background**
   - **Published**, **Accepting Responses**, **Hidden**, and **Email Notification**
3. Click **Save**.

## Delete a Form

> **Caution:** Deleting a form permanently deletes the form, its questions, and all collected submissions.

1. On `/dashboard/forms/`, click the delete (trash) icon on the form row.
2. Confirm **Delete** in the **Delete Form?** confirmation modal.

## Next

- [Form Questions](/docs/forms-build/add-edit-reorder-questions): Add, edit, duplicate, and reorder form questions.
- [Publish Forms](/docs/forms-publish/publish-unpublish-form): Control live visibility and response acceptance.

## Content / CMS HTML Export

```html
<p>Adjust a form's title, public URL <code>slug</code>, layout preset, cover image, and notification settings from <strong>Form Settings</strong>, or delete forms you no longer need.</p>

<h2>Edit Form Settings</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Form Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>Form settings</strong> button on any table row in <code>/dashboard/forms/</code> or inside the builder top bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Customize Slug, Layout &amp; Controls</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Edit <strong>Title</strong>, <strong>Description</strong>, <strong>Slug</strong> (for <code>/form/&lt;slug&gt;</code>), <strong>Layout</strong> (<code>Classic</code>, <code>Card</code>, <code>Conversational</code>, or <code>Minimal</code>), <strong>Image URL</strong>, <strong>Background</strong>, and toggles for <strong>Published</strong>, <strong>Accepting Responses</strong>, <strong>Hidden</strong>, and <strong>Email Notification</strong>, then save.</p>
    </div>
  </div>
</div>

<div data-type="info-card" class="tech-callout tech-callout--warning" role="note">
  <div class="tech-callout__content">
    <p><strong>Caution:</strong> Deleting a form from the table permanently removes the form, all questions, and every recorded submission. Consider toggling <strong>Accepting Responses</strong> or <strong>Published</strong> off instead—see <a href="/docs/forms-publish/publish-unpublish-form">Publish Forms</a>.</p>
  </div>
</div>
```
---
title: "Create a Form"
subtitle: "Create standalone forms or generate them with AI agents"
seo_title: "Forms: Create a Form in BusinessKit Dashboard or via Agent"
slug: create-form
description: "Create new forms in BusinessKit via the dashboard modal, Form Settings layouts, or the /create-form agent command with automatic unique slug generation."
app: forms
collection: "Build Forms"
type: how-to
order: 4
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/index.tsx
  - src/components/FormModal.tsx
  - src-tauri/src/commands/forms.rs
  - src-tauri/src/commands/agents/tools/forms.rs
related:
  - forms-get-started/build-first-form
  - forms-build/edit-delete-form
  - forms-build/add-edit-reorder-questions
faq:
  - q: "How are form URL slugs generated when creating a form?"
    a: "The modal generates a lowercase URL slug from your title (appending a short timestamp suffix), which you can customize anytime inside Form Settings."
---

You can create a new form directly from `/dashboard/forms/` or ask an agent in Agents/Bots using `/create-form` (`form_create`).

## Create a Form in the Dashboard

1. Open **Forms** (`/dashboard/forms/`).
2. Click **+ New Form**.
3. Enter a descriptive **Form Title** and click **Create Form** (or press `Enter`).
4. BusinessKit saves the form as a draft and navigates directly to the visual builder where you add questions and save changes.

## Dashboard Metrics Overview

When your profile has one or more forms, the top of `/dashboard/forms/` displays four summary counters:

- **Total Forms**: Lifetime count across drafts and live forms.
- **Published**: Forms currently live (`published = true`).
- **Total Submissions**: Cumulative responses collected across all forms.
- **Draft Forms**: Forms not yet published publicly.

## Next

- [Edit & Delete](/docs/forms-build/edit-delete-form): Rename slugs, adjust layouts, or delete old forms.
- [Form Questions](/docs/forms-build/add-edit-reorder-questions): Add and reorder question types.

## Content / CMS HTML Export

```html
<p>You can create a new form directly from <code>/dashboard/forms/</code> or ask an agent in Agents/Bots using <code>/create-form</code> (<code>form_create</code>).</p>

<h2>Create in the Dashboard</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Click + New Form</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <code>/dashboard/forms/</code> and click <strong>+ New Form</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Name and Launch Builder</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a <strong>Form Title</strong> and click <strong>Create Form</strong> to open the question builder immediately. Customize your slug and layout later in <a href="/docs/forms-build/edit-delete-form">Edit &amp; Delete</a> or add fields in <a href="/docs/forms-build/add-edit-reorder-questions">Form Questions</a>.</p>
    </div>
  </div>
</div>

<h2>Overview Metrics</h2>
<ul>
  <li><strong>Total Forms</strong> &amp; <strong>Published</strong>: Track active vs. lifetime forms.</li>
  <li><strong>Total Submissions</strong> &amp; <strong>Draft Forms</strong>: Monitor aggregate intake and unpublished drafts.</li>
</ul>
```
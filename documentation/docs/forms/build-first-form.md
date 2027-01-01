---
title: "Build First Form"
subtitle: "Create, configure questions, publish, and copy your share link"
seo_title: "Forms: Build and Publish Your First Form in BusinessKit"
slug: build-first-form
description: "Step-by-step walkthrough to create your first form, add and arrange questions in the visual builder, publish it live, and copy your production /form/ link."
app: forms
collection: "Get Started"
type: how-to
order: 3
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/index.tsx
  - src/routes/dashboard/forms/[id]/edit/index.tsx
  - src/components/FormModal.tsx
related:
  - forms-build/create-form
  - forms-build/add-edit-reorder-questions
  - forms-publish/publish-unpublish-form
  - forms-responses/view-submissions
faq:
  - q: "Where does clicking Copy form link point?"
    a: "It builds your production URL using your configured custom domain or profile public site base (<siteBase>/form/<slug>), avoiding localhost URLs."
---

Go from an empty Forms dashboard to a live public form in a few minutes inside your installed **Form** workspace.

## Step-by-Step Walkthrough

1. Open `/dashboard/forms/` and click **+ New Form** (or **Create your first form** on an empty profile).
2. Enter a **Form Title** (for example, `Contact Form`) and click **Create Form**—BusinessKit opens the visual form builder right away.
3. Add fields from the left **Questions** panel (for example, **Short Text** for name, **Email**, and **Long Text** for message), toggle **Required** on mandatory questions, and customize the **Thank You Slide**.
4. Click **Save**, then click **Form settings** (the settings gear in the builder or forms table) if you want to adjust the URL `slug`, pick a layout (`Classic`, `Card`, `Conversational`, or `Minimal`), or enable email notifications.
5. Toggle **Published** on, return to `/dashboard/forms/`, and click **Copy form link** on the form row to copy your live `/form/<slug>` URL.

## Next

- [Create a Form](/docs/forms-build/create-form): Detailed creation options and layout modes.
- [View Submissions](/docs/forms-responses/view-submissions): Search and inspect collected answers.

## Content / CMS HTML Export

```html
<p>Go from an empty Forms dashboard to a live public form in a few minutes inside your installed <strong>Form</strong> workspace.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Create the Form</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <code>/dashboard/forms/</code>, click <strong>+ New Form</strong> (or <strong>Create your first form</strong>), enter a title, and click <strong>Create Form</strong> to launch the builder.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Add Questions &amp; Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add inputs such as <strong>Short Text</strong>, <strong>Email</strong>, and <strong>Long Text</strong>, mark required questions, customize your <strong>Thank You Slide</strong>, and optionally adjust <code>slug</code> or layout inside <strong>Form settings</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Publish &amp; Copy Production Link</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Publish the form and click <strong>Copy form link</strong> in the table row to copy your production <code>/form/&lt;slug&gt;</code> URL. Inspect incoming responses anytime in <a href="/docs/forms-responses/view-submissions">View Submissions</a>.</p>
    </div>
  </div>
</div>
```
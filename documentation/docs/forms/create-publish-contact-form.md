---
title: "Contact Form"
subtitle: "Build a contact form and sync leads into CRM"
seo_title: "Forms: Create and Publish a Contact Form in BusinessKit"
slug: create-publish-contact-form
description: "Create a contact form with Name, Email, and Message questions, publish your production /form/ link or embedded page block, and capture CRM leads."
app: forms
collection: "Recipes"
type: how-to
order: 14
created: 2026-12-30
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/forms/index.tsx
  - src/routes/dashboard/forms/[id]/edit/index.tsx
  - src-tauri/src/commands/agents/tools/forms.rs
related:
  - forms-get-started/build-first-form
  - forms-publish/publish-unpublish-form
  - forms-responses/view-submissions
  - crm-contacts/add-contact
---

Launch a live contact form in under 5 minutes and route incoming inquiries straight into your CRM.

## Step 1: Create the Form in Forms

On `/dashboard/forms/`, click **+ New Form**, name it `Contact Us`, and click **Create Form**.

## Step 2: Add Contact Fields

Insert **Short Text** (`Full Name`, required), **Email** (`Work Email`, required), optional **Phone**, and **Long Text** (`How can we help?`), customize the **Thank You Slide**, and click **Save**.

## Step 3: Publish and Share (or Embed via Component)

Open **Form settings** to set a clean `slug` (such as `contact`), enable **Published** and **Accepting Responses**, save, and click **Copy form link** from the forms table. (Alternatively, ask an agent to create a custom contact section using `component_create`—it automatically creates and wires `/api/forms/<slug>/submit`.)

## Step 4: Sync Inquiries to CRM

Inspect submissions in [View Submissions](/docs/forms-responses/view-submissions), or ask an agent with `/form-submissions` to convert submissions into CRM contacts using `form_submission_to_crm` (`form:<slug>` tag + timeline activity).

## Content / CMS HTML Export

```html
<p>Launch a live contact form in under 5 minutes and route incoming inquiries straight into your CRM.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Create the Form</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On <code>/dashboard/forms/</code>, click <strong>+ New Form</strong>, title it <code>Contact Us</code>, and click <strong>Create Form</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Add Contact Questions</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add <strong>Short Text</strong> (Name), <strong>Email</strong> (required), and <strong>Long Text</strong> (Message), set a <strong>Thank You Slide</strong>, and click <strong>Save</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Publish &amp; Share Link</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enable <strong>Published</strong> and <strong>Accepting Responses</strong> in <strong>Form settings</strong> and copy your live <code>/form/&lt;slug&gt;</code> URL—or embed a custom component wired to <code>/api/forms/&lt;slug&gt;/submit</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 4: Review &amp; Sync Leads</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Read entries in <a href="/docs/forms-responses/view-submissions">View Submissions</a> or sync respondents to <a href="/docs/crm-contacts/add-contact">CRM Contacts</a> via <code>form_submission_to_crm</code>.</p>
    </div>
  </div>
</div>
```
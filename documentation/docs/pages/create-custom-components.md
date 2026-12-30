---
title: "Create Custom Components"
subtitle: "Author scoped HTML blocks with automatic form wiring"
seo_title: "Pages: Author Scoped HTML Components and Connected Forms"
slug: create-custom-components
description: "Build custom page components in user_components with scoped CSS, editable data-field hooks, and automatic backing native Forms for /api/forms/[slug]/submit."
app: pages
collection: "Custom Components"
type: how-to
order: 1
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/agents/tools/pages.rs
  - businesskit-agent/src/tools/pages.ts
  - businesskit-web/src/routes/api/forms/[slug]/submit/index.ts
  - businesskit-web/src/components/pagex/registry.tsx
related:
  - pg-sections/section-blueprint-schemas
  - pg-components/manage-component-library
  - forms-get-started/what-is-forms
  - forms-responses/view-submissions
faq:
  - q: "What happens if my custom component includes a <form> element?"
    a: "When you save a custom component via component_create containing a <form> (or form_questions), BusinessKit automatically creates and publishes a native backing form in Forms and wires action='/api/forms/<slug>/submit' with data-bk-form-id and data-bk-form-slug."
  - q: "Do custom component form submissions show up in the Forms app?"
    a: "Yes. Visitors submitting custom component forms post to POST /api/forms/[slug]/submit, storing answers inside native submissions and form_analytics tables and firing active form_submitted automations."
---

When native blocks do not match a specific design, you or an agent can build reusable HTML and CSS blocks in `user_components` using `component_create`.

## Component Requirements

1. **Scoped CSS**: Scope every rule under a unique component class (for example, `.comp-lead-box { ... }`) using theme tokens (`var(--surface-1)`, `var(--surface-2)`, `var(--accent)`, `var(--text-primary)`).
2. **In-Place Fields**: Add `contenteditable="true"` and `data-field="[name]"` to editable text nodes.
3. **Structured Buttons**: Wrap interactive links around buttons with `data-field` attributes so link targets stay editable.
4. **Automatic Backing Form**: If the component contains a `<form>` with inputs, textareas, or selects (or passes `form_questions`), `component_create` automatically creates and publishes a native form in **Forms** first and injects `data-bk-form-id`, `data-bk-form-slug`, `action="/api/forms/<slug>/submit"`, and `method="POST"` into the component HTML.

## How Custom Form Submissions Work Live

On your deployed site, any component wired to `/api/forms/<slug>/submit` automatically submits asynchronously via `fetch`, displays inline validation and thank-you feedback, records responses inside **Forms** > **Submissions**, and triggers any active `form_submitted` Cloud Automations.

## Next

- [Section Blueprint Schemas](/docs/pg-sections/section-blueprint-schemas): Learn category schemas before generating components.
- [View Submissions](/docs/forms-responses/view-submissions): Inspect responses collected from custom components.

## Content / CMS HTML Export

```html
<p>When native blocks do not match a specific design, you or an agent can build reusable HTML and CSS blocks in <code>user_components</code> using <code>component_create</code>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Automatic Backing Forms:</strong> Components containing a <code>&lt;form&gt;</code> or <code>form_questions</code> automatically provision a published record in <strong>Forms</strong> and bind <code>action="/api/forms/&lt;slug&gt;/submit"</code>, <code>data-bk-form-id</code>, and <code>data-bk-form-slug</code> so submissions persist in your database and trigger <code>form_submitted</code> workflows.</p>
  </div>
</div>

<h2>Authoring Workflow</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Inspect Category Blueprints</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Call <code>page_get_section_schema</code> for the target category (including <code>Lead Capture</code>) before authoring markup.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Write Scoped HTML, CSS, and Fields</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Use theme variables, <code>data-field</code> attributes, and semantic <code>&lt;form&gt;</code> controls when collecting visitor responses.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Save and Attach to Pages</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Run <code>component_create</code> to save the block (and auto-wire any backing form), then insert it from the Custom tab or view collected entries in <a href="/docs/forms-responses/view-submissions">View Submissions</a>.</p>
    </div>
  </div>
</div>
```
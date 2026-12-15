---
title: "Create New Page"
slug: "create-new-page"
seo_title: "Pages: How to Create and Configure Website Pages in BusinessKit"
summary: "Create pages manually through the dashboard form or trigger autonomous creation with agent slash commands."
excerpt: "Learn how to create a new website page, define URL slugs, and configure base metadata."
status: "published"
order_index: 2
collection_id: "col_pg_start"
---

# Create New Page

Adding a new page creates a dedicated URL route and canvas inside your workspace.

## Creation Options

1. **Dashboard Form**: Navigate to `/dashboard/pages` and click **New Page**. Specify page title, slug, and optional excerpt.
2. **AI Slash Command**: In any agent chat session, type `/create-page [topic]` to create a complete page with tailored copy.

## Content / CMS HTML Export

```html
<h2>Page Setup Workflow</h2>
<p>Creating a page establishes its primary database record, default layout settings, and unique URL path.</p>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Open the Pages Dashboard</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Go to <strong>Pages</strong> in your left navigation menu to view your existing landing pages and drafting status.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Enter Title and Slug</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>New Page</strong>. Provide a descriptive title and customize the alphanumeric slug (e.g. <code>pricing-2026</code> or <code>features</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Initialize Canvas</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Submit the form to transition immediately into the Visual Builder editor canvas.</p>
    </div>
  </div>
</div>
<h2>Setup Rules</h2>
<ul data-type="taskList" class="task-list tech-task-list">
  <li data-type="taskItem" class="tech-task-item" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Slugs must be alphanumeric with hyphens or underscores (no spaces or special characters)</p></div></li>
  <li data-type="taskItem" class="tech-task-item" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>New pages default to draft status so you can safely assemble content before publishing</p></div></li>
</ul>
<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I change a page slug after creating it?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Slugs can be edited in the page settings modal. Remember to update any external links pointing to the previous URL.</p>
    </div>
  </div>
</div>
```

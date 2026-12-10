---
title: "Manage Component Library"
slug: "manage-component-library"
seo_title: "Pages: Organizing Reusable User Components and Custom Blocks"
summary: "Manage your profile's user_components catalog, update styles globally, and organize components by category tab."
excerpt: "Organize, update, and reuse custom component blocks across multiple landing pages in your profile."
status: "published"
order_index: 2
collection_id: "col_pg_components"
---

# Manage Component Library

Your profile maintains a central library of custom components stored in the `user_components` table.

## Key Management Functions

- **Catalog Listing**: Inspect all saved components using `component_list` or the visual builder drawer.
- **Global Updates**: Editing a component definition updates all pages referencing that component block.
- **Category Tabs**: Organizing components into categories (`Hero`, `Features`, `Conversion`, `Content`) ensures they appear in the corresponding editor drawer tabs.

## Content / CMS HTML Export

```html
<h2>Managing Reusable Blocks</h2>
<p>Centralized component storage allows teams to maintain design consistency across dozens of landing pages.</p>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. List Profile Components</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Call <code>component_list</code> or browse the custom component tab in the visual page editor.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Modify HTML &amp; Styles</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update component markup or CSS to propagate improvements across all pages using that block.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Deprecate or Replace</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Remove deprecated blocks safely without breaking published page layouts.</p>
    </div>
  </div>
</div>
<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are components shared across profiles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Components are scoped to your active profile database to prevent accidental style collisions between different businesses.</p>
    </div>
  </div>
</div>
```

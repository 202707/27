---
title: "Create Custom Components"
slug: "create-custom-components"
seo_title: "Pages: Authoring Scoped HTML, CSS, and Editable Component Blocks"
summary: "Build bespoke components tailored to unique business requirements and store them in your user_components library."
excerpt: "Author bespoke custom blocks with scoped CSS, contenteditable fields, and field schemas in user_components."
status: "published"
order_index: 1
collection_id: "col_pg_components"
---

# Create Custom Components

When native sections don't fit a specific design requirement, build bespoke blocks using `component_create`.

## Component Requirements

1. **Scoped CSS**: Wrap all CSS rules under a unique component container class (e.g. `.comp-roi-calculator { ... }`).
2. **In-Place Fields**: Add `contenteditable="true"` and `data-field="[name]"` to editable text nodes.
3. **Structured Button Wrapping**: Wrap buttons with `<a href="#" data-field="btnUrl" data-element-type="link"><button data-field="btn" data-element-type="button">Text</button></a>`.
4. **Field Schema**: Provide an array of editable fields (texts, colors, links) so the visual editor renders custom property controls.

## Content / CMS HTML Export

```html
<h2>Authoring Custom Blocks</h2>
<p>Custom components are stored in the <code>user_components</code> table and instantly become available in the visual builder drawer.</p>
<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Note:</strong> Always utilize design tokens like <code>var(--surface-1)</code>, <code>var(--accent)</code>, and <code>var(--text-primary)</code> so custom components adapt cleanly to light and dark themes.</p>
  </div>
</div>
<h2>Step-by-Step Creation Guide</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Inspect Blueprint Schema</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Query <code>page_get_section_schema</code> for your target category to understand standard markup structure.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Write Scoped HTML &amp; CSS</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Construct semantic markup with <code>data-field</code> hooks and scoped styles under a dedicated class prefix.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Register Component in Library</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Execute <code>component_create</code> with the component name, collection category, HTML, CSS, and field schema.</p>
    </div>
  </div>
</div>
<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do I embed a custom component on a page?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>In the editor, open the section drawer and select your component from the Custom tab. Programmatically, add <code>{ type: "custom", component_id: "comp_xxx" }</code> to the page's section list.</p>
    </div>
  </div>
</div>
```

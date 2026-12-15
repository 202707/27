---
title: "Section Blueprint Schemas"
slug: "section-blueprint-schemas"
seo_title: "Pages: Inspecting Category Section Schemas and Production Blueprints"
summary: "The page_get_section_schema tool allows agents and developers to learn from native section blueprints before creating custom blocks."
excerpt: "Use agent tools to inspect category section schemas and extract production blueprints for custom development."
status: "published"
order_index: 2
collection_id: "col_pg_sections"
---

# Section Blueprint Schemas

Category-aligned learning is a core architectural principle of BusinessKit's visual builder.

## Why Inspect Blueprints First?

A section's category defines its architectural purpose:
- **Hero**: Layout ratios, badge pill placements, headline hierarchies.
- **Conversion**: Pricing card structures, tier highlights, guarantee badges.
- **Showcase**: Split desktop demo containers, screenshot masks, terminal styles.
- **Social Proof**: Review card alignments, avatar badges, testimonial stars.
- **Content**: Accordion triggers, typography line-heights, step blocks.

## Content / CMS HTML Export

```html
<h2>Category-Aligned Inspection Workflow</h2>
<p>Before generating a bespoke component, agents call <code>page_get_section_schema</code> to learn production blueprints in that category.</p>
<div data-type="info-card" class="tech-callout tech-callout--tip" role="note">
  <div class="tech-callout__content">
    <p><strong>Rule:</strong> Never create a component in one category based on rules from an unrelated category (e.g. do not model an FAQ section on pricing cards).</p>
  </div>
</div>
<h2>Inspection Schema Categories</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Category: Hero</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Call <code>page_get_section_schema(category: "Hero")</code> to inspect minimal, split, and developer hero layouts.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Category: Conversion</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Call <code>page_get_section_schema(category: "Conversion")</code> to review tier card spacing, interval switchers, and CTA buttons.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Category: Content</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Call <code>page_get_section_schema(category: "Content")</code> to extract accordion states, collapsible triggers, and structured FAQs.</p>
    </div>
  </div>
</div>
<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What parameters does page_get_section_schema return?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>It returns full HTML templates, scoped CSS stylesheets, responsive breakpoints, and editable field schemas for the target category.</p>
    </div>
  </div>
</div>
```

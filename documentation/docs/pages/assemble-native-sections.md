---
title: "Assemble Native Sections"
slug: "assemble-native-sections"
seo_title: "Pages: Prebuilt Hero, Feature, Pricing, and Footer Section Blocks"
summary: "Native sections are pre-styled, high-performance blocks that provide immediate conversion and storytelling structure for any business."
excerpt: "Explore the prebuilt native section catalog: navbars, heroes, feature grids, showcase demos, pricing tables, and footers."
status: "published"
order_index: 1
collection_id: "col_pg_sections"
---

# Assemble Native Sections

BusinessKit provides a rich suite of native section blocks ready for immediate assembly into any page.

## Native Section Catalog

- **sc_navbar**: Navigation header with logo, anchor links, and action button.
- **sc_hero / hero_section**: High-converting hero banner with headlines and primary CTA.
- **sc_use_cases**: Feature grid and interactive tabbed content showcases.
- **sc_workspace / sc_under_the_hood**: Split-pane demo displaying UI screenshots and tech stacks.
- **pricing / cta_section**: Subscription tiers, billing toggle, checkmark lists, and conversion banners.
- **faq / about_section**: Accordion FAQs and company narrative blocks.
- **testimonials**: Client reviews with quote cards and avatars.
- **sc_footer**: Multi-column footer with copyright and social links.

## Content / CMS HTML Export

```html
<h2>Native Component Library</h2>
<p>Each native section is engineered with design system tokens (<code>var(--surface-1)</code>, <code>var(--surface-2)</code>, <code>var(--text-primary)</code>, <code>var(--accent)</code>) to match your brand palette automatically.</p>
<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Note:</strong> Native sections load zero third-party dependencies, guaranteeing rapid load times and superior Core Web Vitals scores.</p>
  </div>
</div>
<h2>Common Landing Page Sequence</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Header &amp; Hero (Top of Fold)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Pair <code>sc_navbar</code> with <code>sc_hero</code> to state your unique value proposition and direct visitors to your primary call to action.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Use Cases &amp; Showcase (Middle of Funnel)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Stack <code>sc_use_cases</code> and <code>sc_workspace</code> to visually demonstrate workflow efficiency and product capabilities.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Social Proof &amp; Pricing (Bottom of Funnel)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Reinforce trust with <code>testimonials</code>, outline tiers with <code>pricing</code>, address doubts with <code>faq</code>, and close with <code>sc_footer</code>.</p>
    </div>
  </div>
</div>
<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I customize colors on native sections?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Native sections inherit your profile's active theme palette and can be customized via section data parameters.</p>
    </div>
  </div>
</div>
```

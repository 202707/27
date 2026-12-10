---
title: "What Are Pages"
slug: "what-are-pages"
seo_title: "Pages: Website and Landing Page Visual Builder in BusinessKit"
summary: "Pages allows you to design, edit, and publish high-converting landing pages and multi-section marketing websites directly from your workspace without writing boilerplate code."
excerpt: "Understand how the BusinessKit Website and Pages builder creates modular landing pages with native sections and custom components."
status: "published"
order_index: 1
collection_id: "col_pg_start"
---

# What Are Pages

Pages is BusinessKit's visual website and landing page engine. It combines prebuilt, production-ready section blocks with a live visual editor and custom component generation.

## Key Capabilities

- **Modular Section Architecture**: Stack navigation bars, heroes, feature grids, pricing tables, testimonials, and footers in any sequence.
- **In-Place Visual Editing**: Click and edit text directly on the canvas using live contenteditable text blocks and button links.
- **Multi-Device Viewport Switching**: Instantly toggle between desktop, tablet, and mobile viewports to verify layout responsiveness before publishing.
- **Autonomous Agent Creation**: Use slash commands like `/create-page` to draft complete, business-tailored landing pages in a single turn.
- **Bespoke Custom Components**: Create custom HTML/CSS blocks in your profile component library and embed them seamlessly into any page.

## Content / CMS HTML Export

```html
<h2>Website Builder Overview</h2>
<p>The BusinessKit Pages engine provides a visual canvas designed for fast, accessible website publishing. Every page is composed of an ordered list of responsive section blocks stored directly in your profile database.</p>
<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Note:</strong> All pages created in the visual builder can be served locally in your desktop workspace or deployed globally to Cloudflare Pages edge hosting.</p>
  </div>
</div>
<h2>Core Architecture</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Choose or Generate a Page</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Create a blank page from the dashboard or generate a full marketing site using the <code>/create-page</code> AI assistant command.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Customize Visual Sections</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Arrange native sections like Hero, Feature Grids, Showcase Demos, and Pricing Tables, or insert bespoke user components.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Publish and Distribute</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle page publication, configure custom URL slugs, and preview live across mobile, tablet, and desktop viewports.</p>
    </div>
  </div>
</div>
<h2>Feature Checklist</h2>
<ul data-type="taskList" class="task-list tech-task-list">
  <li data-type="taskItem" class="tech-task-item" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Integrated native section library covering navigation, heroes, pricing, and footers</p></div></li>
  <li data-type="taskItem" class="tech-task-item" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Direct visual canvas with in-place text and hyperlink editing</p></div></li>
  <li data-type="taskItem" class="tech-task-item" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Live device toggles for desktop, tablet, and mobile testing</p></div></li>
  <li data-type="taskItem" class="tech-task-item" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Custom component support with scoped CSS and category schemas</p></div></li>
</ul>
<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where are page definitions stored?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Page metadata, section orders, and JSON section blocks are stored directly in your profile database under the <code>pages</code> table.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I add custom CSS to individual pages?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Custom components support scoped CSS classes, allowing you to tailor specific blocks without causing global style conflicts.</p>
    </div>
  </div>
</div>
```

---
title: "Publish Page SEO"
slug: "publish-page-seo"
seo_title: "Pages: Publishing Pages, Setting Custom Slugs, and OpenGraph Metadata"
summary: "Control page indexing, configure rich social sharing previews, and toggle live/draft publication status with ease."
excerpt: "Configure page metadata, OpenGraph social cards, search engine optimization tags, and toggle live publication."
status: "published"
order_index: 1
collection_id: "col_pg_publish"
---

# Publish Page SEO

Configuring metadata and publication status prepares your website for public traffic and search indexing.

## SEO Metadata Fields

- **Title & Slug**: The internal label and public URL path for your page.
- **SEO Title**: The custom `<title>` tag displayed in search engine results and browser tabs.
- **SEO Description**: The meta description snippet rendered below your search link.
- **OpenGraph Image**: High-resolution 1200x630px preview image displayed on Twitter, LinkedIn, and WhatsApp shares.
- **Publish Status**: Instant toggle controlling whether the route responds publicly or returns a 404 draft notice.

## Content / CMS HTML Export

```html
<h2>Publishing &amp; Indexing Controls</h2>
<p>Each page record holds dedicated SEO properties optimized for search crawlers and social platform link scrapers.</p>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Open Page Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the Visual Builder or Pages list, click the <strong>Settings</strong> icon to open the configuration modal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Enter Meta Tags &amp; Social Card</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Provide an engaging SEO headline, a 150-character meta description, and upload your OpenGraph card image URL.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Toggle Live Status</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle <strong>Published</strong> to active. Your page immediately goes live at <code>/{slug}</code> or your custom domain.</p>
    </div>
  </div>
</div>
<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How quickly do published changes go live?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Changes are instant for direct workspace and custom domain visitors. Edge cached assets revalidate based on your cache headers.</p>
    </div>
  </div>
</div>
```

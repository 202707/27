---
title: "Create Content"
subtitle: "Draft and Update Long-Form Articles and Guides"
order: 2
app: "content"
category: "Content Hubs"
slug: "create-edit-content"
seo_title: "Content: Authoring and Editing Articles and CMS Entries"
description: "Draft, update, and manage long-form articles, documentation pages, and guides in BusinessKit CMS with custom slugs, excerpts, and call-to-action buttons."
keywords:
  - "create cms content"
  - "edit articles businesskit"
  - "long form content editor"
  - "article call to action"
faq:
  - q: "What fields can be defined on a content article?"
    a: "An article supports Title, URL Slug, Summary Excerpt, Rich Text Content, Hero Image, Call-to-Action button, Category, and Collection."
  - q: "How are article URL slugs generated?"
    a: "BusinessKit auto-generates a clean kebab-case slug from the article title, which can be edited manually before publishing."
  - q: "Can an article include a primary call-to-action (CTA) button?"
    a: "Yes, you can configure a prominent CTA button text and destination URL that renders at the top and bottom of your article."
status: publish
collection: "Content Hubs"
updated: 2026-11-21
---

Publishing well-structured articles, knowledge base docs, and user guides helps educate customers and drives organic search traffic. In BusinessKit, the content editor lets writers **draft long-form copy, assign hero imagery, configure lead capture buttons, and set search-friendly URL slugs**, keeping publications consistent.

Articles belong to top-level sections configured under [what are content hubs](/docs/content/what-are-content-hubs).

## Core Article Metadata

Every content item stored in `content` contains essential publishing attributes:

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Title** | Primary headline displayed in headers and SERP titles | "Building Resilient Inventory Systems" |
| **Slug** | Canonical URL identifier | `building-resilient-inventory-systems` |
| **Excerpt** | Summary snippet used in index cards and meta descriptions | "A comprehensive guide to multi-warehouse safety stocks..." |
| **Hero Image URL** | Featured header photo or banner artwork | Selected from the media library |
| **CTA Button** | High-conversion link (e.g. "Try Demo" or "Download PDF") | `https://example.com/trial` |
| **Taxonomy** | Category or topic group | Assigned via [categories and collections](/docs/content/categories-collections) |

## Creating an Article Step-by-Step

1. Navigate to **Content** from the main dashboard sidebar (or visit `/dashboard/content`).
2. Select the target Content Hub (for example, `Blog`, `Docs`, or `Guides`).
3. Click **+ New Article** in the upper toolbar.
4. In the editor header, enter the article **Title**. BusinessKit automatically generates the **Slug**.
5. Write an engaging 1–2 sentence **Excerpt** summarizing key takeaways.
6. Under **Media**, attach a hero banner image from your media library.
7. If your article promotes a product or service, enter the **CTA Button Text** and target **CTA URL**.
8. Compose and style your body copy using [format content with the rich text editor](/docs/content/format-content-with-rich-text-editor).
9. Click **Save Draft** to record your progress in `content`.

```text
[Article Editor]
  ├── Hub: Engineering Guides (cms_id: guides)
  ├── Title: Scaling SQLite with Turso Cloud
  ├── Slug: scaling-sqlite-turso-cloud
  ├── Excerpt: How we run local and edge SQLite pipelines with sub-millisecond reads.
  ├── Hero Image: [turso-edge-banner.webp]
  ├── CTA: "Read Architecture Whitepaper" -> /docs/architecture
  └── Body: [Interactive Rich Text Editor]
```

## Editing Existing Content

To update an article after release:
1. Open the Content Hub and locate the article in the list.
2. Click on the title to open the editor.
3. Make changes to copy, links, or metadata.
4. Click **Save Changes**. Updates propagate immediately to production edge workers.

When you are ready to make drafts public or hide obsolete guides, manage status states under [publish, unpublish and archive content](/docs/content/publish-unpublish-archive-content).

## Content / CMS HTML Export

```html
<p>Publishing well-structured articles, knowledge base docs, and user guides helps educate customers and drives organic search traffic. In BusinessKit, the content editor lets writers <strong>draft long-form copy, assign hero imagery, configure lead capture buttons, and set search-friendly URL slugs</strong>, keeping publications consistent.</p>

<p>Articles belong to top-level sections configured under <a href="/docs/content/what-are-content-hubs">what are content hubs</a>.</p>

<h2>Core Article Metadata</h2>

<p>Every content item stored in <code>content</code> contains essential publishing attributes:</p>

<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Title</strong></td>
      <td>Primary headline displayed in headers and SERP titles</td>
      <td>"Building Resilient Inventory Systems"</td>
    </tr>
    <tr>
      <td><strong>Slug</strong></td>
      <td>Canonical URL identifier</td>
      <td><code>building-resilient-inventory-systems</code></td>
    </tr>
    <tr>
      <td><strong>Excerpt</strong></td>
      <td>Summary snippet used in index cards and meta descriptions</td>
      <td>"A comprehensive guide to multi-warehouse safety stocks..."</td>
    </tr>
    <tr>
      <td><strong>Hero Image URL</strong></td>
      <td>Featured header photo or banner artwork</td>
      <td>Selected from the media library</td>
    </tr>
    <tr>
      <td><strong>CTA Button</strong></td>
      <td>High-conversion link (e.g. "Try Demo" or "Download PDF")</td>
      <td><code>https://example.com/trial</code></td>
    </tr>
    <tr>
      <td><strong>Taxonomy</strong></td>
      <td>Category or topic group</td>
      <td>Assigned via <a href="/docs/content/categories-collections">categories and collections</a></td>
    </tr>
  </tbody>
</table>

<h2>Creating an Article Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Content from the main</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Content</strong> from the main dashboard sidebar (or visit <code>/dashboard/content</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the target Content Hub</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the target Content Hub (for example, <code>Blog</code>, <code>Docs</code>, or <code>Guides</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click + New Article</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ New Article</strong> in the upper toolbar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. In the editor header</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the editor header, enter the article <strong>Title</strong>. BusinessKit automatically generates the <strong>Slug</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Write an engaging 1–2 sentence Excerpt</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Write an engaging 1–2 sentence <strong>Excerpt</strong> summarizing key takeaways.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Under Media</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under <strong>Media</strong>, attach a hero banner image from your media library.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. If your article promotes a product</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If your article promotes a product or service, enter the <strong>CTA Button Text</strong> and target <strong>CTA URL</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Compose and style your body copy</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Compose and style your body copy using <a href="/docs/content/format-content-with-rich-text-editor">format content with the rich text editor</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Save Draft to record your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Draft</strong> to record your progress in <code>content</code>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Article Editor]
  ├── Hub: Engineering Guides (cms_id: guides)
  ├── Title: Scaling SQLite with Turso Cloud
  ├── Slug: scaling-sqlite-turso-cloud
  ├── Excerpt: How we run local and edge SQLite pipelines with sub-millisecond reads.
  ├── Hero Image: [turso-edge-banner.webp]
  ├── CTA: &quot;Read Architecture Whitepaper&quot; -&gt; /docs/architecture
  └── Body: [Interactive Rich Text Editor]</code></pre>

<h2>Editing Existing Content</h2>

<p>To update an article after release:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Content Hub and locate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the Content Hub and locate the article in the list.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click on the title to open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click on the title to open the editor.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Make changes to copy</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Make changes to copy, links, or metadata.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Save Changes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Changes</strong>. Updates propagate immediately to production edge workers.</p>
    </div>
  </div>
</div>

<p>When you are ready to make drafts public or hide obsolete guides, manage status states under <a href="/docs/content/publish-unpublish-archive-content">publish, unpublish and archive content</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What fields can be defined on a content article?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An article supports Title, URL Slug, Summary Excerpt, Rich Text Content, Hero Image, Call-to-Action button, Category, and Collection.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are article URL slugs generated?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit auto-generates a clean kebab-case slug from the article title, which can be edited manually before publishing.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an article include a primary call-to-action (CTA) button?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can configure a prominent CTA button text and destination URL that renders at the top and bottom of your article.</p>
    </div>
  </div>
</div>
```

---
title: "Content Hubs"
subtitle: "Structure Long-Form Content Knowledge Hubs and Portals"
order: 1
app: "content"
category: "Content Hubs"
slug: "what-are-content-hubs"
seo_title: "Content: Architecture of BusinessKit Multi-Type Content Hubs"
description: "Learn what Content Hubs are in BusinessKit CMS, how to organize articles, guides, and docs into dedicated knowledge hubs, and configure navigation menus."
keywords:
  - "content hubs"
  - "businesskit cms"
  - "structured content portal"
  - "knowledge base cms"
faq:
  - q: "What is a Content Hub in BusinessKit?"
    a: "A Content Hub is a top-level publishing directory with dedicated navigation menus, subscription forms, and layout settings that groups related articles."
  - q: "How many Content Hubs can you create in a profile?"
    a: "You can create unlimited Content Hubs, allowing separate spaces for company blogs, product documentation, tutorials, customer notes, and release logs."
  - q: "Can a Content Hub have its own header navigation and footer?"
    a: "Yes, each hub configuration controls independent toggles for top navigation visibility, hamburger menu presence, and custom footer sections."
status: publish
collection: "Content Hubs"
updated: 2026-11-21
---

Content Hubs organize your brand's articles, guides, tutorials, and technical documentation into distinct topic portals. In BusinessKit, a Content Hub **serves as a standalone structured publication with its own navigation bars, RSS subscription forms, and category taxonomies**, preventing mixed content clutter.

Content items published inside hubs are created using [create and edit content](/docs/content/create-edit-content).

## The Content Architecture

BusinessKit structures content into two linked database tables: `cms` for the hub container and `content` for individual articles:

```text
[Content Hub: "Engineering Blog" (cms_id: hub-01)]
  ├── Hub Settings: Navigation Active, Subscribe Form Enabled
  ├── Category: Technical Architecture
  └── Articles:
        ├── Article 1: Scaling SQLite with Turso Cloud
        ├── Article 2: Rust Tauri IPC Architecture
        └── Article 3: High-Performance Edge Rendering
```

| Component | Responsibility | Configurable Options |
| :--- | :--- | :--- |
| **CMS Hub (`cms`)** | Top-level section container | Slug, Title, Description, Nav/Footer toggles, Subscribe form |
| **Content Articles (`content`)** | Individual articles and posts | Title, Slug, Rich Text Body, Hero Image, Call-to-Action buttons |
| **Taxonomies** | Organizational groupings | Managed via [categories and collections](/docs/content/categories-collections) |
| **Media Library** | Central image and asset storage | Managed via [upload and manage media](/docs/content/upload-manage-media) |

## Pre-Configured Hub Types

BusinessKit provides specialized hubs tailored to different publishing workflows:

1. **Blog Hub**: Chronological thought leadership articles and industry commentary managed in [write a blog post](/docs/blog/write-blog-post).
2. **Docs Hub**: Hierarchical technical manuals, developer guides, and API references.
3. **Guides Hub**: Educational walkthroughs featuring step-by-step instructions and embedded media.
4. **Notes & Changelog**: Short-form announcements, release notes, and personal scratchpads.

## Customizing Hub Navigation and Headers

When creating or modifying a Content Hub:
- **Title & Slug**: Sets the canonical root URL (for example, `/blog` or `/docs`).
- **Nav Active**: Displays the hub in your storefront top navigation bar.
- **Subscribe Form**: Automatically attaches an email newsletter opt-in box at the base of every article in the hub.
- **Hero Sections**: Configure introductory banner headings, search inputs, and featured article carousels.

With your Content Hub configured, proceed to drafting your first article in [create and edit content](/docs/content/create-edit-content).

## Content / CMS HTML Export

```html
<p>Content Hubs organize your brand's articles, guides, tutorials, and technical documentation into distinct topic portals. In BusinessKit, a Content Hub <strong>serves as a standalone structured publication with its own navigation bars, RSS subscription forms, and category taxonomies</strong>, preventing mixed content clutter.</p>

<p>Content items published inside hubs are created using <a href="/docs/content/create-edit-content">create and edit content</a>.</p>

<h2>The Content Architecture</h2>

<p>BusinessKit structures content into two linked database tables: <code>cms</code> for the hub container and <code>content</code> for individual articles:</p>

<pre><code class="language-plaintext">[Content Hub: &quot;Engineering Blog&quot; (cms_id: hub-01)]
  ├── Hub Settings: Navigation Active, Subscribe Form Enabled
  ├── Category: Technical Architecture
  └── Articles:
        ├── Article 1: Scaling SQLite with Turso Cloud
        ├── Article 2: Rust Tauri IPC Architecture
        └── Article 3: High-Performance Edge Rendering</code></pre>

<table>
  <thead>
    <tr>
      <th>Component</th>
      <th>Responsibility</th>
      <th>Configurable Options</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>CMS Hub (<code>cms</code>)</strong></td>
      <td>Top-level section container</td>
      <td>Slug, Title, Description, Nav/Footer toggles, Subscribe form</td>
    </tr>
    <tr>
      <td><strong>Content Articles (<code>content</code>)</strong></td>
      <td>Individual articles and posts</td>
      <td>Title, Slug, Rich Text Body, Hero Image, Call-to-Action buttons</td>
    </tr>
    <tr>
      <td><strong>Taxonomies</strong></td>
      <td>Organizational groupings</td>
      <td>Managed via <a href="/docs/content/categories-collections">categories and collections</a></td>
    </tr>
    <tr>
      <td><strong>Media Library</strong></td>
      <td>Central image and asset storage</td>
      <td>Managed via <a href="/docs/content/upload-manage-media">upload and manage media</a></td>
    </tr>
  </tbody>
</table>

<h2>Pre-Configured Hub Types</h2>

<p>BusinessKit provides specialized hubs tailored to different publishing workflows:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Blog Hub</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Blog Hub</strong>: Chronological thought leadership articles and industry commentary managed in <a href="/docs/blog/write-blog-post">write a blog post</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Docs Hub</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Docs Hub</strong>: Hierarchical technical manuals, developer guides, and API references.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Guides Hub</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Guides Hub</strong>: Educational walkthroughs featuring step-by-step instructions and embedded media.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Notes &amp; Changelog</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Notes &amp; Changelog</strong>: Short-form announcements, release notes, and personal scratchpads.</p>
    </div>
  </div>
</div>

<h2>Customizing Hub Navigation and Headers</h2>

<p>When creating or modifying a Content Hub:</p>

<ul>
  <li><strong>Title &amp; Slug</strong>: Sets the canonical root URL (for example, <code>/blog</code> or <code>/docs</code>).</li>
  <li><strong>Nav Active</strong>: Displays the hub in your storefront top navigation bar.</li>
  <li><strong>Subscribe Form</strong>: Automatically attaches an email newsletter opt-in box at the base of every article in the hub.</li>
  <li><strong>Hero Sections</strong>: Configure introductory banner headings, search inputs, and featured article carousels.</li>
</ul>

<p>With your Content Hub configured, proceed to drafting your first article in <a href="/docs/content/create-edit-content">create and edit content</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is a Content Hub in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A Content Hub is a top-level publishing directory with dedicated navigation menus, subscription forms, and layout settings that groups related articles.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How many Content Hubs can you create in a profile?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can create unlimited Content Hubs, allowing separate spaces for company blogs, product documentation, tutorials, customer notes, and release logs.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a Content Hub have its own header navigation and footer?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, each hub configuration controls independent toggles for top navigation visibility, hamburger menu presence, and custom footer sections.</p>
    </div>
  </div>
</div>
```

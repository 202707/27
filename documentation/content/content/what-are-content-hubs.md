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

```html
<p class="lead">Content Hubs provide structured CMS repositories for blogs, public documentation, newsletters, knowledge bases, and custom content types.</p>
```

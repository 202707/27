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

```html
<p class="lead">Create rich HTML articles, edit slugs, assign categories, and manage draft and published states from a unified CMS workspace.</p>
```

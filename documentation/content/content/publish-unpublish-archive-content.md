---
title: "Publish & Archive"
subtitle: "Control Article Visibility and Publication Lifecycle"
order: 4
app: "content"
category: "Content Hubs"
slug: "publish-unpublish-archive-content"
seo_title: "Content: Publishing, Unpublishing, and Archiving CMS Posts"
description: "Control article visibility in BusinessKit CMS, publish draft posts to edge workers, unpublish obsolete guides, or archive deprecated content documentation."
keywords:
  - "publish cms content"
  - "unpublish articles"
  - "archive content businesskit"
  - "content lifecycle management"
faq:
  - q: "What is the difference between an unpublished draft and an archived article?"
    a: "An unpublished draft is a work in progress hidden from visitors. An archived article is permanently retired from public indices while preserving internal links."
  - q: "How quickly does publishing or unpublishing take effect on the live website?"
    a: "Status updates take effect immediately in your profile database, clearing edge worker cache headers within seconds."
  - q: "Can an archived article be restored back to published status?"
    a: "Yes, you can filter your content table by archived items, open the editor, and click Restore or Publish to bring it back to active production."
status: publish
collection: "Content Hubs"
updated: 2026-11-21
---

Managing an active publication requires controlling which articles are visible to readers and retiring outdated product documentation. In BusinessKit, the publication lifecycle **transitions articles between draft, published, hidden, and archived states**, giving your editorial team complete authority over public site content.

Articles are drafted in [create and edit content](/docs/content/create-edit-content) within hubs defined in [what are content hubs](/docs/content/what-are-content-hubs).

## The Content Status Lifecycle

Every article stored in `content` maintains status flags that dictate public accessibility:

```text
[Draft] ──── Publish ────> [Published] ──── Unpublish ────> [Draft / Hidden]
  │                              │
  └─── Archive ──────────────────┴─── Archive ───────────> [Archived]
```

| State | Public Visibility | Search Indexing | Primary Operational Use Case |
| :--- | :--- | :--- | :--- |
| **Draft** (`published = 0`) | Hidden | Blocked (no-index) | In-progress articles undergoing writing, editing, or peer review |
| **Published** (`published = 1`) | Live | Crawled & indexed | Active articles, user guides, and published blog posts |
| **Hidden** (`hidden = 1`) | Unlisted | Blocked (no-index) | Accessible via direct secret URL only (e.g. VIP previews or unlisted guides) |
| **Archived** (`published = 0`) | Inaccessible | Removed | Deprecated software manuals and outdated promotional releases |

## Publishing an Article

1. Open the target article in the content editor.
2. Review the title, slug, excerpt, and rich text body.
3. In the upper-right corner of the editor, click **Publish**.
4. BusinessKit updates `published = 1` in `content`.
5. The article renders live on your public hub URL immediately.

```text
[Publish Confirmation]
  ├── Article: "Scaling SQLite with Turso Cloud"
  ├── Status: Changed from Draft to Published
  ├── Canonical URL: https://store.example.com/blog/scaling-sqlite-turso-cloud
  └── Edge Cache: Purged and re-warmed
```

## Unpublishing an Article

If an article requires factual corrections, brand compliance review, or temporary takedown:
1. Open the published article in the editor.
2. Click **Unpublish** (or **Revert to Draft**).
3. The status reverts to `published = 0`.
4. The article disappears from public category listings, and visitors navigating to the URL receive a standard 404 page.

## Archiving Deprecated Content

When documentation pertains to obsolete features or retired catalog products:
1. In the Content Hub list view, locate the article.
2. Click the options menu and select **Archive**.
3. The article is removed from active writer dashboards and stored in the **Archived** filter tab.

These visibility rules apply across articles and blog posts written in [write a blog post](/docs/blog/write-blog-post).

To sync published content updates to global production nodes, consult [deploy your site](/docs/website/deploy-site).

```html
<p class="lead">Control article publication lifecycles, take content offline without deleting historical URLs, and manage soft-archive records.</p>
```

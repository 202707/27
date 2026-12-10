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

## Content / CMS HTML Export

```html
<p>Managing an active publication requires controlling which articles are visible to readers and retiring outdated product documentation. In BusinessKit, the publication lifecycle <strong>transitions articles between draft, published, hidden, and archived states</strong>, giving your editorial team complete authority over public site content.</p>

<p>Articles are drafted in <a href="/docs/content/create-edit-content">create and edit content</a> within hubs defined in <a href="/docs/content/what-are-content-hubs">what are content hubs</a>.</p>

<h2>The Content Status Lifecycle</h2>

<p>Every article stored in <code>content</code> maintains status flags that dictate public accessibility:</p>

<pre><code class="language-plaintext">[Draft] ──── Publish ────&gt; [Published] ──── Unpublish ────&gt; [Draft / Hidden]
  │                              │
  └─── Archive ──────────────────┴─── Archive ───────────&gt; [Archived]</code></pre>

<table>
  <thead>
    <tr>
      <th>State</th>
      <th>Public Visibility</th>
      <th>Search Indexing</th>
      <th>Primary Operational Use Case</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Draft</strong> (<code>published = 0</code>)</td>
      <td>Hidden</td>
      <td>Blocked (no-index)</td>
      <td>In-progress articles undergoing writing, editing, or peer review</td>
    </tr>
    <tr>
      <td><strong>Published</strong> (<code>published = 1</code>)</td>
      <td>Live</td>
      <td>Crawled &amp; indexed</td>
      <td>Active articles, user guides, and published blog posts</td>
    </tr>
    <tr>
      <td><strong>Hidden</strong> (<code>hidden = 1</code>)</td>
      <td>Unlisted</td>
      <td>Blocked (no-index)</td>
      <td>Accessible via direct secret URL only (e.g. VIP previews or unlisted guides)</td>
    </tr>
    <tr>
      <td><strong>Archived</strong> (<code>published = 0</code>)</td>
      <td>Inaccessible</td>
      <td>Removed</td>
      <td>Deprecated software manuals and outdated promotional releases</td>
    </tr>
  </tbody>
</table>

<h2>Publishing an Article</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the target article</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the target article in the content editor.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Review the title</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the title, slug, excerpt, and rich text body.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the upper-right corner</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the upper-right corner of the editor, click <strong>Publish</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit updates published = 1</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit updates <code>published = 1</code> in <code>content</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The article renders live on your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The article renders live on your public hub URL immediately.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Publish Confirmation]
  ├── Article: &quot;Scaling SQLite with Turso Cloud&quot;
  ├── Status: Changed from Draft to Published
  ├── Canonical URL: https://store.example.com/blog/scaling-sqlite-turso-cloud
  └── Edge Cache: Purged and re-warmed</code></pre>

<h2>Unpublishing an Article</h2>

<p>If an article requires factual corrections, brand compliance review, or temporary takedown:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the published article</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the published article in the editor.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Unpublish</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Unpublish</strong> (or <strong>Revert to Draft</strong>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The status reverts to published =</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The status reverts to <code>published = 0</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. The article disappears from public category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The article disappears from public category listings, and visitors navigating to the URL receive a standard 404 page.</p>
    </div>
  </div>
</div>

<h2>Archiving Deprecated Content</h2>

<p>When documentation pertains to obsolete features or retired catalog products:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the Content Hub list view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the Content Hub list view, locate the article.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click the options menu and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the options menu and select <strong>Archive</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The article is removed from active</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The article is removed from active writer dashboards and stored in the <strong>Archived</strong> filter tab.</p>
    </div>
  </div>
</div>

<p>These visibility rules apply across articles and blog posts written in <a href="/docs/blog/write-blog-post">write a blog post</a>.</p>

<p>To sync published content updates to global production nodes, consult <a href="/docs/website/deploy-site">deploy your site</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between an unpublished draft and an archived article?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An unpublished draft is a work in progress hidden from visitors. An archived article is permanently retired from public indices while preserving internal links.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How quickly does publishing or unpublishing take effect on the live website?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Status updates take effect immediately in your profile database, clearing edge worker cache headers within seconds.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an archived article be restored back to published status?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can filter your content table by archived items, open the editor, and click Restore or Publish to bring it back to active production.</p>
    </div>
  </div>
</div>
```

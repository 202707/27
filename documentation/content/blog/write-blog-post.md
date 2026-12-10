---
title: "Write a Post"
subtitle: "Draft and Publish Engaging Blog Articles"
order: 8
app: "blog"
category: "Posts"
slug: "write-blog-post"
seo_title: "Blog: Drafting, Formatting, and Publishing Rich Blog Posts"
description: "Write, format, and publish engaging company blog posts in BusinessKit with hero images, category tags, author profiles, and custom SEO title settings."
keywords:
  - "write blog post"
  - "company blog publishing"
  - "blog author attribution"
  - "seo blog article"
faq:
  - q: "Can you hide the author name on specific blog posts?"
    a: "Yes, you can toggle the Hide Author setting on any blog post to publish as a general brand announcement or team release."
  - q: "How do blog posts appear on the public storefront?"
    a: "Published blog posts appear in reverse chronological order on your public /blog route, featuring hero photos, reading times, and category tags."
  - q: "Can you attach related products to a blog post?"
    a: "Yes, you can link catalog items directly inside blog articles, rendering interactive buy cards with immediate checkout buttons."
status: publish
collection: "Publishing Channels"
updated: 2026-11-21
---

Publishing regular blog posts builds brand credibility, educates customers on product capabilities, and generates long-term organic search traffic. In BusinessKit, the Blog workspace **provides an intuitive writing environment to draft articles, configure hero artwork, organize topic categories, and publish posts directly to your edge site**, without technical hurdles.

Articles share layout tools with [format content with the rich text editor](/docs/content/format-content-with-rich-text-editor).

## Blog Post Anatomy

Every blog post created in BusinessKit combines reader-facing content with SEO discovery tags:

| Post Element | Function | Recommendation |
| :--- | :--- | :--- |
| **Headline / Title** | Main article title | Keep between 40 and 65 characters with clear search intent |
| **URL Slug** | Public web address suffix | Clean, keyword-rich kebab-case (e.g. `10-retail-inventory-tips`) |
| **Hero Image** | Primary banner displayed at top of post | 16:9 landscape WebP image from [upload and manage media](/docs/content/upload-manage-media) |
| **Excerpt** | Summary teaser displayed on blog index | 1–2 punchy sentences that summarize the core takeaway |
| **Category** | Topic classification | Assigned via [categories and collections](/docs/content/categories-collections) |
| **Author Name** | Byline attribution | Linked to profile team members or company brand name |

## Writing a Blog Post Step-by-Step

1. Navigate to **Blog** from the dashboard sidebar (or visit `/dashboard/content/blog`).
2. Click **+ Write Post** in the upper toolbar.
3. In the post editor, enter your primary headline.
4. Review the auto-generated slug or customize it for target search keywords.
5. In the **Media** section, upload or select a vibrant hero banner image.
6. Draft your post body using headings (`H2`, `H3`), bulleted lists, and blockquotes.
7. Insert images or product buy cards to highlight catalog merchandise.
8. Choose an appropriate topic category (such as `Industry Trends` or `Case Studies`).
9. Click **Preview** to review the layout on mobile and desktop viewports.
10. Click **Publish** to release the article immediately.

```text
[Blog Post Editor: "10 Retail Inventory Tips for 2027"]
  ├── Category: Retail Operations
  ├── Author: Sarah Jenkins (Lead Retail Specialist)
  ├── Hero Banner: [retail-warehouse-banner.webp]
  ├── Excerpt: Discover how modern POS barcodes and reorder thresholds eliminate stockouts.
  ├── Reading Time: 4 min read
  └── Status: Published (Live at /blog/10-retail-inventory-tips)
```

## Managing Post Visibility

To update, retract, or schedule posts for specific release windows, manage states in [publish, unpublish and archive content](/docs/content/publish-unpublish-archive-content).

Archived posts are removed from public listings while preserving historical URLs to avoid broken links.

## Content / CMS HTML Export

```html
<p>Publishing regular blog posts builds brand credibility, educates customers on product capabilities, and generates long-term organic search traffic. In BusinessKit, the Blog workspace <strong>provides an intuitive writing environment to draft articles, configure hero artwork, organize topic categories, and publish posts directly to your edge site</strong>, without technical hurdles.</p>

<p>Articles share layout tools with <a href="/docs/content/format-content-with-rich-text-editor">format content with the rich text editor</a>.</p>

<h2>Blog Post Anatomy</h2>

<p>Every blog post created in BusinessKit combines reader-facing content with SEO discovery tags:</p>

<table>
  <thead>
    <tr>
      <th>Post Element</th>
      <th>Function</th>
      <th>Recommendation</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Headline / Title</strong></td>
      <td>Main article title</td>
      <td>Keep between 40 and 65 characters with clear search intent</td>
    </tr>
    <tr>
      <td><strong>URL Slug</strong></td>
      <td>Public web address suffix</td>
      <td>Clean, keyword-rich kebab-case (e.g. <code>10-retail-inventory-tips</code>)</td>
    </tr>
    <tr>
      <td><strong>Hero Image</strong></td>
      <td>Primary banner displayed at top of post</td>
      <td>16:9 landscape WebP image from <a href="/docs/content/upload-manage-media">upload and manage media</a></td>
    </tr>
    <tr>
      <td><strong>Excerpt</strong></td>
      <td>Summary teaser displayed on blog index</td>
      <td>1–2 punchy sentences that summarize the core takeaway</td>
    </tr>
    <tr>
      <td><strong>Category</strong></td>
      <td>Topic classification</td>
      <td>Assigned via <a href="/docs/content/categories-collections">categories and collections</a></td>
    </tr>
    <tr>
      <td><strong>Author Name</strong></td>
      <td>Byline attribution</td>
      <td>Linked to profile team members or company brand name</td>
    </tr>
  </tbody>
</table>

<h2>Writing a Blog Post Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Blog from the dashboard</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Blog</strong> from the dashboard sidebar (or visit <code>/dashboard/content/blog</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Write Post</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Write Post</strong> in the upper toolbar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the post editor</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the post editor, enter your primary headline.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Review the auto-generated slug or customize</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the auto-generated slug or customize it for target search keywords.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Media section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Media</strong> section, upload or select a vibrant hero banner image.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Draft your post body using headings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Draft your post body using headings (<code>H2</code>, <code>H3</code>), bulleted lists, and blockquotes.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Insert images or product buy cards</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Insert images or product buy cards to highlight catalog merchandise.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Choose an appropriate topic category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose an appropriate topic category (such as <code>Industry Trends</code> or <code>Case Studies</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Preview to review the layout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Preview</strong> to review the layout on mobile and desktop viewports.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">10. Click Publish to release the article</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Publish</strong> to release the article immediately.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Blog Post Editor: &quot;10 Retail Inventory Tips for 2027&quot;]
  ├── Category: Retail Operations
  ├── Author: Sarah Jenkins (Lead Retail Specialist)
  ├── Hero Banner: [retail-warehouse-banner.webp]
  ├── Excerpt: Discover how modern POS barcodes and reorder thresholds eliminate stockouts.
  ├── Reading Time: 4 min read
  └── Status: Published (Live at /blog/10-retail-inventory-tips)</code></pre>

<h2>Managing Post Visibility</h2>

<p>To update, retract, or schedule posts for specific release windows, manage states in <a href="/docs/content/publish-unpublish-archive-content">publish, unpublish and archive content</a>.</p>

<p>Archived posts are removed from public listings while preserving historical URLs to avoid broken links.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you hide the author name on specific blog posts?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can toggle the Hide Author setting on any blog post to publish as a general brand announcement or team release.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do blog posts appear on the public storefront?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Published blog posts appear in reverse chronological order on your public /blog route, featuring hero photos, reading times, and category tags.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you attach related products to a blog post?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can link catalog items directly inside blog articles, rendering interactive buy cards with immediate checkout buttons.</p>
    </div>
  </div>
</div>
```

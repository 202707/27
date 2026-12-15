---
title: "Media Library"
subtitle: "Centralize Photos Graphics and Document Attachments"
order: 6
app: "content"
category: "Media Library"
slug: "upload-manage-media"
seo_title: "Content: Uploading and Managing Assets in the Media Library"
description: "Upload photos, videos, and document attachments to Cloudflare R2 and Webflow Asset storage using the unified BusinessKit Media Library management workspace."
keywords:
  - "media library cms"
  - "upload images businesskit"
  - "cloudflare r2 storage"
  - "asset management library"
faq:
  - q: "Where are uploaded media files stored in BusinessKit?"
    a: "Media files upload directly to your Cloudflare R2 object storage bucket or connected Webflow Assets CDN, providing globally distributed asset delivery."
  - q: "What media file types are supported?"
    a: "The library supports JPEG, PNG, WebP, AVIF, SVG vector graphics, MP4 video files, and PDF downloadable attachments."
  - q: "Can you reuse uploaded images across multiple products and articles?"
    a: "Yes, every uploaded asset is assigned a unique media ID that can be attached across catalog products, blog articles, and hero banners."
status: publish
collection: "Media Library"
updated: 2026-11-21
---

A centralized asset repository eliminates duplicate file uploads, standardizes brand imagery, and delivers high-resolution assets to global visitors at edge speeds. In BusinessKit, the Media Library **manages photos, product mockups, banner graphics, and downloadable documents stored in Cloudflare R2 or Webflow Assets**, making media instantly accessible across all publishing tools.

Uploaded assets insert seamlessly into articles via [format content with the rich text editor](/docs/content/format-content-with-rich-text-editor).

## Media Storage Providers

BusinessKit integrates with modern cloud object storage options configured in `media_rows`:

| Provider | Storage Architecture | Ideal Use Case |
| :--- | :--- | :--- |
| **Cloudflare R2** | Zero-egress-fee object storage bucket | High-volume media, product photo catalogs, high-resolution hero banners |
| **Webflow Assets** | Direct Webflow CDN asset API integration | Synchronizing media assets with external Webflow marketing sites |
| **Local Cache** | Embedded application cache | Offline previewing and instant modal rendering |

To optimize image sizes and format conversions during upload, review [process images](/docs/content/process-images).

## Uploading Assets Step-by-Step

1. Open **Content** > **Media** from the primary dashboard sidebar (or click the Media icon inside any editor drawer).
2. Click **+ Upload Media** or drag and drop files directly onto the library canvas.
3. Select your files (JPG, PNG, WebP, SVG, MP4, or PDF).
4. In the upload inspection modal:
   - Enter a descriptive **Asset Title**.
   - Input descriptive **Alt Text** for accessibility and image search ranking.
5. Click **Upload to Library**.

```text
[Media Asset Upload]
  ├── Filename: organic-olive-oil-hero.png (2.4 MB)
  ├── Optimization: Auto-convert to WebP (340 KB, 86% size reduction)
  ├── Storage Target: Cloudflare R2 (bucket: acme-media)
  ├── Public CDN URL: https://media.acme.com/assets/img_8921.webp
  └── Alt Text: "500ml glass bottle of cold-pressed extra virgin olive oil"
```

## Managing Library Assets

The Media Library grid presents assets as responsive thumbnail cards:
- **Search by Name or Alt Text**: Locate specific product graphics or author headshots.
- **Filter by File Type**: Isolate images, video files, or PDF documents.
- **Asset Metadata Drawer**: Inspect pixel dimensions (width $\times$ height), file size in bytes, and storage provider details.
- **Copy Public URL**: Copy canonical CDN links to clipboard for external sharing.

Assets in this library serve as hero banners in [create and edit content](/docs/content/create-edit-content) and illustrate articles in [write a blog post](/docs/blog/write-blog-post).

## Content / CMS HTML Export

```html
<p>A centralized asset repository eliminates duplicate file uploads, standardizes brand imagery, and delivers high-resolution assets to global visitors at edge speeds. In BusinessKit, the Media Library <strong>manages photos, product mockups, banner graphics, and downloadable documents stored in Cloudflare R2 or Webflow Assets</strong>, making media instantly accessible across all publishing tools.</p>

<p>Uploaded assets insert seamlessly into articles via <a href="/docs/content/format-content-with-rich-text-editor">format content with the rich text editor</a>.</p>

<h2>Media Storage Providers</h2>

<p>BusinessKit integrates with modern cloud object storage options configured in <code>media_rows</code>:</p>

<table>
  <thead>
    <tr>
      <th>Provider</th>
      <th>Storage Architecture</th>
      <th>Ideal Use Case</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Cloudflare R2</strong></td>
      <td>Zero-egress-fee object storage bucket</td>
      <td>High-volume media, product photo catalogs, high-resolution hero banners</td>
    </tr>
    <tr>
      <td><strong>Webflow Assets</strong></td>
      <td>Direct Webflow CDN asset API integration</td>
      <td>Synchronizing media assets with external Webflow marketing sites</td>
    </tr>
    <tr>
      <td><strong>Local Cache</strong></td>
      <td>Embedded application cache</td>
      <td>Offline previewing and instant modal rendering</td>
    </tr>
  </tbody>
</table>

<p>To optimize image sizes and format conversions during upload, review <a href="/docs/content/process-images">process images</a>.</p>

<h2>Uploading Assets Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Content &gt; Media</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Content</strong> &gt; <strong>Media</strong> from the primary dashboard sidebar (or click the Media icon inside any editor drawer).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Upload Media or drag</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Upload Media</strong> or drag and drop files directly onto the library canvas.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select your files</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your files (JPG, PNG, WebP, SVG, MP4, or PDF).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. In the upload inspection modal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the upload inspection modal:</p>
      <ul>
        <li>Enter a descriptive <strong>Asset Title</strong>.</li>
        <li>Input descriptive <strong>Alt Text</strong> for accessibility and image search ranking.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Upload to Library</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Upload to Library</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Media Asset Upload]
  ├── Filename: organic-olive-oil-hero.png (2.4 MB)
  ├── Optimization: Auto-convert to WebP (340 KB, 86% size reduction)
  ├── Storage Target: Cloudflare R2 (bucket: acme-media)
  ├── Public CDN URL: https://media.acme.com/assets/img_8921.webp
  └── Alt Text: &quot;500ml glass bottle of cold-pressed extra virgin olive oil&quot;</code></pre>

<h2>Managing Library Assets</h2>

<p>The Media Library grid presents assets as responsive thumbnail cards:</p>

<ul>
  <li><strong>Search by Name or Alt Text</strong>: Locate specific product graphics or author headshots.</li>
  <li><strong>Filter by File Type</strong>: Isolate images, video files, or PDF documents.</li>
  <li><strong>Asset Metadata Drawer</strong>: Inspect pixel dimensions (width $\times$ height), file size in bytes, and storage provider details.</li>
  <li><strong>Copy Public URL</strong>: Copy canonical CDN links to clipboard for external sharing.</li>
</ul>

<p>Assets in this library serve as hero banners in <a href="/docs/content/create-edit-content">create and edit content</a> and illustrate articles in <a href="/docs/blog/write-blog-post">write a blog post</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where are uploaded media files stored in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Media files upload directly to your Cloudflare R2 object storage bucket or connected Webflow Assets CDN, providing globally distributed asset delivery.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What media file types are supported?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The library supports JPEG, PNG, WebP, AVIF, SVG vector graphics, MP4 video files, and PDF downloadable attachments.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you reuse uploaded images across multiple products and articles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, every uploaded asset is assigned a unique media ID that can be attached across catalog products, blog articles, and hero banners.</p>
    </div>
  </div>
</div>
```

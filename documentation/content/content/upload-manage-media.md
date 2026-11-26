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

```html
<p class="lead">Upload hero images, product graphics, PDFs, and videos to your centralized media library with automated CDN URL generation.</p>
```

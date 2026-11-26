---
title: "Process Images"
subtitle: "Convert to Modern WebP and AVIF Formats"
order: 7
app: "content"
category: "Media Library"
slug: "process-images"
seo_title: "Content: Optimizing, Resizing, and Compressing Store Images"
description: "Optimize web images, convert PNG and JPEG files to WebP or AVIF, and resize dimensions in BusinessKit to improve page loading speed and mobile Lighthouse scores."
keywords:
  - "process images webp avif"
  - "image optimization cms"
  - "convert png to webp"
  - "page speed image compression"
faq:
  - q: "Why does BusinessKit convert uploaded images to WebP or AVIF?"
    a: "Modern WebP and AVIF image formats achieve 60% to 85% smaller file sizes than traditional PNG and JPEG formats without visible quality loss."
  - q: "Can you preserve the original uncompressed image file?"
    a: "Yes, you can toggle the Keep Original setting to retain raw uncompressed image files for high-resolution print or download packages."
  - q: "Does image optimization happen on your device or in the cloud?"
    a: "BusinessKit's native desktop Rust engine performs image resizing and compression locally on your computer before uploading to storage buckets."
status: publish
collection: "Media Library"
updated: 2026-11-21
---

Uncompressed high-resolution photographs can slow down page loading times, increase mobile data usage, and negatively impact Google Lighthouse SEO scores. In BusinessKit, the automated image processing pipeline **converts uploaded images to modern WebP or AVIF formats and resizes dimensions**, ensuring fast rendering across mobile and desktop devices.

Processed assets are managed directly inside the [upload and manage media](/docs/content/upload-manage-media) library.

## Modern Image Formats Comparison

BusinessKit supports format transformations tailored for edge web delivery:

| Format | Compression Type | Typical File Size Reduction | Browser Compatibility | Recommended Application |
| :--- | :--- | :--- | :--- | :--- |
| **WebP** | Lossy / Lossless | 65%–80% smaller than JPEG/PNG | 97%+ modern browsers | Universal default for product photos, blog banners, and card thumbnails |
| **AVIF** | Next-gen AV1 codec | 75%–90% smaller than JPEG | Modern Chromium, Safari, Firefox | High-detail photography where maximum compression is required |
| **PNG** | Lossless raster | Baseline size | 100% | UI screenshots, transparent logos, and graphics with sharp line art |
| **Original** | Unprocessed source | No change | Varies | Downloadable graphic packs and photography print files |

## The Automated Processing Pipeline

When you drop an image into the media library or article editor:

```text
[Raw Image File: 4.8 MB PNG]
  │
  ├── 1. Read EXIF & Rotate Correctly
  ├── 2. Constrain Max Width (e.g. 1920px max for banners)
  ├── 3. Encode to WebP (Quality: 82%)
  │
  └── [Optimized Asset: 340 KB WebP] ──> Uploads to Cloudflare R2
```

## Configuring Image Optimization Preferences

1. Navigate to **Content** > **Media** > **Settings**.
2. Select your default conversion format:
   - **Auto WebP (Recommended)**: Balances broad compatibility with strong file compression.
   - **Auto AVIF**: Generates smallest file sizes for cutting-edge mobile performance.
   - **Keep Original**: Skips compression for sensitive artwork or raw downloads.
3. Set your target **Maximum Image Width** (default: `1920px` for desktop hero artwork).
4. Set the **Compression Quality Slider** (default: `80–85%`, providing visually lossless output).
5. Click **Save Media Settings**.

Processed assets populate article banners in [create and edit content](/docs/content/create-edit-content) and inline illustrations in [format content with the rich text editor](/docs/content/format-content-with-rich-text-editor).

Compressed media files deploy alongside storefronts to edge worker nodes via [deploy your site](/docs/website/deploy-site).

```html
<p class="lead">Automatically compress images to WebP formats, strip metadata for privacy, and generate responsive thumbnail dimensions.</p>
```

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

## Content / CMS HTML Export

```html
<p>Uncompressed high-resolution photographs can slow down page loading times, increase mobile data usage, and negatively impact Google Lighthouse SEO scores. In BusinessKit, the automated image processing pipeline <strong>converts uploaded images to modern WebP or AVIF formats and resizes dimensions</strong>, ensuring fast rendering across mobile and desktop devices.</p>

<p>Processed assets are managed directly inside the <a href="/docs/content/upload-manage-media">upload and manage media</a> library.</p>

<h2>Modern Image Formats Comparison</h2>

<p>BusinessKit supports format transformations tailored for edge web delivery:</p>

<table>
  <thead>
    <tr>
      <th>Format</th>
      <th>Compression Type</th>
      <th>Typical File Size Reduction</th>
      <th>Browser Compatibility</th>
      <th>Recommended Application</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>WebP</strong></td>
      <td>Lossy / Lossless</td>
      <td>65%–80% smaller than JPEG/PNG</td>
      <td>97%+ modern browsers</td>
      <td>Universal default for product photos, blog banners, and card thumbnails</td>
    </tr>
    <tr>
      <td><strong>AVIF</strong></td>
      <td>Next-gen AV1 codec</td>
      <td>75%–90% smaller than JPEG</td>
      <td>Modern Chromium, Safari, Firefox</td>
      <td>High-detail photography where maximum compression is required</td>
    </tr>
    <tr>
      <td><strong>PNG</strong></td>
      <td>Lossless raster</td>
      <td>Baseline size</td>
      <td>100%</td>
      <td>UI screenshots, transparent logos, and graphics with sharp line art</td>
    </tr>
    <tr>
      <td><strong>Original</strong></td>
      <td>Unprocessed source</td>
      <td>No change</td>
      <td>Varies</td>
      <td>Downloadable graphic packs and photography print files</td>
    </tr>
  </tbody>
</table>

<h2>The Automated Processing Pipeline</h2>

<p>When you drop an image into the media library or article editor:</p>

<pre><code class="language-plaintext">[Raw Image File: 4.8 MB PNG]
  │
  ├── 1. Read EXIF &amp; Rotate Correctly
  ├── 2. Constrain Max Width (e.g. 1920px max for banners)
  ├── 3. Encode to WebP (Quality: 82%)
  │
  └── [Optimized Asset: 340 KB WebP] ──&gt; Uploads to Cloudflare R2</code></pre>

<h2>Configuring Image Optimization Preferences</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Content &gt; Media &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Content</strong> &gt; <strong>Media</strong> &gt; <strong>Settings</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your default conversion format</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your default conversion format:</p>
      <ul>
        <li><strong>Auto WebP (Recommended)</strong>: Balances broad compatibility with strong file compression.</li>
        <li><strong>Auto AVIF</strong>: Generates smallest file sizes for cutting-edge mobile performance.</li>
        <li><strong>Keep Original</strong>: Skips compression for sensitive artwork or raw downloads.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Set your target Maximum Image Width</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set your target <strong>Maximum Image Width</strong> (default: <code>1920px</code> for desktop hero artwork).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Set the Compression Quality Slider</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Compression Quality Slider</strong> (default: <code>80–85%</code>, providing visually lossless output).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Save Media Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Media Settings</strong>.</p>
    </div>
  </div>
</div>

<p>Processed assets populate article banners in <a href="/docs/content/create-edit-content">create and edit content</a> and inline illustrations in <a href="/docs/content/format-content-with-rich-text-editor">format content with the rich text editor</a>.</p>

<p>Compressed media files deploy alongside storefronts to edge worker nodes via <a href="/docs/website/deploy-site">deploy your site</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why does BusinessKit convert uploaded images to WebP or AVIF?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Modern WebP and AVIF image formats achieve 60% to 85% smaller file sizes than traditional PNG and JPEG formats without visible quality loss.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you preserve the original uncompressed image file?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can toggle the Keep Original setting to retain raw uncompressed image files for high-resolution print or download packages.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does image optimization happen on your device or in the cloud?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit's native desktop Rust engine performs image resizing and compression locally on your computer before uploading to storage buckets.</p>
    </div>
  </div>
</div>
```

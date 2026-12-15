---
title: "What Is Artifacts"
subtitle: "Create reports, slides, carousels, and videos"
seo_title: "Artifacts: Create Reports, Slide Decks, Carousels, Videos"
slug: what-is-artifacts
description: "Artifacts lets you draft interactive HTML reports, 1920x1080 slide decks, social carousels, and video compositions inside your BusinessKit profile workspace."
app: artifacts
collection: "Get Started"
type: concept
order: 1
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/apps/index.tsx
  - src/routes/dashboard/artifacts/index.tsx
  - src/routes/dashboard/artifacts/edit/index.tsx
  - src-tauri/src/commands/artifacts.rs
related:
  - artifacts/create-reports-and-slides
  - artifacts/build-social-carousels
  - artifacts/create-video-compositions
  - artifacts/publish-share-artifacts
faq:
  - q: "Do I need to install Artifacts from the Apps page first?"
    a: "No. Artifacts is live on the Apps page under Content / Blog and opens directly from /dashboard/artifacts without extra installation."
  - q: "Where are my artifacts stored?"
    a: "Each artifact is saved as self-contained HTML, CSS, JavaScript, and metadata inside your active profile database, isolated from other profiles."
  - q: "Can I undo edits after saving changes to an artifact?"
    a: "Yes. BusinessKit stores your previous HTML revision alongside an incrementing revision number so you can revert one step or inspect history."
---

Artifacts is BusinessKit's studio for building self-contained HTML reports, 1920x1080 slide decks, social carousels, and timed video compositions inside your active profile workspace. You can launch it directly from [Browse Apps](/docs/apps/browse-apps) or `/dashboard/artifacts`.

You start from a prompt in the **Artifacts Studio** bar, pick a starter preset using the `+` menu, or edit an existing artifact section by section in [Edit and Export](/docs/artifacts/edit-comment-export-artifacts).

## Four Artifact Formats

Artifacts organizes visual deliverables into four formats tailored to different outputs:

| Format | Dimensions & Structure | Primary Outputs |
| --- | --- | --- |
| **Report** | Full-width responsive `<section class="report-section">` blocks with print CSS | PDF export, HTML download, public `/a/{slug}` link |
| **Slides** | Fixed `1920px x 1080px` `<section class="slide">` frames with optional speaker notes | Fullscreen Present mode, PDF deck, public `/a/{slug}` link |
| **Carousel** | Portrait `4:5` (`1080px x 1350px`) or custom ratio cards with caption and signature | LinkedIn PDF export, Social scheduler post |
| **Video** | Timed multi-track compositions with `.clip` elements (`data-start`, `data-duration`) | Desktop MP4 render via HyperFrames, R2 upload |

## Filtering and Managing Artifacts

On `/dashboard/artifacts`, the filter bar lets you narrow items by type (**All**, **Reports**, **Carousels**, **Slides**, **Videos**), search by title or description, filter by domain (**All Domains**, **Social**, **Shop**, **CRM**, **Content**, **Inbox**, **Pages**), and toggle archived items.

Each table row shows the artifact type, domain, publish status (**Draft** or **Published**, plus **Posted** when shared to Social), and current revision (`rev`). Clicking any row opens `/dashboard/artifacts/edit/?id=...`.

> **Note:** On desktop, video rendering and HyperFrames Studio require Node 22.19+ and FFmpeg. Reports, slides, and carousels export to PDF and HTML on both desktop and mobile.

## Next

- [Create Reports and Slides](/docs/artifacts/create-reports-and-slides): Generate a data report or presentation deck.
- [Build Social Carousels](/docs/artifacts/build-social-carousels): Design swipeable social decks with captions and themes.
- [Create Video Compositions](/docs/artifacts/create-video-compositions): Build timed multi-track videos.
- [Publish and Share Artifacts](/docs/artifacts/publish-share-artifacts): Share your work at `/a/{slug}`.

## Content / CMS HTML Export

```html
<p>Artifacts is BusinessKit's studio for building self-contained HTML reports, 1920x1080 slide decks, social carousels, and timed video compositions inside your active profile workspace. Open it from <a href="/docs/apps/browse-apps">Browse Apps</a> or <code>/dashboard/artifacts</code>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Profile Isolation:</strong> Artifact records, revision numbers (<code>rev</code>), and previous HTML snapshots live inside your active profile database.</p>
  </div>
</div>

<h2>Four Artifact Formats</h2>
<table>
  <thead>
    <tr>
      <th>Format</th>
      <th>Layout Structure</th>
      <th>Primary Outputs</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Report</strong></td>
      <td>Full-width responsive sections with print stylesheet support</td>
      <td>Print-ready PDF, HTML file, public <code>/a/{slug}</code> URL</td>
    </tr>
    <tr>
      <td><strong>Slides</strong></td>
      <td>Fixed <code>1920px x 1080px</code> frames with optional speaker notes</td>
      <td>Fullscreen presentation, widescreen PDF, public link</td>
    </tr>
    <tr>
      <td><strong>Carousel</strong></td>
      <td>Multi-card social decks with theme presets, signature, and caption</td>
      <td>LinkedIn PDF, scheduled or instant Social post</td>
    </tr>
    <tr>
      <td><strong>Video</strong></td>
      <td>Timed composition with <code>.clip</code> tracks for text, media, and audio</td>
      <td>Desktop MP4 render via HyperFrames and R2 upload</td>
    </tr>
  </tbody>
</table>

<h2>Workspace Workflow</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Draft with AI or Pick a Preset</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose a format from the <strong>Artifacts Studio</strong> dropdown and describe what you want, or click <strong>+</strong> to pick a starter preset for <a href="/docs/artifacts/create-reports-and-slides">Reports and Slides</a>, <a href="/docs/artifacts/build-social-carousels">Social Carousels</a>, or <a href="/docs/artifacts/create-video-compositions">Video Compositions</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Refine in the Visual Editor</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Inspect elements, adjust CSS variables, attach <code>data-comment</code> notes, and ask the editor agent to update targeted sections in <a href="/docs/artifacts/edit-comment-export-artifacts">Edit and Export</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Export or Publish Publicly</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Download PDF, HTML, or rendered MP4 files, schedule a Social post, or follow <a href="/docs/artifacts/publish-share-artifacts">Publish and Share</a> to go live on <code>/a/{slug}</code>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do I need to install Artifacts from the Apps page first?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Artifacts is live on the Apps page under Content / Blog and opens directly from <code>/dashboard/artifacts</code> without extra installation.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where are my artifacts stored?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Each artifact is saved as self-contained HTML, CSS, JavaScript, and metadata inside your active profile database, isolated from other profiles.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I undo edits after saving changes to an artifact?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. BusinessKit stores your previous HTML revision alongside an incrementing revision number so you can revert one step or inspect history.</p>
    </div>
  </div>
</div>
```

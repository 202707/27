---
title: "Edit and Export"
subtitle: "Refine elements, pin comments, and export files"
seo_title: "Artifacts: Edit Sections, Pin Comments, Export PDF HTML"
slug: edit-comment-export-artifacts
description: "Edit text, styles, images, and CSS variables in the BusinessKit Artifacts editor, attach data-comment pins for AI fixes, and export PDF or HTML files."
app: artifacts
collection: "Edit & Export"
type: how-to
order: 5
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/artifacts/edit/index.tsx
  - src/components/artifacts/ArtifactDesignPanel.tsx
  - src/components/artifacts/ArtifactExportModal.tsx
  - src-tauri/src/commands/artifacts.rs
related:
  - artifacts/what-is-artifacts
  - artifacts/create-reports-and-slides
  - artifacts/publish-share-artifacts
  - content/upload-manage-media
faq:
  - q: "What happens when two edits conflict on the same artifact?"
    a: "BusinessKit checks the revision number (rev) on every update so stale saves do not silently overwrite newer edits."
  - q: "How do inline comments work with the AI agent?"
    a: "You attach comments to specific elements or slides using data-comment, then click Improve with AI so the agent edits only those targeted sections and clears resolved comments."
---

The Artifacts editor at `/dashboard/artifacts/edit/` lets you inspect elements, change typography and theme variables, leave targeted comments for the AI agent, and export PDF or standalone HTML files. Use it across all four formats in [What Is Artifacts](/docs/artifacts/what-is-artifacts).

## Edit Text, Styles, and Media

1. Click any text block, heading, button, or image in the sandboxed canvas to select it (`hfId`).
2. In the right **Design** inspector, edit text content, font size, colors, alignment, padding, margins, borders, or link `href`.
3. For `<img>` elements, swap the image directly from your Media Library uploaded in [Upload and Manage Media](/docs/content/upload-manage-media) or update its `alt` text.
4. Edit global CSS custom properties (`--var`) extracted from `<style>` blocks to retheme an entire report or deck in one change.

## Pin Comments and Run AI Fixes

1. Select an element, slide, or report section and enter a note in the comment box (`data-comment`).
2. Review all pinned comments in the Design inspector's comment list.
3. Use **Improve All Comments with AI** (or target a single slide or section in chat) so the agent updates only the commented blocks and removes resolved `data-comment` attributes.

## Undo, Revisions, and Export

- **Undo / Revert**: Use editor undo or revert to restore `prev_html` if a change does not look right.
- **Download PDF**: In **Export & Studio**, click **Download PDF** for A4 print-ready [Reports and Slides](/docs/artifacts/create-reports-and-slides), `1920x1080` landscape decks, or exact-ratio [Social Carousels](/docs/artifacts/build-social-carousels).
- **Download HTML**: Click **Download HTML** to save a self-contained `.html` file.

## Next

- [Publish and Share](/docs/artifacts/publish-share-artifacts): Publish your finished artifact to a web link.
- [What Is Artifacts](/docs/artifacts/what-is-artifacts): Overview of formats and workspace controls.

## Content / CMS HTML Export

```html
<p>The Artifacts editor at <code>/dashboard/artifacts/edit/</code> lets you inspect elements, change typography and theme variables, leave targeted comments for the AI agent, and export PDF or standalone HTML files. It works across all formats in <a href="/docs/artifacts/what-is-artifacts">What Is Artifacts</a>.</p>

<h2>Editor Capabilities</h2>
<table>
  <thead>
    <tr>
      <th>Inspector Tool</th>
      <th>What You Can Change</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Element Styles</strong></td>
      <td>Text, font size, weight, alignment, colors, spacing, borders, and link URLs</td>
    </tr>
    <tr>
      <td><strong>Media Swap</strong></td>
      <td>Replace images from <a href="/docs/content/upload-manage-media">Media Library</a> and update <code>alt</code> attributes</td>
    </tr>
    <tr>
      <td><strong>CSS Variables</strong></td>
      <td>Edit root theme colors and tokens extracted from <code>&lt;style&gt;</code> blocks</td>
    </tr>
    <tr>
      <td><strong>Comment Pins</strong></td>
      <td>Attach <code>data-comment</code> feedback and run targeted AI revisions</td>
    </tr>
  </tbody>
</table>

<h2>Export Options</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Export &amp; Studio</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Export</strong> in the editor top toolbar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Choose PDF or HTML</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Download PDF</strong> for <a href="/docs/artifacts/create-reports-and-slides">Reports and Slides</a> or <a href="/docs/artifacts/build-social-carousels">Social Carousels</a>, or click <strong>Download HTML</strong> for a self-contained file. Ready to host it? Follow <a href="/docs/artifacts/publish-share-artifacts">Publish and Share</a>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when two edits conflict on the same artifact?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit checks the revision number (<code>rev</code>) on every update so stale saves do not silently overwrite newer edits.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do inline comments work with the AI agent?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You attach comments to specific elements or slides using <code>data-comment</code>, then click <strong>Improve with AI</strong> so the agent edits only those targeted sections and clears resolved comments.</p>
    </div>
  </div>
</div>
```

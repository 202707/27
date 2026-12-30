---
title: "Visual Page Editor"
subtitle: "Edit sections in place or inside tabbed inspectors"
seo_title: "Pages: Visual Section Builder and Tabbed SlideOver Editor"
slug: visual-page-editor
description: "Assemble website sections, reorder blocks, edit headings inline, upload assets with Media Picker, and save section changes reliably in BusinessKit Pages."
app: pages
collection: "Visual Builder"
type: how-to
order: 1
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/pages/[id]/edit/index.tsx
  - src/components/page/SectionEditorModal.tsx
  - src/components/page/PageSections.tsx
  - src/components/media/MediaPickerModal.tsx
related:
  - pg-sections/assemble-native-sections
  - pg-components/create-custom-components
  - pg-publish/publish-page-seo
faq:
  - q: "How do I edit nested items or before/after states on Lead Capture sections?"
    a: "Click a section to open the SlideOver inspector, which provides grouped top tabs, nested item tabs for multi-item arrays like Drops or Resources, and Before Access / After Access preview toggles."
  - q: "Can I upload images directly while editing a section URL field?"
    a: "Yes. Image and media fields open Media Picker so you can pick uploaded library assets or upload new media without leaving the editor."
---

The visual page editor (`/dashboard/pages/[id]/edit`) combines live canvas previewing with a tabbed **SlideOver** inspector and integrated **Media Picker**.

## Key Editing Controls

- **Section Picker**: Browse native categories (including **Lead Capture**) and custom components, with **SuperConsole** variants organized directly into their functional tabs.
- **In-Place & Inspector Editing**: Click headings, copy, or buttons directly on the canvas, or open the **SlideOver** inspector for structured fields, nested item arrays (such as multiple Drops or Vault resources), and preview switches (`Before Access | After Access`, `Locked | Unlocked`).
- **Integrated Media Upload**: Click the picker button on image fields to browse `9:10` preview cards or upload new media in `MediaPickerModal` without duplicating assets.
- **Reorder & Persist**: Move sections up or down, remove blocks cleanly, and save section and nested item edits reliably to your page draft before publishing.

## Next

- [Assemble Native Sections](/docs/pg-sections/assemble-native-sections): Review all native section blocks.
- [Publish Page SEO](/docs/pg-publish/publish-page-seo): Configure metadata and publish changes live.

## Content / CMS HTML Export

```html
<p>The visual page editor (<code>/dashboard/pages/[id]/edit</code>) combines live canvas previewing with a tabbed <strong>SlideOver</strong> inspector and integrated <strong>Media Picker</strong>.</p>

<div data-type="info-card" class="tech-callout tech-callout--tip" role="note">
  <div class="tech-callout__content">
    <p><strong>Tip:</strong> For complex blocks like <code>skill_drop</code>, <code>drops_showcase</code>, and <code>resource_vault</code>, use the inspector's nested item tabs and <strong>Before Access | After Access</strong> toggles to preview both locked and unlocked states before publishing.</p>
  </div>
</div>

<h2>Build and Edit Workflow</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Insert Sections by Category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Add Section</strong> to pick native blocks (including <strong>Lead Capture</strong>) or saved components from your library.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Edit Copy, Tabs, and Media</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Edit text inline on the stage or open the <strong>SlideOver</strong> inspector to configure item arrays, upload images through <strong>Media Picker</strong>, and toggle preview states.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Reorder and Save Page</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Use section toolbar controls to adjust order and click <strong>Save Page</strong> to persist your section edits and nested configurations.</p>
    </div>
  </div>
</div>
```
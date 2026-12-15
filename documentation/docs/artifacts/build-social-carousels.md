---
title: "Social Carousels"
subtitle: "Design, theme, and post swipeable carousels"
seo_title: "Artifacts: Build and Schedule LinkedIn Social Carousels"
slug: build-social-carousels
description: "Build multi-card social carousels in BusinessKit Artifacts with 4:5 portrait presets, theme switchers, signatures, captions, PDF export, and Social posting."
app: artifacts
collection: "Create"
type: how-to
order: 3
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/artifacts/index.tsx
  - src/components/artifacts/ArtifactDesignPanel.tsx
  - src/components/artifacts/ArtifactSocialPostModal.tsx
  - src/components/artifacts/ArtifactExportModal.tsx
  - businesskit-agent/skills/artifacts/SKILL.md
related:
  - artifacts/what-is-artifacts
  - artifacts/edit-comment-export-artifacts
  - artifacts/publish-share-artifacts
  - social/compose-social-post
faq:
  - q: "What card size do social carousels use?"
    a: "Carousels default to 1080px by 1350px (4:5 portrait) for LinkedIn and Instagram, and you can adjust the aspect ratio preset in metadata."
  - q: "How do I post a carousel to LinkedIn or another social account?"
    a: "Open Export & Studio and click Post to LinkedIn / Social, or post from the editor to save a draft or scheduled post to your connected social account."
---

Social carousels in [What Is Artifacts](/docs/artifacts/what-is-artifacts) let you design multi-card decks with consistent themes, author signatures, and post captions, then export a LinkedIn-ready PDF or queue a post in **Social**.

## Create a Carousel

1. On `/dashboard/artifacts`, select **Carousel** from the prompt bar dropdown (or click `+` and pick **New Carousel**).
2. Enter your topic, such as a 6-slide breakdown, and click **Create with Agent**.
3. BusinessKit generates `<section class="slide">` cards sized for `4:5` portrait (`1080px x 1350px` by default) and opens the filmstrip editor.

## Customize Look, Signature, and Caption

Inside `/dashboard/artifacts/edit/`, the right inspector provides carousel-specific controls alongside the styling tools covered in [Edit and Export](/docs/artifacts/edit-comment-export-artifacts):

- **Carousel Look**: Switch between built-in theme presets across all cards at once.
- **Signature**: Add your name or handle so it appears consistently across slides.
- **Caption**: Draft and edit the accompanying social post text stored in `metadata.caption`.

## Export PDF or Schedule to Social

1. Connect a LinkedIn or other social profile first under [Connect Social Accounts](/docs/social/connect-social-accounts) if you plan to schedule directly.
2. Click **Export** in the editor header to open **Export & Studio**.
3. Click **Download PDF** (marked **Best for LinkedIn**) to export a multi-page PDF matching your carousel's exact card dimensions.
4. Click **Post to LinkedIn / Social…** to choose a connected social account, review the caption, and pick **Now** or a **Later** schedule preset (such as `Tomorrow, 9:00` or `Tomorrow, 12:00`).

## Next

- [Compose a Social Post](/docs/social/compose-social-post): Manage queued and published posts in Social.
- [Edit and Export](/docs/artifacts/edit-comment-export-artifacts): Pin slide comments and refine copy.
- [Publish and Share](/docs/artifacts/publish-share-artifacts): Share your carousel publicly at `/a/{slug}`.

## Content / CMS HTML Export

```html
<p>Social carousels in <a href="/docs/artifacts/what-is-artifacts">What Is Artifacts</a> let you design multi-card decks with consistent themes, author signatures, and post captions, then export a LinkedIn-ready PDF or queue a post in <strong>Social</strong>.</p>

<div data-type="info-card" class="tech-callout tech-callout--tip" role="note">
  <div class="tech-callout__content">
    <p><strong>LinkedIn PDF Tip:</strong> Exported carousel PDFs match the exact pixel dimensions of your active aspect ratio (such as <code>1080px x 1350px</code> for 4:5 portrait) with zero extra page margins.</p>
  </div>
</div>

<h2>Build and Publish a Carousel</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Generate Cards</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Carousel</strong> in <strong>Artifacts Studio</strong>, describe your topic, and click <strong>Create with Agent</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Apply Theme, Signature, and Caption</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Use the Design inspector from <a href="/docs/artifacts/edit-comment-export-artifacts">Edit and Export</a> to switch carousel theme presets, set your slide signature, and write the companion post caption.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Download PDF or Schedule Post</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Make sure an account is linked via <a href="/docs/social/connect-social-accounts">Connect Social Accounts</a>, then open <strong>Export &amp; Studio</strong> to click <strong>Download PDF</strong> or <strong>Post to LinkedIn / Social…</strong>. Manage queued items in <a href="/docs/social/compose-social-post">Compose a Social Post</a>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What card size do social carousels use?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Carousels default to 1080px by 1350px (4:5 portrait) for LinkedIn and Instagram, and you can adjust the aspect ratio preset in metadata.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do I post a carousel to LinkedIn or another social account?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Open Export &amp; Studio and click Post to LinkedIn / Social, or post from the editor to save a draft or scheduled post to your connected social account.</p>
    </div>
  </div>
</div>
```

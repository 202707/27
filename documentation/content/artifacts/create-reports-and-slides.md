---
title: "Reports and Slides"
subtitle: "Generate and present reports and decks"
seo_title: "Artifacts: Create HTML Reports and 1920x1080 Slide Decks"
slug: create-reports-and-slides
description: "Create print-ready business reports and 1920x1080 slide decks in BusinessKit Artifacts using AI prompts or starter templates inside your active profile."
app: artifacts
collection: "Create"
type: how-to
order: 2
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/artifacts/index.tsx
  - src/components/artifacts/ArtifactPresentModal.tsx
  - businesskit-agent/skills/artifacts/SKILL.md
related:
  - artifacts/what-is-artifacts
  - artifacts/edit-comment-export-artifacts
  - artifacts/publish-share-artifacts
  - artifacts/build-social-carousels
faq:
  - q: "Can an agent pull Shop or CRM numbers into a report?"
    a: "Yes. When you create a report with the agent, it can read your Shop, CRM, Social, Content, or Inbox tools and write those metrics as a static snapshot."
  - q: "How does fullscreen Present mode handle slide decks?"
    a: "Present mode scales 1920px by 1080px slides to fit your screen inside a sandboxed frame and lets you step through slides with arrow keys or Space."
---

Reports and slide decks in [What Is Artifacts](/docs/artifacts/what-is-artifacts) let you turn live business figures or structured outlines into shareable documents and fullscreen presentations.

## Report vs. Slides Structure

| Format | HTML Container | Sizing & Features |
| --- | --- | --- |
| **Report** | `<section class="report-section" data-section-title="...">` | Responsive full-width sections with `@media print` CSS for A4 PDF export |
| **Slides** | `<section class="slide" data-section-title="...">` | Fixed `1920px x 1080px` canvas with optional `<aside class="notes">` speaker notes |

## Create a Report or Deck with the Agent

1. Open **Artifacts** from the sidebar or `/dashboard/artifacts`.
2. In the **Artifacts Studio** prompt bar, click the type selector and choose **Report** or **Slides**.
3. Type a clear brief in the input box, such as a weekly sales summary from Shop and CRM or a 6-slide Q4 update.
4. Click **Create with Agent** or press `Enter`. BusinessKit starts a chat session in the background and opens the new artifact once generated.

## Start from a Starter Preset

1. Click the `+` button on the right side of the filter bar.
2. Select **New Report** or **New Slides**.
3. Optionally enter a title in the popup input, then click any template card to create the draft and open it in the editor.

## Present Slides and Speaker Notes

1. Open a slide deck in the editor at `/dashboard/artifacts/edit/`.
2. Click **Present** in the top toolbar to open the fullscreen presentation modal.
3. Use `ArrowRight`, `Space`, or `ArrowLeft` to move between slides, and press `Escape` to exit.
4. If slides include speaker notes inside `<aside class="notes">`, toggle the notes panel inside Present mode to read them while presenting.

> **Caution:** Reports embed a static snapshot of your business, customer, or finance metrics at generation time. Review numbers in [Edit and Export](/docs/artifacts/edit-comment-export-artifacts) before sharing a public link.

## Next

- [Edit and Export](/docs/artifacts/edit-comment-export-artifacts): Edit copy, pin comments, and download PDF or HTML.
- [Publish and Share](/docs/artifacts/publish-share-artifacts): Share your report or deck on `/a/{slug}`.
- [Social Carousels](/docs/artifacts/build-social-carousels): Build portrait decks for LinkedIn and Instagram.

## Content / CMS HTML Export

```html
<p>Reports and slide decks in <a href="/docs/artifacts/what-is-artifacts">What Is Artifacts</a> let you turn live business figures or structured outlines into shareable documents and fullscreen presentations.</p>

<div data-type="info-card" class="tech-callout tech-callout--warning" role="note">
  <div class="tech-callout__content">
    <p><strong>Snapshot Notice:</strong> Reports write Shop, CRM, Social, Content, and Inbox metrics as static HTML snapshots. Review figures carefully in <a href="/docs/artifacts/edit-comment-export-artifacts">Edit and Export</a> before publishing publicly.</p>
  </div>
</div>

<h2>Report vs. Slides Structure</h2>
<table>
  <thead>
    <tr>
      <th>Format</th>
      <th>HTML Container</th>
      <th>Sizing &amp; Features</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Report</strong></td>
      <td><code>&lt;section class="report-section"&gt;</code></td>
      <td>Responsive full-width layout with <code>@media print</code> CSS for A4 PDF export</td>
    </tr>
    <tr>
      <td><strong>Slides</strong></td>
      <td><code>&lt;section class="slide"&gt;</code></td>
      <td>Fixed <code>1920px x 1080px</code> frames with optional <code>&lt;aside class="notes"&gt;</code> speaker notes</td>
    </tr>
  </tbody>
</table>

<h2>Create with Agent or Starter Presets</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Select Report or Slides</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Artifacts</strong> and choose <strong>Report</strong> or <strong>Slides</strong> in the <strong>Artifacts Studio</strong> dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Generate or Pick a Template</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Describe your document and click <strong>Create with Agent</strong>, or click <strong>+</strong> to pick <strong>New Report</strong> or <strong>New Slides</strong> from presets.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Present Fullscreen</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Present</strong> in the editor header. Navigate slides using <kbd class="tech-kbd">←</kbd>, <kbd class="tech-kbd">→</kbd>, or <kbd class="tech-kbd">Space</kbd>, and press <kbd class="tech-kbd">Esc</kbd> to close. When finished, share via <a href="/docs/artifacts/publish-share-artifacts">Publish and Share</a> or build <a href="/docs/artifacts/build-social-carousels">Social Carousels</a>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an agent pull Shop or CRM numbers into a report?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When you create a report with the agent, it can read your Shop, CRM, Social, Content, or Inbox tools and write those metrics as a static snapshot.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does fullscreen Present mode handle slide decks?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Present mode scales 1920px by 1080px slides to fit your screen inside a sandboxed frame and lets you step through slides with arrow keys or Space.</p>
    </div>
  </div>
</div>
```

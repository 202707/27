---
title: "Video Compositions"
subtitle: "Build and render HyperFrames video clips"
seo_title: "Artifacts: Create and Render HyperFrames Video Clips"
slug: create-video-compositions
description: "Create multi-track HTML video compositions in BusinessKit Artifacts, edit timeline clips, preview in HyperFrames Studio, and render MP4 files on desktop."
app: artifacts
collection: "Create"
type: how-to
order: 4
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/components/artifacts/ArtifactVideoTimeline.tsx
  - src/components/artifacts/ArtifactExportModal.tsx
  - src-tauri/src/commands/artifacts.rs
  - businesskit-agent/skills/artifacts/SKILL.md
related:
  - artifacts/what-is-artifacts
  - artifacts/edit-comment-export-artifacts
  - artifacts/publish-share-artifacts
  - content/upload-manage-media
faq:
  - q: "Can I render MP4 videos on iOS or Android?"
    a: "No. Video rendering and HyperFrames Studio run on desktop only because they require Node 22.19+ and FFmpeg."
  - q: "Why can I not publish a video artifact yet?"
    a: "Video artifacts require a rendered MP4 export URL before public sharing. Open Export & Studio and click Render MP4 first."
---

Video artifacts combine timed HTML, CSS, and hosted media clips into a multi-track composition that you can scrub in the editor and render to MP4 on desktop. See [What Is Artifacts](/docs/artifacts/what-is-artifacts) for how Video compares with other artifact formats.

## Requirements

- Desktop app (macOS, Windows, or Linux) for MP4 rendering and HyperFrames Studio
- Node `22.19+` and `FFmpeg` installed on your machine (checked automatically in **Export & Studio**)
- Media files uploaded via [Upload and Manage Media](/docs/content/upload-manage-media) rather than base64 embeds

## Create and Edit a Video Timeline

1. On `/dashboard/artifacts`, pick **Video** in the prompt bar dropdown (or click `+` and select **New Video**).
2. Describe the clip, such as a 5-second product launch teaser, and click **Create with Agent**.
3. In the editor, the bottom **Timeline** strip shows tracks ordered by `data-track-index`.
4. Drag clips along the timeline to adjust `data-start`, trim the right edge to change `data-duration`, reorder tracks, toggle track visibility, or add text, image, video, and audio clips.

## Render MP4 and Sync with HyperFrames Studio

1. Click **Export** in the editor toolbar.
2. Check the **Desktop Video Render & HyperFrames Studio** status row to confirm Node and FFmpeg are available.
3. Click **Render MP4** to render the composition locally and upload the MP4 to R2 if configured (setting `export_url`).
4. To edit externally in HyperFrames Studio, click **Open in Studio**, make edits at the local Studio URL, then click **Pull Changes** to bring the updated HTML back into BusinessKit.

> **Note:** Compositions must avoid GSAP, external `<script src="...">` tags, and base64 media payloads. Use [Edit and Export](/docs/artifacts/edit-comment-export-artifacts) to refine element styles and comments.

## Next

- [Publish and Share](/docs/artifacts/publish-share-artifacts): Share your rendered video publicly at `/a/{slug}`.
- [Upload and Manage Media](/docs/content/upload-manage-media): Upload images, video clips, and audio to R2.
- [Edit and Export](/docs/artifacts/edit-comment-export-artifacts): Edit styles, inspect revisions, and download HTML.

## Content / CMS HTML Export

```html
<p>Video artifacts combine timed HTML, CSS, and hosted media clips into a multi-track composition that you can scrub in the editor and render to MP4 on desktop. See <a href="/docs/artifacts/what-is-artifacts">What Is Artifacts</a> for format details.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Desktop Requirement:</strong> MP4 rendering and HyperFrames Studio are desktop-only features that require Node <code>22.19+</code> and <code>FFmpeg</code>. First-time renders fetch the HyperFrames CLI automatically.</p>
  </div>
</div>

<h2>Timeline and Export Workflow</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Create a Video Artifact</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose <strong>Video</strong> in <strong>Artifacts Studio</strong>, enter a prompt or pick a starter preset, and open the editor.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Arrange Clips on the Timeline</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Drag <code>.clip</code> blocks to adjust <code>data-start</code>, resize right edges for <code>data-duration</code>, reorder tracks, or add text, image, video, and audio layers from <a href="/docs/content/upload-manage-media">Upload and Manage Media</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Render MP4 or Open in Studio</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Export &amp; Studio</strong> and click <strong>Render MP4</strong> to generate the video file and populate <code>export_url</code>, or use <strong>Open in Studio</strong> and <strong>Pull Changes</strong> before sharing via <a href="/docs/artifacts/publish-share-artifacts">Publish and Share</a>.</p>
    </div>
  </div>
</div>

<h2>Composition Constraints</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Use hosted R2/CDN URLs from the Media Library instead of base64 data URIs</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Keep CSS and animation scripts inline inside the artifact HTML</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Animate clips using CSS keyframes or Web Animations (no GSAP or external scripts)</p></div></li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I render MP4 videos on iOS or Android?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Video rendering and HyperFrames Studio run on desktop only because they require Node 22.19+ and FFmpeg.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why can I not publish a video artifact yet?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Video artifacts require a rendered MP4 export URL before public sharing. Open Export &amp; Studio and click Render MP4 first.</p>
    </div>
  </div>
</div>
```

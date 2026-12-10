---
title: "Compose Posts"
subtitle: "Craft Multi-Platform Posts and Attach Media"
order: 3
app: "social"
category: "Posts"
slug: "compose-social-post"
seo_title: "Social: Composing Social Media Posts and Media Assets"
description: "Craft multi-network social media posts, attach images and videos, customize platform captions, and monitor character counts in BusinessKit Social tools."
keywords:
  - "compose social post"
  - "cross platform social editor"
  - "social media post composer"
  - "character count limits"
faq:
  - q: "Can you customize post captions per platform in a single draft?"
    a: "Yes, you can draft a universal message and customize individual captions for X character limits, LinkedIn formatting, or Instagram hashtags."
  - q: "What media file formats can be attached to a social post?"
    a: "BusinessKit supports uploading JPG, PNG, and WebP images, as well as MP4 videos within standard social platform size limits."
  - q: "How does BusinessKit enforce platform character limits?"
    a: "The post composer displays real-time character counters per network, warning you if content exceeds 280 characters for X or 3,000 for LinkedIn."
status: publish
collection: "Posts"
updated: 2026-11-21
---

Creating engaging social updates requires adapting your messaging to the formatting rules, tone, and character limits of different networks. In BusinessKit, the post composer **provides a unified editor to draft updates, attach media files, tailor platform-specific captions, and preview appearances**, speeding up content creation.

Connected publishing channels are configured under [connect social accounts](/docs/social/connect-social-accounts).

## Cross-Platform Composer Features

The BusinessKit post composer includes built-in publishing safeguards:

| Feature | Operational Purpose | Benefit |
| :--- | :--- | :--- |
| **Channel Selector** | Toggle target platforms (X, LinkedIn, Instagram, Facebook) | Publish to one or multiple accounts simultaneously |
| **Character Counters** | Dynamic indicators showing remaining character counts | Prevents rejection errors from strict platform limits |
| **Media Attachments** | Drag-and-drop image and video uploader | Verifies optimal aspect ratios and file size constraints |
| **Platform Overrides** | Customize copy independently per platform tab | Add detailed hashtags for Instagram while keeping X concise |

## Drafting a Post Step-by-Step

1. Navigate to **Social** > **Posts** from the dashboard sidebar.
2. Click **+ Compose Post** in the upper toolbar to launch the composer slide-over.
3. At the top of the composer, check the avatar icons of the accounts you want to target.
4. In the primary content text area, draft your core message.
5. Click the media attachment icon to upload images or video files from your computer.
6. Switch to individual platform tabs if you wish to adjust copy for specific networks:
   - **X**: Ensure your message fits within the 280-character limit.
   - **LinkedIn**: Format paragraphs with white space and add professional hashtags.
   - **Instagram**: Add first-comment hashtag blocks and verify image square or 4:5 ratios.
7. Choose your next action:
   - **Save as Draft**: Preserves the post in `social_posts` with status `draft`.
   - **Add to Queue / Schedule**: Designates future delivery in [schedule and queue posts](/docs/social/schedule-queue-posts).
   - **Publish Now**: Broadcasts immediately via [publish a post now](/docs/social/publish-post-now).

```text
[Compose Social Post]
  ├── Targets: [X: @AcmeHQ] [LinkedIn: Acme Corp]
  ├── Core Copy: "Excited to unveil our new summer collection! 🚀"
  ├── Attachment: [summer-banner.png] (1200x675)
  ├── Character Check:
  │     ├── X (Twitter): 198 / 280 chars (Valid)
  │     └── LinkedIn: 412 / 3,000 chars (Valid)
  └── [Save Draft] [Schedule] [Publish Now]
```

To see an end-to-end publishing demonstration, read [schedule and publish a social post](/docs/social/schedule-publish-social-post).

## Content / CMS HTML Export

```html
<p>Creating engaging social updates requires adapting your messaging to the formatting rules, tone, and character limits of different networks. In BusinessKit, the post composer <strong>provides a unified editor to draft updates, attach media files, tailor platform-specific captions, and preview appearances</strong>, speeding up content creation.</p>

<p>Connected publishing channels are configured under <a href="/docs/social/connect-social-accounts">connect social accounts</a>.</p>

<h2>Cross-Platform Composer Features</h2>

<p>The BusinessKit post composer includes built-in publishing safeguards:</p>

<table>
  <thead>
    <tr>
      <th>Feature</th>
      <th>Operational Purpose</th>
      <th>Benefit</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Channel Selector</strong></td>
      <td>Toggle target platforms (X, LinkedIn, Instagram, Facebook)</td>
      <td>Publish to one or multiple accounts simultaneously</td>
    </tr>
    <tr>
      <td><strong>Character Counters</strong></td>
      <td>Dynamic indicators showing remaining character counts</td>
      <td>Prevents rejection errors from strict platform limits</td>
    </tr>
    <tr>
      <td><strong>Media Attachments</strong></td>
      <td>Drag-and-drop image and video uploader</td>
      <td>Verifies optimal aspect ratios and file size constraints</td>
    </tr>
    <tr>
      <td><strong>Platform Overrides</strong></td>
      <td>Customize copy independently per platform tab</td>
      <td>Add detailed hashtags for Instagram while keeping X concise</td>
    </tr>
  </tbody>
</table>

<h2>Drafting a Post Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Social &gt; Posts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Social</strong> &gt; <strong>Posts</strong> from the dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Compose Post</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Compose Post</strong> in the upper toolbar to launch the composer slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. At the top of the composer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>At the top of the composer, check the avatar icons of the accounts you want to target.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. In the primary content text area</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the primary content text area, draft your core message.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click the media attachment icon</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the media attachment icon to upload images or video files from your computer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Switch to individual platform tabs if</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch to individual platform tabs if you wish to adjust copy for specific networks:</p>
      <ul>
        <li><strong>X</strong>: Ensure your message fits within the 280-character limit.</li>
        <li><strong>LinkedIn</strong>: Format paragraphs with white space and add professional hashtags.</li>
        <li><strong>Instagram</strong>: Add first-comment hashtag blocks and verify image square or 4:5 ratios.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Choose your next action</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose your next action:</p>
      <ul>
        <li><strong>Save as Draft</strong>: Preserves the post in <code>social_posts</code> with status <code>draft</code>.</li>
        <li><strong>Add to Queue / Schedule</strong>: Designates future delivery in <a href="/docs/social/schedule-queue-posts">schedule and queue posts</a>.</li>
        <li><strong>Publish Now</strong>: Broadcasts immediately via <a href="/docs/social/publish-post-now">publish a post now</a>.</li>
      </ul>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Compose Social Post]
  ├── Targets: [X: @AcmeHQ] [LinkedIn: Acme Corp]
  ├── Core Copy: &quot;Excited to unveil our new summer collection! 🚀&quot;
  ├── Attachment: [summer-banner.png] (1200x675)
  ├── Character Check:
  │     ├── X (Twitter): 198 / 280 chars (Valid)
  │     └── LinkedIn: 412 / 3,000 chars (Valid)
  └── [Save Draft] [Schedule] [Publish Now]</code></pre>

<p>To see an end-to-end publishing demonstration, read <a href="/docs/social/schedule-publish-social-post">schedule and publish a social post</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you customize post captions per platform in a single draft?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can draft a universal message and customize individual captions for X character limits, LinkedIn formatting, or Instagram hashtags.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What media file formats can be attached to a social post?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit supports uploading JPG, PNG, and WebP images, as well as MP4 videos within standard social platform size limits.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit enforce platform character limits?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The post composer displays real-time character counters per network, warning you if content exceeds 280 characters for X or 3,000 for LinkedIn.</p>
    </div>
  </div>
</div>
```

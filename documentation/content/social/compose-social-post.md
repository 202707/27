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

```html
<p class="lead">Draft multi-network social posts with image attachments, character count limits, link previews, and AI-assisted caption generation.</p>
<h2>Composer Features</h2>
<table>
  <thead>
    <tr>
      <th>Feature</th>
      <th>Function</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Character Counter</strong></td>
      <td>Live countdown per target platform (280 for X, 3000 for LinkedIn)</td>
    </tr>
    <tr>
      <td><strong>Media Attachment</strong></td>
      <td>Drag and drop product images or select from the Media Library</td>
    </tr>
    <tr>
      <td><strong>AI Assistant</strong></td>
      <td>Generate catchy hashtags and summary variations with local AI agents</td>
    </tr>
  </tbody>
</table>
```

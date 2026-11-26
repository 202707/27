---
title: "Publishing Recipe"
subtitle: "Publish and Schedule Content Across Multiple Platforms"
order: 7
app: "social"
category: "Recipes"
slug: "schedule-publish-social-post"
seo_title: "Social: Step-by-Step Scheduling and Multi-Channel Publishing"
description: "Follow this practical step-by-step recipe to connect accounts, draft cross-network captions, attach images, and schedule social posts using BusinessKit."
keywords:
  - "schedule social post recipe"
  - "cross platform publishing workflow"
  - "social media post scheduling"
  - "social campaign management"
faq:
  - q: "Can you publish a post to Twitter and LinkedIn simultaneously?"
    a: "Yes, you can select both Twitter and LinkedIn in the channel selector and dispatch the message in a single action."
  - q: "What should you check before scheduling a multi-image social post?"
    a: "Verify that image dimensions match platform recommendations, ensuring 1:1 or 4:5 ratios for Instagram and 16:9 landscape for X and LinkedIn."
  - q: "Can you review how a post will look on mobile screens before scheduling?"
    a: "Yes, the composer includes a live preview toggle that renders your post in simulated mobile feed layouts for each selected platform."
status: publish
collection: "Recipes"
updated: 2026-11-21
---

Promoting product launches, blog articles, and seasonal discounts across multiple social networks requires coordinating accounts, creative media, and publishing timelines. This recipe guides marketing teams through the **end-to-end workflow of linking social accounts, composing cross-platform content, attaching promotional images, and scheduling automated delivery** in BusinessKit.

Before starting, verify your social profiles under [connect social accounts](/docs/social/connect-social-accounts).

## Step 1: Open the Composer and Select Channels

1. Navigate to **Social** > **Posts** from the dashboard sidebar.
2. Click **+ Compose Post** in the upper toolbar.
3. In the channel picker at the top of the composer, check the boxes for:
   - **X (Twitter)** (`@AcmeHQ`)
   - **LinkedIn** (`Acme Corporation Page`)
   - **Instagram** (`@acme_official`)

```text
Step 1: Channel Selection
  Selected Networks: [X] [LinkedIn] [Instagram]
  Status: All 3 accounts active with valid tokens
```

## Step 2: Compose and Customize Message Copy

1. In the central text area, enter your core announcement:
   `"We are thrilled to introduce our new Autumn Collection! Handcrafted ceramic kitchenware designed for modern homes. Available online today."`
2. Click the image icon to upload a high-resolution product photograph (`autumn-collection-hero.jpg`).
3. Click the **X** tab to verify character constraints (162 / 280 characters used).
4. Click the **LinkedIn** tab to add a link to your online catalog and professional hashtags:
   `#RetailDesign #Kitchenware #ProductLaunch`
5. Click the **Instagram** tab to verify that the photo displays in square format and append relevant creator hashtags using [compose a social post](/docs/social/compose-social-post).

```text
Step 2: Platform Customization
  Core Message: Autumn Collection Launch Announcement
  Attachment: autumn-collection-hero.jpg (1200x1200px)
  X Version: Concise headline + short link (162 chars)
  LinkedIn Version: Expanded announcement + industry hashtags
  Instagram Version: Square photo + shopping tags in caption
```

## Step 3: Choose Schedule Date or Instant Publish

Decide how and when your audience will receive the update:

- **To publish immediately**: Click **Publish Now** via [publish a post now](/docs/social/publish-post-now). The update goes live on all three networks within seconds.
- **To schedule for peak engagement**: Click the dropdown beside Publish and select **Schedule Post**.
  - Set the date to tomorrow morning (e.g. `Oct 24, 2026`).
  - Set the time to `10:00 AM` local time.
  - Click **Confirm Schedule** via [schedule and queue posts](/docs/social/schedule-queue-posts).

```text
Step 3: Delivery Confirmation
  Action: Scheduled Post Confirmed
  Delivery Window: Oct 24, 2026 @ 10:00 AM
  Status: Queued (3 platform jobs registered)
```

## Step 4: Verify on the Editorial Calendar

Open **Social** > **Calendar** to confirm that the scheduled card appears in tomorrow's morning slot.

When the scheduled timestamp arrives, BusinessKit dispatches the post to all three platforms, recording live post URLs in your database.

```html
<p class="lead">Complete operational recipe to compose a seasonal product announcement, attach media, select networks, and schedule the broadcast.</p>
<h2>Step-by-Step Execution</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Open Composer</strong>
      <p>Navigate to <em>Social</em> > <em>+ New Post</em> and select destination accounts.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Attach Media & Caption</strong>
      <p>Add product photo and compose caption with hashtags.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Set Schedule Date</strong>
      <p>Select peak audience time and commit post to the publishing queue.</p>
    </div>
  </div>
</div>
```

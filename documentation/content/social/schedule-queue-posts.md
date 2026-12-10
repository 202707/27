---
title: "Queue Posts"
subtitle: "Automate Social Publishing Timelines and Recurring Queues"
order: 4
app: "social"
category: "Posts"
slug: "schedule-queue-posts"
seo_title: "Social: Scheduling and Queuing Multi-Platform Posts"
description: "Schedule social media posts for future dates, configure automated weekly publishing time slots, and manage content queues in BusinessKit Social management."
keywords:
  - "schedule social posts"
  - "social media content queue"
  - "automated posting calendar"
  - "queue time slots"
faq:
  - q: "What is the difference between explicit scheduling and adding to the queue?"
    a: "Explicit scheduling assigns a specific date and timestamp. Adding to queue places the post into your next predetermined recurring publishing time slot."
  - q: "Can you reorder posts inside the publishing queue?"
    a: "Yes, you can drag and drop queued post cards to reshuffle delivery order without editing individual date settings."
  - q: "What happens if a scheduled post fails to publish at its designated time?"
    a: "BusinessKit updates the post status to failed and logs the error message, alerting you to refresh account tokens or fix media attachments."
status: publish
collection: "Posts"
updated: 2026-11-21
---

Consistent social publishing requires planning campaigns in advance rather than posting on the fly. In BusinessKit, you can **assign specific future broadcast dates or configure recurring weekly publishing queues**, ensuring your brand remains active during peak audience engagement hours.

Posts are drafted using the tools in [compose a social post](/docs/social/compose-social-post).

## Explicit Scheduling vs Automated Queues

BusinessKit supports two distinct scheduling methods:

| Scheduling Mode | Method | Best For |
| :--- | :--- | :--- |
| **Specific Date & Time** | Pick an exact calendar date and hour (e.g. `Nov 12 @ 09:30 AM`) | Product launches, event announcements, press releases |
| **Recurring Queue Slots** | Define weekly posting slots (e.g. `Mon/Wed/Fri @ 10:00 AM`) | Evergreen content, blog shares, tips, routine brand updates |

Publishing records are stored in `social_posts` and time slots in `social_queue`.

## Method 1: Scheduling for an Exact Date

1. In the post composer, draft your update and select target channels.
2. In the action footer, click the dropdown beside Publish and select **Schedule Post**.
3. Choose the target **Calendar Date** from the date picker.
4. Set the desired **Time** and verify your local timezone.
5. Click **Confirm Schedule**.

The post status updates to `scheduled`, and the card appears on your interactive publishing calendar.

```text
[Scheduled Post Details]
  ├── Platforms: X, LinkedIn
  ├── Scheduled For: Oct 28, 2026 @ 14:00 (2:00 PM EST)
  ├── Status: Scheduled (Pending Queue Dispatch)
  └── Content Preview: "Discover our top 5 tips for retail inventory..."
```

## Method 2: Adding to Recurring Queue Slots

To maintain a steady posting cadence without calculating timestamps for every message:

1. Open **Social** > **Queue** to configure your recurring weekly time slots (for example, setting two daily slots at `09:00` and `17:00`).
2. When composing any new post, select **Add to Queue**.
3. BusinessKit calculates the next open time slot in your queue schedule and reserves it.
4. As earlier posts publish, subsequent queue items advance automatically.

## Managing and Editing Scheduled Posts

To review scheduled content before delivery:
- Open **Social** > **Calendar** or **Social** > **Posts** filtered by `Scheduled`.
- Click on any card to edit captions, replace images, or change the delivery time.
- To broadcast a scheduled post immediately, use [publish a post now](/docs/social/publish-post-now).
- To discard an unwanted scheduled post, follow [delete a post](/docs/social/delete-post).

For a complete scheduling tutorial, review [schedule and publish a social post](/docs/social/schedule-publish-social-post).

## Content / CMS HTML Export

```html
<p>Consistent social publishing requires planning campaigns in advance rather than posting on the fly. In BusinessKit, you can <strong>assign specific future broadcast dates or configure recurring weekly publishing queues</strong>, ensuring your brand remains active during peak audience engagement hours.</p>

<p>Posts are drafted using the tools in <a href="/docs/social/compose-social-post">compose a social post</a>.</p>

<h2>Explicit Scheduling vs Automated Queues</h2>

<p>BusinessKit supports two distinct scheduling methods:</p>

<table>
  <thead>
    <tr>
      <th>Scheduling Mode</th>
      <th>Method</th>
      <th>Best For</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Specific Date &amp; Time</strong></td>
      <td>Pick an exact calendar date and hour (e.g. <code>Nov 12 @ 09:30 AM</code>)</td>
      <td>Product launches, event announcements, press releases</td>
    </tr>
    <tr>
      <td><strong>Recurring Queue Slots</strong></td>
      <td>Define weekly posting slots (e.g. <code>Mon/Wed/Fri @ 10:00 AM</code>)</td>
      <td>Evergreen content, blog shares, tips, routine brand updates</td>
    </tr>
  </tbody>
</table>

<p>Publishing records are stored in <code>social_posts</code> and time slots in <code>social_queue</code>.</p>

<h2>Method 1: Scheduling for an Exact Date</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the post composer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the post composer, draft your update and select target channels.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the action footer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the action footer, click the dropdown beside Publish and select <strong>Schedule Post</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Choose the target Calendar Date</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the target <strong>Calendar Date</strong> from the date picker.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Set the desired Time and verify</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the desired <strong>Time</strong> and verify your local timezone.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Confirm Schedule</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Schedule</strong>.</p>
    </div>
  </div>
</div>

<p>The post status updates to <code>scheduled</code>, and the card appears on your interactive publishing calendar.</p>

<pre><code class="language-plaintext">[Scheduled Post Details]
  ├── Platforms: X, LinkedIn
  ├── Scheduled For: Oct 28, 2026 @ 14:00 (2:00 PM EST)
  ├── Status: Scheduled (Pending Queue Dispatch)
  └── Content Preview: &quot;Discover our top 5 tips for retail inventory...&quot;</code></pre>

<h2>Method 2: Adding to Recurring Queue Slots</h2>

<p>To maintain a steady posting cadence without calculating timestamps for every message:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Social &gt; Queue to configure</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Social</strong> &gt; <strong>Queue</strong> to configure your recurring weekly time slots (for example, setting two daily slots at <code>09:00</code> and <code>17:00</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. When composing any new post</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When composing any new post, select <strong>Add to Queue</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. BusinessKit calculates the next open time</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit calculates the next open time slot in your queue schedule and reserves it.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. As earlier posts publish</div>
    <div data-type="step-content" class="tech-step__content">
      <p>As earlier posts publish, subsequent queue items advance automatically.</p>
    </div>
  </div>
</div>

<h2>Managing and Editing Scheduled Posts</h2>

<p>To review scheduled content before delivery:</p>

<ul>
  <li>Open <strong>Social</strong> &gt; <strong>Calendar</strong> or <strong>Social</strong> &gt; <strong>Posts</strong> filtered by <code>Scheduled</code>.</li>
  <li>Click on any card to edit captions, replace images, or change the delivery time.</li>
  <li>To broadcast a scheduled post immediately, use <a href="/docs/social/publish-post-now">publish a post now</a>.</li>
  <li>To discard an unwanted scheduled post, follow <a href="/docs/social/delete-post">delete a post</a>.</li>
</ul>

<p>For a complete scheduling tutorial, review <a href="/docs/social/schedule-publish-social-post">schedule and publish a social post</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between explicit scheduling and adding to the queue?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Explicit scheduling assigns a specific date and timestamp. Adding to queue places the post into your next predetermined recurring publishing time slot.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you reorder posts inside the publishing queue?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can drag and drop queued post cards to reshuffle delivery order without editing individual date settings.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if a scheduled post fails to publish at its designated time?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit updates the post status to failed and logs the error message, alerting you to refresh account tokens or fix media attachments.</p>
    </div>
  </div>
</div>
```

---
title: "Delete Posts"
subtitle: "Cancel Scheduled Queues and Remove Posts"
order: 6
app: "social"
category: "Posts"
slug: "delete-post"
seo_title: "Social: Deleting and Removing Scheduled or Published Posts"
description: "Delete draft social posts, cancel upcoming scheduled queue messages, and remove published social entries in BusinessKit Social content management workflows."
keywords:
  - "delete social post"
  - "cancel scheduled post"
  - "remove post from queue"
  - "social draft deletion"
faq:
  - q: "What happens when you delete a scheduled post in BusinessKit?"
    a: "Deleting a scheduled post cancels the automated transmission, removes the slot reservation from social_queue, and deletes the record from your database."
  - q: "Can you delete a post that has already been published live on social networks?"
    a: "Deleting a published post removes the local record from BusinessKit and attempts an API deletion request to supported networks like X and LinkedIn."
  - q: "Can a deleted social post be recovered?"
    a: "No, deleting a post permanently removes the draft text and media bindings from social_posts; you must re-compose if needed."
status: publish
collection: "Posts"
updated: 2026-11-21
---

Plans change, marketing campaigns get rescheduled, and obsolete draft messages need periodic pruning. In BusinessKit, you can **cancel upcoming scheduled queue posts, discard unwanted drafts, and purge published records**, ensuring your social editorial calendar contains only verified, current content.

Posts are drafted using the editor in [compose a social post](/docs/social/compose-social-post).

## Post Deletion Scenarios

The deletion action behaves according to the post's current lifecycle state:

| Post State | Action Taken | Operational Impact |
| :--- | :--- | :--- |
| **Draft** | Discard Draft | Deletes local text and unlinks uploaded attachments from `social_posts` |
| **Scheduled** | Cancel Schedule | Frees the reserved time slot in [schedule and queue posts](/docs/social/schedule-queue-posts) and aborts delivery |
| **Published** | Remove Record | Removes the entry from BusinessKit and issues remote API takedown requests where supported |

## Deleting a Post Step-by-Step

1. Open **Social** > **Posts** from the dashboard sidebar (or open **Social** > **Calendar**).
2. Filter the table by the targeted status (`Draft`, `Scheduled`, or `Published`).
3. Locate the post card you wish to remove.
4. Click the options menu icon (three dots) on the post card, or open the post details drawer.
5. Click **Delete Post** (represented by a red trash icon).
6. A confirmation modal appears asking you to confirm the deletion.
7. Click **Confirm Delete**.

```text
[Confirm Delete Post]
  Post: "Join our live webinar this Thursday at 2 PM..."
  Status: Scheduled for Nov 14, 2026
  Warning: This will permanently cancel the automated delivery.
  [Cancel] [Confirm Delete] ──> Invokes delete_social_post
```

BusinessKit invokes `delete_social_post`, deleting the record from your profile database. If the post was already linked to an external scheduling queue, BusinessKit sends an HTTP cancellation request to the queue engine.

## Alternative: Rescheduling Instead of Deleting

If your content remains valuable but the timing needs adjustment, avoid deleting. Instead:
- Click **Edit Post** on the scheduled card.
- Select a revised future date and time.
- Alternatively, click **Publish Now** to push the post out immediately via [publish a post now](/docs/social/publish-post-now).

For a complete publishing and queue tutorial, review [schedule and publish a social post](/docs/social/schedule-publish-social-post).

## Content / CMS HTML Export

```html
<p>Plans change, marketing campaigns get rescheduled, and obsolete draft messages need periodic pruning. In BusinessKit, you can <strong>cancel upcoming scheduled queue posts, discard unwanted drafts, and purge published records</strong>, ensuring your social editorial calendar contains only verified, current content.</p>

<p>Posts are drafted using the editor in <a href="/docs/social/compose-social-post">compose a social post</a>.</p>

<h2>Post Deletion Scenarios</h2>

<p>The deletion action behaves according to the post's current lifecycle state:</p>

<table>
  <thead>
    <tr>
      <th>Post State</th>
      <th>Action Taken</th>
      <th>Operational Impact</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Draft</strong></td>
      <td>Discard Draft</td>
      <td>Deletes local text and unlinks uploaded attachments from <code>social_posts</code></td>
    </tr>
    <tr>
      <td><strong>Scheduled</strong></td>
      <td>Cancel Schedule</td>
      <td>Frees the reserved time slot in <a href="/docs/social/schedule-queue-posts">schedule and queue posts</a> and aborts delivery</td>
    </tr>
    <tr>
      <td><strong>Published</strong></td>
      <td>Remove Record</td>
      <td>Removes the entry from BusinessKit and issues remote API takedown requests where supported</td>
    </tr>
  </tbody>
</table>

<h2>Deleting a Post Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Social &gt; Posts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Social</strong> &gt; <strong>Posts</strong> from the dashboard sidebar (or open <strong>Social</strong> &gt; <strong>Calendar</strong>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Filter the table by the targeted</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Filter the table by the targeted status (<code>Draft</code>, <code>Scheduled</code>, or <code>Published</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Locate the post card you wish</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the post card you wish to remove.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click the options menu icon</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the options menu icon (three dots) on the post card, or open the post details drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Delete Post</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Delete Post</strong> (represented by a red trash icon).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. A confirmation modal appears asking you</div>
    <div data-type="step-content" class="tech-step__content">
      <p>A confirmation modal appears asking you to confirm the deletion.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Confirm Delete</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Delete</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Confirm Delete Post]
  Post: &quot;Join our live webinar this Thursday at 2 PM...&quot;
  Status: Scheduled for Nov 14, 2026
  Warning: This will permanently cancel the automated delivery.
  [Cancel] [Confirm Delete] ──&gt; Invokes delete_social_post</code></pre>

<p>BusinessKit invokes <code>delete_social_post</code>, deleting the record from your profile database. If the post was already linked to an external scheduling queue, BusinessKit sends an HTTP cancellation request to the queue engine.</p>

<h2>Alternative: Rescheduling Instead of Deleting</h2>

<p>If your content remains valuable but the timing needs adjustment, avoid deleting. Instead:</p>

<ul>
  <li>Click <strong>Edit Post</strong> on the scheduled card.</li>
  <li>Select a revised future date and time.</li>
  <li>Alternatively, click <strong>Publish Now</strong> to push the post out immediately via <a href="/docs/social/publish-post-now">publish a post now</a>.</li>
</ul>

<p>For a complete publishing and queue tutorial, review <a href="/docs/social/schedule-publish-social-post">schedule and publish a social post</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when you delete a scheduled post in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Deleting a scheduled post cancels the automated transmission, removes the slot reservation from social_queue, and deletes the record from your database.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you delete a post that has already been published live on social networks?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Deleting a published post removes the local record from BusinessKit and attempts an API deletion request to supported networks like X and LinkedIn.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a deleted social post be recovered?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, deleting a post permanently removes the draft text and media bindings from social_posts; you must re-compose if needed.</p>
    </div>
  </div>
</div>
```

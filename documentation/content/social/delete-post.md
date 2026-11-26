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

```html
<p class="lead">Cancel upcoming scheduled queue items or delete published posts from connected platform feeds directly from your desktop app.</p>
```

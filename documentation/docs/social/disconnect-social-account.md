---
title: "Disconnect Accounts"
subtitle: "Revoke Social Tokens and Remove Profiles"
order: 2
app: "social"
category: "Accounts"
slug: "disconnect-social-account"
seo_title: "Social: Disconnecting and Revoking Social Account Access"
description: "Safely disconnect social media accounts, revoke stored OAuth tokens, and cancel pending scheduled queue posts in BusinessKit Social marketing management."
keywords:
  - "disconnect social account"
  - "revoke social oauth"
  - "remove social profile"
  - "cancel social integration"
faq:
  - q: "What happens to pending scheduled posts when an account is disconnected?"
    a: "Scheduled posts targeting a disconnected account remain in draft state with an account disconnected warning until reassigned or deleted."
  - q: "Does disconnecting an account delete historical published posts from social networks?"
    a: "No, disconnecting an account only revokes publication permissions in BusinessKit; previously published live posts remain on the social network."
  - q: "Can you reconnect a disconnected social account later?"
    a: "Yes, you can reconnect the account at any time by executing the standard OAuth authentication flow."
status: publish
collection: "Accounts"
updated: 2026-11-21
---

Disconnecting a social media account revokes BusinessKit's access tokens and removes the channel from active publishing targets. In BusinessKit, disconnecting an account **sets connection status to inactive, purges cached OAuth credentials, and pauses automated queues for that profile**, preventing unintended broadcasts.

Connected channels are managed under [connect social accounts](/docs/social/connect-social-accounts).

## When to Disconnect an Account

Disconnecting is recommended in several operational scenarios:
- **Team Restructuring**: When a social media manager departs and credentials must be cycled.
- **Account Migrations**: When rebranding or migrating to a newly created corporate profile.
- **Token Invalidation**: When troubleshooting persistent API errors by clearing and re-establishing OAuth bindings.

Before disconnecting, review pending scheduled posts in [schedule and queue posts](/docs/social/schedule-queue-posts).

## How to Disconnect an Account

1. Open **Social** > **Accounts** from the dashboard sidebar.
2. Locate the connected account card you wish to remove.
3. Click the options menu icon (three dots) on the upper-right corner of the card.
4. Select **Disconnect Account**.
5. A confirmation dialog appears detailing the impact on active queues.
6. Click **Confirm Disconnect**.

```text
[Disconnect Social Account]
  Account: X (@AcmeHQ)
  Warning: 4 scheduled posts targeting this handle will pause.
  [Cancel] [Confirm Disconnect] ──> Sets is_connected = 0
```

BusinessKit invokes `disconnect_social_account`, updating `social_accounts` in your database. The channel card shifts to **Disconnected (Gray)** and disappears from post composition selectors.

## Managing Orphaned Posts

Any posts previously scheduled for the disconnected channel remain in the database with status `draft` or `failed_auth`. You can:
- Reconnect the account to resume publication schedules.
- Reassign the post to an alternate connected platform.
- Permanently purge queued messages using [delete a post](/docs/social/delete-post).

To link replacement profiles, return to [connect social accounts](/docs/social/connect-social-accounts).

For a complete publishing guide, see [schedule and publish a social post](/docs/social/schedule-publish-social-post).

## Content / CMS HTML Export

```html
<p>Disconnecting a social media account revokes BusinessKit's access tokens and removes the channel from active publishing targets. In BusinessKit, disconnecting an account <strong>sets connection status to inactive, purges cached OAuth credentials, and pauses automated queues for that profile</strong>, preventing unintended broadcasts.</p>

<p>Connected channels are managed under <a href="/docs/social/connect-social-accounts">connect social accounts</a>.</p>

<h2>When to Disconnect an Account</h2>

<p>Disconnecting is recommended in several operational scenarios:</p>

<ul>
  <li><strong>Team Restructuring</strong>: When a social media manager departs and credentials must be cycled.</li>
  <li><strong>Account Migrations</strong>: When rebranding or migrating to a newly created corporate profile.</li>
  <li><strong>Token Invalidation</strong>: When troubleshooting persistent API errors by clearing and re-establishing OAuth bindings.</li>
</ul>

<p>Before disconnecting, review pending scheduled posts in <a href="/docs/social/schedule-queue-posts">schedule and queue posts</a>.</p>

<h2>How to Disconnect an Account</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Social &gt; Accounts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Social</strong> &gt; <strong>Accounts</strong> from the dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the connected account card you</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the connected account card you wish to remove.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click the options menu icon</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the options menu icon (three dots) on the upper-right corner of the card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Disconnect Account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Disconnect Account</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. A confirmation dialog appears detailing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>A confirmation dialog appears detailing the impact on active queues.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Confirm Disconnect</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Disconnect</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Disconnect Social Account]
  Account: X (@AcmeHQ)
  Warning: 4 scheduled posts targeting this handle will pause.
  [Cancel] [Confirm Disconnect] ──&gt; Sets is_connected = 0</code></pre>

<p>BusinessKit invokes <code>disconnect_social_account</code>, updating <code>social_accounts</code> in your database. The channel card shifts to <strong>Disconnected (Gray)</strong> and disappears from post composition selectors.</p>

<h2>Managing Orphaned Posts</h2>

<p>Any posts previously scheduled for the disconnected channel remain in the database with status <code>draft</code> or <code>failed_auth</code>. You can:</p>

<ul>
  <li>Reconnect the account to resume publication schedules.</li>
  <li>Reassign the post to an alternate connected platform.</li>
  <li>Permanently purge queued messages using <a href="/docs/social/delete-post">delete a post</a>.</li>
</ul>

<p>To link replacement profiles, return to <a href="/docs/social/connect-social-accounts">connect social accounts</a>.</p>

<p>For a complete publishing guide, see <a href="/docs/social/schedule-publish-social-post">schedule and publish a social post</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens to pending scheduled posts when an account is disconnected?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Scheduled posts targeting a disconnected account remain in draft state with an account disconnected warning until reassigned or deleted.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does disconnecting an account delete historical published posts from social networks?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, disconnecting an account only revokes publication permissions in BusinessKit; previously published live posts remain on the social network.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you reconnect a disconnected social account later?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can reconnect the account at any time by executing the standard OAuth authentication flow.</p>
    </div>
  </div>
</div>
```

---
title: "Connect Accounts"
subtitle: "Link Social Profiles for Multi-Channel Publishing"
order: 1
app: "social"
category: "Accounts"
slug: "connect-social-accounts"
seo_title: "Social: Connecting Social Media Accounts and Channels"
description: "Connect your Twitter, LinkedIn, Instagram, and Facebook profiles to BusinessKit Social to manage multi-platform publishing and schedule cross-network posts."
keywords:
  - "connect social accounts"
  - "social media integration"
  - "multi platform social publishing"
  - "social account management"
faq:
  - q: "What social media platforms can be connected in BusinessKit?"
    a: "BusinessKit supports connecting X (formerly Twitter), LinkedIn (Profiles and Company Pages), Instagram Business, and Facebook Pages."
  - q: "Can you connect multiple profiles for the same social platform?"
    a: "Yes, you can connect multiple brand handles or individual founder profiles across the same platform within an active organization."
  - q: "What happens when an OAuth token expires?"
    a: "BusinessKit flags the account with a reconnect badge, prompting you to re-authenticate with the social provider to refresh publication tokens."
status: publish
collection: "Accounts"
updated: 2026-11-21
---

Connecting your social channels enables your marketing team to publish brand announcements, promotions, and articles across multiple networks from a unified dashboard. In BusinessKit, linking social accounts **stores verified OAuth authorization tokens, syncs follower metrics, and activates cross-platform scheduling**, removing the need to log into separate network apps.

Once linked, accounts can be detached anytime via [disconnect a social account](/docs/social/disconnect-social-account).

## Supported Social Networks

BusinessKit manages connected networks in `social_accounts`:

| Platform | Supported Account Types | Supported Formats | Publishing Capabilities |
| :--- | :--- | :--- | :--- |
| **X (Twitter)** | Personal and Brand handles | Short text, image attachments, threads | Instant publishing, scheduled queues |
| **LinkedIn** | Personal Profiles, Company Pages | Long-form posts, carousel PDFs, images | B2B thought leadership, company updates |
| **Instagram** | Professional / Creator accounts | Single photos, carousels, caption tags | Direct image publishing, scheduled grid |
| **Facebook** | Business Pages | Text updates, link cards, photo galleries | Brand announcements, community updates |

Connected accounts populate the publishing targets inside [compose a social post](/docs/social/compose-social-post).

## Connecting an Account Step-by-Step

1. Navigate to **Social** > **Accounts** from the main dashboard sidebar (or visit `/dashboard/social/accounts`).
2. Click **+ Connect Account** in the upper toolbar.
3. Select your target platform icon (`X`, `LinkedIn`, `Instagram`, or `Facebook`).
4. An external OAuth authorization window launches in your default web browser.
5. Log into the social network and grant BusinessKit required publishing permissions.
6. Upon approval, the window redirects back to BusinessKit, saving your platform user ID, username, avatar, and token expiration.
7. The connected account card appears in your active social accounts list.

```text
[Connected Social Accounts]
  ├── X (Twitter): @AcmeHQ (Connected • 12.4k Followers)
  ├── LinkedIn: Acme Corporation Page (Connected • 4.8k Followers)
  └── Instagram: @acme_official (Connected • 18.2k Followers)
```

## Channel Verification and Health Checks

The Accounts view displays operational badges for each profile:
- **Connected (Green)**: Active OAuth tokens valid for immediate publishing and queue scheduling.
- **Re-authenticate (Amber)**: The platform revoked or expired the security token; click **Refresh Connection** to re-authorize.
- **Disconnected (Gray)**: Inactive channel held without publication privileges.

With accounts connected, you can add posts to automated time slots via [schedule and queue posts](/docs/social/schedule-queue-posts).

To follow a complete posting walkthrough from connection to broadcast, see [schedule and publish a social post](/docs/social/schedule-publish-social-post).

## Content / CMS HTML Export

```html
<p>Connecting your social channels enables your marketing team to publish brand announcements, promotions, and articles across multiple networks from a unified dashboard. In BusinessKit, linking social accounts <strong>stores verified OAuth authorization tokens, syncs follower metrics, and activates cross-platform scheduling</strong>, removing the need to log into separate network apps.</p>

<p>Once linked, accounts can be detached anytime via <a href="/docs/social/disconnect-social-account">disconnect a social account</a>.</p>

<h2>Supported Social Networks</h2>

<p>BusinessKit manages connected networks in <code>social_accounts</code>:</p>

<table>
  <thead>
    <tr>
      <th>Platform</th>
      <th>Supported Account Types</th>
      <th>Supported Formats</th>
      <th>Publishing Capabilities</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>X (Twitter)</strong></td>
      <td>Personal and Brand handles</td>
      <td>Short text, image attachments, threads</td>
      <td>Instant publishing, scheduled queues</td>
    </tr>
    <tr>
      <td><strong>LinkedIn</strong></td>
      <td>Personal Profiles, Company Pages</td>
      <td>Long-form posts, carousel PDFs, images</td>
      <td>B2B thought leadership, company updates</td>
    </tr>
    <tr>
      <td><strong>Instagram</strong></td>
      <td>Professional / Creator accounts</td>
      <td>Single photos, carousels, caption tags</td>
      <td>Direct image publishing, scheduled grid</td>
    </tr>
    <tr>
      <td><strong>Facebook</strong></td>
      <td>Business Pages</td>
      <td>Text updates, link cards, photo galleries</td>
      <td>Brand announcements, community updates</td>
    </tr>
  </tbody>
</table>

<p>Connected accounts populate the publishing targets inside <a href="/docs/social/compose-social-post">compose a social post</a>.</p>

<h2>Connecting an Account Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Social &gt; Accounts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Social</strong> &gt; <strong>Accounts</strong> from the main dashboard sidebar (or visit <code>/dashboard/social/accounts</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Connect Account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Connect Account</strong> in the upper toolbar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select your target platform icon</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your target platform icon (<code>X</code>, <code>LinkedIn</code>, <code>Instagram</code>, or <code>Facebook</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. An external OAuth authorization window launches</div>
    <div data-type="step-content" class="tech-step__content">
      <p>An external OAuth authorization window launches in your default web browser.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Log into the social network</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Log into the social network and grant BusinessKit required publishing permissions.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Upon approval</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Upon approval, the window redirects back to BusinessKit, saving your platform user ID, username, avatar, and token expiration.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. The connected account card appears</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The connected account card appears in your active social accounts list.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Connected Social Accounts]
  ├── X (Twitter): @AcmeHQ (Connected • 12.4k Followers)
  ├── LinkedIn: Acme Corporation Page (Connected • 4.8k Followers)
  └── Instagram: @acme_official (Connected • 18.2k Followers)</code></pre>

<h2>Channel Verification and Health Checks</h2>

<p>The Accounts view displays operational badges for each profile:</p>

<ul>
  <li><strong>Connected (Green)</strong>: Active OAuth tokens valid for immediate publishing and queue scheduling.</li>
  <li><strong>Re-authenticate (Amber)</strong>: The platform revoked or expired the security token; click <strong>Refresh Connection</strong> to re-authorize.</li>
  <li><strong>Disconnected (Gray)</strong>: Inactive channel held without publication privileges.</li>
</ul>

<p>With accounts connected, you can add posts to automated time slots via <a href="/docs/social/schedule-queue-posts">schedule and queue posts</a>.</p>

<p>To follow a complete posting walkthrough from connection to broadcast, see <a href="/docs/social/schedule-publish-social-post">schedule and publish a social post</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What social media platforms can be connected in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit supports connecting X (formerly Twitter), LinkedIn (Profiles and Company Pages), Instagram Business, and Facebook Pages.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you connect multiple profiles for the same social platform?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can connect multiple brand handles or individual founder profiles across the same platform within an active organization.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when an OAuth token expires?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit flags the account with a reconnect badge, prompting you to re-authenticate with the social provider to refresh publication tokens.</p>
    </div>
  </div>
</div>
```

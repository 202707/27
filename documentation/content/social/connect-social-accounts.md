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

```html
<p class="lead">Connect Twitter/X, Instagram, LinkedIn, and Facebook profiles to BusinessKit via secure OAuth to broadcast announcements and product promotions.</p>
<h2>Supported Networks</h2>
<ul>
  <li><strong>Twitter / X:</strong> Post text updates, image carousels, and storefront links.</li>
  <li><strong>LinkedIn:</strong> Broadcast company updates and professional announcements.</li>
  <li><strong>Instagram:</strong> Share visual catalogue highlights and bio link promotions.</li>
</ul>
```

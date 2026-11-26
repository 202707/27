---
title: "Manage Licenses"
subtitle: "Register License Keys and Monitor Organization Plans"
order: 9
app: "settings-account"
category: "Plan & License"
slug: "activate-manage-license"
seo_title: "Settings: Activating and Managing Offline License Keys"
description: "Activate offline license keys, manage organization plan subscriptions, monitor seat allocations, and verify active license statuses in BusinessKit settings."
keywords:
  - "activate license key"
  - "manage organization license"
  - "businesskit license status"
  - "subscription plan management"
faq:
  - q: "Where can you find your license activation key?"
    a: "Your license key is emailed upon subscription purchase and remains accessible in your BusinessKit billing account portal."
  - q: "Can a license be used on multiple desktop and mobile devices?"
    a: "Yes, organization licenses are tied to your company account and authorized profile seats, allowing access across all your team's desktop and mobile devices."
  - q: "What happens if a license key expires or renewal payment fails?"
    a: "BusinessKit enters a grace period displaying an amber license alert, temporarily maintaining data access while you update billing payment details."
status: publish
collection: "Licensing & Updates"
updated: 2026-11-21
---

An active BusinessKit license validates access to premium software modules such as Shop, POS, Tax, Double-Entry Accounting, and CRM. In BusinessKit, the license manager **validates cryptographic activation keys, caches entitlement states locally for offline operation, and tracks seat allocations**, ensuring uninterrupted business operations.

Plan tiers and seat allocations are managed under [organizations, plans and profile allocation](/docs/settings-account/organizations-plans-profile-allocation).

## How BusinessKit Licenses Work

BusinessKit employs a hybrid license verification system:

```text
[License Purchase / Key Generation]
  ├── Online Check: Cryptographic handshake validates key against central registry
  ├── Local Keychain Cache: Saves signed entitlement token to OS encrypted keychain
  └── Offline Capability: App validates local signature without requiring constant internet
```

| License State | Indicator Badge | Application Behavior |
| :--- | :--- | :--- |
| **Active** | Green (`Active`) | Full access across all unlocked applications and profile features |
| **Grace Period** | Amber (`Expiring Soon`) | 7-day payment grace period; full features remain operational |
| **Expired / Inactive** | Red (`Inactive`) | Reverts to Free plan mode (Link in Bio and Store remain accessible) |

Unlocking specific modules on individual profiles is detailed under [upgrade and unlock premium apps](/docs/apps/upgrade-unlock-premium-apps).

## Activating a License Key

1. Open **Settings** > **Plan & License** from the dashboard sidebar (or visit `/dashboard/settings`).
2. Locate the **License Activation** panel.
3. Paste your 29-character formatted activation key (e.g. `BKIT-PRO-9821-4902-8812`).
4. Click **Activate License**.
5. BusinessKit validates the signature against the Central database and updates your in-memory AppState.
6. The status changes to **Active**, and premium features unlock immediately.

```text
[License Activation Panel]
  ├── License Key: BKIT-PRO-9821-4902-8812
  ├── Plan Tier: BusinessKit Pro Plan
  ├── Allocated Profile Seats: 3 Profiles Active
  ├── Status: Active (Expires Oct 2027)
  └── [Update Payment Method] [Renew License]
```

## Managing Renewals and Upgrades

To expand your organization license:
- Click **Manage Plan** to increase allocated profile seats or upgrade from Standard to Pro or Enterprise.
- To transfer a seat to a different branch profile, use [switch profiles and organizations](/docs/settings-account/switch-profiles-organizations).

To ensure your desktop app receives the latest features and security patches, follow [update the app](/docs/settings-account/update-app).

```html
<p class="lead">Activate offline pro license keys, verify cryptographically signed entitlements, and manage multi-device hardware activations.</p>
```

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

## Content / CMS HTML Export

```html
<p>An active BusinessKit license validates access to premium software modules such as Shop, POS, Tax, Double-Entry Accounting, and CRM. In BusinessKit, the license manager <strong>validates cryptographic activation keys, caches entitlement states locally for offline operation, and tracks seat allocations</strong>, ensuring uninterrupted business operations.</p>

<p>Plan tiers and seat allocations are managed under <a href="/docs/settings-account/organizations-plans-profile-allocation">organizations, plans and profile allocation</a>.</p>

<h2>How BusinessKit Licenses Work</h2>

<p>BusinessKit employs a hybrid license verification system:</p>

<pre><code class="language-plaintext">[License Purchase / Key Generation]
  ├── Online Check: Cryptographic handshake validates key against central registry
  ├── Local Keychain Cache: Saves signed entitlement token to OS encrypted keychain
  └── Offline Capability: App validates local signature without requiring constant internet</code></pre>

<table>
  <thead>
    <tr>
      <th>License State</th>
      <th>Indicator Badge</th>
      <th>Application Behavior</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Active</strong></td>
      <td>Green (<code>Active</code>)</td>
      <td>Full access across all unlocked applications and profile features</td>
    </tr>
    <tr>
      <td><strong>Grace Period</strong></td>
      <td>Amber (<code>Expiring Soon</code>)</td>
      <td>7-day payment grace period; full features remain operational</td>
    </tr>
    <tr>
      <td><strong>Expired / Inactive</strong></td>
      <td>Red (<code>Inactive</code>)</td>
      <td>Reverts to Free plan mode (Link in Bio and Store remain accessible)</td>
    </tr>
  </tbody>
</table>

<p>Unlocking specific modules on individual profiles is detailed under <a href="/docs/apps/upgrade-unlock-premium-apps">upgrade and unlock premium apps</a>.</p>

<h2>Activating a License Key</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Settings &gt; Plan &amp; License</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Settings</strong> &gt; <strong>Plan &amp; License</strong> from the dashboard sidebar (or visit <code>/dashboard/settings</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the License Activation panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the <strong>License Activation</strong> panel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Paste your 29-character formatted activation key</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Paste your 29-character formatted activation key (e.g. <code>BKIT-PRO-9821-4902-8812</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Activate License</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Activate License</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. BusinessKit validates the signature against</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit validates the signature against the Central database and updates your in-memory AppState.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. The status changes to Active</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The status changes to <strong>Active</strong>, and premium features unlock immediately.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[License Activation Panel]
  ├── License Key: BKIT-PRO-9821-4902-8812
  ├── Plan Tier: BusinessKit Pro Plan
  ├── Allocated Profile Seats: 3 Profiles Active
  ├── Status: Active (Expires Oct 2027)
  └── [Update Payment Method] [Renew License]</code></pre>

<h2>Managing Renewals and Upgrades</h2>

<p>To expand your organization license:</p>

<ul>
  <li>Click <strong>Manage Plan</strong> to increase allocated profile seats or upgrade from Standard to Pro or Enterprise.</li>
  <li>To transfer a seat to a different branch profile, use <a href="/docs/settings-account/switch-profiles-organizations">switch profiles and organizations</a>.</li>
</ul>

<p>To ensure your desktop app receives the latest features and security patches, follow <a href="/docs/settings-account/update-app">update the app</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where can you find your license activation key?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Your license key is emailed upon subscription purchase and remains accessible in your BusinessKit billing account portal.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a license be used on multiple desktop and mobile devices?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, organization licenses are tied to your company account and authorized profile seats, allowing access across all your team's desktop and mobile devices.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if a license key expires or renewal payment fails?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit enters a grace period displaying an amber license alert, temporarily maintaining data access while you update billing payment details.</p>
    </div>
  </div>
</div>
```

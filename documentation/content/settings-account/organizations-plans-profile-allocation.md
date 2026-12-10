---
title: "Plans & Allocation"
subtitle: "Manage Organization Subscriptions and Plan Allocations"
order: 7
app: "settings-account"
category: "Profiles & Organizations"
slug: "organizations-plans-profile-allocation"
seo_title: "Settings: Organization Plans, Tiers, and Profile Allocation"
description: "Manage organization subscription plans, allocate license seats to business profiles, and unlock premium application features in BusinessKit account settings."
keywords:
  - "organization subscription plans"
  - "profile plan allocation"
  - "license seat distribution"
  - "businesskit plans"
faq:
  - q: "How does plan allocation work between an organization and its profiles?"
    a: "An organization purchases plan tiers (Standard, Pro, Enterprise) and assigns those tier seats to individual business profiles to unlock premium features."
  - q: "Can different profiles within the same organization have different plan tiers?"
    a: "Yes, an organization can allocate a Pro plan to a high-volume retail profile while running secondary testing profiles on the Free plan."
  - q: "What happens if a profile's allocated plan is downgraded or removed?"
    a: "The profile reverts to Free plan access, restricting premium modules like Shop, Tax, and Accounts while preserving access to Link in Bio and Store."
status: publish
collection: "Licensing & Updates"
updated: 2026-11-21
---

Understanding how subscription plans flow from company organizations to child business profiles ensures your team has access to the tools they need. In BusinessKit, an organization **purchases subscription tiers and allocates plan licenses to specific business profiles**, unlocking premium modules like Shop, POS, Tax, and General Ledger.

Workspace switching is managed under [switch profiles and organizations](/docs/settings-account/switch-profiles-organizations).

## The Plan Allocation Model

BusinessKit separates billing ownership from operational usage:

```text
[Parent Organization: Acme Holdings]
  ├── Subscription License: Pro Plan (3 Profile Seats)
  │
  ├── Profile 1: "Main Retail Outlet" ──> Allocated: Pro Plan (All apps unlocked)
  ├── Profile 2: "Wholesale Depot"    ──> Allocated: Pro Plan (All apps unlocked)
  └── Profile 3: "Marketing Bio Link" ──> Allocated: Free Plan (Store & Bio Links)
```

| Entity | Billing Responsibility | License Role |
| :--- | :--- | :--- |
| **Organization** | Holds billing payment method and invoices | Owns total license pool and plan seats |
| **Profile** | Consumes allocated plan tier | Evaluates active license when opening apps |

Upgrading individual apps is documented under [upgrade and unlock premium apps](/docs/apps/upgrade-unlock-premium-apps).

## Subscription Plan Tiers

BusinessKit offers structured plan tiers matching different business scales:

- **Free Tier**: Unlocks core creator tools including Link in Bio and digital Store with zero platform subscription fees.
- **Standard Tier**: Adds retail point of sale, customer billing, and multi-warehouse inventory.
- **Pro Tier**: Adds restaurant floor plans, kitchen KOT management, hotel stay reservations, and double-entry accounting.
- **Enterprise Tier**: Adds multi-currency ledgers, custom tax regimes, priority data pipelines, and expanded team seats.

License activation keys and renewal management are covered in [activate and manage your license](/docs/settings-account/activate-manage-license).

## Allocating a Plan to a Profile

1. Navigate to **Settings** > **Organization** > **Billing & Plans**.
2. Review your organization's total purchased plan seats and currently active allocations.
3. In the **Profile Allocations** table, locate the target business profile.
4. Click the **Allocated Plan** dropdown menu.
5. Select the appropriate plan tier (such as `Pro Plan`).
6. Click **Confirm Allocation**.

BusinessKit updates the Central database registry and pushes license claims to the profile's local state.

To control team member access across allocated profiles, review [who can open a profile](/docs/settings-account/who-can-open-profile).

## Content / CMS HTML Export

```html
<p>Understanding how subscription plans flow from company organizations to child business profiles ensures your team has access to the tools they need. In BusinessKit, an organization <strong>purchases subscription tiers and allocates plan licenses to specific business profiles</strong>, unlocking premium modules like Shop, POS, Tax, and General Ledger.</p>

<p>Workspace switching is managed under <a href="/docs/settings-account/switch-profiles-organizations">switch profiles and organizations</a>.</p>

<h2>The Plan Allocation Model</h2>

<p>BusinessKit separates billing ownership from operational usage:</p>

<pre><code class="language-plaintext">[Parent Organization: Acme Holdings]
  ├── Subscription License: Pro Plan (3 Profile Seats)
  │
  ├── Profile 1: &quot;Main Retail Outlet&quot; ──&gt; Allocated: Pro Plan (All apps unlocked)
  ├── Profile 2: &quot;Wholesale Depot&quot;    ──&gt; Allocated: Pro Plan (All apps unlocked)
  └── Profile 3: &quot;Marketing Bio Link&quot; ──&gt; Allocated: Free Plan (Store &amp; Bio Links)</code></pre>

<table>
  <thead>
    <tr>
      <th>Entity</th>
      <th>Billing Responsibility</th>
      <th>License Role</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Organization</strong></td>
      <td>Holds billing payment method and invoices</td>
      <td>Owns total license pool and plan seats</td>
    </tr>
    <tr>
      <td><strong>Profile</strong></td>
      <td>Consumes allocated plan tier</td>
      <td>Evaluates active license when opening apps</td>
    </tr>
  </tbody>
</table>

<p>Upgrading individual apps is documented under <a href="/docs/apps/upgrade-unlock-premium-apps">upgrade and unlock premium apps</a>.</p>

<h2>Subscription Plan Tiers</h2>

<p>BusinessKit offers structured plan tiers matching different business scales:</p>

<ul>
  <li><strong>Free Tier</strong>: Unlocks core creator tools including Link in Bio and digital Store with zero platform subscription fees.</li>
  <li><strong>Standard Tier</strong>: Adds retail point of sale, customer billing, and multi-warehouse inventory.</li>
  <li><strong>Pro Tier</strong>: Adds restaurant floor plans, kitchen KOT management, hotel stay reservations, and double-entry accounting.</li>
  <li><strong>Enterprise Tier</strong>: Adds multi-currency ledgers, custom tax regimes, priority data pipelines, and expanded team seats.</li>
</ul>

<p>License activation keys and renewal management are covered in <a href="/docs/settings-account/activate-manage-license">activate and manage your license</a>.</p>

<h2>Allocating a Plan to a Profile</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Settings &gt; Organization &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Settings</strong> &gt; <strong>Organization</strong> &gt; <strong>Billing &amp; Plans</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Review your organization's total purchased plan</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review your organization's total purchased plan seats and currently active allocations.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the Profile Allocations table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Profile Allocations</strong> table, locate the target business profile.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click the Allocated Plan dropdown menu</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>Allocated Plan</strong> dropdown menu.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select the appropriate plan tier</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the appropriate plan tier (such as <code>Pro Plan</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Confirm Allocation</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Allocation</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit updates the Central database registry and pushes license claims to the profile's local state.</p>

<p>To control team member access across allocated profiles, review <a href="/docs/settings-account/who-can-open-profile">who can open a profile</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does plan allocation work between an organization and its profiles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An organization purchases plan tiers (Standard, Pro, Enterprise) and assigns those tier seats to individual business profiles to unlock premium features.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can different profiles within the same organization have different plan tiers?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, an organization can allocate a Pro plan to a high-volume retail profile while running secondary testing profiles on the Free plan.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if a profile's allocated plan is downgraded or removed?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The profile reverts to Free plan access, restricting premium modules like Shop, Tax, and Accounts while preserving access to Link in Bio and Store.</p>
    </div>
  </div>
</div>
```

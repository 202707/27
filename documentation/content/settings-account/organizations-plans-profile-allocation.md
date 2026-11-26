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

```html
<p class="lead">Review plan tiers (Free, Pro, Business), maximum active venture profiles, user seat allocations, and edge bandwidth quotas.</p>
```

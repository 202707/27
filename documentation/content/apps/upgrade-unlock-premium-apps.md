---
title: "Upgrade to Unlock Premium Apps"
subtitle: "Enable paid tools with plan licenses"
seo_title: "How to Upgrade and Unlock Premium Apps in BusinessKit"
slug: upgrade-unlock-premium-apps
description: "Upgrade your organization plan or allocate license seats to unlock premium applications like Shop, Tax, Accounts, and Forms in your BusinessKit profiles."
app: apps
collection: Browse & Install
type: how-to
order: 5
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src/routes/apps/index.tsx
  - src/routes/dashboard/settings/plan/index.tsx
  - src-tauri/src/license/mod.rs
related:
  - apps/browse-apps
  - apps/install-app
  - apps/free-apps
  - settings-account/activate-manage-license
faq:
  - q: "What does the Premium label indicate?"
    a: "The Premium label appears on installable applications that require an active paid license rather than a free tier plan."
  - q: "If my organization upgrades, do all profiles unlock premium apps?"
    a: "Your organization plan includes a specific number of profile allocations. You assign pro plan access to designated profiles in organization settings."
---

Upgrade your organization subscription or assign paid licenses to profiles to unlock tools such as Shop, Tax, Accounts, Forms, and Jobs.

## Requirements

- Organization owner permissions to manage billing and plans
- Access to the Settings page in BusinessKit

## Identify Premium Apps

The Apps page marks applications that require a paid subscription.

1. Navigate to **Apps** from the navigation sidebar.
2. Review the application cards.
3. Apps that require an upgrade display a **PREMIUM** badge in the corner and an **Upgrade** action button.
4. Free applications—such as **Link in Bio** and **Store (Digital)**—display **Install** or **Open** regardless of your plan.

## Upgrade Your Plan

To unlock premium applications, subscribe to a paid tier or enter a license key.

1. Select **Upgrade** on any premium app card, or navigate to **Settings** > **Plan** (`/dashboard/settings?tab=plan`).
2. Review the available subscription tiers and included profile allocations.
3. Select your desired tier to open the secure billing checkout in your browser, or enter your license key if you purchased an enterprise or standalone license.
4. After payment completes, BusinessKit synchronizes your license status.

## Allocate Pro Licenses to Profiles

Organizations with multiple profiles distribute paid plan entitlements across active profiles.

1. Go to **Settings** > **Organizations**.
2. Locate the **Profile Allocation** section.
3. Ensure the active profile has a paid seat allocated.
4. Return to the **Apps** catalog. The button on unlocked apps transitions from **Upgrade** to **Install**.

## Check It Worked

Once licensed, premium cards display **INSTALL** instead of **PREMIUM**, allowing you to install the tool into your profile database.

## Next

- [Install an App](/docs/apps/install-app): Add the newly unlocked application to your workspace.
- [Activate and Manage Your License](/docs/settings-account/activate-manage-license): View renewal dates and license status details.

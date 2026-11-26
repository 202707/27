---
title: "Upgrade Premium Apps"
subtitle: "Enable paid tools with plan licenses"
seo_title: "Apps: Upgrade Account to Unlock Premium BusinessKit Apps"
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

```html
<p>Upgrade your organization subscription or assign paid licenses to profiles to unlock advanced business tools such as Shop POS, Tax &amp; GST Returns, Double-Entry Accounts, and Form Builders.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>License Allocation:</strong> Organization subscriptions include a designated quota of pro profile seats. Organization owners distribute plan entitlements to individual business profiles under Settings.</p>
  </div>
</div>

<h2>Plan Comparison &amp; App Availability</h2>
<table>
  <thead>
    <tr>
      <th>Application Workspace</th>
      <th>Free Tier Status</th>
      <th>Pro / Business Tier Status</th>
      <th>Key Unlocked Features</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Link in Bio &amp; Digital Store</strong></td>
      <td>Included Free</td>
      <td>Included Free</td>
      <td>Social bio links, digital downloads, courses, and consultations.</td>
    </tr>
    <tr>
      <td><strong>Shop &amp; Inventory</strong></td>
      <td>Upgrade Required</td>
      <td>Full Access</td>
      <td>POS counter billing, thermal printing, batch &amp; expiry tracking, and restaurant/hotel suites.</td>
    </tr>
    <tr>
      <td><strong>Accounts &amp; Bookkeeping</strong></td>
      <td>Upgrade Required</td>
      <td>Full Access</td>
      <td>Double-entry journal entries, chart of accounts, and bank reconciliation.</td>
    </tr>
    <tr>
      <td><strong>Tax &amp; Compliance</strong></td>
      <td>Upgrade Required</td>
      <td>Full Access</td>
      <td>Automated GSTR-1 preparation, e-Invoice IRN generation, and e-Way bills.</td>
    </tr>
    <tr>
      <td><strong>Forms &amp; Jobs</strong></td>
      <td>Upgrade Required</td>
      <td>Full Access</td>
      <td>Interactive form builders, response pipelines, and job applicant tracking.</td>
    </tr>
  </tbody>
</table>

<h2>How to Upgrade and Unlock Tools</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Identify Premium Cards</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In <strong>Apps</strong>, locate cards marked with the <strong>PREMIUM</strong> tag and an <strong>Upgrade</strong> action button.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Choose Plan or Enter License</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Upgrade</strong> or visit <strong>Settings &gt; Plan</strong> to subscribe to a paid tier via checkout or enter an offline enterprise license key.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Allocate License to Profile</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In multi-profile organizations, assign a Pro seat to your target business profile under <strong>Settings &gt; Organizations</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 4: Install Workspace</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Return to the Apps catalog. The card button transforms to <strong>Install</strong>, allowing instant database provisioning.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">What does the Premium label indicate?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The Premium label appears on installable applications that require an active paid license rather than a free tier plan.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">If my organization upgrades, do all profiles unlock premium apps?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Your organization plan includes a specific number of profile allocations. Organization owners assign pro plan seats to designated business profiles in organization settings.</p>
    </div>
  </div>
</div>
```

---
title: "Switch Profiles"
subtitle: "Switch Between Organizations and Business Profiles"
order: 2
app: "settings-account"
category: "Profiles & Organizations"
slug: "switch-profiles-organizations"
seo_title: "Settings: Switching Between Profiles and Organizations"
description: "Switch between business profiles and parent organizations in BusinessKit to manage multiple legal entities, retail stores, or client accounts with ease."
keywords:
  - "switch profiles businesskit"
  - "switch organizations"
  - "multi company switching"
  - "client profile management"
faq:
  - q: "What happens in the background when you switch profiles?"
    a: "BusinessKit closes the active UserDB connection pool, updates in-memory active_profile_id state, and connects to the selected profile's database."
  - q: "Can you belong to multiple organizations with a single login?"
    a: "Yes, your authenticated user account can own personal organizations and accept member invitations to external client or partner organizations."
  - q: "Do profiles within the same organization share customer records?"
    a: "No, each profile operates within an isolated database partition with dedicated customers, inventory balances, invoices, and accounting books."
status: publish
collection: "Profile & Team"
updated: 2026-11-21
---

Managing several business brands, subsidiary branches, or client accounts requires moving between workspaces quickly. In BusinessKit, the workspace switcher lets you **switch between parent organizations and child business profiles in seconds, re-establishing database connections automatically**, keeping business data isolated.

Initial setup of profiles is introduced in [create your first profile](/docs/get-started/create-first-profile).

## Workspace Hierarchy

BusinessKit organizes accounts into a two-tier hierarchy:

```text
[Authenticated User Account: alex@example.com]
  ├── Organization A: "Acme Holdings LLC" (Owner)
  │     ├── Profile 1: "Acme Downtown Retail" (Shop, Inventory)
  │     └── Profile 2: "Acme Sunset Villa" (Hotel Stays)
  │
  └── Organization B: "Vanguard Agency" (Invited Member)
        └── Profile 3: "Client Brand Launch" (CMS, Social)
```

| Entity | Scope | Operational Role |
| :--- | :--- | :--- |
| **Organization** | Billing & License Root | Manages billing plans, license seats, team member invitations, and company ownership |
| **Profile** | Operational Workspace | Dedicated database containing catalog items, orders, contacts, folios, and general ledgers |

How plan seats are distributed to profiles is explained in [organizations, plans and profile allocation](/docs/settings-account/organizations-plans-profile-allocation).

## Switching Profiles

1. In the upper-left corner of the BusinessKit window, click the **Profile Switcher** dropdown.
2. The menu displays all profiles belonging to your currently active organization.
3. Click on the targeted business profile name.
4. BusinessKit validates access permissions, sets `active_profile_id` in AppState, and initializes the profile's dedicated database connection.
5. The interface reloads with the selected profile's catalog, sales invoices, and settings.

## Switching Organizations

If your user account belongs to multiple company organizations or client teams:

1. Click on your user avatar or the organization name in the top navigation bar.
2. Select **Switch Organization**.
3. Choose the target organization from your authorized list.
4. BusinessKit invokes `switch_organization`, updates cached credentials, and displays the profiles associated with that organization.

To control which team members have authority to access specific profiles, see [who can open a profile](/docs/settings-account/who-can-open-profile).

To update profile logos, business addresses, or currency preferences, review [edit your profile](/docs/settings-account/edit-profile).

## Content / CMS HTML Export

```html
<p>Managing several business brands, subsidiary branches, or client accounts requires moving between workspaces quickly. In BusinessKit, the workspace switcher lets you <strong>switch between parent organizations and child business profiles in seconds, re-establishing database connections automatically</strong>, keeping business data isolated.</p>

<p>Initial setup of profiles is introduced in <a href="/docs/get-started/create-first-profile">create your first profile</a>.</p>

<h2>Workspace Hierarchy</h2>

<p>BusinessKit organizes accounts into a two-tier hierarchy:</p>

<pre><code class="language-plaintext">[Authenticated User Account: alex@example.com]
  ├── Organization A: &quot;Acme Holdings LLC&quot; (Owner)
  │     ├── Profile 1: &quot;Acme Downtown Retail&quot; (Shop, Inventory)
  │     └── Profile 2: &quot;Acme Sunset Villa&quot; (Hotel Stays)
  │
  └── Organization B: &quot;Vanguard Agency&quot; (Invited Member)
        └── Profile 3: &quot;Client Brand Launch&quot; (CMS, Social)</code></pre>

<table>
  <thead>
    <tr>
      <th>Entity</th>
      <th>Scope</th>
      <th>Operational Role</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Organization</strong></td>
      <td>Billing &amp; License Root</td>
      <td>Manages billing plans, license seats, team member invitations, and company ownership</td>
    </tr>
    <tr>
      <td><strong>Profile</strong></td>
      <td>Operational Workspace</td>
      <td>Dedicated database containing catalog items, orders, contacts, folios, and general ledgers</td>
    </tr>
  </tbody>
</table>

<p>How plan seats are distributed to profiles is explained in <a href="/docs/settings-account/organizations-plans-profile-allocation">organizations, plans and profile allocation</a>.</p>

<h2>Switching Profiles</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the upper-left corner</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the upper-left corner of the BusinessKit window, click the <strong>Profile Switcher</strong> dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The menu displays all profiles belonging</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The menu displays all profiles belonging to your currently active organization.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click on the targeted business profile</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click on the targeted business profile name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit validates access permissions</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit validates access permissions, sets <code>active_profile_id</code> in AppState, and initializes the profile's dedicated database connection.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The interface reloads with the selected</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The interface reloads with the selected profile's catalog, sales invoices, and settings.</p>
    </div>
  </div>
</div>

<h2>Switching Organizations</h2>

<p>If your user account belongs to multiple company organizations or client teams:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Click on your user avatar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click on your user avatar or the organization name in the top navigation bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Switch Organization</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Switch Organization</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Choose the target organization from your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the target organization from your authorized list.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit invokes switch_organization</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit invokes <code>switch_organization</code>, updates cached credentials, and displays the profiles associated with that organization.</p>
    </div>
  </div>
</div>

<p>To control which team members have authority to access specific profiles, see <a href="/docs/settings-account/who-can-open-profile">who can open a profile</a>.</p>

<p>To update profile logos, business addresses, or currency preferences, review <a href="/docs/settings-account/edit-profile">edit your profile</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens in the background when you switch profiles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit closes the active UserDB connection pool, updates in-memory active_profile_id state, and connects to the selected profile's database.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you belong to multiple organizations with a single login?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, your authenticated user account can own personal organizations and accept member invitations to external client or partner organizations.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do profiles within the same organization share customer records?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, each profile operates within an isolated database partition with dedicated customers, inventory balances, invoices, and accounting books.</p>
    </div>
  </div>
</div>
```

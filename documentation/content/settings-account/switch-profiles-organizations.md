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

```html
<p class="lead">Seamlessly switch between multiple venture profiles and distinct organization accounts without logging out of your desktop workspace.</p>
```

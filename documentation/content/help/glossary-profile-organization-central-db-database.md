---
title: "Glossary Terms"
subtitle: "Core Architecture and Account Concepts Defined"
seo_title: "Help: Glossary of Profiles, Organizations, and Central DB"
slug: glossary-profile-organization-central-db-database
description: "Understand the core architecture of BusinessKit: organizations, profiles, central databases, and dedicated profile databases explained simply and clearly."
app: help
collection: "FAQ & Glossary"
type: concept
order: 5
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/organization.rs
  - src-tauri/src/commands/profile.rs
related:
  - settings-account/how-data-is-stored
  - settings-account/switch-profiles-organizations
  - settings-account/who-can-open-profile
  - help/is-data-stored-on-device
faq:
  - q: "What is the difference between an organization and a profile?"
  - a: "An organization is the billing entity that manages your team and subscription plans. A profile is a distinct workspace with its own isolated database for invoices and inventory."
  - q: "Can two profiles under the same organization share customers or inventory?"
  - a: "No. Profiles operate in complete isolation. Each profile maintains its own dedicated database so different branch locations or brand entities never cross-contaminate data."
  - q: "What role does the central database play compared to a profile database?"
  - a: "The central database manages user authentication, team memberships, and profile allocation. The profile database holds all operational business data."
---

**BusinessKit organizes your business operations using four key concepts: Organizations, Profiles, the Central Database, and Profile Databases.** Understanding how these components relate allows you to configure team permissions, allocate business seats, and ensure your operational data remains isolated and secure.

## Key Definitions

### Organization

An **Organization** is the top-level account and billing boundary in BusinessKit. It represents your company or enterprise.

- Owns subscription plans and active seat licenses.
- Holds team member invitations and role assignments.
- Can contain multiple profiles representing distinct business ventures, subsidiaries, retail outlets, or client workspaces.

Learn more in [Organizations, Plans and Profile Allocation](/docs/settings-account/organizations-plans-profile-allocation).

### Profile

A **Profile** is an individual operational workspace within BusinessKit. 

- Each profile corresponds to a single business venture (such as a retail shop, coffee bar, consulting agency, or digital brand).
- Contains its own product catalog, invoices, bank accounts, POS registers, CRM contacts, and social media channels.
- Backed by its own dedicated database instance. Switching profiles changes which database your app connects to.

Learn more in [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations).

### Central Database

The **Central Database** is a shared cloud database managed by BusinessKit infrastructure:

- Stores user authentication records, email addresses, and passwords.
- Tracks organization structures, team invitations, and role assignments.
- Manages the registry of profiles and encrypted connection parameters.
- Validates license plans and seat allocations before granting access to a workspace.

The central database never stores daily business transactions, customer invoices, or stock counts. See [How Your Data Is Stored](/docs/settings-account/how-data-is-stored).

### Profile Database (User Database)

A **Profile Database** (also referred to as `UserDB`) is a dedicated, sandboxed cloud database provisioned for each specific profile:

- Houses all operational tables: `shop_items`, `invoices`, `fin_journal_entries`, `tax_returns`, and `contacts`.
- Queries made in the app execute directly against this database via encrypted HTTPS pipelines.
- Complete data isolation ensures that activity in one profile cannot view, overwrite, or corrupt data in another profile.

Review [Is My Data Stored on My Device?](/docs/help/is-data-stored-on-device) for data storage specifics.

## How the Components Work Together

```
                  ┌───────────────────────────────┐
                  │         User Account          │
                  └───────────────┬───────────────┘
                                  │ owns / belongs to
                                  ▼
                  ┌───────────────────────────────┐
                  │         Organization          │
                  │  - Plan Subscription          │
                  │  - Team Members               │
                  └───────┬───────────────┬───────┘
                          │               │
            manages       │               │ manages
            Profile A     ▼               ▼ Profile B
        ┌───────────────────┐           ┌───────────────────┐
        │ Profile (Retail)  │           │ Profile (Agency)  │
        └─────────┬─────────┘           └─────────┬─────────┘
                  │                               │
    connects to   ▼                 connects to   ▼
┌───────────────────────────┐       ┌───────────────────────────┐
│ Profile DB (Retail Store) │       │ Profile DB (Agency Work)  │
│ - Invoices & POS Shifts   │       │ - Invoices & Retainers    │
│ - Inventory & Batches     │       │ - Deals & CRM Contacts    │
└───────────────────────────┘       └───────────────────────────┘
```

## Related Documentation

- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Technical architecture of the two-database model.
- [Organizations, Plans and Profile Allocation](/docs/settings-account/organizations-plans-profile-allocation): Managing profile seats under plans.
- [Who Can Open a Profile](/docs/settings-account/who-can-open-profile): Ownership and membership rules.
- [Is My Data Stored on My Device?](/docs/help/is-data-stored-on-device): Clarifying cloud databases versus local cache files.

```html
<p class="lead">Clear definitions of core BusinessKit architectural concepts: Central DB, Profile DB, Organizations, Venues, and Cloudflare Edge Workers.</p>
```

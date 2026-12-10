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

## Content / CMS HTML Export

```html
<p><strong>BusinessKit organizes your business operations using four key concepts: Organizations, Profiles, the Central Database, and Profile Databases.</strong> Understanding how these components relate allows you to configure team permissions, allocate business seats, and ensure your operational data remains isolated and secure.</p>

<h2>Key Definitions</h2>

<h3>Organization</h3>

<p>An <strong>Organization</strong> is the top-level account and billing boundary in BusinessKit. It represents your company or enterprise.</p>

<ul>
  <li>Owns subscription plans and active seat licenses.</li>
  <li>Holds team member invitations and role assignments.</li>
  <li>Can contain multiple profiles representing distinct business ventures, subsidiaries, retail outlets, or client workspaces.</li>
</ul>

<p>Learn more in <a href="/docs/settings-account/organizations-plans-profile-allocation">Organizations, Plans and Profile Allocation</a>.</p>

<h3>Profile</h3>

<p>A <strong>Profile</strong> is an individual operational workspace within BusinessKit.</p>

<ul>
  <li>Each profile corresponds to a single business venture (such as a retail shop, coffee bar, consulting agency, or digital brand).</li>
  <li>Contains its own product catalog, invoices, bank accounts, POS registers, CRM contacts, and social media channels.</li>
  <li>Backed by its own dedicated database instance. Switching profiles changes which database your app connects to.</li>
</ul>

<p>Learn more in <a href="/docs/settings-account/switch-profiles-organizations">Switch Profiles and Organizations</a>.</p>

<h3>Central Database</h3>

<p>The <strong>Central Database</strong> is a shared cloud database managed by BusinessKit infrastructure:</p>

<ul>
  <li>Stores user authentication records, email addresses, and passwords.</li>
  <li>Tracks organization structures, team invitations, and role assignments.</li>
  <li>Manages the registry of profiles and encrypted connection parameters.</li>
  <li>Validates license plans and seat allocations before granting access to a workspace.</li>
</ul>

<p>The central database never stores daily business transactions, customer invoices, or stock counts. See <a href="/docs/settings-account/how-data-is-stored">How Your Data Is Stored</a>.</p>

<h3>Profile Database (User Database)</h3>

<p>A <strong>Profile Database</strong> (also referred to as <code>UserDB</code>) is a dedicated, sandboxed cloud database provisioned for each specific profile:</p>

<ul>
  <li>Houses all operational tables: <code>shop_items</code>, <code>invoices</code>, <code>fin_journal_entries</code>, <code>tax_returns</code>, and <code>contacts</code>.</li>
  <li>Queries made in the app execute directly against this database via encrypted HTTPS pipelines.</li>
  <li>Complete data isolation ensures that activity in one profile cannot view, overwrite, or corrupt data in another profile.</li>
</ul>

<p>Review <a href="/docs/help/is-data-stored-on-device">Is My Data Stored on My Device?</a> for data storage specifics.</p>

<h2>How the Components Work Together</h2>

<pre><code class="language-plaintext">                  ┌───────────────────────────────┐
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
│ - Invoices &amp; POS Shifts   │       │ - Invoices &amp; Retainers    │
│ - Inventory &amp; Batches     │       │ - Deals &amp; CRM Contacts    │
└───────────────────────────┘       └───────────────────────────┘</code></pre>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between an organization and a profile?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An organization is the billing entity that manages your team and subscription plans. A profile is a distinct workspace with its own isolated database for invoices and inventory.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can two profiles under the same organization share customers or inventory?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Profiles operate in complete isolation. Each profile maintains its own dedicated database so different branch locations or brand entities never cross-contaminate data.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What role does the central database play compared to a profile database?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The central database manages user authentication, team memberships, and profile allocation. The profile database holds all operational business data.</p>
    </div>
  </div>
</div>
```

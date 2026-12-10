---
title: "Data Storage"
subtitle: "Two Databases and What Lives in Each"
seo_title: "Settings: How Business Data Is Stored in SQLite and Cloudflare"
slug: how-data-is-stored
description: "BusinessKit isolates every profile in its own database and keeps accounts and licenses in central storage. Learn how your business data stays protected."
app: settings-account
collection: "Storage & System"
type: concept
order: 4
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - README.md
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/profile.rs
related:
  - settings-account/who-can-open-profile
  - settings-account/how-database-setup-updates-work
  - settings-account/what-happens-when-you-sign-out
  - settings-account/switch-profiles-organizations
faq:
  - q: "Can one profile access records belonging to another profile?"
  - a: "No. Every profile stores records in an isolated database. The app connects only to the profile database currently active in your session."
  - q: "What happens to cached connection details when you sign out?"
  - a: "BusinessKit clears all connection pools from memory and deletes encrypted database tokens from your local disk immediately upon signing out."
  - q: "Does the central database hold customer invoices or inventory items?"
  - a: "No. The central database only stores authentication credentials, organization memberships, profile registries, and active subscription seats."
---

**BusinessKit stores your operational records and account metadata in two separate databases.** Each profile gets an isolated profile database for invoices, inventory, contacts, and transactions. A shared central database manages organizations, team memberships, profile registries, and license allocations so that operational data remains isolated across business units.

## The Two-Database Architecture

BusinessKit separates operational data from identity data at the database level:

| Database Layer | Hosted Contents | Access Control |
| --- | --- | --- |
| **Profile Database** | Invoices, orders, stock, ledger, contacts, posts, notes | Accessible only when profile is open and active |
| **Central Database** | User accounts, organizations, profile registry, licenses | Managed centrally for authentication and routing |

```
+-----------------------------------------------------------+
|                      Central Database                     |
|  - Users & Passwords          - Organizations             |
|  - Profile Registry           - License Allocations       |
+-----------------------------------------------------------+
                              |
              Routes authenticated requests
                              v
       +---------------------------------------------+
       |                                             |
       v                                             v
+-----------------------------+       +-----------------------------+
|    Profile DB (Retail Store) |       |    Profile DB (Consulting)   |
|  - Invoices & POS Shifts    |       |  - Invoices & Expenses      |
|  - Stock & Batches          |       |  - CRM Deals & Contacts     |
|  - Customer Balances        |       |  - Notes & Projects         |
+-----------------------------+       +-----------------------------+
```

## Profile Database

Every profile provisioned in BusinessKit connects to a dedicated database instance over encrypted HTTPS connections. Billing, sales orders, stock movements, double-entry accounts, tax filings, CRM pipelines, social drafts, and notes remain inside that profile boundary.

When you switch profiles in the desktop or mobile interface, BusinessKit closes the active database pool and initializes a fresh client pool pointing to the target profile database. Cross-profile data leaks cannot occur because queries execute strictly against the active profile database endpoint.

## Central Database

The central database provides the foundation required before any profile can be opened:

- User identities, email addresses, and argon2 password hashes
- Organization hierarchies and role assignments
- Profile registry entries mapping profiles to database connection credentials
- License keys, plan tiers, and seat allocations

The central database never stores customer records, invoices, bank accounts, or inventory items.

## Security on Your Device

To provide instant profile switching, BusinessKit caches encrypted database credentials on your local machine using platform-native secure storage. When you open a profile:

1. BusinessKit verifies your organization membership and profile permissions against the central database. See [Who Can Open a Profile](/docs/settings-account/who-can-open-profile).
2. The runtime decrypts the target profile database token.
3. The app establishes a connection pool to run local queries.

When you log out, BusinessKit clears all runtime connection pools from memory and wipes the encrypted token cache from the device. Review [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out) for full cleanup behavior.

## Initial Setup and Migrations

When a new profile is created, its profile database is provisioned without schema tables. The first time an authorized member opens that profile, BusinessKit runs the setup pipeline to generate all base tables and indexes. Learn more in [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work).

## Related Documentation

- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): Navigate between separate business databases.
- [Who Can Open a Profile](/docs/settings-account/who-can-open-profile): Understand profile access requirements and permission boundaries.
- [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work): See how tables, indexes, and migrations apply.
- [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out): Details on memory clearing and local token destruction.

## Content / CMS HTML Export

```html
<p><strong>BusinessKit stores your operational records and account metadata in two separate databases.</strong> Each profile gets an isolated profile database for invoices, inventory, contacts, and transactions. A shared central database manages organizations, team memberships, profile registries, and license allocations so that operational data remains isolated across business units.</p>

<h2>The Two-Database Architecture</h2>

<p>BusinessKit separates operational data from identity data at the database level:</p>

<table>
  <thead>
    <tr>
      <th>Database Layer</th>
      <th>Hosted Contents</th>
      <th>Access Control</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Profile Database</strong></td>
      <td>Invoices, orders, stock, ledger, contacts, posts, notes</td>
      <td>Accessible only when profile is open and active</td>
    </tr>
    <tr>
      <td><strong>Central Database</strong></td>
      <td>User accounts, organizations, profile registry, licenses</td>
      <td>Managed centrally for authentication and routing</td>
    </tr>
  </tbody>
</table>

<pre><code class="language-plaintext">+-----------------------------------------------------------+
|                      Central Database                     |
|  - Users &amp; Passwords          - Organizations             |
|  - Profile Registry           - License Allocations       |
+-----------------------------------------------------------+
                              |
              Routes authenticated requests
                              v
       +---------------------------------------------+
       |                                             |
       v                                             v
+-----------------------------+       +-----------------------------+
|    Profile DB (Retail Store) |       |    Profile DB (Consulting)   |
|  - Invoices &amp; POS Shifts    |       |  - Invoices &amp; Expenses      |
|  - Stock &amp; Batches          |       |  - CRM Deals &amp; Contacts     |
|  - Customer Balances        |       |  - Notes &amp; Projects         |
+-----------------------------+       +-----------------------------+</code></pre>

<h2>Profile Database</h2>

<p>Every profile provisioned in BusinessKit connects to a dedicated database instance over encrypted HTTPS connections. Billing, sales orders, stock movements, double-entry accounts, tax filings, CRM pipelines, social drafts, and notes remain inside that profile boundary.</p>

<p>When you switch profiles in the desktop or mobile interface, BusinessKit closes the active database pool and initializes a fresh client pool pointing to the target profile database. Cross-profile data leaks cannot occur because queries execute strictly against the active profile database endpoint.</p>

<h2>Central Database</h2>

<p>The central database provides the foundation required before any profile can be opened:</p>

<ul>
  <li>User identities, email addresses, and argon2 password hashes</li>
  <li>Organization hierarchies and role assignments</li>
  <li>Profile registry entries mapping profiles to database connection credentials</li>
  <li>License keys, plan tiers, and seat allocations</li>
</ul>

<p>The central database never stores customer records, invoices, bank accounts, or inventory items.</p>

<h2>Security on Your Device</h2>

<p>To provide instant profile switching, BusinessKit caches encrypted database credentials on your local machine using platform-native secure storage. When you open a profile:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. BusinessKit verifies your organization membership</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit verifies your organization membership and profile permissions against the central database. See <a href="/docs/settings-account/who-can-open-profile">Who Can Open a Profile</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The runtime decrypts the target profile</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The runtime decrypts the target profile database token.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The app establishes a connection pool</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The app establishes a connection pool to run local queries.</p>
    </div>
  </div>
</div>

<p>When you log out, BusinessKit clears all runtime connection pools from memory and wipes the encrypted token cache from the device. Review <a href="/docs/settings-account/what-happens-when-you-sign-out">What Happens When You Sign Out</a> for full cleanup behavior.</p>

<h2>Initial Setup and Migrations</h2>

<p>When a new profile is created, its profile database is provisioned without schema tables. The first time an authorized member opens that profile, BusinessKit runs the setup pipeline to generate all base tables and indexes. Learn more in <a href="/docs/settings-account/how-database-setup-updates-work">How Database Setup and Updates Work</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can one profile access records belonging to another profile?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Every profile stores records in an isolated database. The app connects only to the profile database currently active in your session.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens to cached connection details when you sign out?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit clears all connection pools from memory and deletes encrypted database tokens from your local disk immediately upon signing out.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does the central database hold customer invoices or inventory items?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. The central database only stores authentication credentials, organization memberships, profile registries, and active subscription seats.</p>
    </div>
  </div>
</div>
```

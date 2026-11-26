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

```html
<p class="lead">Understand BusinessKit's local-first architecture: all transactions write to local SQLite databases first, syncing encrypted snapshots to Cloudflare Turso when online.</p>
```

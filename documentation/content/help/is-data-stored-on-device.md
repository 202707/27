---
title: "Data Privacy FAQ"
subtitle: "Cloud Database Storage Versus Local Device Caching"
seo_title: "Help: Understanding Offline Device Storage and Cloud Privacy"
slug: is-data-stored-on-device
description: "Learn where BusinessKit stores your business records, how cloud profile databases work, and what encrypted temporary files remain on your local device."
app: help
collection: "FAQ & Glossary"
type: concept
order: 4
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/auth.rs
  - src-tauri/src/commands/organization.rs
related:
  - settings-account/how-data-is-stored
  - settings-account/what-happens-when-you-sign-out
  - help/glossary-profile-organization-central-db-database
  - help/fix-sign-in-problems
faq:
  - q: "Can I access my invoices and stock without an internet connection?"
  - a: "No. BusinessKit uses a Bring Your Own Database cloud architecture. Queries execute against your dedicated cloud database over HTTPS, which requires an active internet connection."
  - q: "What files does BusinessKit store on my local computer?"
  - a: "BusinessKit stores only encrypted session tokens and database connection parameters in sandboxed application files to enable instant profile switching."
  - q: "If my laptop is lost or stolen, is my business database compromised?"
  - a: "Local connection tokens are encrypted with AES-256-GCM. Furthermore, signing out from another device or rotating credentials in the central database invalidates the connection token immediately."
---

**Your business records are not stored on your local device.** All invoices, inventory batches, financial ledgers, customer balances, and CRM contacts live in dedicated cloud databases. Your local device only stores the compiled application interface and temporary encrypted tokens needed to establish secure connections.

## Where Your Data Actually Lives

BusinessKit operates on a hybrid cloud architecture designed to prevent data loss when replacing or switching devices:

| Data Type | Where It Lives | Persistence on Device |
| --- | --- | --- |
| **Operational Records** | Dedicated Cloud Profile Database | Never written to disk; fetched on demand |
| **User Identity & Orgs** | Central Cloud Database | Never written to disk; verified during login |
| **Session & Profile Tokens** | Sandboxed Local Files (`.dat`) | Encrypted with AES-256-GCM; deleted on sign-out |
| **UI Assets & App Code** | Local Application Binary | Installed application assets |

```
Your Device (Laptop / Phone)               Cloud Infrastructure
+───────────────────────────+             +────────────────────────────+
| BusinessKit App Interface |  HTTPS TLS  |   Central Database         |
| Temporary Encrypted Token | ──────────> |   - User Identity & Plans  |
+───────────────────────────+             +────────────────────────────+
              │                                         │
              │                HTTPS TLS                │
              └────────────────────────────────────────>│
                                          +────────────────────────────+
                                          | Dedicated Profile DB       |
                                          | - Invoices & POS Shifts    |
                                          | - Inventory & Ledgers      |
                                          | - Customers & Tax Returns  |
                                          +────────────────────────────+
```

## What Gets Cached Locally

To ensure responsive profile switching without prompting for passwords repeatedly:

- BusinessKit keeps active database connection handles in memory (RAM).
- It writes an encrypted credential file (`userdb_{profile_id}.dat`) to the operating system's sandboxed data folder.
- When you switch profiles, the app reads the cached token to open the database pipeline in milliseconds.

## What Happens When You Sign Out or Switch Devices

Because data does not reside locally:

- **Switching Devices**: You can sign into BusinessKit on a new computer or mobile phone and immediately see all historical invoices, stock counts, and transactions.
- **Signing Out**: Clicking **Sign Out** immediately deletes all local `.dat` credential files and purges RAM state. See [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out).
- **Device Failure**: If your device breaks or is misplaced, your business records remain intact and protected in the cloud database.

## Related Documentation

- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding the two-database architecture.
- [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out): Details on memory wiping and local token destruction.
- [Glossary: Profile, Organization, Central DB, Your Database](/docs/help/glossary-profile-organization-central-db-database): Guide to account terminology.
- [Fix Sign-In Problems](/docs/help/fix-sign-in-problems): Troubleshooting credential and session issues.

```html
<p class="lead">Learn how BusinessKit safeguards customer financial data: local-first SQLite databases, zero tracking analytics, and end-to-end encrypted cloud sync.</p>
```

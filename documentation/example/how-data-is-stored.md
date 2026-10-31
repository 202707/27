---
title: "How Your Data Is Stored"
subtitle: "Two databases, and what lives in each"
seo_title: "Where BusinessKit Stores Your Business Data & Records"
slug: how-data-is-stored
description: "BusinessKit keeps each profile's records in its own dedicated database, and keeps accounts, profiles and licenses in a separate one. See what goes where."
app: settings-account
collection: Your Data & Security
type: concept
order: 9
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - README.md
  - docs/ARCHITECTURE.md
related:
  - settings-account/who-can-open-profile
  - settings-account/how-database-setup-updates-work
  - settings-account/what-happens-when-you-sign-out
  - settings-account/switch-profiles-organizations
faq:
  - q: "Can one profile see another profile's records?"
    a: "No. Each profile's records sit in their own database, and the app only connects to the profile you have open."
  - q: "What happens to my connection details when I sign out?"
    a: "BusinessKit clears them from memory and deletes the encrypted copies it cached on your device. You sign in again to reconnect."
---

BusinessKit stores your data in two places. Your business records, such as invoices, stock, contacts and posts, live in a dedicated database for each profile. Your account, your profiles and your license live in a shared one that BusinessKit runs.

## Profile Database

Every profile gets its own database. Billing, inventory, accounts, tax, CRM, social posts, content and agent chat history all go there, and nothing from another profile is mixed in.

When you switch profiles, BusinessKit connects to that profile's database. Queries only touch the open profile, which is why two businesses in the same organization stay separate.

## Account Database

The shared database holds the things BusinessKit needs before it can open a profile:

- Organizations and profiles
- Who belongs to which organization
- License and plan status
- The encrypted details for connecting to each profile database

It doesn't hold your invoices or contacts.

## On Your Device

To make switching fast, BusinessKit keeps the connection details for profiles you've opened in memory. It also caches them in an encrypted file on your device. Signing out clears the memory and deletes those files.

Before any switch, the app checks that you're allowed in: you must own the profile, own its organization, or be an accepted team member. See [Who Can Open a Profile](/docs/settings-account/who-can-open-profile).

## First Open

A new profile starts empty. The first time you open it, BusinessKit builds its tables and sends you to a status page. Later opens skip that step. [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work) covers it.

## Next

- [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out): What gets cleared and what stays.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): Move between businesses.

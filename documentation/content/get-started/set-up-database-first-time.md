---
title: "Set Up Your Database for the First Time"
subtitle: "Connect Turso and initialize your schema"
seo_title: "How to Set Up Your BusinessKit Database for First Use"
slug: set-up-database-first-time
description: "Connect your dedicated Turso database, enter your pipeline URL and auth token, and initialize your profile tables during initial BusinessKit setup."
app: get-started
collection: Your Account
type: how-to
order: 6
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src/routes/onboarding/index.tsx
  - src/routes/dashboard/settings/status/index.tsx
  - src-tauri/src/commands/profile.rs
  - docs/ARCHITECTURE.md
related:
  - get-started/create-first-profile
  - settings-account/how-data-is-stored
  - settings-account/how-database-setup-updates-work
  - help/fix-profile-stuck-on-setup
faq:
  - q: "Where do I obtain the Turso database URL and token?"
    a: "You obtain them from your Turso dashboard or CLI when provisioning your dedicated database. The URL starts with libsql:// and the token is an authentication bearer token."
  - q: "How long does schema provisioning take?"
    a: "Creating all required tables across all 18 business domains typically finishes in one to two minutes over a standard broadband connection."
---

Connect your profile to a dedicated Turso database to hold your inventory, invoices, contacts, and accounting records in isolated cloud storage.

## Requirements

- An active profile created in BusinessKit
- A remote database instance hosted on Turso Cloud
- Your database connection URL and authorization bearer token

## Connect Your Database

After naming your profile during onboarding, the wizard prompts for database credentials.

1. Locate the **Connect Turso Database** form.
2. In the **Turso URL** field, enter your database address (formatted like `libsql://your-db-org.turso.io`).
3. In the **Auth Token** field, paste your Turso authentication token.
4. Select **Connect Database**.
5. The button displays **Testing...**, checks connectivity to the remote pipeline, and switches to **Connected!** upon success.

BusinessKit encrypts these credentials with AES-256-GCM before caching them on your device.

## Provision Your Tables

If the connected database does not contain tables yet, BusinessKit opens the database status screen at `/dashboard/settings/status`.

1. The page presents a banner titled **One Last Step** with the subtext *Set up your database schema*.
2. Select **Continue**. The button label switches to **Provisioning…**.
3. BusinessKit sends DDL statements to build tables for all business modules, including shop operations, accounts, tax records, CRM, and content.
4. Keep the application open while setup executes.
5. When complete, the banner updates to **Workspace Ready** with a green status indicator.
6. Select **Go to Dashboard** to enter your active workspace.

## Check It Worked

Navigate to the dashboard. The top bar displays your active profile name, and the sidebar exposes all available workspace apps. Future logins skip this setup step because BusinessKit records the initial provisioning timestamp in your database.

## Next

- [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work): Understand migration runners and schema version checks.
- [Fix a Profile Stuck on Setup](/docs/help/fix-profile-stuck-on-setup): Troubleshoot connection errors or schema provisioning timeouts.

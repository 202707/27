---
title: "Database Migrations"
subtitle: "How Schemas and Migrations Apply Safely"
seo_title: "Settings: How Database Setup and Automated Migrations Work"
slug: how-database-setup-updates-work
description: "Learn how BusinessKit provisions profile schemas, applies idempotent migrations, and preserves existing data when apps launch or upgrade. See how it works."
app: settings-account
collection: "Storage & System"
type: concept
order: 5
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/db/provision.rs
  - src-tauri/src/db/schema_version.rs
related:
  - settings-account/how-data-is-stored
  - settings-account/what-happens-when-you-sign-out
  - settings-account/switch-profiles-organizations
  - settings-account/update-app
faq:
  - q: "Does running a database update overwrite my existing transactions?"
  - a: "No. BusinessKit migrations execute non-destructive SQL commands such as adding columns or creating new indexing structures without altering existing records."
  - q: "What happens when a profile database is opened for the first time?"
  - a: "BusinessKit provisions the core tables and indices automatically over an encrypted pipeline, showing a brief setup screen before opening your workspace."
  - q: "When do installed app schemas get added to the profile database?"
  - a: "Domain schemas such as Shop, Tax, Accounts, Forms, or Jobs get provisioned on demand the first time you install or activate that app in the profile."
---

**BusinessKit provisions profile databases automatically and applies schema migrations idempotently without touching your existing business records.** When a profile opens, the app verifies schema versions and runs non-destructive schema additions in the background. Upgrading to a newer application release never requires manual SQL execution or maintenance downtime.

## Initial Database Provisioning

When you create a profile, BusinessKit registers its database connection parameters in the central database. The first time you open that profile, the desktop or mobile client runs the initial provisioning pipeline:

1. **Access Verification**: The client checks that your authenticated account owns the profile or holds an accepted organization membership. See [Who Can Open a Profile](/docs/settings-account/who-can-open-profile).
2. **Connection Handshake**: The app opens an encrypted HTTP pipeline to the profile database via the custom client bundled with root certificates.
3. **Core Schema Execution**: The runtime executes core schema statements covering content hubs, CRM contacts, email queues, page builders, and agent records.
4. **App Initialization**: Once the core tables and indices are validated, BusinessKit displays your workspace dashboard immediately.

Subsequent launches skip the setup step entirely because existing table definitions are recognized immediately.

## On-Demand App Schema Installation

Modular apps like Shop, Invoicing, Hospitality, Double-Entry Accounts, and Tax are not forced into an empty database upfront. Instead:

- Core profile tables exist upon initial creation.
- Domain schemas (such as `shop_items`, `fin_journal_entries`, `tax_returns`, and `restaurant_tables`) are provisioned when you click **Install** in the app catalog.
- Each app module executes its respective table definitions and index scripts in a single transactional batch.

## How Schema Migrations Work

When BusinessKit releases new features, schema definitions evolve. To keep all profile databases compatible across version releases, the Rust backend maintains an automated migration registry:

| Migration Stage | Action Performed | Safety Guarantee |
| --- | --- | --- |
| **Version Check** | Inspects `schema_version` and recorded migration identifiers | No duplicate script execution |
| **Column Additions** | Executes `ALTER TABLE ... ADD COLUMN` statements | Preserves all existing table rows |
| **Index Creation** | Creates covering indices for analytics and lookup queries | Non-blocking execution |
| **Analytics Tables** | Adds dedicated rolling summary tables when features expand | Zero downtime for operational data |

Each migration contains an immutable identifier (such as `fin_tax_analytics_table_v1` or `agent_chat_sessions_mode_v1`). The migration engine checks whether an identifier has already run against the active database. If present, it skips that step and proceeds to the next.

## Failure Handling and Retry Logic

If your network connection drops during a schema update:

- The custom client automatically retries idempotent statements using exponential backoff and randomized jitter.
- Because all statements use `IF NOT EXISTS` or guarded schema alter checks, restarting the app or switching back to the profile safely resumes where it left off.
- Your operational records remain intact, and no partial table corruptions occur.

## Related Documentation

- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding the central and profile database split.
- [Update the App](/docs/settings-account/update-app): Installing desktop and mobile updates.
- [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out): Cache clearing and credential destruction.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): How the app transitions between database endpoints.

```html
<p class="lead">Review how schema versioning, automated DDL table migrations, and profile database provisioning maintain zero-downtime upgrades.</p>
```

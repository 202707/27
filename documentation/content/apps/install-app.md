---
title: "Install an App"
subtitle: "Add tools to your profile database"
seo_title: "How to Install an App in BusinessKit Profile Workspaces"
slug: install-app
description: "Install on-demand apps into your profile database, provision modular database schemas, and launch new business tools directly from the main application catalog."
app: apps
collection: Browse & Install
type: how-to
order: 4
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src/routes/apps/index.tsx
  - src-tauri/src/commands/app_commands.rs
  - src-tauri/src/db/provision.rs
related:
  - apps/browse-apps
  - apps/upgrade-unlock-premium-apps
  - apps/free-apps
  - settings-account/how-database-setup-updates-work
faq:
  - q: "Does installing an app affect my other organization profiles?"
    a: "No. Installations apply only to your currently active profile and do not install or modify tables in other profiles."
  - q: "What happens behind the scenes when I click Install?"
    a: "BusinessKit records the app identifier in your profile schema and opens the workspace immediately without requiring an application restart."
---

Install on-demand applications to enable specialized tools such as point of sale, tax returns, form builders, and customer communities in your active profile.

## Requirements

- An active profile open in BusinessKit
- A plan tier that permits the chosen app (or a free app such as Link in Bio or Store)
- An active database connection

## Install an App

Apps that support on-demand schema provisioning display an **Install** button when not yet installed.

1. Navigate to the **Apps** catalog page (`/apps`).
2. Locate the tool you wish to add, such as **Shop**, **Tax**, **Accounts**, **Forms**, or **Community**.
3. Verify that the card button reads **Install**. If it reads **Upgrade**, your current plan does not include this tool.
4. Select **Install**.
5. The button displays a loading spinner and status indicator while BusinessKit provisions the required database tables and writes the application identifier to your profile settings.
6. Once installation finishes, BusinessKit transitions immediately into your new workspace.

## Open an Installed App

After an application is installed, its card badge updates to **INSTALLED** and the action button changes to **Open**.

1. Return to the **Apps** page at any time.
2. Select **Open** on the installed app card, or select the tool directly from the navigation sidebar.
3. The application loads your records from your profile database.

## Check It Worked

The application card displays **INSTALLED** with an **Open** button, and the app's dedicated navigation routes and menu items appear in your sidebar.

## Next

- [Upgrade to Unlock Premium Apps](/docs/apps/upgrade-unlock-premium-apps): Learn how licenses unlock premium business tools.
- [Free Apps (Link in Bio and Store)](/docs/apps/free-apps): Explore tools included on all plans without upgrading.

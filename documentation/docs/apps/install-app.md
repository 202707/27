---
title: "Install An App"
subtitle: "Add tools to your profile database"
seo_title: "Apps: How to Install and Activate an App"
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

```html
<p>Install modular applications into your active business profile to provision specialized database schemas and launch business tools directly from the catalog.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Isolated Schema Provisioning:</strong> Installing an application provisions tables exclusively in the active profile's dedicated Turso database. Other profiles in your organization remain completely unaffected.</p>
  </div>
</div>

<h2>How to Install an Application</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Open Application Catalog</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Apps</strong> in the main navigation sidebar to view available tools.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Locate Installable Tool</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Find the application card (e.g., <strong>Shop</strong>, <strong>Tax</strong>, <strong>Accounts</strong>, <strong>Forms</strong>, or <strong>Community</strong>) and verify that the button reads <strong>Install</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Click Install</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Install</strong>. BusinessKit provisions required domain tables over HTTPS to your Turso database and registers the app in your active profile settings without requiring an app restart.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 4: Launch Installed Workspace</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The button changes to <strong>Open</strong> with an <strong>INSTALLED</strong> badge, and dedicated navigation items appear in your sidebar.</p>
    </div>
  </div>
</div>

<h2>Installation Verification Checklist</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Card badge updates from available to <strong>INSTALLED</strong></p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Workspace navigation link appears in the left sidebar menu</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Clicking <strong>Open</strong> immediately loads the workspace without page refresh</p></div></li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">Does installing an app affect my other organization profiles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Installations apply only to your currently active profile and do not install or modify tables in other profiles.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens behind the scenes when I click Install?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit executes domain DDL statements against your profile's Turso database, records the app identifier in your profile settings, and unlocks the workspace route immediately.</p>
    </div>
  </div>
</div>
```

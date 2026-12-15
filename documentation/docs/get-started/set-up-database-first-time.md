---
title: "Set Up Database"
subtitle: "Connect Turso and initialize your schema"
seo_title: "Get Started: How to Set Up Your BusinessKit Database for First Use"
slug: set-up-database-first-time
description: "Connect your dedicated Turso database, enter your pipeline URL and auth token, and initialize your profile tables during initial BusinessKit setup."
app: get-started
collection: Your Account
type: how-to
order: 6
created: 2026-10-23
updated: 2026-11-20
status: published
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
  - q: "Do I need to provision tables on every login?"
    a: "No. Initial provisioning runs only once when last_provisioned_at is NULL. Subsequent logins detect the timestamp and boot immediately in 0ms."
---

Connect your profile to a dedicated Turso database to hold your inventory, invoices, contacts, and accounting records in isolated cloud storage.

> **Note:** Both Central DB and UserDB are hosted remotely on Turso Cloud. All database queries communicate over HTTPS via the lightweight `TursoConn` pipeline shim with retries and exponential backoff, preventing sandbox filesystem corruption.

## Requirements

- An active profile created in BusinessKit
- A remote database instance hosted on Turso Cloud
- Your database connection URL and authorization bearer token

## Connect Your Database

After naming your profile during onboarding, the wizard prompts for database credentials.

1. Locate the **Connect Turso Database** form.
2. In the **Turso URL** field, enter your database address (formatted like `libsql://your-db-org.turso.io` or `https://...`).
3. In the **Auth Token** field, paste your Turso authentication token.
4. Select **Connect Database**.
5. The button displays **Testing...**, checks connectivity to the remote pipeline, and switches to **Connected!** upon success.

BusinessKit encrypts these credentials with AES-256-GCM before caching them on your device.

## Provision Your Tables

If the connected database does not contain tables yet, BusinessKit opens the database status screen at `/dashboard/settings/status`.

1. The page presents a banner titled **One Last Step** with the subtext *Set up your database schema*.
2. Select **Continue**. The button label switches to **Provisioning…**.
3. BusinessKit sends DDL statements to build tables for all 18 business modules, including shop operations, accounts, tax records, CRM, and content.
4. Keep the application open while setup executes.
5. When complete, the banner updates to **Workspace Ready** with a green status indicator.
6. Select **Go to Dashboard** to enter your active workspace.

## Check It Worked

Navigate to the dashboard. The top bar displays your active profile name, and the sidebar exposes all available workspace apps. Future logins skip this setup step because BusinessKit records the initial provisioning timestamp in your database (`userdb.last_provisioned_at`) and caches it in `localStorage["bk-provisioned-{id}"]`.

## Next

- [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work): Understand migration runners and schema version checks.
- [Fix a Profile Stuck on Setup](/docs/help/fix-profile-stuck-on-setup): Troubleshoot connection errors or schema provisioning timeouts.

## Content / CMS HTML Export

```html
<p>Connect your profile to a dedicated Turso Cloud database to store your inventory, invoices, contacts, and accounting records in isolated, encrypted cloud storage.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>100% Turso Cloud — Zero Local SQLite:</strong> Both Central DB and UserDB are hosted remotely on Turso Cloud. All database queries communicate over HTTPS via the lightweight <code>TursoConn</code> pipeline shim with retries and exponential backoff, preventing sandbox filesystem corruption.</p>
  </div>
</div>

<h2>Database Connection &amp; Schema Provisioning</h2>
<p>Complete the guided setup to connect and initialize your profile database:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Obtain Turso Database Credentials</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Create a dedicated database on Turso Cloud via your web dashboard or the Turso CLI. Copy your database pipeline URL (starts with <code>libsql://</code> or <code>https://</code>) and your authorization Bearer token.</p>
      <pre data-filename="turso-cli.sh"><code class="language-bash">turso db create my-business-db
turso db show my-business-db --url
turso db tokens create my-business-db</code></pre>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Enter Credentials in BusinessKit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Paste your <strong>Turso URL</strong> and <strong>Auth Token</strong> into the database connection form during onboarding. Click <strong>Connect Database</strong>. The client executes a test ping against the remote HTTP pipeline.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: AES-256-GCM Secure Caching</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Upon a successful ping, BusinessKit encrypts the credentials using PBKDF2-derived AES-256-GCM keys keyed to your profile ID, storing them safely in <code>userdb_{id}.dat</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 4: Provision 18 Domain Schemas</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When connecting an empty database, BusinessKit routes to <code>/dashboard/settings/status</code>. Click <strong>Continue</strong> to execute DDL migrations across all 18 domains (shop, accounts, tax, CRM, content, forms, etc.). Once finished, <code>last_provisioned_at</code> is stamped and the app unlocks <strong>Workspace Ready</strong>.</p>
    </div>
  </div>
</div>

<h2>Provisioning Verification Checklist</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Database URL formatted as <code>libsql://*.turso.io</code> or <code>https://*.turso.io</code></p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Bearer authentication token verified with read/write permissions</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>18 domain tables provisioned without DDL timeout errors</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Local provisioning flag cached in <code>localStorage["bk-provisioned-{id}"]</code></p></div></li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">How long does schema provisioning take?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Creating all required tables across all 18 business domains typically finishes in one to two minutes over a standard broadband connection.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do I need to provision tables on every login?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Initial provisioning runs only once when <code>last_provisioned_at</code> is NULL. Subsequent logins detect the timestamp and boot immediately in 0ms.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use an existing SQLite database file?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit operates exclusively with remote Turso Cloud databases. You can import an existing SQLite schema or database into Turso using the <code>turso db shell &lt; dump.sql</code> command.</p>
    </div>
  </div>
</div>
```

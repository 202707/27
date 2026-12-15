---
title: "Fix Setup Errors"
subtitle: "Troubleshooting Database Provisioning and Status Freezes"
seo_title: "Help: Troubleshooting Profiles Stuck on Initial Database Setup"
slug: fix-profile-stuck-on-setup
description: "Learn how to resolve profiles stuck on setup, database provisioning loops, or pending schema checks in BusinessKit. Recover your business workspace quickly."
app: help
collection: "Troubleshooting"
type: recipe
order: 3
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/db/provision.rs
  - src-tauri/src/commands/onboarding.rs
related:
  - settings-account/how-database-setup-updates-work
  - settings-account/how-data-is-stored
  - help/fix-access-denied-when-switching-profiles
  - help/is-data-stored-on-device
faq:
  - q: "Why does the setup screen spin indefinitely when opening a new profile?"
  - a: "Initial provisioning requires creating core database tables over an encrypted HTTPS connection. Network drops, strict outbound firewalls, or transient cloud timeouts cause the spinner to stall."
  - q: "Will clicking Retry Setup duplicate tables or erase existing records?"
  - a: "No. All provisioning statements use IF NOT EXISTS clauses. Existing tables and records are never duplicated or overwritten during retry attempts."
  - q: "What should I do if the setup spinner does not clear after five minutes?"
  - a: "Switch to another profile, quit and restart the desktop app, confirm internet connectivity, and reopen the profile to trigger the retry pipeline."
---

**A profile stuck on setup typically indicates a transient network interruption during initial database table creation.** When a profile opens for the first time, BusinessKit provisions core database tables and indexes over an encrypted pipeline. Because provisioning commands are completely idempotent, retrying the setup or restarting the application safely resumes execution without risking data loss.

## Why Profiles Run Setup

Every newly created profile begins as an empty database container in cloud storage. The first time you open that profile:

1. BusinessKit verifies your ownership credentials via the central database.
2. The runtime opens an HTTP pipeline to the profile database endpoint.
3. The engine executes table creation commands covering contacts, pages, media, and agent history.
4. The app transitions you directly into your workspace.

Read [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work) for an overview of the provisioning engine.

## Step 1: Check Internet Connectivity and Cloud Status

Because profile databases connect over HTTPS:

- Confirm that your device has active, uninterrupted internet access.
- If operating behind a corporate firewall, proxy, or strict DNS filter, ensure outbound traffic to cloud database endpoints over port `443` is permitted.
- Disable aggressive VPN split-tunneling configurations that may intercept encrypted HTTPS requests.

## Step 2: Trigger Idempotent Setup Retry

If the setup progress bar or spinner appears frozen:

1. Look for the **Retry Setup** button at the bottom of the status screen and click it.
2. If no button appears, click your profile icon in the navigation header and switch to another profile or organization.
3. Switch back to the newly created profile.
4. BusinessKit re-initializes the connection pool and checks existing tables. Any tables already created are skipped, and the remaining tables are created.

## Step 3: Clear Local State and Restart

If the setup screen remains unresponsive across switches:

1. Fully close the BusinessKit desktop application.
2. Relaunch BusinessKit from your applications menu.
3. Open the profile again. The client inspects the database status and completes any pending schema migrations.

If the profile database still refuses connection:

- Open **Settings & Account** > **Switch Profiles and Organizations**.
- Verify that your subscription plan has an available seat allocated for this profile. See [Organizations, Plans and Profile Allocation](/docs/settings-account/organizations-plans-profile-allocation).
- Log out and log back in to refresh all profile tokens. See [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out).

## Related Documentation

- [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work): Technical details on provisioning scripts and migrations.
- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding the database architecture.
- [Organizations, Plans and Profile Allocation](/docs/settings-account/organizations-plans-profile-allocation): Assigning profiles to active organization plans.
- [Fix "Access Denied" When Switching Profiles](/docs/help/fix-access-denied-when-switching-profiles): Resolving profile authorization rejections.

## Content / CMS HTML Export

```html
<p><strong>A profile stuck on setup typically indicates a transient network interruption during initial database table creation.</strong> When a profile opens for the first time, BusinessKit provisions core database tables and indexes over an encrypted pipeline. Because provisioning commands are completely idempotent, retrying the setup or restarting the application safely resumes execution without risking data loss.</p>

<h2>Why Profiles Run Setup</h2>

<p>Every newly created profile begins as an empty database container in cloud storage. The first time you open that profile:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. BusinessKit verifies your ownership credentials</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit verifies your ownership credentials via the central database.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The runtime opens an HTTP pipeline</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The runtime opens an HTTP pipeline to the profile database endpoint.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The engine executes table creation commands</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The engine executes table creation commands covering contacts, pages, media, and agent history.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. The app transitions you directly</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The app transitions you directly into your workspace.</p>
    </div>
  </div>
</div>

<p>Read <a href="/docs/settings-account/how-database-setup-updates-work">How Database Setup and Updates Work</a> for an overview of the provisioning engine.</p>

<h2>Step 1: Check Internet Connectivity and Cloud Status</h2>

<p>Because profile databases connect over HTTPS:</p>

<ul>
  <li>Confirm that your device has active, uninterrupted internet access.</li>
  <li>If operating behind a corporate firewall, proxy, or strict DNS filter, ensure outbound traffic to cloud database endpoints over port <code>443</code> is permitted.</li>
  <li>Disable aggressive VPN split-tunneling configurations that may intercept encrypted HTTPS requests.</li>
</ul>

<h2>Step 2: Trigger Idempotent Setup Retry</h2>

<p>If the setup progress bar or spinner appears frozen:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Look for the Retry Setup button</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Look for the <strong>Retry Setup</strong> button at the bottom of the status screen and click it.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. If no button appears</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If no button appears, click your profile icon in the navigation header and switch to another profile or organization.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Switch back to the newly created</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch back to the newly created profile.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit re-initializes the connection pool</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit re-initializes the connection pool and checks existing tables. Any tables already created are skipped, and the remaining tables are created.</p>
    </div>
  </div>
</div>

<h2>Step 3: Clear Local State and Restart</h2>

<p>If the setup screen remains unresponsive across switches:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Fully close the BusinessKit desktop application</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Fully close the BusinessKit desktop application.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Relaunch BusinessKit from your applications menu</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Relaunch BusinessKit from your applications menu.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Open the profile again</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the profile again. The client inspects the database status and completes any pending schema migrations.</p>
    </div>
  </div>
</div>

<p>If the profile database still refuses connection:</p>

<ul>
  <li>Open <strong>Settings &amp; Account</strong> &gt; <strong>Switch Profiles and Organizations</strong>.</li>
  <li>Verify that your subscription plan has an available seat allocated for this profile. See <a href="/docs/settings-account/organizations-plans-profile-allocation">Organizations, Plans and Profile Allocation</a>.</li>
  <li>Log out and log back in to refresh all profile tokens. See <a href="/docs/settings-account/what-happens-when-you-sign-out">What Happens When You Sign Out</a>.</li>
</ul>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why does the setup screen spin indefinitely when opening a new profile?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Initial provisioning requires creating core database tables over an encrypted HTTPS connection. Network drops, strict outbound firewalls, or transient cloud timeouts cause the spinner to stall.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Will clicking Retry Setup duplicate tables or erase existing records?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. All provisioning statements use IF NOT EXISTS clauses. Existing tables and records are never duplicated or overwritten during retry attempts.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What should I do if the setup spinner does not clear after five minutes?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Switch to another profile, quit and restart the desktop app, confirm internet connectivity, and reopen the profile to trigger the retry pipeline.</p>
    </div>
  </div>
</div>
```

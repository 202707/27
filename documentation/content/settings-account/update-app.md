---
title: "Update App"
subtitle: "Install Software Updates and Security Enhancements"
order: 8
app: "settings-account"
category: "Plan & License"
slug: "update-app"
seo_title: "Settings: Updating Desktop and Mobile BusinessKit Builds"
description: "Check for software updates, download new releases, and install security patches in BusinessKit on macOS, Windows, and Linux to maintain peak reliability."
keywords:
  - "update businesskit"
  - "software update desktop"
  - "install app patches"
  - "auto updater tauri"
faq:
  - q: "Does updating BusinessKit overwrite or erase my business database?"
    a: "No, application updates replace only the binary executable; your database and operating system keychain credentials remain completely untouched."
  - q: "How are you notified when a new BusinessKit release is available?"
    a: "The app displays a notification banner in the bottom status bar whenever a new version is detected via GitHub release feeds."
  - q: "Can updates be installed silently in the background?"
    a: "Yes, BusinessKit downloads update payloads in the background and applies them automatically upon your next application relaunch."
status: publish
collection: "Licensing & Updates"
updated: 2026-11-21
---

Keeping BusinessKit updated guarantees that your team benefits from the latest performance improvements, new features, and statutory tax calculation updates. In BusinessKit, the built-in updater **checks release channels automatically, verifies cryptographic signatures, and installs updates with a single click**, preventing operational downtime.

Initial installation procedures are outlined in [install BusinessKit](/docs/get-started/install-businesskit).

## How the Updater Operates

BusinessKit uses a cryptographically signed update pipeline powered by Tauri:

```text
[Startup / Periodic Probe]
  ├── Queries official GitHub Releases API
  ├── Compares local binary version against latest published tag
  ├── Downloads binary patch payload (~15-30 MB)
  ├── Verifies Minisign cryptographic signature
  └── Prompts user: "Update Ready: Restart to Apply"
```

| Operating System | Update Mechanism | User Action |
| :--- | :--- | :--- |
| **macOS** | In-place binary replacement via Tauri updater | Click **Restart & Install** |
| **Windows** | Silent background MSI / NSIS installer patch | Click **Restart & Install** |
| **Linux (AppImage / deb)**| In-place binary replacement or package manager update | Relaunch application |
| **iOS & Android** | Native App Store & Google Play distribution | Standard store updates |

License entitlements are managed under [activate and manage your license](/docs/settings-account/activate-manage-license).

## Checking for Updates Manually

1. Navigate to **Settings** > **About & Updates** from the dashboard sidebar.
2. Review your currently installed version (e.g. `Version 2.4.0`).
3. Click **Check for Updates**.
4. BusinessKit queries the release channel:
   - **Up to Date**: Displays a green checkmark indicating you are running the latest build.
   - **Update Available**: Displays release notes and the **Download & Install** button.

```text
[Software Update Panel]
  ├── Current Version: v2.4.0
  ├── Latest Available: v2.4.1 (Published Oct 23, 2026)
  ├── Release Highlights: Enhanced POS shift printing & GST-3B speedup
  └── [Download & Restart to Apply]
```

## Database Schema Migrations During Updates

When an update introduces new features requiring schema changes, BusinessKit executes non-destructive database migrations during boot as detailed in [how database setup and updates work](/docs/settings-account/how-database-setup-updates-work).

To switch between business workspaces after updating, use [switch profiles and organizations](/docs/settings-account/switch-profiles-organizations).

## Content / CMS HTML Export

```html
<p>Keeping BusinessKit updated guarantees that your team benefits from the latest performance improvements, new features, and statutory tax calculation updates. In BusinessKit, the built-in updater <strong>checks release channels automatically, verifies cryptographic signatures, and installs updates with a single click</strong>, preventing operational downtime.</p>

<p>Initial installation procedures are outlined in <a href="/docs/get-started/install-businesskit">install BusinessKit</a>.</p>

<h2>How the Updater Operates</h2>

<p>BusinessKit uses a cryptographically signed update pipeline powered by Tauri:</p>

<pre><code class="language-plaintext">[Startup / Periodic Probe]
  ├── Queries official GitHub Releases API
  ├── Compares local binary version against latest published tag
  ├── Downloads binary patch payload (~15-30 MB)
  ├── Verifies Minisign cryptographic signature
  └── Prompts user: &quot;Update Ready: Restart to Apply&quot;</code></pre>

<table>
  <thead>
    <tr>
      <th>Operating System</th>
      <th>Update Mechanism</th>
      <th>User Action</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>macOS</strong></td>
      <td>In-place binary replacement via Tauri updater</td>
      <td>Click <strong>Restart &amp; Install</strong></td>
    </tr>
    <tr>
      <td><strong>Windows</strong></td>
      <td>Silent background MSI / NSIS installer patch</td>
      <td>Click <strong>Restart &amp; Install</strong></td>
    </tr>
    <tr>
      <td><strong>Linux (AppImage / deb)</strong></td>
      <td>In-place binary replacement or package manager update</td>
      <td>Relaunch application</td>
    </tr>
    <tr>
      <td><strong>iOS &amp; Android</strong></td>
      <td>Native App Store &amp; Google Play distribution</td>
      <td>Standard store updates</td>
    </tr>
  </tbody>
</table>

<p>License entitlements are managed under <a href="/docs/settings-account/activate-manage-license">activate and manage your license</a>.</p>

<h2>Checking for Updates Manually</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Settings &gt; About &amp;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Settings</strong> &gt; <strong>About &amp; Updates</strong> from the dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Review your currently installed version</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review your currently installed version (e.g. <code>Version 2.4.0</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click Check for Updates</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Check for Updates</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit queries the release channel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit queries the release channel:</p>
      <ul>
        <li><strong>Up to Date</strong>: Displays a green checkmark indicating you are running the latest build.</li>
        <li><strong>Update Available</strong>: Displays release notes and the <strong>Download &amp; Install</strong> button.</li>
      </ul>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Software Update Panel]
  ├── Current Version: v2.4.0
  ├── Latest Available: v2.4.1 (Published Oct 23, 2026)
  ├── Release Highlights: Enhanced POS shift printing &amp; GST-3B speedup
  └── [Download &amp; Restart to Apply]</code></pre>

<h2>Database Schema Migrations During Updates</h2>

<p>When an update introduces new features requiring schema changes, BusinessKit executes non-destructive database migrations during boot as detailed in <a href="/docs/settings-account/how-database-setup-updates-work">how database setup and updates work</a>.</p>

<p>To switch between business workspaces after updating, use <a href="/docs/settings-account/switch-profiles-organizations">switch profiles and organizations</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does updating BusinessKit overwrite or erase my business database?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, application updates replace only the binary executable; your database and operating system keychain credentials remain completely untouched.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are you notified when a new BusinessKit release is available?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The app displays a notification banner in the bottom status bar whenever a new version is detected via GitHub release feeds.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can updates be installed silently in the background?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit downloads update payloads in the background and applies them automatically upon your next application relaunch.</p>
    </div>
  </div>
</div>
```

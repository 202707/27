---
title: "Install BusinessKit"
subtitle: "Set up the application on your device"
seo_title: "Get Started: How to Install BusinessKit on Desktop and Mobile Devices"
slug: install-businesskit
description: "Download and install BusinessKit on macOS, Windows, Linux, iOS, or Android to manage business billing, inventory, and databases from your preferred device."
app: get-started
collection: Get Started
type: how-to
order: 3
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - README.md
  - docs/WINDOWS_7_BUILD_GUIDE.md
  - docs/CONTEXT.md
related:
  - get-started/what-is-businesskit
  - get-started/supported-platforms-what-differs
  - get-started/sign-in-sign-out
  - get-started/create-first-profile
faq:
  - q: "What runtime does Windows need?"
    a: "Windows 10 and 11 use the built-in Edge WebView2 runtime. Windows 7 uses the standalone build."
  - q: "Can I use BusinessKit completely offline?"
    a: "No. Initial installation and daily operations require network connectivity to query your remote Turso Cloud database and authenticate your account."
---

Install BusinessKit on your desktop or mobile device to start running your business tools from a single native workspace.

## Requirements

- An active internet connection for installation and account sign-in
- Administrator permissions to install desktop applications
- For Windows 10/11: standard installer; for Windows 7: standalone build

## Install on macOS

macOS packages are distributed as Apple disk images (`.dmg`).

1. Download the BusinessKit disk image (`.dmg`) for your Mac architecture (Apple Silicon or Intel).
2. Double-click the downloaded file to mount the disk image.
3. Drag the **BusinessKit** icon into your **Applications** folder.
4. Eject the disk image in Finder.
5. Open **BusinessKit** from your Applications folder or Spotlight search.

## Install on Windows

Windows builds use a standard executable installer or MSI package.

1. Download the Windows installer (`.exe` or `.msi`). On Windows 7, download the standalone build.
2. Run the installer and follow the on-screen prompts.
3. Launch **BusinessKit** from the Start menu or desktop shortcut.

## Install on Linux

Debian and Ubuntu users can install using the Debian package format.

1. Download the `businesskit.deb` package for your x86_64 system.
2. Open a terminal and navigate to your download folder.
3. Run `sudo dpkg -i businesskit.deb` to install the binary and desktop launcher.
4. Launch **BusinessKit** from your desktop application launcher.

## Install on Mobile

Mobile packages run on phones and tablets.

1. Download the mobile package from your platform app store or internal deployment portal.
2. Open the application once installation finishes.
3. Grant network permissions when prompted.

## Check It Worked

Launching BusinessKit displays the **Welcome back** screen with options to sign in or create an account.

## Next

- [Sign In and Sign Out](/docs/get-started/sign-in-sign-out): Authenticate with your WorkOS account.
- [Create Your First Profile](/docs/get-started/create-first-profile): Set up your first organization profile.

## Content / CMS HTML Export

```html
<p>Install BusinessKit on your desktop or mobile device to start running your business tools from a single native workspace.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note"><div class="tech-callout__content"><p><strong>Prerequisites:</strong> An active internet connection is required for account authentication and connecting to your Turso Cloud database. On desktop platforms, administrative privileges are needed to install application packages.</p></div></div>

<h2>Supported Platforms &amp; Runtimes</h2>
<p>BusinessKit runs natively across desktop operating systems and mobile devices. Verify your system meets the requirements below before downloading.</p>

<table>
  <thead>
    <tr>
      <th>Platform</th>
      <th>Package Format</th>
      <th>Architecture</th>
      <th>Key Dependencies</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>macOS</strong></td>
      <td>Apple Disk Image (<code>.dmg</code>)</td>
      <td>Apple Silicon &amp; Intel x86_64</td>
      <td>macOS 12 Monterey or newer</td>
    </tr>
    <tr>
      <td><strong>Windows</strong></td>
      <td>Installer (<code>.exe</code> / <code>.msi</code>)</td>
      <td>x86_64</td>
      <td>Windows 10/11 (standard installer) or Windows 7 (standalone build)</td>
    </tr>
    <tr>
      <td><strong>Linux</strong></td>
      <td>Debian package (<code>.deb</code>)</td>
      <td>x86_64</td>
      <td>WebKitGTK 4.1, libsoup 3</td>
    </tr>
    <tr>
      <td><strong>iOS &amp; Android</strong></td>
      <td>App Store / APK</td>
      <td>ARM64</td>
      <td>iOS 15+ / Android 10+</td>
    </tr>
  </tbody>
</table>

<h2>Installation Walkthrough</h2>
<p>Follow the step-by-step setup procedure for your operating system.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Install on macOS</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Download the official <code>.dmg</code> archive for your Mac architecture. Double-click to mount the disk image, drag <strong>BusinessKit</strong> into your <strong>Applications</strong> folder, then launch it from Spotlight or Launchpad.</p>
      <p>Keyboard shortcut to open a secondary workspace window on macOS: <kbd class="tech-kbd">⌘</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Install on Windows</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Run the Windows installer. On Windows 7 workstations, use the standalone build.</p>
      <p>Shortcut to open a new workspace window on Windows: <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Install on Linux (Debian / Ubuntu)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Download the Debian package and install it via the package manager:</p>
      <pre data-filename="install-linux.sh"><code class="language-bash">sudo dpkg -i businesskit.deb
sudo apt-get install -f</code></pre>
      <p>Launch <strong>BusinessKit</strong> from your application launcher or run <code>businesskit</code> in terminal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 4: Install on Mobile (iOS / Android)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Install via TestFlight or App Store for iOS, or the internal APK for Android. Mobile builds connect to the same remote Turso Cloud database as desktop, keeping records synchronized in real time.</p>
    </div>
  </div>
</div>

<h2>Verification Checklist</h2>
<p>Confirm that your installation is complete and healthy before proceeding to database provisioning:</p>

<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Application binary installed and launches without permissions warnings</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Internet connectivity verified to Turso Cloud pipeline</p></div></li>
  <li data-type="taskItem" data-checked="false"><label><input type="checkbox" /></label><div><p>Sign in with your organization account credentials</p></div></li>
  <li data-type="taskItem" data-checked="false"><label><input type="checkbox" /></label><div><p>Provision the initial database schema for your active profile</p></div></li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">What runtime does Windows need?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Windows 10 and 11 use the built-in Edge WebView2 runtime. Windows 7 runs directly with the standalone build.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use BusinessKit completely offline?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Initial installation and daily operations require network connectivity to query your remote Turso Cloud database and authenticate your account.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Is the built-in terminal available on mobile?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. The built-in agent terminal and PTY runner are exclusive to desktop (macOS, Windows, Linux). Mobile builds provide full access to all business apps, invoices, CRM, and conversational AI agents.</p>
    </div>
  </div>
</div>
```

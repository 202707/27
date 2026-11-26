---
title: "Supported OS Platforms"
subtitle: "Desktop and mobile capability comparison"
seo_title: "Get Started: Supported Platforms and Operating System Features in BusinessKit"
slug: supported-platforms-what-differs
description: "Compare BusinessKit features across macOS, Windows, Linux, iOS, and Android, including terminal sessions, multi-window mode, and responsive layouts."
app: get-started
collection: Get Started
type: concept
order: 2
created: 2026-10-23
updated: 2026-11-20
status: published
verified_from:
  - README.md
  - docs/ARCHITECTURE.md
  - docs/CONTEXT.md
  - src-tauri/src/commands/window.rs
related:
  - get-started/what-is-businesskit
  - get-started/install-businesskit
  - get-started/open-extra-windows
  - agents/hosted-cli-terminal-modes-compared
faq:
  - q: "Can I use the built-in terminal on iOS or Android?"
    a: "No. Mobile operating systems sandbox applications without pseudo-terminal (PTY) support, so the built-in terminal remains desktop only."
  - q: "Do mobile devices connect to the same profile database?"
    a: "Yes. Both desktop and mobile clients query the same remote Turso Cloud database through the bundled secure HTTP client, keeping changes in instant sync."
  - q: "Does Windows 7 support the full desktop feature set?"
    a: "Yes. The standalone Windows 7 build supports multi-window workspaces, full accounting, shop, and terminal tooling."
---

BusinessKit runs natively across macOS, Windows, Linux, iOS, and Android, connecting to the same remote Turso Cloud database for every profile. While core business tools such as point of sale, invoicing, and CRM are identical across all operating systems, hardware capabilities and platform sandboxes shape terminal availability, window management, and layout behavior.

> **Note:** All platforms share the same Rust HTTP pipeline (`TursoConn`) bundling Mozilla root certificates via `webpki-roots`. This prevents iOS and Android sandbox root certificate store crashes and ensures consistent database connectivity across every operating system.

## Supported Platforms

BusinessKit packages native binaries for five major operating systems.

| Operating System | Distribution Format | Minimum Version | Notes |
| --- | --- | --- | --- |
| macOS | Disk image (`.dmg`) or App Store | macOS 12 Monterey or later | Universal Binary (Apple Silicon & Intel) |
| Windows | Installer (`.msi` / `.exe`) | Windows 7 SP1+ / Windows 10/11 | Windows 10/11 (standard); Windows 7 (standalone) |
| Linux | Debian package (`.deb`) | Debian 12 / Ubuntu 22.04 LTS | WebKitGTK 4.1, libsoup 3 |
| iOS | App Store or TestFlight | iOS 15 or later | Sandboxed native app, Keychain auth store |
| Android | APK or Play Store package | Android 10.0 (API level 29) | AES-256 encrypted file credential store |

## What Differs

Most differences center on system-level capabilities rather than business logic.

### Built-in Terminal

Desktop editions include a pseudo-terminal (PTY) engine for interacting with command-line tools. You can run local processes, interactive utilities, and CLI agents directly in the interface. Mobile operating systems do not provide pseudo-terminals to third-party applications, so the terminal tab is omitted on phone and tablet builds.

### Multi-Window Workspaces

On macOS, Windows, and Linux, you can spawn multiple independent workspace windows using keyboard shortcuts (`Cmd+Shift+N` on macOS, `Ctrl+Shift+N` on Windows/Linux) or the sidebar switcher. Each window can display a different profile simultaneously. Mobile devices present a single-screen layout with a persistent bottom dock for switching applications.

### Interface Adaptations

Desktop views rely on a collapsible left navigation bar with detailed data tables and slideout panels. On mobile screens, tables convert into touch-friendly cards, and navigation moves to a bottom app dock.

## Common Architecture

All platforms share the same core database pipeline. Network queries route through a bundled transport client containing its own certificates. This allows mobile devices to query profile databases securely without depending on system certificate stores.

## Next

- [Install BusinessKit](/docs/get-started/install-businesskit): Download and install the application on your system.
- [Open Extra Windows](/docs/get-started/open-extra-windows): Run multiple profiles side by side on desktop.
- [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared): Learn how AI workflows differ between devices.

## Content / CMS HTML Export

```html
<p>BusinessKit runs natively across macOS, Windows, Linux, iOS, and Android. While all platforms access identical cloud databases and business records, hardware and sandbox constraints shape terminal availability, window management, and layout behavior.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Universal Transport Security:</strong> All platforms share the same Rust HTTP pipeline (<code>TursoConn</code>) bundling Mozilla root certificates via <code>webpki-roots</code>. This prevents iOS and Android sandbox root certificate store crashes and ensures consistent database connectivity across every operating system.</p>
  </div>
</div>

<h2>Platform Matrix &amp; Distribution Formats</h2>
<p>Verify supported operating system versions and deployment packages:</p>

<table>
  <thead>
    <tr>
      <th>Platform</th>
      <th>Package Format</th>
      <th>Minimum OS</th>
      <th>Packaging Notes</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>macOS</strong></td>
      <td><code>.dmg</code> / Mac App Store</td>
      <td>macOS 12 Monterey+</td>
      <td>Native Universal Binary (Apple Silicon &amp; Intel)</td>
    </tr>
    <tr>
      <td><strong>Windows</strong></td>
      <td><code>.exe</code> / <code>.msi</code></td>
      <td>Windows 7 SP1+ / Win 10/11</td>
      <td>Windows 10/11 (standard); Windows 7 (standalone)</td>
    </tr>
    <tr>
      <td><strong>Linux</strong></td>
      <td><code>.deb</code> (Debian/Ubuntu)</td>
      <td>Debian 12 / Ubuntu 22.04+</td>
      <td>WebKitGTK 4.1, libsoup 3</td>
    </tr>
    <tr>
      <td><strong>iOS</strong></td>
      <td>App Store / TestFlight</td>
      <td>iOS 15.0+</td>
      <td>Sandboxed native application; Keychain secure storage</td>
    </tr>
    <tr>
      <td><strong>Android</strong></td>
      <td>APK / Google Play</td>
      <td>Android 10.0+ (API 29)</td>
      <td>AES-256 encrypted file credential store</td>
    </tr>
  </tbody>
</table>

<h2>Feature Differences Across Platforms</h2>
<p>Understand which specialized tools and workspace modes are available on desktop versus mobile.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Built-in PTY Terminal Engine (Desktop Only)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>macOS, Windows, and Linux include a built-in pseudo-terminal (PTY) runner. This enables developer command-line workflows and background agents directly inside BusinessKit. Mobile operating systems enforce sandbox policies prohibiting pseudo-terminals, so the terminal tab is omitted on iOS and Android.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Multi-Window Multitasking (Desktop Only)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Spawn concurrent workspace windows to operate multiple business profiles side-by-side using <kbd class="tech-kbd">⌘</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd> (macOS) or <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd> (Windows/Linux). Mobile devices operate as single-window applications.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Adaptive Responsive UI (Desktop &amp; Mobile)</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Desktop displays a full collateral sidebar, high-density data tables, and slideout drawer panels. On mobile viewports, the interface automatically shifts to a thumb-friendly bottom dock and card-based data grids.</p>
    </div>
  </div>
</div>

<h2>Feature Availability Comparison</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Point of sale, customer billing, and invoice dispatch (Desktop &amp; Mobile)</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Double-entry accounting, GST filing, and financial ledger (Desktop &amp; Mobile)</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>CRM contacts, deals, and customer lead timelines (Desktop &amp; Mobile)</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Autonomous AI agents and chat assistants (Desktop &amp; Mobile)</p></div></li>
  <li data-type="taskItem" data-checked="false"><label><input type="checkbox" /></label><div><p>Embedded interactive terminal and CLI shell (Desktop exclusive)</p></div></li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use the built-in terminal on iOS or Android?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Mobile operating systems sandbox applications without pseudo-terminal (PTY) support, so the built-in terminal remains desktop only.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do mobile devices connect to the same profile database?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Both desktop and mobile clients query the same remote Turso Cloud database through the bundled secure HTTP client, keeping changes in instant sync.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does Windows 7 support the full desktop feature set?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. The standalone Windows 7 build supports multi-window workspaces, full accounting, shop, and terminal tooling.</p>
    </div>
  </div>
</div>
```

---
title: "Supported Platforms and What Differs"
subtitle: "Desktop and mobile capability comparison"
seo_title: "Supported Platforms and OS Features in BusinessKit"
slug: supported-platforms-what-differs
description: "Compare BusinessKit features across macOS, Windows, Linux, iOS, and Android, including terminal sessions, multi-window mode, and responsive layouts."
app: get-started
collection: Get Started
type: concept
order: 2
created: 2026-10-23
updated: 2026-10-23
status: draft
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
    a: "No. Mobile operating systems sandbox applications without pseudo-terminal support, so the built-in terminal remains desktop only."
  - q: "Do mobile devices connect to the same profile database?"
    a: "Yes. Both desktop and mobile clients query the same remote Turso Cloud database through the bundled secure HTTP client."
---

BusinessKit runs across desktop and mobile devices, connecting to the same cloud databases for your profiles. While core tools such as point of sale, invoicing, and CRM are identical across all operating systems, hardware capabilities shape terminal access and window management.

## Supported Platforms

BusinessKit packages native binaries for five major operating systems.

| Operating System | Distribution Format | Minimum Version |
| --- | --- | --- |
| macOS | Disk image (`.dmg`) or App Store | macOS 10.15 Catalina or later |
| Windows | Installer (`.msi` / `.exe`) | Windows 7 with WebView2 Runtime |
| Linux | Debian package (`.deb`) | Debian 12 / Ubuntu 22.04 LTS |
| iOS | App Store or IPA package | iOS 15 or later |
| Android | APK or Play Store package | Android 8.0 (API level 26) |

## What Differs

Most differences center on system-level capabilities rather than business logic.

### Built-in Terminal

Desktop editions include a pseudo-terminal (PTY) engine for interacting with command-line tools. You can run local processes, interactive utilities, and CLI agents directly in the interface. Mobile operating systems do not provide pseudo-terminals to third-party applications, so the terminal tab is omitted on phone and tablet builds.

### Multi-Window Workspaces

On macOS, Windows, and Linux, you can spawn multiple independent workspace windows using keyboard shortcuts or the sidebar switcher. Each window can display a different profile simultaneously. Mobile devices present a single-screen layout with a persistent bottom dock for switching applications.

### Interface Adaptations

Desktop views rely on a collapsible left navigation bar with detailed data tables and slideout panels. On mobile screens, tables convert into touch-friendly cards, and navigation moves to a bottom app dock.

## Common Architecture

All platforms share the same core database pipeline. Network queries route through a bundled transport client containing its own certificates. This allows mobile devices to query profile databases securely without depending on system certificate stores.

## Next

- [Install BusinessKit](/docs/get-started/install-businesskit): Download and install the application on your system.
- [Open Extra Windows](/docs/get-started/open-extra-windows): Run multiple profiles side by side on desktop.
- [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared): Learn how AI workflows differ between devices.

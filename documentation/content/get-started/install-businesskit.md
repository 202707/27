---
title: "Install BusinessKit"
subtitle: "Set up the application on your device"
seo_title: "How to Install BusinessKit on Desktop and Mobile Devices"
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
    a: "Windows systems require the Microsoft Edge WebView2 runtime. Windows 10 and 11 usually include it, while Windows 7 and 8 need the fixed-version runtime."
  - q: "Can I use BusinessKit completely offline?"
    a: "No. Initial installation and daily operations require network connectivity to query your remote Turso Cloud database and authenticate your account."
---

Install BusinessKit on your desktop or mobile device to start running your business tools from a single native workspace.

## Requirements

- An active internet connection for installation and account sign-in
- Administrator permissions to install desktop applications
- For Windows 7 or 8: Microsoft Visual C++ Redistributable and a compatible WebView2 Runtime

## Install on macOS

macOS packages are distributed as Apple disk images (`.dmg`).

1. Download the BusinessKit disk image (`.dmg`) for your Mac architecture (Apple Silicon or Intel).
2. Double-click the downloaded file to mount the disk image.
3. Drag the **BusinessKit** icon into your **Applications** folder.
4. Eject the disk image in Finder.
5. Open **BusinessKit** from your Applications folder or Spotlight search.

## Install on Windows

Windows builds use a standard executable installer or MSI package.

1. Download the Windows installer (`.exe` or `.msi`).
2. Run the installer and follow the on-screen prompts.
3. On Windows 7 or 8, ensure the Microsoft Visual C++ Redistributable and WebView2 runtime are installed before opening the app.
4. Launch **BusinessKit** from the Start menu or desktop shortcut.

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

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

```html
<p class="lead">Check for new software releases, inspect changelogs, and perform one-click desktop app updates across Windows, macOS, and Linux.</p>
```

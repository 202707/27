---
title: "Open Extra Windows"
subtitle: "Work across concurrent desktop workspaces"
seo_title: "How to Open Extra Workspace Windows in BusinessKit"
slug: open-extra-windows
description: "Open multiple concurrent windows on macOS, Windows, and Linux to manage multiple business profiles side by side without repeatedly switching active profiles."
app: get-started
collection: Your Account
type: how-to
order: 7
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src-tauri/src/commands/window.rs
  - src/routes/layout.tsx
  - src/components/app/AppSidebar.tsx
related:
  - get-started/supported-platforms-what-differs
  - settings-account/switch-profiles-organizations
  - settings-account/who-can-open-profile
  - dashboard/dashboard-analytics
faq:
  - q: "Can I open multiple windows on iOS or Android?"
    a: "No. Mobile operating systems do not support spawning secondary desktop webview windows. Multi-window mode is exclusive to macOS, Windows, and Linux."
  - q: "Does opening another window disconnect my first window?"
    a: "No. Each window maintains its own view and active profile state, while sharing the underlying Turso database connections held in memory."
---

Open multiple native desktop windows to view and manage different profiles simultaneously, or monitor billing and stock in parallel on separate displays.

## Requirements

- BusinessKit installed on macOS, Windows, or Linux (multi-window is omitted on mobile)
- At least one active profile configured in your account

## Open a Window with Shortcuts

You can launch a new window for your active profile directly using your keyboard.

1. Ensure BusinessKit has window focus.
2. Press `Cmd+Shift+N` on macOS, or `Ctrl+Shift+N` on Windows and Linux.
3. A new native application window appears, sized to 1280 by 800 pixels.
4. On macOS, the new window integrates with standard overlay window controls.
5. The window immediately displays your dashboard using your existing session authentication.

## Open a Specific Profile in a New Window

When your organization has several profiles, you can launch a target profile directly into its own window from the sidebar switcher.

1. In the left navigation sidebar, select your organization or profile header to expand the profile list.
2. Locate the profile you wish to inspect.
3. Select the window icon (**Open in New Window**) next to the profile title.
4. BusinessKit launches a secondary window bound to that specific profile without changing the active workspace in your primary window.

## Window Controls

Desktop windows respect platform window conventions.

- To minimize, maximize, or close, use your operating system window controls or the corresponding menu actions.
- On macOS, `Cmd+Ctrl+F` toggles fullscreen mode while keeping traffic light controls accessible.
- Closing an extra window terminates that view without logging you out of your primary workspace.

## Check It Worked

Move the secondary window to a second monitor or alongside your main workspace. Both windows operate concurrently, allowing you to update records in one profile while reviewing reports in another.

## Next

- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): Change active workspaces within a single window.
- [Dashboard Analytics](/docs/dashboard/dashboard-analytics): Review sales, contacts, and activity metrics across your profiles.

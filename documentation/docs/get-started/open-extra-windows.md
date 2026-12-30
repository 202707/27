---
title: "Open Extra Windows"
subtitle: "Run isolated profiles side by side in desktop windows"
seo_title: "Get Started: Open Extra Workspace Windows in BusinessKit"
slug: open-extra-windows
description: "Open multiple isolated desktop windows on macOS, Windows, and Linux so each window keeps its own active profile, database, organization, and license."
app: get-started
collection: Your Account
type: how-to
order: 7
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/window.rs
  - src/routes/layout.tsx
  - src/components/app/AppSidebar.tsx
related:
  - gs-start/supported-platforms-what-differs
  - sa-profile/switch-profiles-organizations
  - sa-profile/who-can-open-profile
  - overview/dashboard-analytics
faq:
  - q: "Can I open multiple windows on iOS or Android?"
    a: "No. Multi-window workspaces are supported on macOS, Windows, and Linux desktop builds only."
  - q: "Does switching profiles in Window B affect Window A or running agents in Window A?"
    a: "No. Each window maintains isolated profile, database connection, organization, license, and event routing in Rust state, so switching Window B leaves Window A untouched."
  - q: "Will closing an extra window sign me out?"
    a: "No. Closing a secondary window closes only that window while keeping your primary window and signed-in session active."
---

Open multiple native desktop windows on macOS, Windows, or Linux to work in different business profiles side by side without affecting your active window.

> **Note:** Each desktop window resolves its own isolated profile, UserDB connection, organization, license check, and event channel. Switching profiles or running agents in Window B never crosses over into Window A.

## Open a Window with Shortcuts

1. Ensure BusinessKit has window focus.
2. Press `Cmd+Shift+N` on macOS, or `Ctrl+Shift+N` on Windows and Linux.
3. A new `1280x800` native window opens with an isolated window state bound to that session.

## Open a Specific Profile in a New Window

1. Open the left navigation sidebar and expand the profile switcher menu.
2. Hover over the target business profile (including team-shared profiles) and click the **Open in New Window** icon.
3. BusinessKit launches a dedicated window pinned to that profile's database while leaving your original window on its current profile.

## Next

- [Switch Profiles](/docs/sa-profile/switch-profiles-organizations): Change the active profile inside a single window.
- [Dashboard Analytics](/docs/overview/dashboard-analytics): Review metrics across your profiles.

## Content / CMS HTML Export

```html
<p>Open multiple native desktop windows on macOS, Windows, or Linux to work in different business profiles side by side without affecting your active window.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Per-Window Isolation:</strong> Each desktop window maintains its own isolated active profile, Turso UserDB connection, organization, license state, and scoped agent events. Switching profiles in Window B never changes Window A.</p>
  </div>
</div>

<h2>Open Extra Desktop Windows</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open with a Keyboard Shortcut</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Focus any BusinessKit window and press <kbd class="tech-kbd">⌘</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd> on macOS (or <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd> on Windows and Linux) to launch a new isolated 1280×800 workspace window.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Launch a Specific Profile Directly</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the sidebar profile switcher, locate any profile in your organization, and click <strong>Open in New Window</strong> to bind a dedicated window directly to that profile without altering your current window.</p>
    </div>
  </div>
</div>

<p>To switch profiles within a single window instead, see <a href="/docs/sa-profile/switch-profiles-organizations">Switch Profiles</a>.</p>
```
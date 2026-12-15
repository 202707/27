---
title: "Open Extra Windows"
subtitle: "Work across concurrent desktop workspaces"
seo_title: "Get Started: How to Open Extra Workspace Windows in BusinessKit"
slug: open-extra-windows
description: "Open multiple concurrent windows on macOS, Windows, and Linux to manage multiple business profiles side by side without repeatedly switching active profiles."
app: get-started
collection: Your Account
type: how-to
order: 7
created: 2026-10-23
updated: 2026-11-20
status: published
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
  - q: "Will closing an extra window sign me out?"
    a: "No. Closing a secondary window only destroys that window's webview surface. Your primary window and signed-in session remain fully active."
---

Open multiple native desktop windows to view and manage different profiles simultaneously, or monitor billing and stock in parallel on separate displays.

> **Note:** Secondary desktop windows share active Turso Cloud connections through BusinessKit's in-memory Rust state (`Arc<AppState>`). Spawning a new window executes in 0ms without redundant database handshakes or keychain lookups.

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

## Content / CMS HTML Export

```html
<p>Open multiple native desktop windows on macOS, Windows, and Linux to manage different business profiles side by side without repeatedly switching your active profile.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Shared In-Memory Connection Pool:</strong> Secondary desktop windows share active Turso Cloud connections through BusinessKit's in-memory Rust state (<code>Arc&lt;AppState&gt;</code>). Spawning a new window executes in 0ms without redundant database handshakes or keychain lookups.</p>
  </div>
</div>

<h2>Methods to Open Extra Windows</h2>
<p>Launch concurrent workspace windows using keyboard shortcuts or the sidebar profile menu:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Method 1: Global Keyboard Shortcut</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Ensure BusinessKit is focused, then press the multi-window shortcut:</p>
      <p>macOS: <kbd class="tech-kbd">⌘</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd><br />Windows &amp; Linux: <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd></p>
      <p>A new 1280×800 window opens instantly with macOS overlay controls or native Windows borders.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Method 2: Profile Switcher Menu</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click your active organization header in the sidebar to open the profile dropdown. Hover over any profile and click the <strong>Open in New Window</strong> icon. This launches the chosen profile directly without changing your current window's profile.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Method 3: Multi-Monitor Dual Workspaces</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Drag the second window onto another display monitor. Monitor point-of-sale or live kitchen orders on one screen while reviewing financial statements or CRM leads on the other.</p>
    </div>
  </div>
</div>

<h2>Multi-Window Checklist</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Running on desktop platforms (macOS, Windows, or Linux)</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Keyboard shortcut tested (<kbd class="tech-kbd">⌘</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd>)</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Independent profile states operate concurrently across windows</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Closing secondary window keeps primary workspace session intact</p></div></li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I open multiple windows on iOS or Android?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Mobile operating systems do not support spawning secondary desktop webview windows. Multi-window mode is exclusive to macOS, Windows, and Linux.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does opening another window disconnect my first window?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Each window maintains its own view and active profile state, while sharing the underlying Turso database connections held in memory.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Will closing an extra window sign me out?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Closing a secondary window only destroys that window's webview surface. Your primary window and signed-in session remain fully active.</p>
    </div>
  </div>
</div>
```

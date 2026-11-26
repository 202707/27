---
title: "Fix Sign-In"
subtitle: "Troubleshooting Login and Session Failures"
seo_title: "Help: Resolving Authentication and Login Errors"
slug: fix-sign-in-problems
description: "Resolve common sign-in failures, callback port errors, invalid credentials, and session cache issues in BusinessKit. Learn how to restore your login quickly."
app: help
collection: "Troubleshooting"
type: recipe
order: 1
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/auth.rs
related:
  - get-started/sign-in-sign-out
  - settings-account/what-happens-when-you-sign-out
  - help/fix-access-denied-when-switching-profiles
  - help/glossary-profile-organization-central-db-database
faq:
  - q: "Why does the browser window say connection refused during sign-in?"
  - a: "BusinessKit starts a temporary loopback HTTP server on port 4666 to receive the auth token. If a firewall or VPN blocks localhost:4666, the callback fails."
  - q: "What should I do if the app stays on the sign-in screen after browser approval?"
  - a: "Close the browser tab, return to BusinessKit, restart the desktop app, and initiate the login flow again to open a fresh loopback listener."
  - q: "Will clearing my local session cache delete my business records?"
  - a: "No. Session cache files only contain temporary authentication tokens. Your transactions, inventory, and ledgers remain intact in your remote database."
---

**Sign-in issues in BusinessKit typically stem from loopback callback port conflicts, restrictive firewalls, or stale cached tokens.** Because desktop authentication uses a local loopback server to receive approval from your identity provider, ensuring network connectivity and clearing corrupt session files resolves most authentication failures.

## Common Symptoms and Root Causes

| Error or Symptom | Primary Cause | Immediate Solution |
| --- | --- | --- |
| **Connection Refused on Port 4666** | Another process is occupying `localhost:4666` or a VPN blocks loopback | Terminate conflicting process or temporarily disable VPN |
| **Infinite Spinner After Web Login** | Browser callback did not reach the desktop app listener | Restart BusinessKit and launch sign-in again |
| **Invalid Session or Auth Error** | Stale token file in sandboxed application directory | Purge local session file and perform a fresh login |
| **No Organization Found** | User email is not linked to an organization profile | Verify invited email address or create a new organization |

## Step 1: Check Localhost Loopback Port 4666

BusinessKit runs an RFC 8252 compliant local HTTP server on port `4666` to capture OAuth authorization codes:

1. Confirm that no other local developer server or background proxy is bound to port `4666`.
2. If your operating system displays a firewall warning asking whether to allow BusinessKit to accept local network connections, choose **Allow**.
3. If running third-party security software or an enterprise VPN that restricts loopback networking, add an exception for localhost connections.

## Step 2: Clear Stale Session Cache

If your session token becomes corrupted or out of sync with the central database:

1. Close the BusinessKit application completely.
2. In your operating system file manager, locate the application support directory:
   - **macOS**: `~/Library/Application Support/businesskit/` or `~/files/`
   - **Windows**: `%APPDATA%\businesskit\`
   - **Linux**: `~/.local/share/businesskit/`
3. Delete the file named `workos_session.dat` and any files named `user_id.txt` or `org_id.txt`.
4. Relaunch BusinessKit. The app presents a clean sign-in screen.

For details on how tokens are sanitized, see [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out).

## Step 3: Complete Sign-In in a Single Flow

To prevent callback token expiration:

1. Click **Sign In** inside the BusinessKit application.
2. The default web browser opens the authentication portal. Enter your registered credentials or select your single sign-on provider.
3. Once approved, the browser redirects to `http://localhost:4666/callback`.
4. Wait for the browser to display **Signed in successfully. You can close this window.**
5. Return to the BusinessKit desktop application to access your workspaces.

Review [Sign In and Sign Out](/docs/get-started/sign-in-sign-out) for routine sign-in workflows.

## Related Documentation

- [Sign In and Sign Out](/docs/get-started/sign-in-sign-out): Standard login and logout steps across platforms.
- [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out): Local cache purging and credential destruction.
- [Fix "Access Denied" When Switching Profiles](/docs/help/fix-access-denied-when-switching-profiles): Resolving profile authorization rejections.
- [Glossary: Profile, Organization, Central DB, Your Database](/docs/help/glossary-profile-organization-central-db-database): Understanding account architecture terms.

```html
<p class="lead">Troubleshoot common login failures, expired auth tokens, network firewalls, and password reset procedures.</p>
```

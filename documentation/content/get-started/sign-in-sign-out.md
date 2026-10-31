---
title: "Sign In and Sign Out"
subtitle: "Access your account and end active sessions"
seo_title: "How to Sign In and Sign Out of BusinessKit Workspaces"
slug: sign-in-sign-out
description: "Sign in to BusinessKit through your browser with WorkOS, access your organization profiles, and cleanly sign out to purge stored credentials from your device."
app: get-started
collection: Your Account
type: how-to
order: 4
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src-tauri/src/commands/auth.rs
  - src/routes/login/index.tsx
  - src/components/app/AppSidebar.tsx
related:
  - get-started/what-is-businesskit
  - get-started/create-first-profile
  - settings-account/what-happens-when-you-sign-out
  - help/fix-sign-in-problems
faq:
  - q: "Why does signing in open an external browser?"
    a: "BusinessKit uses WorkOS AuthKit in your default web browser to handle authentication. Once you finish signing in, the browser passes control back to the app."
  - q: "Does signing out delete any business data?"
    a: "No. Signing out only removes your cached session tokens and database keys from the local device. Your actual business records remain in your cloud database."
---

Sign in to connect BusinessKit to your organization, or sign out to clear active connections from your computer or mobile device.

## Requirements

- An active internet connection
- A web browser installed on your system

## Sign In

BusinessKit opens your default browser to verify your identity.

1. Open BusinessKit on your device. The app opens to the **Welcome back** screen.
2. Select **Sign in with WorkOS**, or select **Sign up** if you need a new account.
3. Your default browser opens the authorization page.
4. Enter your email address and authentication credentials in the browser.
5. After authentication succeeds, the browser displays a confirmation message and hands control back to BusinessKit.
6. The app opens your **Dashboard**, or takes you to **Onboarding** if you have not created a profile yet.

> **Note:** The authentication process uses a temporary local listener on port 4666 to receive the authorization response from your browser.

## Sign Out

Signing out clears your cached login tokens and removes stored database connection keys from your device.

1. In the sidebar, select your organization or profile name at the bottom to open the account menu.
2. Select **Sign out**.
3. BusinessKit disconnects your active database session, wipes the local credential cache, and returns you to the sign-in screen.

## Check It Worked

When you sign in, your profile avatar, organization name, and installed apps appear in the left sidebar. When you sign out, the application returns to the sign-in screen with empty session state.

## Next

- [Create Your First Profile](/docs/get-started/create-first-profile): Set up your initial workspace and database.
- [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out): Understand what data is removed from local storage.
- [Fix Sign-In Problems](/docs/help/fix-sign-in-problems): Resolve callback port conflicts and browser timeouts.

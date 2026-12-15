---
title: "Sign In Out"
subtitle: "Access your account and end active sessions"
seo_title: "Get Started: How to Sign In and Sign Out of BusinessKit Workspaces"
slug: sign-in-sign-out
description: "Sign in to BusinessKit through your browser with WorkOS, access your organization profiles, and cleanly sign out to purge stored credentials from your device."
app: get-started
collection: Your Account
type: how-to
order: 4
created: 2026-10-23
updated: 2026-11-20
status: published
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
  - q: "Can I sign into multiple organizations?"
    a: "Yes. If your email belongs to multiple organizations or invited teams, you can switch organizations directly from the profile switcher menu without signing out."
---

Sign in to connect BusinessKit to your organization, or sign out to clear active connections from your computer or mobile device.

> **Note:** Signing out disconnects local memory connections and securely removes cached `userdb_{id}.dat` credential files. Your shop data, ledger transactions, invoices, and CRM records remain safe in your dedicated Turso Cloud database.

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
6. On desktop, this loops back via a temporary localhost listener on port 4666 (`http://127.0.0.1:4666/callback`); on mobile, it invokes the custom `businesskit://auth/callback` deep link.
7. The app opens your **Dashboard**, or takes you to **Onboarding** if you have not created a profile yet.

## Sign Out

Signing out clears your cached login tokens and removes stored database connection keys from your device.

1. In the sidebar, select your organization or profile name at the bottom to open the account menu.
2. Select **Sign out**.
3. BusinessKit clears all memory state (`ready_profiles`, `user_db`, `auth_session`) and deletes all cached `userdb_*.dat` files from disk before returning you to the sign-in screen.

## Check It Worked

When you sign in, your profile avatar, organization name, and installed apps appear in the left sidebar. When you sign out, the application returns to the sign-in screen with an empty session state.

## Next

- [Create Your First Profile](/docs/get-started/create-first-profile): Set up your initial workspace and database.
- [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out): Understand what data is removed from local storage.
- [Fix Sign-In Problems](/docs/help/fix-sign-in-problems): Resolve callback port conflicts and browser timeouts.

## Content / CMS HTML Export

```html
<p>Sign in to connect BusinessKit to your organization profiles, or sign out to completely purge stored session tokens and encrypted database keys from your device.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Zero Business Data Loss:</strong> Signing out disconnects local memory connections and securely removes cached <code>userdb_{id}.dat</code> credential files. Your shop data, ledger transactions, invoices, and CRM records remain safe in your dedicated Turso Cloud database.</p>
  </div>
</div>

<h2>How Sign-In Works</h2>
<p>BusinessKit pairs with WorkOS AuthKit to deliver enterprise SSO, passwordless magic links, and Google/Microsoft OAuth.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Initiate Sign-In</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Launch BusinessKit and click <strong>Sign in with WorkOS</strong> (or <strong>Create Account</strong> if registering a new organization).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Authenticate in External Browser</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Your default web browser opens the secure WorkOS authentication page. Enter your organization credentials or complete your single sign-on challenge.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Secure Handshake Callback</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Upon successful authentication, the browser completes the callback handshake. On desktop, this loops back via a temporary localhost listener (<code>http://127.0.0.1:4666/callback</code>); on mobile devices, it invokes the custom <code>businesskit://auth/callback</code> URI protocol.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 4: Profile Connection &amp; Dashboard</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit decrypts your profile database connection string into memory and opens your active workspace dashboard.</p>
    </div>
  </div>
</div>

<h2>Signing Out &amp; Session Purge</h2>
<p>To safely sign out of your account on a shared computer or mobile device:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Open Account Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click your organization name or avatar in the lower-left corner of the sidebar navigation.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Confirm Sign Out</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Sign Out</strong>. BusinessKit immediately wipes all RAM cache (<code>ready_profiles</code>, <code>auth_session</code>, active <code>user_db</code> handles) and purges all cached <code>userdb_*.dat</code> credential files from disk.</p>
    </div>
  </div>
</div>

<h2>Post-Authentication Checklist</h2>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Browser callback successfully returns control to the native BusinessKit window</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Active organization title and profile avatar display in the sidebar</p></div></li>
  <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p>Central DB verifies profile access permissions for your user account</p></div></li>
  <li data-type="taskItem" data-checked="false"><label><input type="checkbox" /></label><div><p>First-time users: Complete profile naming and Turso database provisioning</p></div></li>
</ul>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">Why does signing in open an external browser?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Opening your system browser ensures maximum security by leveraging existing password managers, passkeys, and hardware security tokens without exposing credentials to embedded webviews.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens to my data when I sign out?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Signing out clears only local session state and decrypt keys from RAM and local disk cache. All cloud databases, inventory records, and financial books remain untouched.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I sign into multiple organizations?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. If your email belongs to multiple organizations or invited teams, you can switch organizations directly from the profile switcher menu without signing out.</p>
    </div>
  </div>
</div>
```

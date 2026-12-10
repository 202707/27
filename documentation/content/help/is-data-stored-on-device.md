---
title: "Data Privacy FAQ"
subtitle: "Cloud Database Storage Versus Local Device Caching"
seo_title: "Help: Understanding Offline Device Storage and Cloud Privacy"
slug: is-data-stored-on-device
description: "Learn where BusinessKit stores your business records, how cloud profile databases work, and what encrypted temporary files remain on your local device."
app: help
collection: "FAQ & Glossary"
type: concept
order: 4
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/auth.rs
  - src-tauri/src/commands/organization.rs
related:
  - settings-account/how-data-is-stored
  - settings-account/what-happens-when-you-sign-out
  - help/glossary-profile-organization-central-db-database
  - help/fix-sign-in-problems
faq:
  - q: "Can I access my invoices and stock without an internet connection?"
  - a: "No. BusinessKit uses a Bring Your Own Database cloud architecture. Queries execute against your dedicated cloud database over HTTPS, which requires an active internet connection."
  - q: "What files does BusinessKit store on my local computer?"
  - a: "BusinessKit stores only encrypted session tokens and database connection parameters in sandboxed application files to enable instant profile switching."
  - q: "If my laptop is lost or stolen, is my business database compromised?"
  - a: "Local connection tokens are encrypted with AES-256-GCM. Furthermore, signing out from another device or rotating credentials in the central database invalidates the connection token immediately."
---

**Your business records are not stored on your local device.** All invoices, inventory batches, financial ledgers, customer balances, and CRM contacts live in dedicated cloud databases. Your local device only stores the compiled application interface and temporary encrypted tokens needed to establish secure connections.

## Where Your Data Actually Lives

BusinessKit operates on a hybrid cloud architecture designed to prevent data loss when replacing or switching devices:

| Data Type | Where It Lives | Persistence on Device |
| --- | --- | --- |
| **Operational Records** | Dedicated Cloud Profile Database | Never written to disk; fetched on demand |
| **User Identity & Orgs** | Central Cloud Database | Never written to disk; verified during login |
| **Session & Profile Tokens** | Sandboxed Local Files (`.dat`) | Encrypted with AES-256-GCM; deleted on sign-out |
| **UI Assets & App Code** | Local Application Binary | Installed application assets |

```
Your Device (Laptop / Phone)               Cloud Infrastructure
+───────────────────────────+             +────────────────────────────+
| BusinessKit App Interface |  HTTPS TLS  |   Central Database         |
| Temporary Encrypted Token | ──────────> |   - User Identity & Plans  |
+───────────────────────────+             +────────────────────────────+
              │                                         │
              │                HTTPS TLS                │
              └────────────────────────────────────────>│
                                          +────────────────────────────+
                                          | Dedicated Profile DB       |
                                          | - Invoices & POS Shifts    |
                                          | - Inventory & Ledgers      |
                                          | - Customers & Tax Returns  |
                                          +────────────────────────────+
```

## What Gets Cached Locally

To ensure responsive profile switching without prompting for passwords repeatedly:

- BusinessKit keeps active database connection handles in memory (RAM).
- It writes an encrypted credential file (`userdb_{profile_id}.dat`) to the operating system's sandboxed data folder.
- When you switch profiles, the app reads the cached token to open the database pipeline in milliseconds.

## What Happens When You Sign Out or Switch Devices

Because data does not reside locally:

- **Switching Devices**: You can sign into BusinessKit on a new computer or mobile phone and immediately see all historical invoices, stock counts, and transactions.
- **Signing Out**: Clicking **Sign Out** immediately deletes all local `.dat` credential files and purges RAM state. See [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out).
- **Device Failure**: If your device breaks or is misplaced, your business records remain intact and protected in the cloud database.

## Related Documentation

- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding the two-database architecture.
- [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out): Details on memory wiping and local token destruction.
- [Glossary: Profile, Organization, Central DB, Your Database](/docs/help/glossary-profile-organization-central-db-database): Guide to account terminology.
- [Fix Sign-In Problems](/docs/help/fix-sign-in-problems): Troubleshooting credential and session issues.

## Content / CMS HTML Export

```html
<p><strong>Your business records are not stored on your local device.</strong> All invoices, inventory batches, financial ledgers, customer balances, and CRM contacts live in dedicated cloud databases. Your local device only stores the compiled application interface and temporary encrypted tokens needed to establish secure connections.</p>

<h2>Where Your Data Actually Lives</h2>

<p>BusinessKit operates on a hybrid cloud architecture designed to prevent data loss when replacing or switching devices:</p>

<table>
  <thead>
    <tr>
      <th>Data Type</th>
      <th>Where It Lives</th>
      <th>Persistence on Device</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Operational Records</strong></td>
      <td>Dedicated Cloud Profile Database</td>
      <td>Never written to disk; fetched on demand</td>
    </tr>
    <tr>
      <td><strong>User Identity &amp; Orgs</strong></td>
      <td>Central Cloud Database</td>
      <td>Never written to disk; verified during login</td>
    </tr>
    <tr>
      <td><strong>Session &amp; Profile Tokens</strong></td>
      <td>Sandboxed Local Files (<code>.dat</code>)</td>
      <td>Encrypted with AES-256-GCM; deleted on sign-out</td>
    </tr>
    <tr>
      <td><strong>UI Assets &amp; App Code</strong></td>
      <td>Local Application Binary</td>
      <td>Installed application assets</td>
    </tr>
  </tbody>
</table>

<pre><code class="language-plaintext">Your Device (Laptop / Phone)               Cloud Infrastructure
+───────────────────────────+             +────────────────────────────+
| BusinessKit App Interface |  HTTPS TLS  |   Central Database         |
| Temporary Encrypted Token | ──────────&gt; |   - User Identity &amp; Plans  |
+───────────────────────────+             +────────────────────────────+
              │                                         │
              │                HTTPS TLS                │
              └────────────────────────────────────────&gt;│
                                          +────────────────────────────+
                                          | Dedicated Profile DB       |
                                          | - Invoices &amp; POS Shifts    |
                                          | - Inventory &amp; Ledgers      |
                                          | - Customers &amp; Tax Returns  |
                                          +────────────────────────────+</code></pre>

<h2>What Gets Cached Locally</h2>

<p>To ensure responsive profile switching without prompting for passwords repeatedly:</p>

<ul>
  <li>BusinessKit keeps active database connection handles in memory (RAM).</li>
  <li>It writes an encrypted credential file (<code>userdb_{profile_id}.dat</code>) to the operating system's sandboxed data folder.</li>
  <li>When you switch profiles, the app reads the cached token to open the database pipeline in milliseconds.</li>
</ul>

<h2>What Happens When You Sign Out or Switch Devices</h2>

<p>Because data does not reside locally:</p>

<ul>
  <li><strong>Switching Devices</strong>: You can sign into BusinessKit on a new computer or mobile phone and immediately see all historical invoices, stock counts, and transactions.</li>
  <li><strong>Signing Out</strong>: Clicking <strong>Sign Out</strong> immediately deletes all local <code>.dat</code> credential files and purges RAM state. See <a href="/docs/settings-account/what-happens-when-you-sign-out">What Happens When You Sign Out</a>.</li>
  <li><strong>Device Failure</strong>: If your device breaks or is misplaced, your business records remain intact and protected in the cloud database.</li>
</ul>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I access my invoices and stock without an internet connection?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. BusinessKit uses a Bring Your Own Database cloud architecture. Queries execute against your dedicated cloud database over HTTPS, which requires an active internet connection.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What files does BusinessKit store on my local computer?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit stores only encrypted session tokens and database connection parameters in sandboxed application files to enable instant profile switching.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">If my laptop is lost or stolen, is my business database compromised?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Local connection tokens are encrypted with AES-256-GCM. Furthermore, signing out from another device or rotating credentials in the central database invalidates the connection token immediately.</p>
    </div>
  </div>
</div>
```

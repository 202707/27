---
title: "Connect Mailboxes"
subtitle: "Add Gmail, Outlook, IMAP, and hosted mail"
seo_title: "Inbox: Connect Gmail, Outlook, IMAP, and Hosted Mailboxes"
slug: connect-mailboxes
description: "Connect Gmail OAuth, Outlook, Gmail App Password, Custom IMAP, Cloudflare Hosted, or Alias mailboxes in BusinessKit Inbox and configure policies and warmup."
app: inbox
collection: "Mailboxes"
type: how-to
order: 2
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/inbox/mailboxes/index.tsx
  - src/components/inbox/MailboxSetupWizard.tsx
  - src-tauri/src/commands/inbox/mailboxes.rs
related:
  - inbox/what-is-inbox
  - inbox/triage-folders-states
  - inbox/reply-zero-review-queue
  - inbox/address-allow-and-block
faq:
  - q: "Which mailbox connection types are supported?"
    a: "Inbox supports Gmail OAuth, Outlook, Gmail App Password (IMAP), Custom IMAP, Cloudflare Hosted mailboxes, and Alias forwarding mailboxes."
  - q: "What is the difference between a Human/General mailbox and an Agent mailbox?"
    a: "General mailboxes are for human accounts and keep agent sending gated behind drafts or approvals, whereas Agent mailboxes allow dedicated bot policies and warmup caps."
---

The **Mailboxes** tab at `/dashboard/inbox/mailboxes/` lets you connect external or hosted email accounts, verify DNS records, control how agents access each mailbox, and run warmup schedules inside [What Is Inbox](/docs/inbox/what-is-inbox).

## Add a New Mailbox

1. Open **Inbox** > **Mailboxes** and click the `+` button to launch the **Mailbox Setup Wizard**.
2. In Step 0, pick a provider kind: **Gmail OAuth**, **Outlook**, **Gmail App Password**, **Cloudflare Hosted**, **Custom IMAP**, or **Alias**.
3. In Step 1, link an existing connection (synced via Composio), connect a new account, enter IMAP credentials, or choose a Cloudflare domain address (`local@domain`).
4. In Step 2, confirm the display name, purpose (`general` or `agent`), and submit to create the mailbox and trigger an initial sync.

## Configure Policies, DNS, and Warmup

On any mailbox row, open its policy and warmup controls to set:

| Setting | Options | Effect |
| --- | --- | --- |
| **Purpose** | `general` or `agent` | Separates human mailboxes from agent-operated addresses |
| **Agent Access** | `None`, `Triage`, `Draft`, `Auto Send` | Controls whether agents can only read, triage, save drafts, or auto-send |
| **Inbound / Outbound Policy** | `Open` or `Allowlist` | Restricts who can message or receive automated sends via [Address Rules](/docs/inbox/address-allow-and-block) |
| **Daily Send Cap** | Integer (default `50`) | Caps outbound sends per day; warmup can ramp this schedule |

You can also run a **DNS Check** on hosted domains, pause or resume syncing, or purge raw message bodies when needed.

## Next

- [Triage and States](/docs/inbox/triage-folders-states): Work through synced threads.
- [Reply Zero Review](/docs/inbox/reply-zero-review-queue): Approve drafts staged on connected mailboxes.
- [Inbox Rules](/docs/inbox/inbox-rules-and-filters): Automate incoming thread routing.

## Content / CMS HTML Export

```html
<p>The <strong>Mailboxes</strong> tab at <code>/dashboard/inbox/mailboxes/</code> lets you connect external or hosted email accounts, verify DNS records, control how agents access each mailbox, and run warmup schedules inside <a href="/docs/inbox/what-is-inbox">What Is Inbox</a>.</p>

<h2>Connect a Mailbox</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Choose Provider Type</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Mailboxes</strong> and click <strong>+</strong>. Pick <strong>Gmail OAuth</strong>, <strong>Outlook</strong>, <strong>Gmail App Password</strong>, <strong>Cloudflare Hosted</strong>, <strong>Custom IMAP</strong>, or <strong>Alias</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Authorize or Enter Credentials</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select an existing synced connection, complete OAuth linking, enter IMAP host/app password, or configure a hosted Cloudflare domain address.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Confirm Purpose and Sync</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Confirm the mailbox settings and submit to begin syncing messages into your profile database, then work through mail in <a href="/docs/inbox/triage-folders-states">Triage and States</a> or review drafts in <a href="/docs/inbox/reply-zero-review-queue">Reply Zero Review</a>.</p>
    </div>
  </div>
</div>

<h2>Mailbox Policy Controls</h2>
<table>
  <thead>
    <tr>
      <th>Setting</th>
      <th>Options</th>
      <th>Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Purpose</strong></td>
      <td><code>general</code> / <code>agent</code></td>
      <td>Distinguishes human inboxes from dedicated agent mailboxes</td>
    </tr>
    <tr>
      <td><strong>Agent Access</strong></td>
      <td><code>None</code>, <code>Triage</code>, <code>Draft</code>, <code>Auto Send</code></td>
      <td>Sets the maximum action level an agent can take</td>
    </tr>
    <tr>
      <td><strong>Inbound / Outbound Policy</strong></td>
      <td><code>Open</code> / <code>Allowlist</code></td>
      <td>Enforces <a href="/docs/inbox/address-allow-and-block">Address Rules</a> on inbound or automated outbound mail</td>
    </tr>
    <tr>
      <td><strong>Daily Send Cap</strong></td>
      <td>Numeric limit (default <code>50</code>)</td>
      <td>Limits daily outbound volume and works with warmup schedules</td>
    </tr>
  </tbody>
</table>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Which mailbox connection types are supported?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Inbox supports Gmail OAuth, Outlook, Gmail App Password (IMAP), Custom IMAP, Cloudflare Hosted mailboxes, and Alias forwarding mailboxes.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between a Human/General mailbox and an Agent mailbox?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>General mailboxes are for human accounts and keep agent sending gated behind drafts or approvals, whereas Agent mailboxes allow dedicated bot policies and warmup caps.</p>
    </div>
  </div>
</div>
```

---
title: "What Is Inbox"
subtitle: "Multi-mailbox email hub with agent triage"
seo_title: "Inbox: Multi-Mailbox Email, Triage, and Reply Zero Queue"
slug: what-is-inbox
description: "BusinessKit Inbox unifies Gmail, Outlook, IMAP, Cloudflare hosted mailboxes, and aliases with Reply Zero drafts, screening gates, and CRM contact linking."
app: inbox
collection: "Get Started"
type: concept
order: 1
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/apps/index.tsx
  - src/routes/dashboard/inbox/index.tsx
  - src/components/inbox/InboxTabs.tsx
  - businesskit-agent/skills/inbox/SKILL.md
related:
  - inbox/connect-mailboxes
  - inbox/triage-folders-states
  - inbox/reply-zero-review-queue
  - inbox/unsubscriber-and-cold-blocker
faq:
  - q: "Do I need to install Inbox from the Apps page?"
    a: "Yes. Inbox is an installable app under AI & Customer Engagement on the Apps page and opens at /dashboard/inbox once provisioned for your profile."
  - q: "Can AI agents send emails automatically from my personal Gmail or Outlook?"
    a: "No. On general-purpose mailboxes, agents create drafts or queue send approvals in the Review queue. Only agent-purpose mailboxes configured with send_auto and allowlist outbound policy send automatically."
  - q: "Where are email attachments stored?"
    a: "Inbox attachments are stored privately in R2 rather than public CDN links. Inside the desktop app you can download files directly or mint temporary signed download links."
---

Inbox is BusinessKit's multi-mailbox email hub. It combines Gmail, Outlook, IMAP, Cloudflare-hosted addresses, and aliases into one workspace with folders, workflow states, CRM contact filtering, and an approval-gated Reply Zero queue. Install it from [Browse Apps](/docs/apps/browse-apps) or open `/dashboard/inbox`.

## Six Inbox Workspace Tabs

Navigation across the Inbox app is organized into six tabs at the top on desktop and in the bottom dock on mobile:

| Tab | Route | Purpose |
| --- | --- | --- |
| **Inbox** | `/dashboard/inbox/` | Main thread list, folders, states, contacts sidebar, compose, and thread reader |
| **Mailboxes** | `/dashboard/inbox/mailboxes/` | Connect accounts, run DNS checks, set agent access, and configure warmup |
| **Rules** | `/dashboard/inbox/rules/` | Manage hybrid, static, and AI inbox rules, dry-run tests, and execution history |
| **Unsubscriber** | `/dashboard/inbox/unsubscriber/` | Bulk newsletter unsubscribe, auto-archive, and Cold Email Blocker |
| **Address Rules** | `/dashboard/inbox/address-rules/` | Maintain inbound and outbound allow/block sender and domain patterns |
| **Review** | `/dashboard/inbox/review/` | Reply Zero queue for agent drafts, pending send approvals, held mail, digests, and analytics |

## Security Boundaries

Inbound messages are treated as untrusted data. Messages flagged with `suspicious` or `blocked` screening status are held in [Reply Zero Review](/docs/inbox/reply-zero-review-queue) out of normal agent actions, and attachments reside in a private R2 bucket (`businesskit-inbox`) with no public URLs.

> **Note:** Auto-filing attachments on background syncs skips Promotions, Social, Forums, Newsletter, Cold Email, and Spam threads, and blocks executables, archives (`.zip`, `.rar`, `.7z`), HTML, and SVG files.

## Next

- [Connect Mailboxes](/docs/inbox/connect-mailboxes): Add Gmail, Outlook, IMAP, or Cloudflare hosted addresses.
- [Triage and States](/docs/inbox/triage-folders-states): Filter threads, drag to organize, and link CRM contacts.
- [Reply Zero Review](/docs/inbox/reply-zero-review-queue): Approve drafts, release held mail, and view digests.
- [Unsubscriber and Blocker](/docs/inbox/unsubscriber-and-cold-blocker): Clean up newsletters and cold outreach.

## Content / CMS HTML Export

```html
<p>Inbox is BusinessKit's multi-mailbox email hub. It combines Gmail, Outlook, IMAP, Cloudflare-hosted addresses, and aliases into one workspace with folders, workflow states, CRM contact filtering, and an approval-gated Reply Zero queue. Install it from <a href="/docs/apps/browse-apps">Browse Apps</a> or open <code>/dashboard/inbox</code>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Reply Zero &amp; Screening Gate:</strong> On general mailboxes, AI agents stage drafts or queue send approvals in <a href="/docs/inbox/reply-zero-review-queue">Reply Zero Review</a> instead of sending directly. Messages marked <code>suspicious</code> or <code>blocked</code> are held until a human releases them.</p>
  </div>
</div>

<h2>Inbox Navigation Tabs</h2>
<table>
  <thead>
    <tr>
      <th>Tab</th>
      <th>Route</th>
      <th>Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Inbox</strong></td>
      <td><code>/dashboard/inbox/</code></td>
      <td>Thread list, folders, states, contacts sidebar, compose, and thread reader (<a href="/docs/inbox/triage-folders-states">Triage and States</a>)</td>
    </tr>
    <tr>
      <td><strong>Mailboxes</strong></td>
      <td><code>/dashboard/inbox/mailboxes/</code></td>
      <td>Account setup, DNS checks, access policies, and warmup schedules (<a href="/docs/inbox/connect-mailboxes">Connect Mailboxes</a>)</td>
    </tr>
    <tr>
      <td><strong>Rules</strong></td>
      <td><code>/dashboard/inbox/rules/</code></td>
      <td>Hybrid/static/AI triage rules, dry-run testing, and execution logs (<a href="/docs/inbox/inbox-rules-and-filters">Inbox Rules</a>)</td>
    </tr>
    <tr>
      <td><strong>Unsubscriber</strong></td>
      <td><code>/dashboard/inbox/unsubscriber/</code></td>
      <td>Subscription sender audit, one-click unsubscribe, and Cold Email Blocker (<a href="/docs/inbox/unsubscriber-and-cold-blocker">Unsubscriber and Blocker</a>)</td>
    </tr>
    <tr>
      <td><strong>Address Rules</strong></td>
      <td><code>/dashboard/inbox/address-rules/</code></td>
      <td>Inbound and outbound allow/block email and wildcard domain patterns</td>
    </tr>
    <tr>
      <td><strong>Review</strong></td>
      <td><code>/dashboard/inbox/review/</code></td>
      <td>Agent drafts, send approvals, held mail, digests, meeting briefs, and metrics</td>
    </tr>
  </tbody>
</table>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do I need to install Inbox from the Apps page?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Inbox is an installable app under AI &amp; Customer Engagement on the Apps page and opens at <code>/dashboard/inbox</code> once provisioned for your profile.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can AI agents send emails automatically from my personal Gmail or Outlook?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. On general-purpose mailboxes, agents create drafts or queue send approvals in the Review queue. Only agent-purpose mailboxes configured with <code>send_auto</code> and allowlist outbound policy send automatically.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where are email attachments stored?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Inbox attachments are stored privately in R2 rather than public CDN links. Inside the desktop app you can download files directly or mint temporary signed download links.</p>
    </div>
  </div>
</div>
```

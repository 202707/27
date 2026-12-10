---
title: "Reply Zero Review"
subtitle: "Approve AI drafts, held mail, and digests"
seo_title: "Inbox: Reply Zero Review Queue, Held Mail, and Digests"
slug: reply-zero-review-queue
description: "Review and approve agent email drafts, pending send tasks, held suspicious emails, aging reminders, meeting briefs, and analytics in BusinessKit Inbox."
app: inbox
collection: "Reply Zero"
type: how-to
order: 4
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/inbox/review/index.tsx
  - businesskit-agent/skills/inbox/SKILL.md
related:
  - inbox/what-is-inbox
  - inbox/connect-mailboxes
  - inbox/triage-folders-states
  - inbox/address-allow-and-block
faq:
  - q: "What happens when an email is in the Held queue?"
    a: "Messages flagged with suspicious or blocked screening status stay isolated from automated agent actions until you explicitly inspect and release or block them in Review."
  - q: "Can the Inbox assistant match my personal writing style?"
    a: "Yes. Under Review settings you can configure your assistant profile and refresh your voice style card so drafted replies reflect your tone."
---

The **Review** tab at `/dashboard/inbox/review/` is your Reply Zero control panel inside [What Is Inbox](/docs/inbox/what-is-inbox). It collects agent-staged drafts, pending outbound send approvals, held suspicious messages, daily digests, meeting briefs, and inbox analytics into one queue.

## Review Queue Sections

Use the left sidebar or section tabs inside **Review** to switch between views:

| Section | Contents | Available Actions |
| --- | --- | --- |
| **All** | Combined stream of items waiting for review | Search, filter, and jump to any queue item |
| **Drafts** | Agent-prepared reply drafts and aging reminders | Edit, send, or clear stale follow-up reminders |
| **Approvals** | Queued outbound email sends (`awaiting_approval`) | Click **Approve** to send or **Reject** to cancel |
| **Held** | Messages flagged `suspicious` or `blocked` by screening | Release held messages or add a sender block via [Address Rules](/docs/inbox/address-allow-and-block) |
| **Digest** | Daily triage summary across connected mailboxes | Trigger **Generate Digest** on demand |
| **Briefs** | Meeting briefs extracted from scheduling threads | Review prep notes before calls |
| **Analytics** | Response, volume, and triage counts | Track inbox activity across mailboxes |
| **Settings** | Assistant profile and voice style controls | Run **Triage Now**, **Extract Proposals**, and refresh your **Voice Style Card** |

## Approve Drafts and Manage Your Assistant

1. Open **Inbox** > **Review** (or click the Review badge from [Triage and States](/docs/inbox/triage-folders-states)).
2. Type a query in the top search bar to filter across subjects, senders, and snippets.
3. Under **Approvals**, review each proposed reply's recipient and body, then click **Approve** or **Reject**.
4. Under **Held**, inspect messages stopped by the screening gate before releasing them or adding a block rule.
5. Open **Settings** to save your **Assistant Profile**, trigger on-demand **Triage Now** or **Extract Proposals**, or refresh your **Voice Style Card** from recent sent messages.

> **Caution:** Held messages (`suspicious` or `blocked`) are blocked from automated drafting, labeling, or cross-domain writes until a human explicitly releases them.

## Next

- [Inbox Rules](/docs/inbox/inbox-rules-and-filters): Automate recurring triage decisions.
- [Address Rules](/docs/inbox/address-allow-and-block): Trust or block specific senders.
- [Connect Mailboxes](/docs/inbox/connect-mailboxes): Adjust per-mailbox agent access levels (`Triage`, `Draft`, `Auto Send`).

## Content / CMS HTML Export

```html
<p>The <strong>Review</strong> tab at <code>/dashboard/inbox/review/</code> is your Reply Zero control panel inside <a href="/docs/inbox/what-is-inbox">What Is Inbox</a>. It brings together agent-staged drafts, pending send approvals, held suspicious messages, daily digests, meeting briefs, and inbox analytics.</p>

<div data-type="info-card" class="tech-callout tech-callout--warning" role="note">
  <div class="tech-callout__content">
    <p><strong>Held Screening Gate:</strong> Messages flagged as <code>suspicious</code> or <code>blocked</code> cannot be replied to or modified by agents until a human explicitly releases them in the <strong>Held</strong> section or blocks them with <a href="/docs/inbox/address-allow-and-block">Address Rules</a>.</p>
  </div>
</div>

<h2>Review Sections</h2>
<table>
  <thead>
    <tr>
      <th>Section</th>
      <th>Contents</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Drafts</strong></td>
      <td>Agent reply drafts and aging follow-up reminders</td>
    </tr>
    <tr>
      <td><strong>Approvals</strong></td>
      <td>Queued outbound email sends awaiting <strong>Approve</strong> or <strong>Reject</strong></td>
    </tr>
    <tr>
      <td><strong>Held</strong></td>
      <td>Suspicious or blocked messages isolated from automation</td>
    </tr>
    <tr>
      <td><strong>Digest &amp; Briefs</strong></td>
      <td>Generated daily digests and meeting briefs</td>
    </tr>
    <tr>
      <td><strong>Analytics &amp; Settings</strong></td>
      <td>Inbox metrics, <strong>Triage Now</strong>, <strong>Extract Proposals</strong>, assistant profile, and voice style card</td>
    </tr>
  </tbody>
</table>

<h2>Process the Review Queue</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Filter or Search Items</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Pick a queue tab or search by sender, subject, or snippet to jump straight to waiting replies from <a href="/docs/inbox/triage-folders-states">Triage and States</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Approve Drafts or Release Held Mail</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Approve</strong> or <strong>Reject</strong> on outbound proposals, or inspect and release safe held messages.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Tune Assistant &amp; Access Policies</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update your <strong>Voice Style Card</strong> under Review settings, or change mailbox permissions (`None`, `Triage`, `Draft`, `Auto Send`) in <a href="/docs/inbox/connect-mailboxes">Connect Mailboxes</a> and <a href="/docs/inbox/inbox-rules-and-filters">Inbox Rules</a>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when an email is in the Held queue?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Messages flagged with <code>suspicious</code> or <code>blocked</code> screening status stay isolated from automated agent actions until you explicitly inspect and release or block them in Review.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can the Inbox assistant match my personal writing style?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Under Review settings you can configure your assistant profile and refresh your voice style card so drafted replies reflect your tone.</p>
    </div>
  </div>
</div>
```

---
title: "Unsubscriber and Blocker"
subtitle: "Unsubscribe from lists and block cold mail"
seo_title: "Inbox: Bulk Unsubscriber and Cold Email Blocker Setup"
slug: unsubscriber-and-cold-blocker
description: "Audit newsletter senders by read rate, unsubscribe in one click, save auto-archive rules, and configure the Cold Email Blocker in your BusinessKit Inbox."
app: inbox
collection: "Cleanup"
type: how-to
order: 7
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/inbox/unsubscriber/index.tsx
related:
  - inbox/what-is-inbox
  - inbox/triage-folders-states
  - inbox/inbox-rules-and-filters
  - inbox/address-allow-and-block
faq:
  - q: "Does the Cold Email Blocker send an automatic reply to cold senders?"
    a: "No. Cold Email Blocker routes or filters matching cold outreach using an inbox rule preset without sending auto-replies."
  - q: "What happens if a legitimate email is flagged by the Cold Email Blocker?"
    a: "You can inspect filtered threads in the Cold Email Blocker audit feed and click Not Cold to restore the thread back to your Inbox locally and on the remote provider."
---

The **Unsubscriber** tab at `/dashboard/inbox/unsubscriber/` inside [What Is Inbox](/docs/inbox/what-is-inbox) includes two cleanup consoles: **Subscriptions** for managing newsletters and promotions, and **Cold Email Blocker** for catching unsolicited outreach.

## Subscription Actions

| Action | Behavior | Storage Effect |
| --- | --- | --- |
| **Unsubscribe** | Runs HTTPS-validated unsubscribe and archives existing threads | Syncs archive status remotely on Gmail and Outlook |
| **Auto-Archive** | Archives future incoming mail from that sender automatically | Saves a preset inside [Inbox Rules](/docs/inbox/inbox-rules-and-filters) |
| **Keep** | Marks the sender as wanted so mail stays in your inbox | Excludes sender from low-read cleanup prompts |
| **Block** | Rejects future messages from that sender | Inserts a block row into [Address Rules](/docs/inbox/address-allow-and-block) |

## Clean Up Subscriptions

1. Open **Inbox** > **Unsubscriber** in **Subscriptions** view.
2. Review grouped newsletter and promotional senders with total email count, unread count, and read rate percentage.
3. Filter senders using the dropdown or tabs for **All**, **Low Read**, **Auto-Archive**, **Kept**, or **Blocked**.
4. Click **Unsubscribe**, **Auto-Archive**, **Keep**, or **Block** on any sender row.

## Configure Cold Email Blocker and Recover False Positives

1. Switch the top segmented toggle to the **Cold Email Blocker** view.
2. Configure and save your blocker preset (stored directly as an `inbox_rules` preset with zero automatic replies sent).
3. Review caught threads in the cold outreach audit feed.
4. If a real thread was filtered by mistake, click **Not Cold** to restore it back to **Inbox** in [Triage and States](/docs/inbox/triage-folders-states) locally and on your remote mail provider.

> **Note:** Cold Email Blocker filters incoming outreach quietly and does not send auto-replies back to cold senders.

## Next

- [Inbox Rules](/docs/inbox/inbox-rules-and-filters): Inspect or tune rule presets.
- [Address Rules](/docs/inbox/address-allow-and-block): View blocked sender addresses.
- [Triage and States](/docs/inbox/triage-folders-states): Continue working through restored threads.

## Content / CMS HTML Export

```html
<p>The <strong>Unsubscriber</strong> tab at <code>/dashboard/inbox/unsubscriber/</code> inside <a href="/docs/inbox/what-is-inbox">What Is Inbox</a> includes two cleanup consoles: <strong>Subscriptions</strong> for managing newsletters and promotions, and <strong>Cold Email Blocker</strong> for catching unsolicited outreach.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>No Auto-Replies:</strong> Cold Email Blocker filters cold outreach using an <code>inbox_rules</code> preset and does not send automatic replies back to cold senders.</p>
  </div>
</div>

<h2>Subscription Actions</h2>
<table>
  <thead>
    <tr>
      <th>Action</th>
      <th>Behavior</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Unsubscribe</strong></td>
      <td>Runs HTTPS-validated unsubscribe and archives messages (syncing with Gmail/Outlook)</td>
    </tr>
    <tr>
      <td><strong>Auto-Archive</strong></td>
      <td>Creates a preset in <a href="/docs/inbox/inbox-rules-and-filters">Inbox Rules</a> to skip the inbox automatically</td>
    </tr>
    <tr>
      <td><strong>Keep</strong></td>
      <td>Marks the sender as wanted so it stays in your inbox</td>
    </tr>
    <tr>
      <td><strong>Block</strong></td>
      <td>Adds the sender to <a href="/docs/inbox/address-allow-and-block">Address Rules</a> as blocked</td>
    </tr>
  </tbody>
</table>

<h2>Clean Up Subscriptions &amp; Recover False Positives</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Audit Low-Read Senders</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Filter by <strong>Low Read</strong> in <strong>Subscriptions</strong> and choose <strong>Unsubscribe</strong>, <strong>Auto-Archive</strong>, <strong>Keep</strong>, or <strong>Block</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Configure Cold Email Blocker</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch the top segmented toggle in <strong>Unsubscriber</strong> to <strong>Cold Email Blocker</strong> and save your filter preset.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click Not Cold to Restore</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the cold outreach audit feed, click <strong>Not Cold</strong> on any misclassified message to restore it to <code>INBOX</code> locally and remotely, then handle it in <a href="/docs/inbox/triage-folders-states">Triage and States</a>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does the Cold Email Blocker send an automatic reply to cold senders?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Cold Email Blocker routes or filters matching cold outreach using an inbox rule preset without sending auto-replies.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if a legitimate email is flagged by the Cold Email Blocker?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can inspect filtered threads in the Cold Email Blocker audit feed and click Not Cold to restore the thread back to your Inbox locally and on the remote provider.</p>
    </div>
  </div>
</div>
```

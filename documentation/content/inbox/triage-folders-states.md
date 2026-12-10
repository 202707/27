---
title: "Triage and States"
subtitle: "Organize threads with folders, states, and CRM"
seo_title: "Inbox: Triage Threads with Folders, States, and Contacts"
slug: triage-folders-states
description: "Organize email threads in BusinessKit Inbox using folders, workflow states, category tabs, drag-and-drop rules, and the right-hand CRM contacts sidebar."
app: inbox
collection: "Messages"
type: how-to
order: 3
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/inbox/index.tsx
  - src/components/inbox/ThreadList.tsx
related:
  - inbox/what-is-inbox
  - inbox/connect-mailboxes
  - inbox/reply-zero-review-queue
  - crm/add-contact
faq:
  - q: "What workflow states can I assign to an email thread?"
    a: "Threads support Unread, Needs Reply, Awaiting, Done, Snoozed, Held, and Scheduled views in the left sidebar."
  - q: "Can I add an email sender directly to my CRM?"
    a: "Yes. In the right Contacts sidebar, click the link button on any participant to open their existing CRM record or create a new CRM contact and open it."
---

The main **Inbox** view at `/dashboard/inbox/` combines a folder and state sidebar on the left, category tabs and a single-line thread list in the center, and a CRM-linked contacts sidebar on the right. Connect at least one account in [Connect Mailboxes](/docs/inbox/connect-mailboxes) before syncing threads.

## Folders, States, and Categories

- **Folders**: Switch between **Inbox**, **Sent**, **Drafts**, **Spam / Junk**, **Trash**, and **All Mail**.
- **States**: Filter threads by **All States**, **Unread**, **Needs Reply**, **Awaiting**, **Done**, **Snoozed**, **Held**, or **Scheduled**.
- **Category Tabs**: When viewing **Inbox** or **All Mail** with **All States**, filter across **Primary**, **Promotions**, **Social**, **Updates**, **Forums**, and **All**.

## Drag-and-Drop and Sender Rules

1. Drag any thread row onto a category tab (**Primary**, **Promotions**, **Social**, **Updates**, **Forums**) or onto a sidebar folder (**Inbox**, **Spam / Junk**, **Trash**) or state (**Unread**, **Needs Reply**, **Awaiting**, **Done**, **Snoozed**).
2. When you move a thread to a category or folder, BusinessKit offers a quick prompt to save a sender rule in [Inbox Rules](/docs/inbox/inbox-rules-and-filters) so future messages from that sender route there automatically.

## Filter by Contact and Link to CRM

1. Use the right **Contacts** sidebar to see email participants merged with your `crm_contacts` records.
2. Click any contact row to filter the thread list to that person's emails; click **Show all** to clear the filter.
3. Click the external link icon on a contact row to open that person in CRM (or create a new CRM contact if one does not exist yet; see [Add a Contact](/docs/crm/add-contact)).

## Next

- [Reply Zero Review](/docs/inbox/reply-zero-review-queue): Approve AI-drafted replies and digests.
- [Inbox Rules](/docs/inbox/inbox-rules-and-filters): Build persistent sorting rules.
- [What Is Inbox](/docs/inbox/what-is-inbox): Explore all six Inbox tabs.

## Content / CMS HTML Export

```html
<p>The main <strong>Inbox</strong> view at <code>/dashboard/inbox/</code> combines a folder and state sidebar on the left, category tabs and a single-line thread list in the center, and a CRM-linked contacts sidebar on the right. Add accounts first in <a href="/docs/inbox/connect-mailboxes">Connect Mailboxes</a>.</p>

<h2>Folders, States, and Category Tabs</h2>
<table>
  <thead>
    <tr>
      <th>Control</th>
      <th>Available Options</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Folders</strong></td>
      <td>Inbox, Sent, Drafts, Spam / Junk, Trash, All Mail</td>
    </tr>
    <tr>
      <td><strong>States</strong></td>
      <td>All States, Unread, Needs Reply, Awaiting, Done, Snoozed, Held, Scheduled</td>
    </tr>
    <tr>
      <td><strong>Categories</strong></td>
      <td>Primary, Promotions, Social, Updates, Forums, All</td>
    </tr>
  </tbody>
</table>

<h2>Triage and CRM Linking</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Filter by Mailbox or Search</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Pick a connected mailbox in the topbar dropdown or search across subjects, senders, and snippets.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Drag Threads to Categorize</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Drag a thread onto any category tab, folder, or state button, and optionally save a sender rule into <a href="/docs/inbox/inbox-rules-and-filters">Inbox Rules</a> from the confirmation prompt.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Filter or Open in CRM</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click a person in the right <strong>Contacts</strong> sidebar to isolate their threads, or click the CRM link button to open or create their record (see <a href="/docs/crm/add-contact">Add a Contact</a>). Approve AI drafts in <a href="/docs/inbox/reply-zero-review-queue">Reply Zero Review</a>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What workflow states can I assign to an email thread?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Threads support Unread, Needs Reply, Awaiting, Done, Snoozed, Held, and Scheduled views in the left sidebar.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I add an email sender directly to my CRM?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. In the right Contacts sidebar, click the link button on any participant to open their existing CRM record or create a new CRM contact and open it.</p>
    </div>
  </div>
</div>
```

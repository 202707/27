---
title: "Address Rules"
subtitle: "Allow or block senders by pattern"
seo_title: "Inbox: Allow and Block Email Addresses and Domains"
slug: address-allow-and-block
description: "Configure inbound and outbound allow or block rules in BusinessKit Inbox Address Rules using exact email addresses or wildcard domain filters by scope."
app: inbox
collection: "Rules"
type: how-to
order: 6
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/inbox/address-rules/index.tsx
related:
  - inbox/what-is-inbox
  - inbox/connect-mailboxes
  - inbox/inbox-rules-and-filters
  - inbox/unsubscriber-and-cold-blocker
faq:
  - q: "Can I use wildcards in Address Rules?"
    a: "Yes. You can enter exact email addresses such as vip@client.com or wildcard patterns such as *@spam.com and noreply@*."
  - q: "Why would I add an Outbound Allow rule?"
    a: "When an agent-purpose mailbox uses an Allowlist outbound policy, outbound allow rules define which recipients the agent is permitted to email."
---

**Address Rules** at `/dashboard/inbox/address-rules/` manage exact email and wildcard patterns that explicitly allow or block inbound messages or outbound agent sends in [What Is Inbox](/docs/inbox/what-is-inbox). They work alongside mailbox policies set in [Connect Mailboxes](/docs/inbox/connect-mailboxes) and condition-based sorting in [Inbox Rules](/docs/inbox/inbox-rules-and-filters).

## Pattern Syntax and Examples

| Pattern | Direction | Example Use |
| --- | --- | --- |
| `*@spam.com` | **Inbound** (`Block`) | Block every sender from a noisy or unwanted domain |
| `noreply@*` | **Inbound** (`Block`) | Block automated no-reply addresses across domains |
| `vip@client.com` | **Inbound** (`Allow`) or **Outbound** (`Allow`) | Guarantee delivery or permit automated agent replies to a trusted contact |

## Add an Address Rule

1. Open **Inbox** > **Address Rules**.
2. Click **+ Add Rule** in the topbar to open the rule slideover.
3. Choose the **Mailbox** scope (either a specific mailbox or global across all mailboxes).
4. Pick **Direction** (**Inbound** or **Outbound**) and **Action** (**Allow** or **Block**).
5. Enter an exact address or wildcard pattern (`*@spam.com`, `noreply@*`, or `vip@client.com`) and save.

## Filter and Remove Rules

1. Use the top segmented toggle to switch between **All**, **Inbound**, and **Outbound** rules, or use the **All** / **Allow** / **Block** action tabs.
2. Narrow the list further by mailbox dropdown, reason (`manual`, `policy`, `bounce`, `complaint`), or search text.
3. Click the delete icon on any row to remove a rule immediately.

> **Note:** Blocking a sender from [Unsubscriber and Blocker](/docs/inbox/unsubscriber-and-cold-blocker) or [Reply Zero Review](/docs/inbox/reply-zero-review-queue) automatically inserts a corresponding row here.

## Next

- [Connect Mailboxes](/docs/inbox/connect-mailboxes): Enforce `Allowlist` policies per mailbox.
- [Unsubscriber and Blocker](/docs/inbox/unsubscriber-and-cold-blocker): Filter newsletters and cold outreach.
- [Inbox Rules](/docs/inbox/inbox-rules-and-filters): Combine conditions with hybrid sorting.

## Content / CMS HTML Export

```html
<p><strong>Address Rules</strong> at <code>/dashboard/inbox/address-rules/</code> manage exact email and wildcard patterns that explicitly allow or block inbound messages or outbound agent sends in <a href="/docs/inbox/what-is-inbox">What Is Inbox</a>. They pair with mailbox policies in <a href="/docs/inbox/connect-mailboxes">Connect Mailboxes</a> and sorting rules in <a href="/docs/inbox/inbox-rules-and-filters">Inbox Rules</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Synced Block Actions:</strong> Blocking a sender from <a href="/docs/inbox/unsubscriber-and-cold-blocker">Unsubscriber and Blocker</a> or <a href="/docs/inbox/reply-zero-review-queue">Reply Zero Review</a> automatically creates a corresponding block rule here.</p>
  </div>
</div>

<h2>Address Pattern Examples</h2>
<table>
  <thead>
    <tr>
      <th>Pattern</th>
      <th>Matches</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>*@spam.com</code></td>
      <td>Any sender at the <code>spam.com</code> domain</td>
    </tr>
    <tr>
      <td><code>noreply@*</code></td>
      <td>Any <code>noreply@</code> address across domains</td>
    </tr>
    <tr>
      <td><code>vip@client.com</code></td>
      <td>Exact email address match</td>
    </tr>
  </tbody>
</table>

<h2>Add and Manage Rules</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Address Rules</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Inbox</strong> &gt; <strong>Address Rules</strong> and click <strong>+ Add Rule</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Set Direction, Action, and Pattern</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Inbound</strong> or <strong>Outbound</strong>, choose <strong>Allow</strong> or <strong>Block</strong>, pick a mailbox scope, and enter the email or wildcard pattern.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Filter by Reason or Delete</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Filter rules by direction, action tab, mailbox, or reason (<code>manual</code>, <code>policy</code>, <code>bounce</code>, <code>complaint</code>), and delete rules you no longer need.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use wildcards in Address Rules?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can enter exact email addresses such as <code>vip@client.com</code> or wildcard patterns such as <code>*@spam.com</code> and <code>noreply@*</code>.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why would I add an Outbound Allow rule?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>When an agent-purpose mailbox uses an Allowlist outbound policy, outbound allow rules define which recipients the agent is permitted to email.</p>
    </div>
  </div>
</div>
```

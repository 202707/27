---
title: "Inbox Rules"
subtitle: "Automate email sorting with hybrid rules"
seo_title: "Inbox: Create Hybrid, Static, and AI Email Filtering Rules"
slug: inbox-rules-and-filters
description: "Create static, AI, or hybrid inbox rules in BusinessKit to categorize threads, add labels, archive mail, run dry-run tests, and review execution history."
app: inbox
collection: "Rules"
type: how-to
order: 5
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/inbox/rules/index.tsx
related:
  - inbox/what-is-inbox
  - inbox/triage-folders-states
  - inbox/address-allow-and-block
  - inbox/unsubscriber-and-cold-blocker
faq:
  - q: "Can I test an inbox rule before enabling it on live mail?"
    a: "Yes. The Rules page supports dry-run testing on individual rules or across all rules so you can inspect matches before applying changes."
  - q: "What match modes do Inbox Rules support?"
    a: "Rules support Static matching (from, to, subject, domain), AI classification, or Hybrid mode combining deterministic conditions with learned sender patterns."
---

The **Rules** tab at `/dashboard/inbox/rules/` lets you automate thread categorization, labeling, state updates, and archiving across all mailboxes or a single mailbox in [What Is Inbox](/docs/inbox/what-is-inbox). You can create rules from scratch here or save sender rules directly while sorting mail in [Triage and States](/docs/inbox/triage-folders-states).

## Three Match Modes

| Match Mode | How It Evaluates Mail | Best For |
| --- | --- | --- |
| **Hybrid** | Combines static conditions with learned `include_senders`, `exclude_senders`, `include_domains`, and `exclude_domains` | Ongoing sorting that adapts as you correct sender moves |
| **Static** | Deterministic checks on `from_contains`, `to_contains`, `subject_contains`, and `domain` | Exact receipts, vendor bills, and predictable alerts |
| **AI** | Uses AI prompt evaluation on incoming messages | Nuanced routing such as support vs. sales enquiries |

## Create a Rule

1. Open **Inbox** > **Rules** and click **+ New Rule**.
2. Pick the **Mailbox** scope (**All Mailboxes** or a single connected account from [Connect Mailboxes](/docs/inbox/connect-mailboxes)).
3. Select **Hybrid**, **Static**, or **AI** match mode and fill in matching fields (`from_contains`, `to_contains`, `subject_contains`, `domain`) or instructions.
4. Choose rule actions (category, labels, state, or archive) and toggle **Apply to threads** or **Continue matching** subsequent rules.
5. Click **Save** to add the rule to your rules list.

## Test Dry Runs, Run Now, and Fix Execution History

1. Filter rules in the left sidebar by **All**, **Enabled**, or **Disabled**, or search by name.
2. Run a **Dry Run** on a single rule (or across all rules) to inspect which threads match without modifying anything.
3. Click **Run Now** to execute an enabled rule immediately and view its last-run summary count.
4. Switch the view toggle to **History** to inspect individual rule execution logs and apply fixes if any message was misclassified.

## Next

- [Address Rules](/docs/inbox/address-allow-and-block): Control inbound and outbound sender permissions.
- [Unsubscriber and Blocker](/docs/inbox/unsubscriber-and-cold-blocker): Manage newsletter auto-archive and cold outreach presets.
- [Reply Zero Review](/docs/inbox/reply-zero-review-queue): Review AI drafts triggered by incoming mail.

## Content / CMS HTML Export

```html
<p>The <strong>Rules</strong> tab at <code>/dashboard/inbox/rules/</code> lets you automate thread categorization, labeling, state updates, and archiving across all mailboxes or a single mailbox in <a href="/docs/inbox/what-is-inbox">What Is Inbox</a>. You can also save sender rules while organizing threads in <a href="/docs/inbox/triage-folders-states">Triage and States</a>.</p>

<h2>Rule Match Modes</h2>
<table>
  <thead>
    <tr>
      <th>Match Mode</th>
      <th>How It Evaluates Messages</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Hybrid</strong></td>
      <td>Combines static text conditions with learned include/exclude sender and domain lists</td>
    </tr>
    <tr>
      <td><strong>Static</strong></td>
      <td>Matches <code>from_contains</code>, <code>to_contains</code>, <code>subject_contains</code>, and <code>domain</code></td>
    </tr>
    <tr>
      <td><strong>AI</strong></td>
      <td>Evaluates messages using AI rule matching</td>
    </tr>
  </tbody>
</table>

<h2>Create and Test a Rule</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Click + New Rule</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose mailbox scope (from <a href="/docs/inbox/connect-mailboxes">Connect Mailboxes</a>), pick <strong>Hybrid</strong>, <strong>Static</strong>, or <strong>AI</strong> match mode, and enter matching patterns and actions.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Dry Run or Run Now</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Use dry-run testing to verify which threads match before running live, or click <strong>Run Now</strong> to apply immediately.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Audit Execution History</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch to the <strong>History</strong> view to inspect rule executions and correct any edge cases. For simple allow/block sender lists or newsletter presets, see <a href="/docs/inbox/address-allow-and-block">Address Rules</a> and <a href="/docs/inbox/unsubscriber-and-cold-blocker">Unsubscriber and Blocker</a>.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I test an inbox rule before enabling it on live mail?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. The Rules page supports dry-run testing on individual rules or across all rules so you can inspect matches before applying changes.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What match modes do Inbox Rules support?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Rules support Static matching (from, to, subject, domain), AI classification, or Hybrid mode combining deterministic conditions with learned sender patterns.</p>
    </div>
  </div>
</div>
```

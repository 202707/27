---
title: "Match Transactions"
subtitle: "Reconcile Bank Feeds with General Ledger Entries"
order: 5
app: "accounts"
category: "Banking"
slug: "match-bank-transactions"
seo_title: "Accounts: Matching and Reconciling Bank Transactions"
description: "Reconcile imported bank statement lines with invoices, payments, and expenses in BusinessKit to eliminate discrepancies between bank and ledger balances."
keywords:
  - "match bank transactions"
  - "bank reconciliation workflow"
  - "reconcile bank statement"
  - "unmatched bank feeds"
faq:
  - q: "What does matching a bank transaction accomplish?"
    a: "Matching links an imported statement line in fin_bank_transactions to an existing general ledger entry in fin_journal_entries, marking both records reconciled."
  - q: "Can you create a new expense directly from an unmatched bank statement row?"
    a: "Yes, you can click Create Expense on an unmatched row to log the receipt, assign an account category, and reconcile the line in one step."
  - q: "What happens if a bank transaction was matched to the wrong journal entry?"
    a: "Clicking Unmatch breaks the reconciliation link, restoring both the bank transaction and the journal entry to open unmatched status."
status: publish
collection: "Banking"
updated: 2026-11-21
---

Bank reconciliation verifies that every dollar moving through your commercial bank account matches an authorized transaction in your accounting books. In BusinessKit, the reconciliation interface **presents imported statement lines alongside potential ledger matches, enabling one-click reconciliation and instant expense creation**, preventing unrecorded fees from distorting statements.

Statement lines are populated through [bank accounts and statement import](/docs/accounts/bank-accounts-statement-import).

## The Reconciliation Interface

When you open **Accounts** > **Banking** and select **Reconcile**, BusinessKit splits the view into a side-by-side reconciliation workspace:

```text
[Bank Statement Lines (Unmatched)]          [Suggested Ledger Entries]
├── Oct 14: Deposit $1,180.00 (Apex Ltd)  ──>  ├── Invoice #INV-1042 ($1,180.00) [Match]
├── Oct 15: Withdrawal $45.00 (Bank Fee)  ──>  ├── [Create Bank Fee Expense]
└── Oct 18: Withdrawal $850.00 (Landlord) ──>  ├── Journal #JE-301 ($850.00 Rent) [Match]
```

| Component | Statement Side | Book Side | Reconciliation Action |
| :--- | :--- | :--- | :--- |
| **Exact Match** | Date, amount, and payer align | Unreconciled receipt or invoice | Click **Match** to link records |
| **Missing Entry** | Unrecorded bank charge or interest | No corresponding ledger row | Click **Create Expense** or **Create Transfer** |
| **Partial Match** | Lump sum deposit covering multiple bills | Multiple customer invoices | Select multiple invoices to balance total |

Automated sales postings are described under [how invoices post to the ledger](/docs/accounts/how-invoices-post-ledger).

## Matching a Transaction Step-by-Step

1. In the **Reconcile** view, locate an unmatched bank row on the left.
2. BusinessKit scans open journal entries and highlights suggested matches with matching dollar values and dates.
3. Review the candidate transaction details.
4. If the match is correct, click **Match**.
5. BusinessKit sets `is_reconciled = 1` on the statement row and records the linked `journal_entry_id`.
6. Both items clear from the active reconciliation queue.

## Handling Unrecorded Bank Fees and Interest

When your bank deducts monthly maintenance fees or credits interest that has no prior ledger entry:
1. Locate the unmatched withdrawal or deposit line.
2. Click **Create Transaction** directly on the bank line card.
3. Select the account head from [record expenses](/docs/accounts/record-expenses) (such as `5250: Bank Service Charges`).
4. Enter an explanatory note.
5. Click **Post & Match**.

BusinessKit atomically creates the balanced journal entry and reconciles the statement row in a single transaction.

To complete a structured month-end closing across bank and online payment platforms, follow [close the month: reconcile bank and gateway payments](/docs/accounts/close-month-reconcile-bank-gateway-payments).

## Content / CMS HTML Export

```html
<p>Bank reconciliation verifies that every dollar moving through your commercial bank account matches an authorized transaction in your accounting books. In BusinessKit, the reconciliation interface <strong>presents imported statement lines alongside potential ledger matches, enabling one-click reconciliation and instant expense creation</strong>, preventing unrecorded fees from distorting statements.</p>

<p>Statement lines are populated through <a href="/docs/accounts/bank-accounts-statement-import">bank accounts and statement import</a>.</p>

<h2>The Reconciliation Interface</h2>

<p>When you open <strong>Accounts</strong> &gt; <strong>Banking</strong> and select <strong>Reconcile</strong>, BusinessKit splits the view into a side-by-side reconciliation workspace:</p>

<pre><code class="language-plaintext">[Bank Statement Lines (Unmatched)]          [Suggested Ledger Entries]
├── Oct 14: Deposit $1,180.00 (Apex Ltd)  ──&gt;  ├── Invoice #INV-1042 ($1,180.00) [Match]
├── Oct 15: Withdrawal $45.00 (Bank Fee)  ──&gt;  ├── [Create Bank Fee Expense]
└── Oct 18: Withdrawal $850.00 (Landlord) ──&gt;  ├── Journal #JE-301 ($850.00 Rent) [Match]</code></pre>

<table>
  <thead>
    <tr>
      <th>Component</th>
      <th>Statement Side</th>
      <th>Book Side</th>
      <th>Reconciliation Action</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Exact Match</strong></td>
      <td>Date, amount, and payer align</td>
      <td>Unreconciled receipt or invoice</td>
      <td>Click <strong>Match</strong> to link records</td>
    </tr>
    <tr>
      <td><strong>Missing Entry</strong></td>
      <td>Unrecorded bank charge or interest</td>
      <td>No corresponding ledger row</td>
      <td>Click <strong>Create Expense</strong> or <strong>Create Transfer</strong></td>
    </tr>
    <tr>
      <td><strong>Partial Match</strong></td>
      <td>Lump sum deposit covering multiple bills</td>
      <td>Multiple customer invoices</td>
      <td>Select multiple invoices to balance total</td>
    </tr>
  </tbody>
</table>

<p>Automated sales postings are described under <a href="/docs/accounts/how-invoices-post-ledger">how invoices post to the ledger</a>.</p>

<h2>Matching a Transaction Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the Reconcile view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Reconcile</strong> view, locate an unmatched bank row on the left.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. BusinessKit scans open journal entries</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit scans open journal entries and highlights suggested matches with matching dollar values and dates.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review the candidate transaction details</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the candidate transaction details.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. If the match is correct</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the match is correct, click <strong>Match</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. BusinessKit sets is_reconciled = 1</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit sets <code>is_reconciled = 1</code> on the statement row and records the linked <code>journal_entry_id</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Both items clear from the active</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Both items clear from the active reconciliation queue.</p>
    </div>
  </div>
</div>

<h2>Handling Unrecorded Bank Fees and Interest</h2>

<p>When your bank deducts monthly maintenance fees or credits interest that has no prior ledger entry:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Locate the unmatched withdrawal or deposit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the unmatched withdrawal or deposit line.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Create Transaction directly</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Create Transaction</strong> directly on the bank line card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the account head from record</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the account head from <a href="/docs/accounts/record-expenses">record expenses</a> (such as <code>5250: Bank Service Charges</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter an explanatory note</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter an explanatory note.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Post &amp; Match</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Post &amp; Match</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit atomically creates the balanced journal entry and reconciles the statement row in a single transaction.</p>

<p>To complete a structured month-end closing across bank and online payment platforms, follow <a href="/docs/accounts/close-month-reconcile-bank-gateway-payments">close the month: reconcile bank and gateway payments</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What does matching a bank transaction accomplish?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Matching links an imported statement line in fin_bank_transactions to an existing general ledger entry in fin_journal_entries, marking both records reconciled.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you create a new expense directly from an unmatched bank statement row?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can click Create Expense on an unmatched row to log the receipt, assign an account category, and reconcile the line in one step.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if a bank transaction was matched to the wrong journal entry?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Clicking Unmatch breaks the reconciliation link, restoring both the bank transaction and the journal entry to open unmatched status.</p>
    </div>
  </div>
</div>
```

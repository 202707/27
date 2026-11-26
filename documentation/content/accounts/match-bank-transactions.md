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

```html
<p class="lead">Reconcile imported bank statement rows against system customer payments, vendor bill settlements, and operational expense vouchers.</p>
<h2>Matching Rules Engine</h2>
<ul>
  <li><strong>Exact Match:</strong> Matches identical date and transaction amounts to unpaid invoices.</li>
  <li><strong>Fuzzy Match:</strong> Flags transactions matching invoice reference numbers or customer names.</li>
  <li><strong>One-Click Categorization:</strong> Convert recurring bank charges (e.g. Bank Fees) directly into expense vouchers.</li>
</ul>
```

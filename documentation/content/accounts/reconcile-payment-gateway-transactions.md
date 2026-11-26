---
title: "Gateway Reconciliation"
subtitle: "Reconcile Online Gateway Settlements and Processing Fees"
order: 7
app: "accounts"
category: "Banking"
slug: "reconcile-payment-gateway-transactions"
seo_title: "Accounts: Reconciling Payment Gateway Payouts and Fees"
description: "Reconcile online gateway settlements, merchant processing fees, net payouts, and bank batch deposits from Razorpay, Stripe, and UPI using BusinessKit."
keywords:
  - "reconcile payment gateway"
  - "merchant fee accounting"
  - "stripe settlement reconciliation"
  - "razorpay payout matching"
faq:
  - q: "Why do gateway payout deposits differ from total invoice sales?"
    a: "Payment processors deduct merchant discount rates (MDR), processing fees, and chargeback reserves before depositing net funds into your bank account."
  - q: "How are payment processor fees accounted for in BusinessKit?"
    a: "BusinessKit splits the gross payout into the net cash deposit debited to your bank account and an automated merchant processing fee debited to expenses."
  - q: "Can you import payout settlement reports directly from payment processors?"
    a: "Yes, you can import settlement CSV reports from Stripe, Razorpay, or PayPal to match individual customer payments against aggregated bank payout batches."
status: publish
collection: "Banking"
updated: 2026-11-21
---

Online checkouts through Stripe, Razorpay, PayPal, or UPI simplify customer payments but complicate accounting because processors deposit net funds after deducting processing fees. In BusinessKit, the gateway reconciliation tool **splits lump-sum bank payouts into gross customer revenue, processor fee expenses, and net cash deposits**, ensuring every cent reconciles.

Bank accounts receiving gateway deposits are registered under [bank accounts and statement import](/docs/accounts/bank-accounts-statement-import).

## The Gateway Settlement Problem

When customers pay online, the amount hitting your bank statement does not match individual invoice totals:

```text
Individual Customer Invoices:
  ├── Invoice #101: $100.00
  ├── Invoice #102: $200.00
  └── Invoice #103: $300.00
  Total Gross Sales: $600.00

Payment Processor Deductions:
  └── Merchant Processing Fee (2.9% + $0.30/txn): -$18.30

Actual Bank Statement Deposit:
  └── Net Payout Received: $581.70 (Discrepancy: -$18.30)
```

Attempting to match a $581.70 bank deposit against a $600.00 sales total produces an unreconciled variance. BusinessKit resolves this through automated split postings.

## Reconciling a Gateway Payout Batch

1. Open **Accounts** > **Banking** and select **Gateway Reconciliation**.
2. Select your payment provider (such as `Stripe` or `Razorpay`).
3. Import the processor's **Settlement Payout Report (CSV)** or select the pending payout ID.
4. BusinessKit matches the settlement batch against individual customer invoices paid via that gateway.
5. Review the gross sales total, calculated processor fees, and net settlement figure.
6. Select your company receiving bank account.
7. Click **Reconcile Payout**.

```text
[Gateway Settlement Reconciliation: Stripe Payout #po_9821]
  ├── Gross Invoice Total (5 Orders): $1,250.00
  ├── Merchant Processing Fee: -$36.25  ──> Debits 5260: Payment Processing Fees
  ├── Net Payout Transferred: $1,213.75 ──> Debits 1002: Bank Checking Account
  └── Status: Balanced and Reconciled
```

## Resulting Journal Entry

Upon confirmation, BusinessKit posts a balanced compound journal entry that clears customer balances, records the processing fee, and matches the bank deposit:

```text
Debit:  1002: Bank Checking Account          $1,213.75  (Actual cash deposited)
Debit:  5260: Payment Processing Fees           $36.25  (Recognized business expense)
Credit: 1100: Accounts Receivable / Clearing $1,250.00  (Full customer debt cleared)
```

The resulting bank debit links directly with the imported bank statement row in [match bank transactions](/docs/accounts/match-bank-transactions).

Processor fees reflect accurately on the income statement without manual entry in [record expenses](/docs/accounts/record-expenses).

To execute a complete monthly financial closing across all accounts, follow [close the month: reconcile bank and gateway payments](/docs/accounts/close-month-reconcile-bank-gateway-payments).

```html
<p class="lead">Reconcile lump-sum bank payouts from payment gateways such as Stripe, Razorpay, or Square against individual online storefront orders.</p>
<div class="info-card" data-variant="info">
  <div class="info-card-title">Fee Deductions Accounting</div>
  <p>Gateway settlement batches automatically separate gross customer payments, gateway processing commission fees, and the net payout deposited to your bank.</p>
</div>
```

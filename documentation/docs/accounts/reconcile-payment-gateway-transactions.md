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

## Content / CMS HTML Export

```html
<p>Online checkouts through Stripe, Razorpay, PayPal, or UPI simplify customer payments but complicate accounting because processors deposit net funds after deducting processing fees. In BusinessKit, the gateway reconciliation tool <strong>splits lump-sum bank payouts into gross customer revenue, processor fee expenses, and net cash deposits</strong>, ensuring every cent reconciles.</p>

<p>Bank accounts receiving gateway deposits are registered under <a href="/docs/accounts/bank-accounts-statement-import">bank accounts and statement import</a>.</p>

<h2>The Gateway Settlement Problem</h2>

<p>When customers pay online, the amount hitting your bank statement does not match individual invoice totals:</p>

<pre><code class="language-plaintext">Individual Customer Invoices:
  ├── Invoice #101: $100.00
  ├── Invoice #102: $200.00
  └── Invoice #103: $300.00
  Total Gross Sales: $600.00

Payment Processor Deductions:
  └── Merchant Processing Fee (2.9% + $0.30/txn): -$18.30

Actual Bank Statement Deposit:
  └── Net Payout Received: $581.70 (Discrepancy: -$18.30)</code></pre>

<p>Attempting to match a $581.70 bank deposit against a $600.00 sales total produces an unreconciled variance. BusinessKit resolves this through automated split postings.</p>

<h2>Reconciling a Gateway Payout Batch</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Accounts &gt; Banking and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Accounts</strong> &gt; <strong>Banking</strong> and select <strong>Gateway Reconciliation</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your payment provider</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your payment provider (such as <code>Stripe</code> or <code>Razorpay</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Import the processor's Settlement Payout Report</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Import the processor's <strong>Settlement Payout Report (CSV)</strong> or select the pending payout ID.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit matches the settlement batch against</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit matches the settlement batch against individual customer invoices paid via that gateway.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Review the gross sales total</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the gross sales total, calculated processor fees, and net settlement figure.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select your company receiving bank account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your company receiving bank account.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Reconcile Payout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Reconcile Payout</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Gateway Settlement Reconciliation: Stripe Payout #po_9821]
  ├── Gross Invoice Total (5 Orders): $1,250.00
  ├── Merchant Processing Fee: -$36.25  ──&gt; Debits 5260: Payment Processing Fees
  ├── Net Payout Transferred: $1,213.75 ──&gt; Debits 1002: Bank Checking Account
  └── Status: Balanced and Reconciled</code></pre>

<h2>Resulting Journal Entry</h2>

<p>Upon confirmation, BusinessKit posts a balanced compound journal entry that clears customer balances, records the processing fee, and matches the bank deposit:</p>

<pre><code class="language-plaintext">Debit:  1002: Bank Checking Account          $1,213.75  (Actual cash deposited)
Debit:  5260: Payment Processing Fees           $36.25  (Recognized business expense)
Credit: 1100: Accounts Receivable / Clearing $1,250.00  (Full customer debt cleared)</code></pre>

<p>The resulting bank debit links directly with the imported bank statement row in <a href="/docs/accounts/match-bank-transactions">match bank transactions</a>.</p>

<p>Processor fees reflect accurately on the income statement without manual entry in <a href="/docs/accounts/record-expenses">record expenses</a>.</p>

<p>To execute a complete monthly financial closing across all accounts, follow <a href="/docs/accounts/close-month-reconcile-bank-gateway-payments">close the month: reconcile bank and gateway payments</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why do gateway payout deposits differ from total invoice sales?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Payment processors deduct merchant discount rates (MDR), processing fees, and chargeback reserves before depositing net funds into your bank account.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are payment processor fees accounted for in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit splits the gross payout into the net cash deposit debited to your bank account and an automated merchant processing fee debited to expenses.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you import payout settlement reports directly from payment processors?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can import settlement CSV reports from Stripe, Razorpay, or PayPal to match individual customer payments against aggregated bank payout batches.</p>
    </div>
  </div>
</div>
```

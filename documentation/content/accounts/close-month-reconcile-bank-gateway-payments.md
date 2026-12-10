---
title: "Month-End Close"
subtitle: "Execute Month-End Financial Closing and Payment Reconciliation"
order: 10
app: "accounts"
category: "Recipes"
slug: "close-month-reconcile-bank-gateway-payments"
seo_title: "Accounts: Monthly Financial Closing and Bank Reconciliation"
description: "Follow this step-by-step month-end closing recipe to reconcile bank statements, match payment gateways, post expenses, and lock financial books in BusinessKit."
keywords:
  - "month end closing recipe"
  - "reconcile bank and gateways"
  - "financial period close"
  - "monthly accounting checklist"
faq:
  - q: "Why is a structured month-end closing checklist essential?"
    a: "Closing the month ensures all sales, processor fees, expenses, and bank disbursements match external statements before generating legal tax reports."
  - q: "What should you do if an imported bank statement shows an unexplained discrepancy?"
    a: "Inspect pending checks, unposted gateway transfers, or timing differences between processor payouts and bank clearance dates."
  - q: "Can financial records be edited after a monthly closing is locked?"
    a: "Once locked, retrospective modifications require administrator privileges or offsetting adjusting entries in subsequent open periods."
status: publish
collection: "Recipes"
updated: 2026-11-21
---

A rigorous month-end closing procedure ensures that your general ledger reflects actual cash, cleared card payouts, and verified operating expenses. This recipe provides accounting staff with an **ordered, end-of-month checklist to reconcile bank statements, clear payment gateway fees, log incidental expenses, and verify final financial statements** in BusinessKit.

Banking facilities are established under [bank accounts and statement import](/docs/accounts/bank-accounts-statement-import).

## Step 1: Reconcile Online Payment Gateways

Before matching bank statement deposits, clear all online checkout transactions from Stripe, Razorpay, or PayPal:

1. Open **Accounts** > **Banking** > **Gateway Reconciliation**.
2. Select your gateway and import the processor's monthly payout settlement report.
3. Review the breakdown of gross customer sales versus deducted merchant processing fees.
4. Click **Reconcile Payout** in [reconcile payment gateway transactions](/docs/accounts/reconcile-payment-gateway-transactions).
5. Verify that net payout transfers match the expected deposits on your commercial bank statement.

```text
Step 1: Gateway Clearance
  Gross Online Sales (Stripe): $14,200.00
  Less Processor Fees (2.9%):    -$411.80
  Net Bank Transfer Cleared:   $13,788.20
```

## Step 2: Import and Match Bank Statements

1. Download your official month-end `.csv` bank statement from online banking.
2. In BusinessKit, select your checking account and click **Import Statement**.
3. Navigate to **Reconcile** under [match bank transactions](/docs/accounts/match-bank-transactions).
4. Review suggested matches:
   - Match customer wire transfers against open receivables.
   - Match gateway net payouts against the transfer entries created in Step 1.
   - Match supplier check payments against purchase bills.
5. For unrecorded bank account maintenance fees or interest income, click **Create Transaction** to record the ledger entry and clear the line immediately.

```text
Step 2: Bank Statement Reconciliation
  Statement Ending Balance: $48,390.00
  Matched Ledger Balance:   $48,390.00
  Unreconciled Variance:         $0.00 (Fully Balanced)
```

## Step 3: Record Accrued Expenses and Depreciation

1. Review outstanding utility bills, office rent, and travel receipts using [record expenses](/docs/accounts/record-expenses).
2. If non-cash expenses like equipment depreciation or loan interest adjustments are due, post a balanced entry in the general journal.
3. Confirm that all petty cash vouchers are entered and accounted for.

## Step 4: Verify the Trial Balance and Generate Reports

1. Navigate to **Accounts** > **Reports**.
2. Open the **Trial Balance** to verify that total debits equal total credits with zero mathematical variance.
3. Open the **Profit & Loss** report to evaluate monthly gross margin and net operating income.
4. Open the **Balance Sheet** to review cash positions, inventory valuation, and liabilities under [profit & loss, balance sheet and trial balance](/docs/accounts/profit-loss-balance-sheet-trial-balance).
5. Export financial statements in PDF or Excel format for executive review and external accounting archives.

## Content / CMS HTML Export

```html
<p>A rigorous month-end closing procedure ensures that your general ledger reflects actual cash, cleared card payouts, and verified operating expenses. This recipe provides accounting staff with an <strong>ordered, end-of-month checklist to reconcile bank statements, clear payment gateway fees, log incidental expenses, and verify final financial statements</strong> in BusinessKit.</p>

<p>Banking facilities are established under <a href="/docs/accounts/bank-accounts-statement-import">bank accounts and statement import</a>.</p>

<h2>Step 1: Reconcile Online Payment Gateways</h2>

<p>Before matching bank statement deposits, clear all online checkout transactions from Stripe, Razorpay, or PayPal:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Accounts &gt; Banking &gt; Gateway</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Accounts</strong> &gt; <strong>Banking</strong> &gt; <strong>Gateway Reconciliation</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your gateway and import</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your gateway and import the processor's monthly payout settlement report.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review the breakdown of gross customer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the breakdown of gross customer sales versus deducted merchant processing fees.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Reconcile Payout in reconcile payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Reconcile Payout</strong> in <a href="/docs/accounts/reconcile-payment-gateway-transactions">reconcile payment gateway transactions</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Verify that net payout transfers match</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify that net payout transfers match the expected deposits on your commercial bank statement.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Step 1: Gateway Clearance
  Gross Online Sales (Stripe): $14,200.00
  Less Processor Fees (2.9%):    -$411.80
  Net Bank Transfer Cleared:   $13,788.20</code></pre>

<h2>Step 2: Import and Match Bank Statements</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Download your official month-end</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Download your official month-end <code>.csv</code> bank statement from online banking.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In BusinessKit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In BusinessKit, select your checking account and click <strong>Import Statement</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Navigate to Reconcile under match bank</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Reconcile</strong> under <a href="/docs/accounts/match-bank-transactions">match bank transactions</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Review suggested matches</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review suggested matches:</p>
      <ul>
        <li>Match customer wire transfers against open receivables.</li>
        <li>Match gateway net payouts against the transfer entries created in Step 1.</li>
        <li>Match supplier check payments against purchase bills.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. For unrecorded bank account maintenance fees</div>
    <div data-type="step-content" class="tech-step__content">
      <p>For unrecorded bank account maintenance fees or interest income, click <strong>Create Transaction</strong> to record the ledger entry and clear the line immediately.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Step 2: Bank Statement Reconciliation
  Statement Ending Balance: $48,390.00
  Matched Ledger Balance:   $48,390.00
  Unreconciled Variance:         $0.00 (Fully Balanced)</code></pre>

<h2>Step 3: Record Accrued Expenses and Depreciation</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Review outstanding utility bills</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review outstanding utility bills, office rent, and travel receipts using <a href="/docs/accounts/record-expenses">record expenses</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. If non-cash expenses like equipment depreciation</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If non-cash expenses like equipment depreciation or loan interest adjustments are due, post a balanced entry in the general journal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Confirm that all petty cash vouchers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Confirm that all petty cash vouchers are entered and accounted for.</p>
    </div>
  </div>
</div>

<h2>Step 4: Verify the Trial Balance and Generate Reports</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Accounts &gt; Reports</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Accounts</strong> &gt; <strong>Reports</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Open the Trial Balance to verify</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <strong>Trial Balance</strong> to verify that total debits equal total credits with zero mathematical variance.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Open the Profit &amp; Loss report</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <strong>Profit &amp; Loss</strong> report to evaluate monthly gross margin and net operating income.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Open the Balance Sheet to review</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <strong>Balance Sheet</strong> to review cash positions, inventory valuation, and liabilities under <a href="/docs/accounts/profit-loss-balance-sheet-trial-balance">profit &amp; loss, balance sheet and trial balance</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Export financial statements in PDF</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Export financial statements in PDF or Excel format for executive review and external accounting archives.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why is a structured month-end closing checklist essential?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Closing the month ensures all sales, processor fees, expenses, and bank disbursements match external statements before generating legal tax reports.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What should you do if an imported bank statement shows an unexplained discrepancy?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Inspect pending checks, unposted gateway transfers, or timing differences between processor payouts and bank clearance dates.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can financial records be edited after a monthly closing is locked?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Once locked, retrospective modifications require administrator privileges or offsetting adjusting entries in subsequent open periods.</p>
    </div>
  </div>
</div>
```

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

```html
<p class="lead">Step-by-step month-end closing procedure for bookkeepers: reconciling bank statements, reviewing suspense accounts, and locking historical periods.</p>
<h2>Month-End Closing Sequence</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Complete Bank & Gateway Reconciliation</strong>
      <p>Ensure zero unmatched transactions remain in bank statement feeds.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Post Depreciation & Accruals</strong>
      <p>Record monthly asset depreciation entries and unpaid salary accruals.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Lock Accounting Period</strong>
      <p>Lock the closed month to prevent accidental backdated edits to finalized tax ledgers.</p>
    </div>
  </div>
</div>
```

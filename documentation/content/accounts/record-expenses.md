---
title: "Record Expenses"
subtitle: "Log Operational Expenses and Vendor Disbursements"
order: 6
app: "accounts"
category: "Banking"
slug: "record-expenses"
seo_title: "Accounts: Recording Operating Expenses and Disbursements"
description: "Log operating expenses, utility bills, vendor disbursements, and receipt attachments in BusinessKit to track overhead costs and compute net profit accurately."
keywords:
  - "record business expenses"
  - "operating expenses logging"
  - "vendor expense vouchers"
  - "expense receipt tracking"
faq:
  - q: "What expense payment methods can be selected?"
    a: "You can record expenses paid via Cash, Company Bank Account, Credit Card, UPI, or Petty Cash funds."
  - q: "Does logging an expense update the general ledger automatically?"
    a: "Yes, saving an expense creates an automated double-entry journal entry debiting the expense account and crediting the cash or bank asset account."
  - q: "Can you attach photo receipts or invoices to an expense voucher?"
    a: "Yes, you can upload digital receipt scans or PDF supplier bills directly to the expense record for audit verification."
status: publish
collection: "Banking"
updated: 2026-11-21
---

Logging day-to-day operating expenditures keeps company overhead transparent and ensures accurate net income calculations. In BusinessKit, the expense manager lets financial staff **record utility bills, office rent, software subscriptions, travel costs, and supplier payments**, generating double-entry ledger entries upon confirmation.

Expense categories link directly to expense ledgers defined in the [chart of accounts](/docs/accounts/chart-accounts).

## Expense Attributes Overview

Expense vouchers stored in `fin_expenses` capture operational details required for tax deductions and internal reporting:

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Expense Date** | Date transaction took place | `2026-10-20` |
| **Expense Category** | Ledger account head charged | Rent Expense (5100), Utilities (5200) |
| **Paid Through** | Funding asset account | Chase Operating Account (1002) |
| **Amount & Tax** | Total disbursement and applicable tax | $850.00 (Includes $50.00 VAT) |
| **Payee / Vendor** | Entity receiving payment | Metro Commercial Real Estate |
| **Reference / Bill #** | Supplier bill or voucher number | `RENT-OCT-2026` |
| **Receipt File** | Attached digital image or PDF slip | `receipt-chase-8812.pdf` |

Payment bank accounts are registered under [bank accounts and statement import](/docs/accounts/bank-accounts-statement-import).

## Recording an Operating Expense

1. Open **Accounts** > **Expenses** from the primary dashboard navigation.
2. Click **+ Add Expense** to launch the expense entry drawer.
3. Set the **Expense Date** matching your paper or digital receipt.
4. Select the target **Expense Category** from your active expense accounts (such as `5220: Electricity & Power`).
5. Choose the **Paid Through** account (`Cash on Hand` or `Primary Checking Account`).
6. Enter the total disbursement **Amount**.
7. If tax applies, select the tax code to split the taxable spend from claimable input tax.
8. Enter the vendor or utility provider name in the **Payee** field.
9. Enter an explanatory note describing the purpose of the expenditure.
10. Attach a scanned photo or PDF copy of the receipt.
11. Click **Save Expense**.

```text
[Record Expense Voucher]
  ├── Date: Oct 20, 2026
  ├── Category: 5200 - Office Utilities
  ├── Paid Via: 1002 - Chase Operating Bank Account
  ├── Amount: $320.00
  ├── Payee: Consolidated Edison Co.
  ├── Ref #: EDISON-90412
  └── Attachment: [coned-bill-oct.pdf]
```

## Ledger Impact and Financial Reporting

When saved, BusinessKit executes an automated balanced journal entry:

```text
Debit:  5200: Office Utilities Expense      $320.00  (Expense increases)
Credit: 1002: Chase Operating Account                $320.00  (Bank asset decreases)
```

The expense reflects immediately in real-time statements generated under [profit & loss, balance sheet and trial balance](/docs/accounts/profit-loss-balance-sheet-trial-balance).

When importing your monthly bank statement, this transaction matches against statement withdrawal lines during [close the month: reconcile bank and gateway payments](/docs/accounts/close-month-reconcile-bank-gateway-payments).

## Content / CMS HTML Export

```html
<p>Logging day-to-day operating expenditures keeps company overhead transparent and ensures accurate net income calculations. In BusinessKit, the expense manager lets financial staff <strong>record utility bills, office rent, software subscriptions, travel costs, and supplier payments</strong>, generating double-entry ledger entries upon confirmation.</p>

<p>Expense categories link directly to expense ledgers defined in the <a href="/docs/accounts/chart-accounts">chart of accounts</a>.</p>

<h2>Expense Attributes Overview</h2>

<p>Expense vouchers stored in <code>fin_expenses</code> capture operational details required for tax deductions and internal reporting:</p>

<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Expense Date</strong></td>
      <td>Date transaction took place</td>
      <td><code>2026-10-20</code></td>
    </tr>
    <tr>
      <td><strong>Expense Category</strong></td>
      <td>Ledger account head charged</td>
      <td>Rent Expense (5100), Utilities (5200)</td>
    </tr>
    <tr>
      <td><strong>Paid Through</strong></td>
      <td>Funding asset account</td>
      <td>Chase Operating Account (1002)</td>
    </tr>
    <tr>
      <td><strong>Amount &amp; Tax</strong></td>
      <td>Total disbursement and applicable tax</td>
      <td>$850.00 (Includes $50.00 VAT)</td>
    </tr>
    <tr>
      <td><strong>Payee / Vendor</strong></td>
      <td>Entity receiving payment</td>
      <td>Metro Commercial Real Estate</td>
    </tr>
    <tr>
      <td><strong>Reference / Bill #</strong></td>
      <td>Supplier bill or voucher number</td>
      <td><code>RENT-OCT-2026</code></td>
    </tr>
    <tr>
      <td><strong>Receipt File</strong></td>
      <td>Attached digital image or PDF slip</td>
      <td><code>receipt-chase-8812.pdf</code></td>
    </tr>
  </tbody>
</table>

<p>Payment bank accounts are registered under <a href="/docs/accounts/bank-accounts-statement-import">bank accounts and statement import</a>.</p>

<h2>Recording an Operating Expense</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Accounts &gt; Expenses</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Accounts</strong> &gt; <strong>Expenses</strong> from the primary dashboard navigation.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add Expense to launch</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Expense</strong> to launch the expense entry drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Set the Expense Date matching your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Expense Date</strong> matching your paper or digital receipt.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the target Expense Category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the target <strong>Expense Category</strong> from your active expense accounts (such as <code>5220: Electricity &amp; Power</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Choose the Paid Through account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the <strong>Paid Through</strong> account (<code>Cash on Hand</code> or <code>Primary Checking Account</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the total disbursement Amount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the total disbursement <strong>Amount</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. If tax applies</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If tax applies, select the tax code to split the taxable spend from claimable input tax.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Enter the vendor or utility provider</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the vendor or utility provider name in the <strong>Payee</strong> field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Enter an explanatory note describing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter an explanatory note describing the purpose of the expenditure.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">10. Attach a scanned photo or PDF</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Attach a scanned photo or PDF copy of the receipt.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">11. Click Save Expense</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Expense</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Record Expense Voucher]
  ├── Date: Oct 20, 2026
  ├── Category: 5200 - Office Utilities
  ├── Paid Via: 1002 - Chase Operating Bank Account
  ├── Amount: $320.00
  ├── Payee: Consolidated Edison Co.
  ├── Ref #: EDISON-90412
  └── Attachment: [coned-bill-oct.pdf]</code></pre>

<h2>Ledger Impact and Financial Reporting</h2>

<p>When saved, BusinessKit executes an automated balanced journal entry:</p>

<pre><code class="language-plaintext">Debit:  5200: Office Utilities Expense      $320.00  (Expense increases)
Credit: 1002: Chase Operating Account                $320.00  (Bank asset decreases)</code></pre>

<p>The expense reflects immediately in real-time statements generated under <a href="/docs/accounts/profit-loss-balance-sheet-trial-balance">profit &amp; loss, balance sheet and trial balance</a>.</p>

<p>When importing your monthly bank statement, this transaction matches against statement withdrawal lines during <a href="/docs/accounts/close-month-reconcile-bank-gateway-payments">close the month: reconcile bank and gateway payments</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What expense payment methods can be selected?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can record expenses paid via Cash, Company Bank Account, Credit Card, UPI, or Petty Cash funds.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does logging an expense update the general ledger automatically?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, saving an expense creates an automated double-entry journal entry debiting the expense account and crediting the cash or bank asset account.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you attach photo receipts or invoices to an expense voucher?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can upload digital receipt scans or PDF supplier bills directly to the expense record for audit verification.</p>
    </div>
  </div>
</div>
```

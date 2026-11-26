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

```html
<p class="lead">Log office rent, utility bills, employee travel expenses, and software subscriptions with tax deduction claims and attached receipt images.</p>
<h2>Expense Voucher Attributes</h2>
<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Description</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Expense Category</strong></td>
      <td>Target general ledger account</td>
      <td><code>Rent Expense</code> (Debit)</td>
    </tr>
    <tr>
      <td><strong>Paid Through</strong></td>
      <td>Source funding account</td>
      <td><code>HDFC Current A/c</code> (Credit)</td>
    </tr>
    <tr>
      <td><strong>Tax Claimable</strong></td>
      <td>Applicable Input Tax Credit</td>
      <td>18% GST</td>
    </tr>
  </tbody>
</table>
```

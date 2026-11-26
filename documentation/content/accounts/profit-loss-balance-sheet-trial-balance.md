---
title: "Financial Reports"
subtitle: "Generate Real-Time Financial Statements and Balance Checks"
order: 8
app: "accounts"
category: "Reports"
slug: "profit-loss-balance-sheet-trial-balance"
seo_title: "Accounts: Profit & Loss, Balance Sheet, and Trial Balance"
description: "Generate Profit & Loss statements, Balance Sheets, and Trial Balance reports in BusinessKit to analyze financial performance and verify general ledger integrity."
keywords:
  - "profit and loss statement"
  - "balance sheet report"
  - "trial balance verification"
  - "financial statements businesskit"
faq:
  - q: "Are financial reports generated from static snapshots or live journal data?"
    a: "All financial reports in BusinessKit compute dynamically in real time from confirmed rows in fin_journal_lines, reflecting updates immediately."
  - q: "What does an unbalanced Trial Balance indicate?"
    a: "A Trial Balance where debits do not equal credits indicates a data corruption issue, since double-entry posting rules require exact balance matching."
  - q: "Can you export financial statements for external tax accountants?"
    a: "Yes, you can export the Profit & Loss statement, Balance Sheet, and Trial Balance in CSV, PDF, or Excel formats for external audit review."
status: publish
collection: "Reports"
updated: 2026-11-21
---

Financial reports transform hundreds of isolated sales, expenses, and banking transactions into coherent summaries of business profitability and solvency. In BusinessKit, the reports engine **computes Profit & Loss, Balance Sheet, and Trial Balance statements dynamically from journal lines**, providing instant financial insights without month-end batch delays.

All report rows reflect account groupings established in the [chart of accounts](/docs/accounts/chart-accounts).

## The Three Core Financial Statements

BusinessKit provides three fundamental accounting statements:

| Report | Timeframe | Core Accounting Formula | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **Profit & Loss (Income Statement)** | Date range (e.g. Month, Quarter, Year) | $\text{Revenue} - \text{COGS} - \text{Expenses} = \text{Net Profit}$ | Evaluates operational performance and profitability margins |
| **Balance Sheet** | As-of specific date (e.g. As of Dec 31) | $\text{Assets} = \text{Liabilities} + \text{Equity}$ | Evaluates net worth, liquidity, and debt solvency |
| **Trial Balance** | As-of specific date | $\sum \text{Debit Balances} = \sum \text{Credit Balances}$ | Verifies mathematical equilibrium across all ledger accounts |

Automated transaction journalizing is explained in [how invoices post to the ledger](/docs/accounts/how-invoices-post-ledger).

## 1. Profit & Loss (Income Statement)

1. Navigate to **Accounts** > **Reports** and select **Profit & Loss**.
2. Select your reporting period (`This Month`, `Last Quarter`, `Year to Date`, or `Custom`).
3. BusinessKit computes live totals:
   - **Gross Revenue**: All sales from catalog merchandise and service fees.
   - **Cost of Goods Sold (COGS)**: Raw materials and purchase costs of sold goods.
   - **Gross Profit**: Revenue minus COGS, along with gross margin percentage.
   - **Operating Expenses**: Rent, salaries, utilities, marketing, and software.
   - **Net Profit**: Final bottom-line earnings before income taxes.

```text
Profit & Loss Summary (Oct 1 - Oct 31, 2026)
  Total Revenue:                         $85,000.00
  Less Cost of Goods Sold (COGS):       -$42,000.00
  Gross Profit:                          $43,000.00 (Margin: 50.6%)
  Less Operating Expenses:              -$18,500.00
  Net Profit:                            $24,500.00
```

## 2. Balance Sheet

1. In the Reports workspace, click **Balance Sheet**.
2. Select the **As-of Date** (for example, `2026-10-31`).
3. The report presents assets on one side and liabilities plus equity on the other:
   - **Current Assets**: Cash, bank balances, accounts receivable, and inventory on hand.
   - **Fixed Assets**: Equipment, display fixtures, vehicles (less accumulated depreciation).
   - **Liabilities**: Accounts payable, GST/tax obligations, customer deposits.
   - **Equity**: Owner's capital, retained earnings, and current period net earnings.

## 3. Trial Balance

1. Select **Trial Balance** from the reports menu.
2. Review every active account displaying its net debit or credit balance.
3. Verify the summary row at the bottom:
   - Total Debits must equal Total Credits.
   - The status badge displays **Balanced (Green)**.

If discrepancies occur due to manual adjustments, inspect individual transactions via [journal entries and corrections](/docs/accounts/journal-entries-corrections).

To perform a complete financial reconciliation before generating final statements, follow [close the month: reconcile bank and gateway payments](/docs/accounts/close-month-reconcile-bank-gateway-payments).

```html
<p class="lead">Generate statutory financial statements including Trial Balance, Profit & Loss Statement (Income Statement), and Balance Sheet for tax filings and investor reviews.</p>
<h2>Standard Reports Summary</h2>
<table>
  <thead>
    <tr>
      <th>Report</th>
      <th>Financial Scope</th>
      <th>Core Equation</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Profit & Loss (P&L)</strong></td>
      <td>Operating performance over a date range</td>
      <td>Revenue - Expenses = Net Profit</td>
    </tr>
    <tr>
      <td><strong>Balance Sheet</strong></td>
      <td>Financial snapshot at a specific point in time</td>
      <td>Assets = Liabilities + Equity</td>
    </tr>
    <tr>
      <td><strong>Trial Balance</strong></td>
      <td>Audits mathematical parity across all ledger accounts</td>
      <td>Total Debits = Total Credits</td>
    </tr>
  </tbody>
</table>
```

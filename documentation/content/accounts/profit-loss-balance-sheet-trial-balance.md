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

## Content / CMS HTML Export

```html
<p>Financial reports transform hundreds of isolated sales, expenses, and banking transactions into coherent summaries of business profitability and solvency. In BusinessKit, the reports engine <strong>computes Profit &amp; Loss, Balance Sheet, and Trial Balance statements dynamically from journal lines</strong>, providing instant financial insights without month-end batch delays.</p>

<p>All report rows reflect account groupings established in the <a href="/docs/accounts/chart-accounts">chart of accounts</a>.</p>

<h2>The Three Core Financial Statements</h2>

<p>BusinessKit provides three fundamental accounting statements:</p>

<table>
  <thead>
    <tr>
      <th>Report</th>
      <th>Timeframe</th>
      <th>Core Accounting Formula</th>
      <th>Primary Purpose</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Profit &amp; Loss (Income Statement)</strong></td>
      <td>Date range (e.g. Month, Quarter, Year)</td>
      <td>$\text{Revenue} - \text{COGS} - \text{Expenses} = \text{Net Profit}$</td>
      <td>Evaluates operational performance and profitability margins</td>
    </tr>
    <tr>
      <td><strong>Balance Sheet</strong></td>
      <td>As-of specific date (e.g. As of Dec 31)</td>
      <td>$\text{Assets} = \text{Liabilities} + \text{Equity}$</td>
      <td>Evaluates net worth, liquidity, and debt solvency</td>
    </tr>
    <tr>
      <td><strong>Trial Balance</strong></td>
      <td>As-of specific date</td>
      <td>$\sum \text{Debit Balances} = \sum \text{Credit Balances}$</td>
      <td>Verifies mathematical equilibrium across all ledger accounts</td>
    </tr>
  </tbody>
</table>

<p>Automated transaction journalizing is explained in <a href="/docs/accounts/how-invoices-post-ledger">how invoices post to the ledger</a>.</p>

<h2>1. Profit &amp; Loss (Income Statement)</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Accounts &gt; Reports</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Accounts</strong> &gt; <strong>Reports</strong> and select <strong>Profit &amp; Loss</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your reporting period</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your reporting period (<code>This Month</code>, <code>Last Quarter</code>, <code>Year to Date</code>, or <code>Custom</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. BusinessKit computes live totals</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit computes live totals:</p>
      <ul>
        <li><strong>Gross Revenue</strong>: All sales from catalog merchandise and service fees.</li>
        <li><strong>Cost of Goods Sold (COGS)</strong>: Raw materials and purchase costs of sold goods.</li>
        <li><strong>Gross Profit</strong>: Revenue minus COGS, along with gross margin percentage.</li>
        <li><strong>Operating Expenses</strong>: Rent, salaries, utilities, marketing, and software.</li>
        <li><strong>Net Profit</strong>: Final bottom-line earnings before income taxes.</li>
      </ul>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Profit &amp; Loss Summary (Oct 1 - Oct 31, 2026)
  Total Revenue:                         $85,000.00
  Less Cost of Goods Sold (COGS):       -$42,000.00
  Gross Profit:                          $43,000.00 (Margin: 50.6%)
  Less Operating Expenses:              -$18,500.00
  Net Profit:                            $24,500.00</code></pre>

<h2>2. Balance Sheet</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the Reports workspace</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the Reports workspace, click <strong>Balance Sheet</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the As-of Date</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>As-of Date</strong> (for example, <code>2026-10-31</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The report presents assets on one</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The report presents assets on one side and liabilities plus equity on the other:</p>
      <ul>
        <li><strong>Current Assets</strong>: Cash, bank balances, accounts receivable, and inventory on hand.</li>
        <li><strong>Fixed Assets</strong>: Equipment, display fixtures, vehicles (less accumulated depreciation).</li>
        <li><strong>Liabilities</strong>: Accounts payable, GST/tax obligations, customer deposits.</li>
        <li><strong>Equity</strong>: Owner's capital, retained earnings, and current period net earnings.</li>
      </ul>
    </div>
  </div>
</div>

<h2>3. Trial Balance</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Select Trial Balance from the reports</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Trial Balance</strong> from the reports menu.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Review every active account displaying its</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review every active account displaying its net debit or credit balance.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Verify the summary row</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify the summary row at the bottom:</p>
      <ul>
        <li>Total Debits must equal Total Credits.</li>
        <li>The status badge displays <strong>Balanced (Green)</strong>.</li>
      </ul>
    </div>
  </div>
</div>

<p>If discrepancies occur due to manual adjustments, inspect individual transactions via <a href="/docs/accounts/journal-entries-corrections">journal entries and corrections</a>.</p>

<p>To perform a complete financial reconciliation before generating final statements, follow <a href="/docs/accounts/close-month-reconcile-bank-gateway-payments">close the month: reconcile bank and gateway payments</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are financial reports generated from static snapshots or live journal data?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>All financial reports in BusinessKit compute dynamically in real time from confirmed rows in fin_journal_lines, reflecting updates immediately.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What does an unbalanced Trial Balance indicate?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A Trial Balance where debits do not equal credits indicates a data corruption issue, since double-entry posting rules require exact balance matching.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you export financial statements for external tax accountants?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can export the Profit &amp; Loss statement, Balance Sheet, and Trial Balance in CSV, PDF, or Excel formats for external audit review.</p>
    </div>
  </div>
</div>
```

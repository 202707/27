---
title: "Chart of Accounts"
subtitle: "Structure General Ledger Accounts and Financial Categories"
order: 1
app: "accounts"
category: "Books"
slug: "chart-accounts"
seo_title: "Accounts: Configuring the General Ledger Chart of Accounts"
description: "Configure your chart of accounts in BusinessKit with standard account codes, asset and liability categories, and system defaults for double-entry bookkeeping."
keywords:
  - "chart of accounts"
  - "general ledger accounts"
  - "double entry bookkeeping"
  - "account codes businesskit"
faq:
  - q: "What are the five primary account types in BusinessKit?"
    a: "BusinessKit organizes general ledger accounts into Assets, Liabilities, Equity, Income (Revenue), and Expenses."
  - q: "Can system accounts like Cash or Accounts Receivable be deleted?"
    a: "No, core system accounts are protected against deletion to prevent breaking automated billing and payroll journal postings."
  - q: "Can you create custom sub-accounts for specialized expenses?"
    a: "Yes, you can create custom child accounts linked to any parent account, assigning unique numeric codes and descriptive labels."
status: publish
collection: "Books"
updated: 2026-11-21
---

The Chart of Accounts (COA) serves as the organizational foundation for your double-entry accounting system. In BusinessKit, the COA **categorizes every monetary inflow, expenditure, asset, and liability into standardized accounts**, providing clear visibility into company financial health.

Account balances feed directly into [profit & loss, balance sheet and trial balance](/docs/accounts/profit-loss-balance-sheet-trial-balance).

## Account Classification Hierarchy

BusinessKit structures general ledger accounts into five standard financial classes stored in `fin_accounts`:

| Account Class | Normal Balance | Code Range | Standard System Accounts |
| :--- | :--- | :--- | :--- |
| **Assets** | Debit | 1000–1999 | Cash (1001), Bank (1002), Accounts Receivable (1100), Inventory Asset (1200) |
| **Liabilities** | Credit | 2000–2999 | Accounts Payable (2001), GST/Tax Payable (2100), Customer Deposits (2200) |
| **Equity** | Credit | 3000–3999 | Owner's Capital (3001), Retained Earnings (3100) |
| **Income** | Credit | 4000–4999 | Sales Revenue (4001), Service Income (4100), Discounts Allowed (4200) |
| **Expenses** | Debit | 5000–5999 | Cost of Goods Sold (5001), Rent (5100), Utilities (5200), Salaries (5300) |

## Seeding Starter Accounts

When tax setup completes or when initializing accounting for the first time, BusinessKit automatically provisions a comprehensive set of default accounts tailored to your jurisdiction. This automated seed includes cash registers, standard bank clearing accounts, sales tax ledgers, and standard operating expense heads.

Automated document posting rules rely on these accounts when executing [how invoices post to the ledger](/docs/accounts/how-invoices-post-ledger).

## Creating a Custom Account

1. Navigate to **Accounts** > **Chart of Accounts** from the main dashboard sidebar.
2. The interface displays your accounts arranged in an expandable tree view.
3. Click **+ Add Account** in the upper toolbar to open the account drawer.
4. Select the primary **Account Type** (`Asset`, `Liability`, `Equity`, `Income`, or `Expense`).
5. Choose an optional parent account if nesting under an existing category (such as placing `Software Subscriptions` under `Operating Expenses`).
6. Enter a unique numeric **Account Code** (such as `5240`).
7. Enter a clear **Account Name** and description.
8. Click **Save Account**.

```text
[Chart of Accounts]
  ├── 5000: Operating Expenses (Parent)
  │     ├── 5100: Office Rent
  │     ├── 5200: Utilities & Electricity
  │     └── 5240: Cloud Software Subscriptions (Custom)
```

Manual adjustments between accounts can be posted anytime using [journal entries and corrections](/docs/accounts/journal-entries-corrections).

To record day-to-day operational disbursements against your expense accounts, follow [record expenses](/docs/accounts/record-expenses).

## Content / CMS HTML Export

```html
<p>The Chart of Accounts (COA) serves as the organizational foundation for your double-entry accounting system. In BusinessKit, the COA <strong>categorizes every monetary inflow, expenditure, asset, and liability into standardized accounts</strong>, providing clear visibility into company financial health.</p>

<p>Account balances feed directly into <a href="/docs/accounts/profit-loss-balance-sheet-trial-balance">profit &amp; loss, balance sheet and trial balance</a>.</p>

<h2>Account Classification Hierarchy</h2>

<p>BusinessKit structures general ledger accounts into five standard financial classes stored in <code>fin_accounts</code>:</p>

<table>
  <thead>
    <tr>
      <th>Account Class</th>
      <th>Normal Balance</th>
      <th>Code Range</th>
      <th>Standard System Accounts</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Assets</strong></td>
      <td>Debit</td>
      <td>1000–1999</td>
      <td>Cash (1001), Bank (1002), Accounts Receivable (1100), Inventory Asset (1200)</td>
    </tr>
    <tr>
      <td><strong>Liabilities</strong></td>
      <td>Credit</td>
      <td>2000–2999</td>
      <td>Accounts Payable (2001), GST/Tax Payable (2100), Customer Deposits (2200)</td>
    </tr>
    <tr>
      <td><strong>Equity</strong></td>
      <td>Credit</td>
      <td>3000–3999</td>
      <td>Owner's Capital (3001), Retained Earnings (3100)</td>
    </tr>
    <tr>
      <td><strong>Income</strong></td>
      <td>Credit</td>
      <td>4000–4999</td>
      <td>Sales Revenue (4001), Service Income (4100), Discounts Allowed (4200)</td>
    </tr>
    <tr>
      <td><strong>Expenses</strong></td>
      <td>Debit</td>
      <td>5000–5999</td>
      <td>Cost of Goods Sold (5001), Rent (5100), Utilities (5200), Salaries (5300)</td>
    </tr>
  </tbody>
</table>

<h2>Seeding Starter Accounts</h2>

<p>When tax setup completes or when initializing accounting for the first time, BusinessKit automatically provisions a comprehensive set of default accounts tailored to your jurisdiction. This automated seed includes cash registers, standard bank clearing accounts, sales tax ledgers, and standard operating expense heads.</p>

<p>Automated document posting rules rely on these accounts when executing <a href="/docs/accounts/how-invoices-post-ledger">how invoices post to the ledger</a>.</p>

<h2>Creating a Custom Account</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Accounts &gt; Chart</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Accounts</strong> &gt; <strong>Chart of Accounts</strong> from the main dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The interface displays your accounts arranged</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The interface displays your accounts arranged in an expandable tree view.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click + Add Account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Account</strong> in the upper toolbar to open the account drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the primary Account Type</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the primary <strong>Account Type</strong> (<code>Asset</code>, <code>Liability</code>, <code>Equity</code>, <code>Income</code>, or <code>Expense</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Choose an optional parent account if</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose an optional parent account if nesting under an existing category (such as placing <code>Software Subscriptions</code> under <code>Operating Expenses</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter a unique numeric Account Code</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a unique numeric <strong>Account Code</strong> (such as <code>5240</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter a clear Account Name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a clear <strong>Account Name</strong> and description.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Click Save Account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Account</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Chart of Accounts]
  ├── 5000: Operating Expenses (Parent)
  │     ├── 5100: Office Rent
  │     ├── 5200: Utilities &amp; Electricity
  │     └── 5240: Cloud Software Subscriptions (Custom)</code></pre>

<p>Manual adjustments between accounts can be posted anytime using <a href="/docs/accounts/journal-entries-corrections">journal entries and corrections</a>.</p>

<p>To record day-to-day operational disbursements against your expense accounts, follow <a href="/docs/accounts/record-expenses">record expenses</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What are the five primary account types in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit organizes general ledger accounts into Assets, Liabilities, Equity, Income (Revenue), and Expenses.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can system accounts like Cash or Accounts Receivable be deleted?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, core system accounts are protected against deletion to prevent breaking automated billing and payroll journal postings.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you create custom sub-accounts for specialized expenses?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can create custom child accounts linked to any parent account, assigning unique numeric codes and descriptive labels.</p>
    </div>
  </div>
</div>
```

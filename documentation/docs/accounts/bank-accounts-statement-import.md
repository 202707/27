---
title: "Bank Statements"
subtitle: "Register Bank Accounts and Import CSV Statements"
order: 4
app: "accounts"
category: "Banking"
slug: "bank-accounts-statement-import"
seo_title: "Accounts: Bank Accounts Setup and CSV Statement Import"
description: "Register commercial bank accounts, configure opening balances, and import CSV or OFX bank statements in BusinessKit for rapid financial reconciliation."
keywords:
  - "bank account registration"
  - "import bank statements csv"
  - "bank statement parsing"
  - "commercial banking reconciliation"
faq:
  - q: "What file formats can be imported for bank statements in BusinessKit?"
    a: "BusinessKit supports importing standard bank statement files in CSV (Comma-Separated Values) format with configurable column mapping."
  - q: "How are imported bank accounts linked to the Chart of Accounts?"
    a: "Each registered bank account binds to an asset account in fin_accounts, linking physical statement entries directly with general ledger balances."
  - q: "Can you manage multiple bank accounts in different currencies?"
    a: "Yes, you can register distinct current, checking, or savings accounts with dedicated operating currencies and opening balances."
status: publish
collection: "Banking"
updated: 2026-11-21
---

Connecting company bank accounts to your bookkeeping software provides the raw data required for bank reconciliation. In BusinessKit, you can **register multiple bank accounts, record opening balances, and import digital bank statements in CSV format**, importing statement lines into your financial workspace.

Registered bank accounts link directly to asset ledgers defined in the [chart of accounts](/docs/accounts/chart-accounts).

## Bank Account Data Fields

Bank records stored in `fin_bank_accounts` contain identifying banking credentials and ledger links:

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Bank Name** | Commercial banking institution name | Chase Commercial, HDFC Bank, Barclays |
| **Account Number** | Masked bank account identifier | `****-4921` |
| **Routing / IFSC Code** | Bank branch clearing identifier | `HDFC0001234` or `021000021` |
| **Account Type** | Nature of the banking facility | Checking, Current, Savings, Merchant |
| **Opening Balance** | Verified starting ledger balance | $15,000.00 |
| **Ledger Account** | Linked asset code in general ledger | Bank Account (1002) |

## Registering a Bank Account

1. Open **Accounts** > **Banking** from the main dashboard sidebar.
2. Click **+ Add Bank Account** to display the creation modal.
3. Enter the financial institution name.
4. Input the account number and branch routing / IFSC code.
5. Select the primary operating currency.
6. Enter the opening balance as of your official bookkeeping start date.
7. Select the corresponding ledger account code in the Chart of Accounts.
8. Click **Save Bank Account**.

```text
[Add Bank Account]
  ├── Bank Name: Chase Business Complete Banking
  ├── Account Number: *******8902
  ├── Account Type: Checking
  ├── Currency: USD ($)
  ├── Opening Balance: $25,000.00
  └── Linked Ledger: 1002 - Chase Operating Account
```

## Importing Bank Statements

Once an account is registered, import monthly or weekly statements downloaded from your online banking portal:

1. In the Banking workspace, select the target bank account card.
2. Click **Import Statement**.
3. Choose your downloaded `.csv` file from your local storage.
4. Review the automatic column mapping preview:
   - **Transaction Date**: Formatted as `YYYY-MM-DD` or `DD/MM/YYYY`.
   - **Description / Narration**: Payee details and bank reference codes.
   - **Withdrawal (Debit)**: Outward disbursements and fees.
   - **Deposit (Credit)**: Inward customer payments and transfers.
   - **Running Balance**: Statement balance reported by the bank.
5. Click **Confirm Import**.

BusinessKit processes the rows and writes unmatched statement lines into `fin_bank_transactions`.

Imported statement rows are immediately available for clearing in [match bank transactions](/docs/accounts/match-bank-transactions).

For cash disbursements and vendor expenses paid from this account, record corresponding vouchers under [record expenses](/docs/accounts/record-expenses).

To follow a complete month-end closing routine, read [close the month: reconcile bank and gateway payments](/docs/accounts/close-month-reconcile-bank-gateway-payments).

## Content / CMS HTML Export

```html
<p>Connecting company bank accounts to your bookkeeping software provides the raw data required for bank reconciliation. In BusinessKit, you can <strong>register multiple bank accounts, record opening balances, and import digital bank statements in CSV format</strong>, importing statement lines into your financial workspace.</p>

<p>Registered bank accounts link directly to asset ledgers defined in the <a href="/docs/accounts/chart-accounts">chart of accounts</a>.</p>

<h2>Bank Account Data Fields</h2>

<p>Bank records stored in <code>fin_bank_accounts</code> contain identifying banking credentials and ledger links:</p>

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
      <td><strong>Bank Name</strong></td>
      <td>Commercial banking institution name</td>
      <td>Chase Commercial, HDFC Bank, Barclays</td>
    </tr>
    <tr>
      <td><strong>Account Number</strong></td>
      <td>Masked bank account identifier</td>
      <td><code>****-4921</code></td>
    </tr>
    <tr>
      <td><strong>Routing / IFSC Code</strong></td>
      <td>Bank branch clearing identifier</td>
      <td><code>HDFC0001234</code> or <code>021000021</code></td>
    </tr>
    <tr>
      <td><strong>Account Type</strong></td>
      <td>Nature of the banking facility</td>
      <td>Checking, Current, Savings, Merchant</td>
    </tr>
    <tr>
      <td><strong>Opening Balance</strong></td>
      <td>Verified starting ledger balance</td>
      <td>$15,000.00</td>
    </tr>
    <tr>
      <td><strong>Ledger Account</strong></td>
      <td>Linked asset code in general ledger</td>
      <td>Bank Account (1002)</td>
    </tr>
  </tbody>
</table>

<h2>Registering a Bank Account</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Accounts &gt; Banking</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Accounts</strong> &gt; <strong>Banking</strong> from the main dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add Bank Account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Bank Account</strong> to display the creation modal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the financial institution name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the financial institution name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Input the account number and branch</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Input the account number and branch routing / IFSC code.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select the primary operating currency</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the primary operating currency.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the opening balance</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the opening balance as of your official bookkeeping start date.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Select the corresponding ledger account code</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the corresponding ledger account code in the Chart of Accounts.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Click Save Bank Account</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Bank Account</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Add Bank Account]
  ├── Bank Name: Chase Business Complete Banking
  ├── Account Number: *******8902
  ├── Account Type: Checking
  ├── Currency: USD ($)
  ├── Opening Balance: $25,000.00
  └── Linked Ledger: 1002 - Chase Operating Account</code></pre>

<h2>Importing Bank Statements</h2>

<p>Once an account is registered, import monthly or weekly statements downloaded from your online banking portal:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the Banking workspace</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the Banking workspace, select the target bank account card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Import Statement</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Import Statement</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Choose your downloaded</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose your downloaded <code>.csv</code> file from your local storage.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Review the automatic column mapping preview</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the automatic column mapping preview:</p>
      <ul>
        <li><strong>Transaction Date</strong>: Formatted as <code>YYYY-MM-DD</code> or <code>DD/MM/YYYY</code>.</li>
        <li><strong>Description / Narration</strong>: Payee details and bank reference codes.</li>
        <li><strong>Withdrawal (Debit)</strong>: Outward disbursements and fees.</li>
        <li><strong>Deposit (Credit)</strong>: Inward customer payments and transfers.</li>
        <li><strong>Running Balance</strong>: Statement balance reported by the bank.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Confirm Import</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Import</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit processes the rows and writes unmatched statement lines into <code>fin_bank_transactions</code>.</p>

<p>Imported statement rows are immediately available for clearing in <a href="/docs/accounts/match-bank-transactions">match bank transactions</a>.</p>

<p>For cash disbursements and vendor expenses paid from this account, record corresponding vouchers under <a href="/docs/accounts/record-expenses">record expenses</a>.</p>

<p>To follow a complete month-end closing routine, read <a href="/docs/accounts/close-month-reconcile-bank-gateway-payments">close the month: reconcile bank and gateway payments</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What file formats can be imported for bank statements in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit supports importing standard bank statement files in CSV (Comma-Separated Values) format with configurable column mapping.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are imported bank accounts linked to the Chart of Accounts?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Each registered bank account binds to an asset account in fin_accounts, linking physical statement entries directly with general ledger balances.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you manage multiple bank accounts in different currencies?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can register distinct current, checking, or savings accounts with dedicated operating currencies and opening balances.</p>
    </div>
  </div>
</div>
```

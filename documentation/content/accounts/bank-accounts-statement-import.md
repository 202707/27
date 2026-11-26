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

```html
<p class="lead">Connect checking, savings, and merchant accounts, and import bank transaction feeds using standard CSV or OFX statement files.</p>
<h2>CSV Import Mapping</h2>
<p>Map downloaded bank statement columns to Transaction Date, Narration/Description, Debit (Withdrawal), Credit (Deposit), and Reference Number.</p>
```

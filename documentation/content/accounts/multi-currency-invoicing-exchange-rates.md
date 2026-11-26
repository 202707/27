---
title: "Multi-Currency Forex"
subtitle: "Manage Foreign Currencies Exchange Rates and Conversions"
order: 9
app: "accounts"
category: "Currency"
slug: "multi-currency-invoicing-exchange-rates"
seo_title: "Accounts: Multi-Currency Invoicing and Exchange Gain/Loss"
description: "Invoice international clients, manage currency exchange rates, and convert foreign currency sales to base profile currencies in BusinessKit multi-currency."
keywords:
  - "multi currency invoicing"
  - "foreign exchange rates"
  - "currency conversion accounting"
  - "forex gain loss"
faq:
  - q: "How does BusinessKit convert foreign currency invoices to base currency?"
    a: "BusinessKit multiplies line item totals by the active exchange rate in fin_currency_rates for that date, recording base currency values in general ledger rows."
  - q: "Can you set custom fixed exchange rates for specific foreign contracts?"
    a: "Yes, you can manually override market exchange rates by entering a fixed conversion rate for any currency pair."
  - q: "Where does realized forex gain or loss post upon payment settlement?"
    a: "When exchange rates shift between invoice date and payment date, the variance posts to a dedicated Foreign Exchange Gain/Loss account in the general ledger."
status: publish
collection: "Reports"
updated: 2026-11-21
---

Trading with overseas clients and international suppliers requires billing in foreign currencies while maintaining accounting books in your domestic reporting currency. In BusinessKit, the multi-currency engine **manages daily exchange rates, issues foreign currency invoices, and converts transactions to base currency**, keeping global revenue accurate.

Customer billing and invoice generation are handled under [invoices and sales orders](/docs/shop/invoices-sales-orders).

## Base Currency vs Transaction Currency

BusinessKit distinguishes between two operational currencies:

| Currency Role | Scope | Usage |
| :--- | :--- | :--- |
| **Base Currency** | Profile-wide | Defined in your profile settings (e.g. `USD`, `INR`, `EUR`, `GBP`). Used for all financial reports and general ledger totals. |
| **Transaction Currency** | Document-specific | Chosen per invoice or purchase bill (e.g. Billing a European client in `EUR` when your base currency is `USD`). |

The base currency is configured in profile settings and verified in the [chart of accounts](/docs/accounts/chart-accounts).

## Managing Foreign Exchange Rates

Exchange rates stored in `fin_currency_rates` define the conversion multiplier between currency pairs:

$$\text{Base Currency Value} = \text{Foreign Currency Amount} \times \text{Exchange Rate}$$

1. Navigate to **Accounts** > **Settings** > **Currency Rates**.
2. Click **+ Add / Update Exchange Rate**.
3. Select the **From Currency** (e.g. `EUR`) and the **To Currency** (e.g. `USD`).
4. Enter the current conversion multiplier (e.g. `1 EUR = 1.085 USD`).
5. Select the **Effective Date** for the rate.
6. Click **Save Rate**.

```text
[Currency Rate Configuration]
  ├── Pair: EUR to USD
  ├── Multiplier: 1.0850
  ├── Effective Date: Oct 2026
  └── Source: Central Bank Feed / Manual Override
```

## Creating an International Invoice

1. Open **Shop** > **Invoices** and click **+ New Bill**.
2. In the invoice header, select the client's preferred **Currency** (such as `EUR`).
3. BusinessKit fetches the active exchange rate and displays the conversion indicator.
4. Add catalog items priced in your standard currency; BusinessKit converts them to foreign prices based on the active rate.
5. Save and issue the invoice.

The customer receives a bill denominated in their native currency (`EUR 1,000.00`), while BusinessKit's general ledger records the transaction in base currency (`$1,085.00 USD`).

## Realized Foreign Exchange Gains and Losses

If the exchange rate shifts between the date an invoice is issued and the date the customer's wire transfer lands in your bank:
- If the foreign currency strengthened, BusinessKit records a **Realized Foreign Exchange Gain** (Credit to Income).
- If the foreign currency weakened, BusinessKit records a **Realized Foreign Exchange Loss** (Debit to Expense).

Both variances reflect automatically in statements produced under [profit & loss, balance sheet and trial balance](/docs/accounts/profit-loss-balance-sheet-trial-balance).

To close foreign receivables and reconcile foreign bank currency accounts at month-end, review [close the month: reconcile bank and gateway payments](/docs/accounts/close-month-reconcile-bank-gateway-payments).

```html
<p class="lead">Invoice international clients in foreign currencies (USD, EUR, GBP), log spot exchange rates, and calculate realized and unrealized foreign exchange gains and losses.</p>
<h2>Forex Accounting Mechanics</h2>
<p>When an invoice is issued at $1 = ₹82 and settled when $1 = ₹83, the ₹1 delta posts automatically to <em>Realized Foreign Exchange Gain</em>.</p>
```

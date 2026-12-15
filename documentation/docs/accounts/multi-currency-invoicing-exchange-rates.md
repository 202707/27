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

## Content / CMS HTML Export

```html
<p>Trading with overseas clients and international suppliers requires billing in foreign currencies while maintaining accounting books in your domestic reporting currency. In BusinessKit, the multi-currency engine <strong>manages daily exchange rates, issues foreign currency invoices, and converts transactions to base currency</strong>, keeping global revenue accurate.</p>

<p>Customer billing and invoice generation are handled under <a href="/docs/shop/invoices-sales-orders">invoices and sales orders</a>.</p>

<h2>Base Currency vs Transaction Currency</h2>

<p>BusinessKit distinguishes between two operational currencies:</p>

<table>
  <thead>
    <tr>
      <th>Currency Role</th>
      <th>Scope</th>
      <th>Usage</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Base Currency</strong></td>
      <td>Profile-wide</td>
      <td>Defined in your profile settings (e.g. <code>USD</code>, <code>INR</code>, <code>EUR</code>, <code>GBP</code>). Used for all financial reports and general ledger totals.</td>
    </tr>
    <tr>
      <td><strong>Transaction Currency</strong></td>
      <td>Document-specific</td>
      <td>Chosen per invoice or purchase bill (e.g. Billing a European client in <code>EUR</code> when your base currency is <code>USD</code>).</td>
    </tr>
  </tbody>
</table>

<p>The base currency is configured in profile settings and verified in the <a href="/docs/accounts/chart-accounts">chart of accounts</a>.</p>

<h2>Managing Foreign Exchange Rates</h2>

<p>Exchange rates stored in <code>fin_currency_rates</code> define the conversion multiplier between currency pairs:</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Formula:</strong> <code>Base Currency Value = Foreign Currency Amount × Exchange Rate</code></p>
  </div>
</div>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Accounts &gt; Settings &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Accounts</strong> &gt; <strong>Settings</strong> &gt; <strong>Currency Rates</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add / Update Exchange</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add / Update Exchange Rate</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the From Currency</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>From Currency</strong> (e.g. <code>EUR</code>) and the <strong>To Currency</strong> (e.g. <code>USD</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the current conversion multiplier</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the current conversion multiplier (e.g. <code>1 EUR = 1.085 USD</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select the Effective Date</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Effective Date</strong> for the rate.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Save Rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Rate</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Currency Rate Configuration]
  ├── Pair: EUR to USD
  ├── Multiplier: 1.0850
  ├── Effective Date: Oct 2026
  └── Source: Central Bank Feed / Manual Override</code></pre>

<h2>Creating an International Invoice</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Invoices and click</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Invoices</strong> and click <strong>+ New Bill</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the invoice header</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the invoice header, select the client's preferred <strong>Currency</strong> (such as <code>EUR</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. BusinessKit fetches the active exchange rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit fetches the active exchange rate and displays the conversion indicator.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Add catalog items priced in your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add catalog items priced in your standard currency; BusinessKit converts them to foreign prices based on the active rate.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Save and issue the invoice</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Save and issue the invoice.</p>
    </div>
  </div>
</div>

<p>The customer receives a bill denominated in their native currency (<code>EUR 1,000.00</code>), while BusinessKit's general ledger records the transaction in base currency (<code>$1,085.00 USD</code>).</p>

<h2>Realized Foreign Exchange Gains and Losses</h2>

<p>If the exchange rate shifts between the date an invoice is issued and the date the customer's wire transfer lands in your bank:</p>

<ul>
  <li>If the foreign currency strengthened, BusinessKit records a <strong>Realized Foreign Exchange Gain</strong> (Credit to Income).</li>
  <li>If the foreign currency weakened, BusinessKit records a <strong>Realized Foreign Exchange Loss</strong> (Debit to Expense).</li>
</ul>

<p>Both variances reflect automatically in statements produced under <a href="/docs/accounts/profit-loss-balance-sheet-trial-balance">profit &amp; loss, balance sheet and trial balance</a>.</p>

<p>To close foreign receivables and reconcile foreign bank currency accounts at month-end, review <a href="/docs/accounts/close-month-reconcile-bank-gateway-payments">close the month: reconcile bank and gateway payments</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit convert foreign currency invoices to base currency?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit multiplies line item totals by the active exchange rate in fin_currency_rates for that date, recording base currency values in general ledger rows.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you set custom fixed exchange rates for specific foreign contracts?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can manually override market exchange rates by entering a fixed conversion rate for any currency pair.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where does realized forex gain or loss post upon payment settlement?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>When exchange rates shift between invoice date and payment date, the variance posts to a dedicated Foreign Exchange Gain/Loss account in the general ledger.</p>
    </div>
  </div>
</div>
```

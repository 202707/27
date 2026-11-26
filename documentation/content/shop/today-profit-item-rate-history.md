---
title: "Profit History"
subtitle: "Track daily margins and historical item prices"
seo_title: "Shop: Real-Time Gross Profits and Rate History"
slug: today-profit-item-rate-history
description: "Calculate real-time daily profit margins and review historical customer pricing trends for catalog items in the BusinessKit Shop analytics and reporting views."
app: shop
collection: Reports
type: how-to
order: 20
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/shop_analytics.rs
  - src/components/shop/CustomerRateHistory.tsx
  - src-tauri/src/commands/shop/billing.rs
related:
  - shop/billing-sales-analytics
  - shop/price-lists-customer-pricing
  - shop/invoices-sales-orders
  - products-inventory/products-services-bundles
faq:
  - q: "How is today's profit calculated?"
    a: "Today's profit subtracts the recorded unit procurement cost (landing cost) from the selling price across all invoices finalized on the current date."
  - q: "Can I see what price a customer was charged on their last order?"
    a: "Yes. The Customer Rate History view displays every past price charged to that specific client for any given catalog item."
---

Track same-day gross profit margins in real time and inspect historical selling prices charged to specific customer accounts over time.

## Requirements

- An active profile with the **Shop** app installed
- Items configured with unit cost (purchase cost) and selling prices
- Finalized billing records

## View Today's Profit

Store managers can monitor same-day profitability as counter sales take place.

1. Navigate to **Shop** > **Billing** or **Shop Analytics** (`/dashboard/shop`).
2. Locate the **Today's Summary** metric card.
3. Review the live figures:
   - **Today's Revenue**: Total sales invoiced today
   - **Today's Cost**: Total wholesale inventory value of goods sold today
   - **Today's Profit**: Net gross margin earned (`Revenue - Cost`)
   - **Margin Percentage**: Percentage profit margin realized on today's turnover
4. Every finalized sale updates these metrics instantly without requiring end-of-day batch processing.

## Inspect Item Rate History

When negotiating wholesale orders or quoting repeat clients, review historical prices charged on past transactions.

1. In the billing modal or product view, open **Rate History**.
2. Select the catalog product to review its rate timeline.
3. The table displays:
   - **Invoice Date**: When the price was charged
   - **Invoice Number**: Direct link to the source document
   - **Unit Price**: Negotiated rate applied on that invoice
   - **Quantity**: Volume purchased at that price
   - **Cashier / Operator**: Staff member who billed the sale

## Check Customer-Specific Rate History

Review what a specific buyer was charged historically to ensure pricing consistency.

1. Open **Shop** > **Customers** and select the buyer.
2. Select **Customer Rate History**.
3. Select an item from your catalog.
4. BusinessKit lists every prior purchase of that product by this customer, including past discounts, custom rates, and payment methods.

## Check It Worked

Selecting an item in the Customer Rate History tool displays a reverse-chronological list of every transaction involving that product.

## Next

- [Billing and Sales Analytics](/docs/shop/billing-sales-analytics): View long-term 30-day and 12-month margin trends.
- [Give a Wholesale Customer Their Own Prices](/docs/shop/give-wholesale-customer-own-prices): Lock in preferred rates for regular clients.

```html
<p class="lead">Calculate live gross margins by comparing selling prices against purchase cost prices, and audit historical price fluctuations over time.</p>
<div class="info-card" data-variant="info">
  <div class="info-card-title">Live Cost Basis</div>
  <p>Gross margin calculations reference your active purchase batch costs to deliver accurate real-time profitability data.</p>
</div>
```

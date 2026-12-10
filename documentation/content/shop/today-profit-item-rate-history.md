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

## Content / CMS HTML Export

```html
<p>Track same-day gross profit margins in real time and inspect historical selling prices charged to specific customer accounts over time.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Items configured with unit cost (purchase cost) and selling prices</li>
  <li>Finalized billing records</li>
</ul>

<h2>View Today's Profit</h2>

<p>Store managers can monitor same-day profitability as counter sales take place.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Billing</strong> or <strong>Shop Analytics</strong> (<code>/dashboard/shop</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the Today's Summary metric card</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the <strong>Today's Summary</strong> metric card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review the live figures</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the live figures:</p>
      <ul>
        <li><strong>Today's Revenue</strong>: Total sales invoiced today</li>
        <li><strong>Today's Cost</strong>: Total wholesale inventory value of goods sold today</li>
        <li><strong>Today's Profit</strong>: Net gross margin earned (<code>Revenue - Cost</code>)</li>
        <li><strong>Margin Percentage</strong>: Percentage profit margin realized on today's turnover</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Every finalized sale updates these metrics</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Every finalized sale updates these metrics instantly without requiring end-of-day batch processing.</p>
    </div>
  </div>
</div>

<h2>Inspect Item Rate History</h2>

<p>When negotiating wholesale orders or quoting repeat clients, review historical prices charged on past transactions.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the billing modal or product</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the billing modal or product view, open <strong>Rate History</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the catalog product to review</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the catalog product to review its rate timeline.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The table displays</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The table displays:</p>
      <ul>
        <li><strong>Invoice Date</strong>: When the price was charged</li>
        <li><strong>Invoice Number</strong>: Direct link to the source document</li>
        <li><strong>Unit Price</strong>: Negotiated rate applied on that invoice</li>
        <li><strong>Quantity</strong>: Volume purchased at that price</li>
        <li><strong>Cashier / Operator</strong>: Staff member who billed the sale</li>
      </ul>
    </div>
  </div>
</div>

<h2>Check Customer-Specific Rate History</h2>

<p>Review what a specific buyer was charged historically to ensure pricing consistency.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Customers and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Customers</strong> and select the buyer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Customer Rate History</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Customer Rate History</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select an item from your catalog</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select an item from your catalog.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit lists every prior purchase</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit lists every prior purchase of that product by this customer, including past discounts, custom rates, and payment methods.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>Selecting an item in the Customer Rate History tool displays a reverse-chronological list of every transaction involving that product.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How is today's profit calculated?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Today's profit subtracts the recorded unit procurement cost (landing cost) from the selling price across all invoices finalized on the current date.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I see what price a customer was charged on their last order?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. The Customer Rate History view displays every past price charged to that specific client for any given catalog item.</p>
    </div>
  </div>
</div>
```

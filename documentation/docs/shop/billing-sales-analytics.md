---
title: "Sales Analytics"
subtitle: "Review revenue, margins, and sales volume"
seo_title: "Shop: Daily Sales Analytics and Revenue Reports"
slug: billing-sales-analytics
description: "Inspect gross turnover, profit margins, invoice volumes, and geographic revenue distributions in the BusinessKit Shop analytics and performance reporting tools."
app: shop
collection: Reports
type: how-to
order: 19
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/shop_analytics.rs
  - src/components/shop/SingleItemBillingAnalytics.tsx
related:
  - shop/what-is-shop
  - shop/invoices-sales-orders
  - shop/today-profit-item-rate-history
  - dashboard/dashboard-analytics
faq:
  - q: "How frequently does billing analytics update?"
    a: "Sales figures aggregate automatically as invoices are settled and can be refreshed on demand with single-query CTE execution."
  - q: "Can I inspect revenue trends across 7 days, 30 days, or 12 months?"
    a: "Yes. The reporting dashboard provides selectable time ranges including 7-day, 30-day, 12-month, and all-time lifetime aggregations."
---

Monitor commercial performance, review gross revenue, track cost of goods sold, and analyze geographic customer distributions from the Shop analytics view.

## Requirements

- An active profile with the **Shop** app installed
- Finalized sales invoices recorded in your billing ledger

## View Sales Performance Metrics

Access high-level financial summaries for your active retail operations.

1. Navigate to **Shop** > **Analytics** or select the analytics tab on the billing dashboard.
2. Review the primary performance cards:
   - **Total Invoices**: Cumulative number of finalized sales bills
   - **Gross Revenue**: Total monetary volume billed
   - **Cost of Goods**: Cumulative wholesale procurement costs of items sold
   - **Net Gross Profit**: Revenue minus product costs
3. Toggle the reporting window to view performance over **7 Days**, **30 Days**, **12 Months**, or **Lifetime**.

## Geographic and Category Distribution

Understand where your customer base and sales volume originate.

1. In the reporting dashboard, scroll to the **Geographic Breakdown** section.
2. Review sales concentration across cities, states, and countries.
3. Compare product category performance to see whether apparel, groceries, or service billings generate the highest margins.

## Analyze Individual Item Performance

Drill into specific catalog items to evaluate sales velocity and profit margins.

1. In **Products & Inventory**, select any item to open its details panel.
2. Select **Billing Analytics**.
3. Inspect total units sold, gross revenue generated, average selling rate, and return rates for that specific product.

## Check It Worked

The charts plot your daily turnover curves and calculate total profit margins directly from invoice line items.

## Next

- [Today's Profit and Item Rate History](/docs/shop/today-profit-item-rate-history): Track same-day margins and price changes.
- [Dashboard Analytics](/docs/dashboard/dashboard-analytics): Compare shop revenue with overall workspace metrics.

## Content / CMS HTML Export

```html
<p>Monitor commercial performance, review gross revenue, track cost of goods sold, and analyze geographic customer distributions from the Shop analytics view.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Finalized sales invoices recorded in your billing ledger</li>
</ul>

<h2>View Sales Performance Metrics</h2>

<p>Access high-level financial summaries for your active retail operations.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Analytics</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Analytics</strong> or select the analytics tab on the billing dashboard.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Review the primary performance cards</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the primary performance cards:</p>
      <ul>
        <li><strong>Total Invoices</strong>: Cumulative number of finalized sales bills</li>
        <li><strong>Gross Revenue</strong>: Total monetary volume billed</li>
        <li><strong>Cost of Goods</strong>: Cumulative wholesale procurement costs of items sold</li>
        <li><strong>Net Gross Profit</strong>: Revenue minus product costs</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Toggle the reporting window to view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle the reporting window to view performance over <strong>7 Days</strong>, <strong>30 Days</strong>, <strong>12 Months</strong>, or <strong>Lifetime</strong>.</p>
    </div>
  </div>
</div>

<h2>Geographic and Category Distribution</h2>

<p>Understand where your customer base and sales volume originate.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the reporting dashboard</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the reporting dashboard, scroll to the <strong>Geographic Breakdown</strong> section.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Review sales concentration across cities</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review sales concentration across cities, states, and countries.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Compare product category performance to see</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Compare product category performance to see whether apparel, groceries, or service billings generate the highest margins.</p>
    </div>
  </div>
</div>

<h2>Analyze Individual Item Performance</h2>

<p>Drill into specific catalog items to evaluate sales velocity and profit margins.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In Products &amp; Inventory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In <strong>Products &amp; Inventory</strong>, select any item to open its details panel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Billing Analytics</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Billing Analytics</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Inspect total units sold</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Inspect total units sold, gross revenue generated, average selling rate, and return rates for that specific product.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The charts plot your daily turnover curves and calculate total profit margins directly from invoice line items.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How frequently does billing analytics update?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Sales figures aggregate automatically as invoices are settled and can be refreshed on demand with single-query CTE execution.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I inspect revenue trends across 7 days, 30 days, or 12 months?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. The reporting dashboard provides selectable time ranges including 7-day, 30-day, 12-month, and all-time lifetime aggregations.</p>
    </div>
  </div>
</div>
```

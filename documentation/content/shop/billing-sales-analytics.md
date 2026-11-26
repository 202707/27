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

```html
<p class="lead">Visualize sales velocity, top-performing product categories, cashier productivity, and revenue breakdowns across customizable date ranges.</p>
<h2>Key Performance Dashboards</h2>
<table>
  <thead>
    <tr>
      <th>Report Module</th>
      <th>Key Metrics Tracked</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Daily Sales Summary</strong></td>
      <td>Gross revenue, discounts applied, taxes collected, net sales</td>
    </tr>
    <tr>
      <td><strong>Payment Method Mix</strong></td>
      <td>Distribution across Cash, Card, UPI, and Customer Credit</td>
    </tr>
    <tr>
      <td><strong>Top Selling Products</strong></td>
      <td>High-volume items by units sold and margin contribution</td>
    </tr>
  </tbody>
</table>
```

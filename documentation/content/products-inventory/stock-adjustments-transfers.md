---
title: "Stock Transfers"
subtitle: "Reconcile Stock Variance and Transfer Between Sites"
order: 6
app: "products-inventory"
category: "Stock"
slug: "stock-adjustments-transfers"
seo_title: "Inventory: Stock Adjustments and Inter-Warehouse Transfers"
description: "Reconcile stock count variances, record shrinkage or damage, and execute audited inter-warehouse stock transfers across retail locations in BusinessKit."
keywords:
  - "stock adjustments inventory"
  - "warehouse transfers"
  - "inventory shrinkage reconciliation"
  - "stock variance audit"
faq:
  - q: "What is the difference between a stock adjustment and a transfer?"
    a: "An adjustment corrects the balance within a single warehouse due to damage or audit count discrepancies. A transfer relocates physical units between two distinct warehouses."
  - q: "Do stock adjustments require an explanation reason?"
    a: "Yes, BusinessKit prompts you to enter notes or select a reason like breakage, theft, or periodic cycle count to maintain an audited record."
  - q: "Does a transfer change overall business stock valuation?"
    a: "No, a transfer moves value from the source warehouse asset account to the destination warehouse asset account without impacting profit and loss."
status: publish
collection: "Stock"
updated: 2026-11-21
---

Stock adjustments and inter-warehouse transfers allow store managers to **reconcile physical inventory counts against digital records** and relocate merchandise across company branches. Every adjustment and transfer writes directly to the stock ledger, preserving full auditability.

All location-based movements rely on destination facilities defined under [warehouses](/docs/shop/warehouses).

## Stock Adjustments

Adjustments resolve discrepancies identified during cycle counts, write off damaged merchandise, or record promotional samples.

### Common Adjustment Reasons

| Reason | Adjustment Direction | Accounting Impact |
| :--- | :--- | :--- |
| **Damaged Goods** | Adjustment Out (-Qty) | Written off to operational expense or scrap |
| **Physical Count Surplus** | Adjustment In (+Qty) | Inventory gain credited to balance sheet |
| **Theft or Shrinkage** | Adjustment Out (-Qty) | Stock loss recorded in ledger notes |
| **Store Demonstration** | Adjustment Out (-Qty) | Reclassified as marketing expense |

### How to Post a Stock Adjustment

1. Open **Shop** > **Products** > **Inventory**.
2. Click **Adjust Stock** in the upper toolbar to display the adjustment drawer.
3. Select the affected item and target warehouse.
4. Review the current on-hand quantity calculated by BusinessKit.
5. Enter the **New Count** (or specify an explicit positive or negative quantity delta).
6. Enter mandatory adjustment notes describing the reason for the count update.
7. Click **Confirm Adjustment** to record an `adjustment_in` or `adjustment_out` line in the [stock ledger](/docs/products-inventory/stock-ledger).

```text
[Adjust Stock Slide-Over]
  ├── Product: Organic Olive Oil 500ml
  ├── Warehouse: Main Retail Store
  ├── Current Balance: 42 units
  ├── New Count: 39 units (Delta: -3 units)
  ├── Reason Notes: Glass breakage during shelf restocking
  └── [Confirm Adjustment] -> Writes adjustment_out to ledger
```

## Inter-Warehouse Transfers

When rebalancing merchandise across multiple outlets, execute a transfer rather than manual receipt and deduction entries.

1. In the **Inventory** view, select **Transfer Stock**.
2. Choose the **Source Warehouse** where inventory currently sits.
3. Choose the **Destination Warehouse** receiving the shipment.
4. Add the items and quantities being transported.
5. Click **Execute Transfer**.

BusinessKit atomically writes two matching rows in `shop_stock_ledger`: a `transfer_out` deduction from the origin facility and a `transfer_in` credit to the destination. Both [stock levels by warehouse](/docs/products-inventory/stock-levels-by-warehouse) update simultaneously.

For structured periodic physical inventory audits, review the complete workflow in [count and correct your stock](/docs/products-inventory/count-correct-stock).

## Content / CMS HTML Export

```html
<p>Stock adjustments and inter-warehouse transfers allow store managers to <strong>reconcile physical inventory counts against digital records</strong> and relocate merchandise across company branches. Every adjustment and transfer writes directly to the stock ledger, preserving full auditability.</p>

<p>All location-based movements rely on destination facilities defined under <a href="/docs/shop/warehouses">warehouses</a>.</p>

<h2>Stock Adjustments</h2>

<p>Adjustments resolve discrepancies identified during cycle counts, write off damaged merchandise, or record promotional samples.</p>

<h3>Common Adjustment Reasons</h3>

<table>
  <thead>
    <tr>
      <th>Reason</th>
      <th>Adjustment Direction</th>
      <th>Accounting Impact</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Damaged Goods</strong></td>
      <td>Adjustment Out (-Qty)</td>
      <td>Written off to operational expense or scrap</td>
    </tr>
    <tr>
      <td><strong>Physical Count Surplus</strong></td>
      <td>Adjustment In (+Qty)</td>
      <td>Inventory gain credited to balance sheet</td>
    </tr>
    <tr>
      <td><strong>Theft or Shrinkage</strong></td>
      <td>Adjustment Out (-Qty)</td>
      <td>Stock loss recorded in ledger notes</td>
    </tr>
    <tr>
      <td><strong>Store Demonstration</strong></td>
      <td>Adjustment Out (-Qty)</td>
      <td>Reclassified as marketing expense</td>
    </tr>
  </tbody>
</table>

<h3>How to Post a Stock Adjustment</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Products &gt; Inventory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Inventory</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Adjust Stock in the upper</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Adjust Stock</strong> in the upper toolbar to display the adjustment drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the affected item and target</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the affected item and target warehouse.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Review the current on-hand quantity calculated</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the current on-hand quantity calculated by BusinessKit.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter the New Count</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the <strong>New Count</strong> (or specify an explicit positive or negative quantity delta).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter mandatory adjustment notes describing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter mandatory adjustment notes describing the reason for the count update.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Confirm Adjustment to record</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Adjustment</strong> to record an <code>adjustment_in</code> or <code>adjustment_out</code> line in the <a href="/docs/products-inventory/stock-ledger">stock ledger</a>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Adjust Stock Slide-Over]
  ├── Product: Organic Olive Oil 500ml
  ├── Warehouse: Main Retail Store
  ├── Current Balance: 42 units
  ├── New Count: 39 units (Delta: -3 units)
  ├── Reason Notes: Glass breakage during shelf restocking
  └── [Confirm Adjustment] -&gt; Writes adjustment_out to ledger</code></pre>

<h2>Inter-Warehouse Transfers</h2>

<p>When rebalancing merchandise across multiple outlets, execute a transfer rather than manual receipt and deduction entries.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the Inventory view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Inventory</strong> view, select <strong>Transfer Stock</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Choose the Source Warehouse where inventory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the <strong>Source Warehouse</strong> where inventory currently sits.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Choose the Destination Warehouse receiving</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the <strong>Destination Warehouse</strong> receiving the shipment.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Add the items and quantities being</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add the items and quantities being transported.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Execute Transfer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Execute Transfer</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit atomically writes two matching rows in <code>shop_stock_ledger</code>: a <code>transfer_out</code> deduction from the origin facility and a <code>transfer_in</code> credit to the destination. Both <a href="/docs/products-inventory/stock-levels-by-warehouse">stock levels by warehouse</a> update simultaneously.</p>

<p>For structured periodic physical inventory audits, review the complete workflow in <a href="/docs/products-inventory/count-correct-stock">count and correct your stock</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between a stock adjustment and a transfer?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An adjustment corrects the balance within a single warehouse due to damage or audit count discrepancies. A transfer relocates physical units between two distinct warehouses.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do stock adjustments require an explanation reason?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit prompts you to enter notes or select a reason like breakage, theft, or periodic cycle count to maintain an audited record.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does a transfer change overall business stock valuation?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, a transfer moves value from the source warehouse asset account to the destination warehouse asset account without impacting profit and loss.</p>
    </div>
  </div>
</div>
```

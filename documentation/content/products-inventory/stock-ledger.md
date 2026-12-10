---
title: "Stock Ledger"
subtitle: "Audit Historical Stock Inflows and Outflows"
order: 5
app: "products-inventory"
category: "Stock"
slug: "stock-ledger"
seo_title: "Inventory: FIFO Stock Movement and Audit Ledger"
description: "Audit every inventory transaction in BusinessKit with chronological stock ledger movements, inward receipts, sales deductions, transfers, and unit costs."
keywords:
  - "stock ledger audit"
  - "inventory movement history"
  - "goods receipt tracking"
  - "stock transaction log"
faq:
  - q: "Can a stock ledger entry be deleted or modified directly?"
    a: "No, stock ledger rows are immutable audit logs. Correcting an erroneous quantity requires posting an offsetting adjustment entry."
  - q: "What movement types are recorded in the BusinessKit stock ledger?"
    a: "The ledger logs purchase, sale, adjustment_in, adjustment_out, transfer_in, transfer_out, and return movement types."
  - q: "Does the stock ledger track unit purchase costs?"
    a: "Yes, every inward receipt logs the landing cost per unit and total cost value, supporting FIFO and weighted-average inventory valuation."
status: publish
collection: "Stock"
updated: 2026-11-21
---

The stock ledger serves as the immutable audit trail for every physical unit entering, moving within, or exiting your business. BusinessKit logs each transaction with timestamps, document references, quantities, and running balances, **guaranteeing complete accounting transparency**.

Ledger entries directly substantiate the live balances visible on [stock levels by warehouse](/docs/products-inventory/stock-levels-by-warehouse).

## Ledger Movement Types

Every inventory event generates an audited ledger line assigned to a specific movement type:

| Movement Type | Direction | Valuation Impact | Triggering Document |
| :--- | :--- | :--- | :--- |
| `purchase` | Inflow (+Qty) | Adds inventory asset value at cost | [Goods receipts (purchases)](/docs/products-inventory/goods-receipts) |
| `sale` | Outflow (-Qty) | Credits inventory and debits COGS | [Invoices and sales orders](/docs/shop/invoices-sales-orders) |
| `adjustment_in` | Inflow (+Qty) | Increases count following physical audit | Stock adjustment slide-over |
| `adjustment_out` | Outflow (-Qty) | Decreases count due to damage or shrinkage | Stock adjustment slide-over |
| `transfer_in` | Inflow (+Qty) | Adds stock to destination warehouse | Inter-warehouse transfer |
| `transfer_out` | Outflow (-Qty) | Deducts stock from source warehouse | Inter-warehouse transfer |

## Reviewing the Movements Tab

To inspect ledger entries, go to **Shop** > **Products** > **Inventory** and click the **Movements** tab.

```text
Shop > Products > Inventory > Movements Tab
  ├── Columns: Date | Item | Warehouse | Type | Qty In | Qty Out | Unit Cost | Total Cost | Balance After | Ref
```

1. **Date & Time**: Exact timestamp when the transaction was committed to the Turso profile database.
2. **Item & SKU**: Product name and identifier associated with the movement.
3. **Movement Type**: Visual pill showing green for inflows and red for deductions.
4. **Qty In & Qty Out**: Exact quantity delta applied to the stock pool.
5. **Balance After**: The recalculated on-hand stock position immediately following the transaction.
6. **Reference**: Clickable link to the originating invoice, receipt, or adjustment ID.

## Lazy-Loading and Performance

The stock ledger query employs optimized pagination, loading 80 movement records per roundtrip. Click **Load More** at the base of the table to stream historical transactions sequentially without degrading interface responsiveness during busy shifts.

When discrepancies arise between physical counts and system balances, post an audited correction through [stock adjustments and transfers](/docs/products-inventory/stock-adjustments-transfers).

## Content / CMS HTML Export

```html
<p>The stock ledger serves as the immutable audit trail for every physical unit entering, moving within, or exiting your business. BusinessKit logs each transaction with timestamps, document references, quantities, and running balances, <strong>guaranteeing complete accounting transparency</strong>.</p>

<p>Ledger entries directly substantiate the live balances visible on <a href="/docs/products-inventory/stock-levels-by-warehouse">stock levels by warehouse</a>.</p>

<h2>Ledger Movement Types</h2>

<p>Every inventory event generates an audited ledger line assigned to a specific movement type:</p>

<table>
  <thead>
    <tr>
      <th>Movement Type</th>
      <th>Direction</th>
      <th>Valuation Impact</th>
      <th>Triggering Document</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>purchase</code></td>
      <td>Inflow (+Qty)</td>
      <td>Adds inventory asset value at cost</td>
      <td><a href="/docs/products-inventory/goods-receipts">Goods receipts (purchases)</a></td>
    </tr>
    <tr>
      <td><code>sale</code></td>
      <td>Outflow (-Qty)</td>
      <td>Credits inventory and debits COGS</td>
      <td><a href="/docs/shop/invoices-sales-orders">Invoices and sales orders</a></td>
    </tr>
    <tr>
      <td><code>adjustment_in</code></td>
      <td>Inflow (+Qty)</td>
      <td>Increases count following physical audit</td>
      <td>Stock adjustment slide-over</td>
    </tr>
    <tr>
      <td><code>adjustment_out</code></td>
      <td>Outflow (-Qty)</td>
      <td>Decreases count due to damage or shrinkage</td>
      <td>Stock adjustment slide-over</td>
    </tr>
    <tr>
      <td><code>transfer_in</code></td>
      <td>Inflow (+Qty)</td>
      <td>Adds stock to destination warehouse</td>
      <td>Inter-warehouse transfer</td>
    </tr>
    <tr>
      <td><code>transfer_out</code></td>
      <td>Outflow (-Qty)</td>
      <td>Deducts stock from source warehouse</td>
      <td>Inter-warehouse transfer</td>
    </tr>
  </tbody>
</table>

<h2>Reviewing the Movements Tab</h2>

<p>To inspect ledger entries, go to <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Inventory</strong> and click the <strong>Movements</strong> tab.</p>

<pre><code class="language-plaintext">Shop &gt; Products &gt; Inventory &gt; Movements Tab
  ├── Columns: Date | Item | Warehouse | Type | Qty In | Qty Out | Unit Cost | Total Cost | Balance After | Ref</code></pre>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Date &amp; Time</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Date &amp; Time</strong>: Exact timestamp when the transaction was committed to the Turso profile database.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Item &amp; SKU</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Item &amp; SKU</strong>: Product name and identifier associated with the movement.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Movement Type</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Movement Type</strong>: Visual pill showing green for inflows and red for deductions.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Qty In &amp; Qty Out</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Qty In &amp; Qty Out</strong>: Exact quantity delta applied to the stock pool.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Balance After</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Balance After</strong>: The recalculated on-hand stock position immediately following the transaction.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Reference</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Reference</strong>: Clickable link to the originating invoice, receipt, or adjustment ID.</p>
    </div>
  </div>
</div>

<h2>Lazy-Loading and Performance</h2>

<p>The stock ledger query employs optimized pagination, loading 80 movement records per roundtrip. Click <strong>Load More</strong> at the base of the table to stream historical transactions sequentially without degrading interface responsiveness during busy shifts.</p>

<p>When discrepancies arise between physical counts and system balances, post an audited correction through <a href="/docs/products-inventory/stock-adjustments-transfers">stock adjustments and transfers</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a stock ledger entry be deleted or modified directly?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, stock ledger rows are immutable audit logs. Correcting an erroneous quantity requires posting an offsetting adjustment entry.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What movement types are recorded in the BusinessKit stock ledger?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The ledger logs purchase, sale, adjustment_in, adjustment_out, transfer_in, transfer_out, and return movement types.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does the stock ledger track unit purchase costs?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, every inward receipt logs the landing cost per unit and total cost value, supporting FIFO and weighted-average inventory valuation.</p>
    </div>
  </div>
</div>
```

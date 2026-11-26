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

```html
<p class="lead">Maintain an immutable audit trail of every inventory movement, tracking purchase receipts, customer checkout deductions, returns, and write-offs.</p>
<div class="info-card" data-variant="info">
  <div class="info-card-title">Immutable Transaction Log</div>
  <p>Every stock transaction writes a permanent record into the <code>stock_ledger</code> table with timestamp, reference document ID, warehouse, and running balance.</p>
</div>
<h2>Transaction Entry Types</h2>
<ul>
  <li><code>PURCHASE_RECEIPT</code>: Inward stock addition from verified vendor deliveries.</li>
  <li><code>SALES_INVOICE</code>: Outward stock deduction upon completed POS or online sales.</li>
  <li><code>TRANSFER_IN / OUT</code>: Inter-warehouse stock balance adjustments.</li>
  <li><code>AUDIT_ADJUSTMENT</code>: Reconciled count variance from physical audits.</li>
</ul>
```

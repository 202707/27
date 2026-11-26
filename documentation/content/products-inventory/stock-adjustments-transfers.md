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

```html
<p class="lead">Transfer stock between branches with in-transit auditing, and log manual inventory adjustments for damages, shrinkage, or promotional samples.</p>
<h2>Transfer Workflow</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Dispatch Stock</strong>
      <p>Initiate transfer from Source Warehouse; goods status changes to In-Transit.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Receive & Verify</strong>
      <p>Destination warehouse verifies physical piece count against the dispatch slip.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Post to Ledger</strong>
      <p>Inventory balance increments at the destination branch immediately upon acceptance.</p>
    </div>
  </div>
</div>
```

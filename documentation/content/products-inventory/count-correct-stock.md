---
title: "Stock Audits"
subtitle: "Execute Physical Inventory Counts and Reconcile Variances"
order: 11
app: "products-inventory"
category: "Recipes"
slug: "count-correct-stock"
seo_title: "Inventory: Performing Physical Stock Audits and Correction"
description: "Learn how to run physical stock counts, identify shrinkage, and post audited inventory adjustment records to reconcile stock balances in BusinessKit."
keywords:
  - "count and correct stock"
  - "physical inventory audit"
  - "stock variance reconciliation"
  - "cycle count retail"
faq:
  - q: "Should store operations be paused during a physical stock count?"
    a: "Conducting stock counts outside active store hours or pausing register checkout for that section prevents unrecorded movements from skewing the audit count."
  - q: "How does BusinessKit log a stock write-off due to shrinkage or theft?"
    a: "BusinessKit records an adjustment_out ledger entry with the exact quantity deficit, deducting units from the warehouse balance and preserving your explanatory notes."
  - q: "Can you review past stock count adjustment notes?"
    a: "Yes, all adjustment notes appear in the stock ledger movements table and can be inspected at any time for accounting audits."
status: publish
collection: "Recipes"
updated: 2026-11-21
---

Physical stock counts keep digital inventory aligned with actual merchandise on retail shelves and warehouse racks. This recipe outlines how to **conduct a physical inventory count, determine variance discrepancies, and record audited adjustment entries** in BusinessKit.

Adjustment entries post audited movement lines to the [stock ledger](/docs/products-inventory/stock-ledger).

## Step 1: Prepare the Count Sheet

1. Navigate to **Shop** > **Products** > **Inventory** and click the **Position** tab.
2. Filter the table by the target warehouse you are auditing, matching [stock levels by warehouse](/docs/products-inventory/stock-levels-by-warehouse).
3. Export or note down the list of items, SKUs, and expected system quantities.
4. Ensure all pending point-of-sale bills and shift cash counts are closed under [pos shifts and cash counting](/docs/shop/pos-shifts-cash-counting).

```text
Physical Inventory Audit Sheet
  Store: Downtown Retail Location
  Date: October 23, 2026
  Item: Artisan Ceramic Mug (SKU: MUG-ART-01)
  Expected System Qty: 28 units
  Actual Physical Count: 25 units
  Discrepancy (Variance): -3 units (Deficit)
```

## Step 2: Perform the Physical Count

1. Have your store team physically count the stock on shelves, display tables, and storage backrooms.
2. Group damaged or unsellable units separately to account for them properly.
3. Compare the verified physical count against the expected system balance to identify variances.

## Step 3: Post the Adjustment in BusinessKit

1. Open **Shop** > **Products** > **Inventory**.
2. Click **Adjust Stock** in the upper toolbar to launch the slide-over drawer.
3. Search and select the audited item.
4. Select the warehouse where the count was conducted.
5. In the **New Count** field, enter the verified physical number (for example, `25`).
6. BusinessKit automatically calculates the variance delta (`-3`).
7. In the **Notes** field, document the specific reason (for example, `Periodic cycle count: 2 broken units discarded, 1 unexplained variance`).
8. Click **Confirm Adjustment** to finalize the record.

```text
[Adjust Stock Slide-Over]
  Item: Artisan Ceramic Mug
  Warehouse: Downtown Retail Location
  Current System Balance: 28
  Physical Count: 25 (Delta: -3)
  Notes: Shelf breakage during restocking
  [Confirm Adjustment] -> Posts adjustment_out to stock ledger
```

## Step 4: Verify the Updated Inventory Balance

Return to the **Position** tab and verify that the on-hand quantity now reflects the verified physical count.

To review the timestamped transaction and reason notes, switch to the **Movements** tab in the inventory workspace. The adjustment is fully logged in accordance with [stock adjustments and transfers](/docs/products-inventory/stock-adjustments-transfers).

```html
<p class="lead">Step-by-step procedure for performing cycle counts, logging shelf audits, and reconciling discrepancies between physical stock and software balances.</p>
<h2>Audit Execution Steps</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Initiate Cycle Count Session</strong>
      <p>Freeze stock movement for the selected category or warehouse shelf aisle.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Scan Physical Counts</strong>
      <p>Scan each item barcode and record total physical counts present on the shelf.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Reconcile Variance</strong>
      <p>Review over/short discrepancies and post a single corrective reconciliation entry.</p>
    </div>
  </div>
</div>
```

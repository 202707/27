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

## Content / CMS HTML Export

```html
<p>Physical stock counts keep digital inventory aligned with actual merchandise on retail shelves and warehouse racks. This recipe outlines how to <strong>conduct a physical inventory count, determine variance discrepancies, and record audited adjustment entries</strong> in BusinessKit.</p>

<p>Adjustment entries post audited movement lines to the <a href="/docs/products-inventory/stock-ledger">stock ledger</a>.</p>

<h2>Step 1: Prepare the Count Sheet</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Products &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Inventory</strong> and click the <strong>Position</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Filter the table by the target</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Filter the table by the target warehouse you are auditing, matching <a href="/docs/products-inventory/stock-levels-by-warehouse">stock levels by warehouse</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Export or note down the list</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Export or note down the list of items, SKUs, and expected system quantities.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Ensure all pending point-of-sale bills</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Ensure all pending point-of-sale bills and shift cash counts are closed under <a href="/docs/shop/pos-shifts-cash-counting">pos shifts and cash counting</a>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Physical Inventory Audit Sheet
  Store: Downtown Retail Location
  Date: October 23, 2026
  Item: Artisan Ceramic Mug (SKU: MUG-ART-01)
  Expected System Qty: 28 units
  Actual Physical Count: 25 units
  Discrepancy (Variance): -3 units (Deficit)</code></pre>

<h2>Step 2: Perform the Physical Count</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Have your store team physically count</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Have your store team physically count the stock on shelves, display tables, and storage backrooms.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Group damaged or unsellable units separately</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Group damaged or unsellable units separately to account for them properly.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Compare the verified physical count against</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Compare the verified physical count against the expected system balance to identify variances.</p>
    </div>
  </div>
</div>

<h2>Step 3: Post the Adjustment in BusinessKit</h2>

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
      <p>Click <strong>Adjust Stock</strong> in the upper toolbar to launch the slide-over drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Search and select the audited item</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Search and select the audited item.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the warehouse where the count</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the warehouse where the count was conducted.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the New Count field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>New Count</strong> field, enter the verified physical number (for example, <code>25</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. BusinessKit automatically calculates the variance delta</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit automatically calculates the variance delta (<code>-3</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. In the Notes field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Notes</strong> field, document the specific reason (for example, <code>Periodic cycle count: 2 broken units discarded, 1 unexplained variance</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Click Confirm Adjustment to finalize</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Adjustment</strong> to finalize the record.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Adjust Stock Slide-Over]
  Item: Artisan Ceramic Mug
  Warehouse: Downtown Retail Location
  Current System Balance: 28
  Physical Count: 25 (Delta: -3)
  Notes: Shelf breakage during restocking
  [Confirm Adjustment] -&gt; Posts adjustment_out to stock ledger</code></pre>

<h2>Step 4: Verify the Updated Inventory Balance</h2>

<p>Return to the <strong>Position</strong> tab and verify that the on-hand quantity now reflects the verified physical count.</p>

<p>To review the timestamped transaction and reason notes, switch to the <strong>Movements</strong> tab in the inventory workspace. The adjustment is fully logged in accordance with <a href="/docs/products-inventory/stock-adjustments-transfers">stock adjustments and transfers</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Should store operations be paused during a physical stock count?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Conducting stock counts outside active store hours or pausing register checkout for that section prevents unrecorded movements from skewing the audit count.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit log a stock write-off due to shrinkage or theft?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit records an adjustment_out ledger entry with the exact quantity deficit, deducting units from the warehouse balance and preserving your explanatory notes.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you review past stock count adjustment notes?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, all adjustment notes appear in the stock ledger movements table and can be inspected at any time for accounting audits.</p>
    </div>
  </div>
</div>
```

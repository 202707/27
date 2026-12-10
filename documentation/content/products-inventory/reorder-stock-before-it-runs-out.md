---
title: "Reorder Stock"
subtitle: "Identify Depleted Stock and Generate Supplier Replenishments"
order: 10
app: "products-inventory"
category: "Recipes"
slug: "reorder-stock-before-it-runs-out"
seo_title: "Inventory: Preventing Stockouts with Proactive Reorders"
description: "Learn how to identify low-stock alerts, calculate supplier replenishment quantities, and create vendor purchase orders before running out of stock in BusinessKit."
keywords:
  - "reorder stock recipe"
  - "low stock replenishment"
  - "supplier purchase order"
  - "inventory stockout prevention"
faq:
  - q: "How frequently should inventory managers check low-stock alerts?"
    a: "Reviewing triggered alerts daily before morning supplier order cutoffs ensures sufficient lead time to prevent stockouts."
  - q: "What should you do if a supplier has a minimum order quantity (MOQ)?"
    a: "Adjust the reorder quantity setting in the product reorder rule to match or exceed the supplier's required MOQ."
  - q: "Can you create a reorder rule for items with zero current stock?"
    a: "Yes, you can establish reorder thresholds on any product regardless of current stock balance, flagging the item immediately for replenishment."
status: publish
collection: "Recipes"
updated: 2026-11-21
---

Running out of fast-moving products causes lost revenue and frustrated shoppers. This recipe shows you how to **monitor automated replenishment alerts, calculate required purchase quantities, and create supplier orders** before shelves run empty.

This workflow builds upon safety thresholds configured under [reorder rules and low-stock alerts](/docs/products-inventory/reorder-rules-low-stock-alerts).

## Step 1: Inspect the Triggered Alerts View

1. Navigate to **Shop** > **Products** > **Reorder**.
2. Select the **Triggered Alerts** tab.
3. Review items displaying amber warning badges.
4. Verify the **On Hand** stock quantity against the configured **Min Qty** safety threshold.
5. Take note of the suggested **Reorder Qty** calculated for each depleted SKU.

```text
Shop > Products > Reorder > Triggered Alerts
  ├── Product: Organic Green Tea 100g
  ├── Warehouse: Main Downtown Store
  ├── Current On-Hand: 4 units (Below Min: 10 units)
  └── Recommended Reorder: 24 units
```

If an item shows unexpected numbers, cross-reference on-hand totals against [stock levels by warehouse](/docs/products-inventory/stock-levels-by-warehouse).

## Step 2: Group Orders by Preferred Vendor

To minimize freight charges and meet supplier order minimums, group depleted products by their distributor:

1. Click on the vendor association link to view supplier contact cards under [vendors and vendor items](/docs/shop/vendors-vendor-items).
2. Filter the depleted items list by your designated supplier.
3. Consolidate replenishment quantities across all items supplied by that partner into a single order manifest.

## Step 3: Issue the Order and Log the Inward Shipment

1. Transmit the purchase order manifest to your supplier via email, phone, or messaging channels.
2. When the carrier delivers the packages, open **Shop** > **Products** > **Inventory**.
3. Click **Receive Stock** to open the intake drawer.
4. Select the vendor and enter their delivery invoice number.
5. Input the delivered quantities, verify landed costs, and confirm any promotional schemes.
6. Click **Receive Stock** to commit the document in [goods receipts (purchases)](/docs/products-inventory/goods-receipts).

Upon saving, incoming units credit the warehouse ledger balance. The item balance rises above the safety threshold, automatically removing it from the Triggered Alerts queue.

## Content / CMS HTML Export

```html
<p>Running out of fast-moving products causes lost revenue and frustrated shoppers. This recipe shows you how to <strong>monitor automated replenishment alerts, calculate required purchase quantities, and create supplier orders</strong> before shelves run empty.</p>

<p>This workflow builds upon safety thresholds configured under <a href="/docs/products-inventory/reorder-rules-low-stock-alerts">reorder rules and low-stock alerts</a>.</p>

<h2>Step 1: Inspect the Triggered Alerts View</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Products &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Reorder</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the Triggered Alerts tab</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Triggered Alerts</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review items displaying amber warning badges</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review items displaying amber warning badges.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Verify the On Hand stock quantity</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify the <strong>On Hand</strong> stock quantity against the configured <strong>Min Qty</strong> safety threshold.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Take note of the suggested Reorder</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Take note of the suggested <strong>Reorder Qty</strong> calculated for each depleted SKU.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Shop &gt; Products &gt; Reorder &gt; Triggered Alerts
  ├── Product: Organic Green Tea 100g
  ├── Warehouse: Main Downtown Store
  ├── Current On-Hand: 4 units (Below Min: 10 units)
  └── Recommended Reorder: 24 units</code></pre>

<p>If an item shows unexpected numbers, cross-reference on-hand totals against <a href="/docs/products-inventory/stock-levels-by-warehouse">stock levels by warehouse</a>.</p>

<h2>Step 2: Group Orders by Preferred Vendor</h2>

<p>To minimize freight charges and meet supplier order minimums, group depleted products by their distributor:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Click on the vendor association link</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click on the vendor association link to view supplier contact cards under <a href="/docs/shop/vendors-vendor-items">vendors and vendor items</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Filter the depleted items list</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Filter the depleted items list by your designated supplier.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Consolidate replenishment quantities across all items</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Consolidate replenishment quantities across all items supplied by that partner into a single order manifest.</p>
    </div>
  </div>
</div>

<h2>Step 3: Issue the Order and Log the Inward Shipment</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Transmit the purchase order manifest</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Transmit the purchase order manifest to your supplier via email, phone, or messaging channels.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. When the carrier delivers the packages</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When the carrier delivers the packages, open <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Inventory</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click Receive Stock to open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Receive Stock</strong> to open the intake drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the vendor and enter their</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the vendor and enter their delivery invoice number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Input the delivered quantities</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Input the delivered quantities, verify landed costs, and confirm any promotional schemes.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Receive Stock to commit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Receive Stock</strong> to commit the document in <a href="/docs/products-inventory/goods-receipts">goods receipts (purchases)</a>.</p>
    </div>
  </div>
</div>

<p>Upon saving, incoming units credit the warehouse ledger balance. The item balance rises above the safety threshold, automatically removing it from the Triggered Alerts queue.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How frequently should inventory managers check low-stock alerts?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Reviewing triggered alerts daily before morning supplier order cutoffs ensures sufficient lead time to prevent stockouts.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What should you do if a supplier has a minimum order quantity (MOQ)?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Adjust the reorder quantity setting in the product reorder rule to match or exceed the supplier's required MOQ.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you create a reorder rule for items with zero current stock?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can establish reorder thresholds on any product regardless of current stock balance, flagging the item immediately for replenishment.</p>
    </div>
  </div>
</div>
```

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

```html
<p class="lead">Actionable guide to identifying fast-depleting catalog items and generating purchase orders to replenish inventory before stockouts occur.</p>
<h2>Replenishment Steps</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Review Low Stock Dashboard</strong>
      <p>Filter products by <em>Below Reorder Point</em> to isolate urgent restocking requirements.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Generate PO Drafts</strong>
      <p>Click <em>Create Purchase Orders</em>; items group automatically by preferred vendor.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Send to Suppliers</strong>
      <p>Export or email purchase order PDFs directly to supplier sales contacts.</p>
    </div>
  </div>
</div>
```

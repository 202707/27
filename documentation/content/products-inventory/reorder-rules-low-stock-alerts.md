---
title: "Reorder Rules"
subtitle: "Configure Minimum Thresholds and Replenishment Warnings"
order: 8
app: "products-inventory"
category: "Stock"
slug: "reorder-rules-low-stock-alerts"
seo_title: "Inventory: Automated Reorder Thresholds and Stock Alerts"
description: "Set automated reorder thresholds and low-stock alerts in BusinessKit to prevent inventory stockouts and streamline purchase replenishments across warehouses."
keywords:
  - "low stock alerts"
  - "inventory reorder rules"
  - "stockout prevention"
  - "minimum stock levels"
faq:
  - q: "Can an item have different reorder thresholds in different warehouses?"
    a: "Yes, reorder rules in BusinessKit are stored as unique pairs of item ID and warehouse ID, allowing distinct thresholds per retail or storage location."
  - q: "When does an item trigger a low-stock alert?"
    a: "An alert triggers whenever the total on-hand quantity derived from stock ledger transactions drops to or below the configured minimum quantity."
  - q: "What is the recommended reorder quantity field used for?"
    a: "The reorder quantity specifies the standard batch size or economic order quantity recommended when raising a new purchase order with your supplier."
status: publish
collection: "Stock"
updated: 2026-11-21
---

Reorder rules protect your business from running out of top-selling products by **automatically flagging merchandise when quantities breach minimum safe thresholds**. BusinessKit monitors stock movements continuously and displays active warnings across inventory dashboards and purchase workflows.

Reorder alerts track on-hand balances reported under [stock levels by warehouse](/docs/products-inventory/stock-levels-by-warehouse).

## How Reorder Rules Function

BusinessKit defines reorder rules within `shop_reorder_rules` using a unique composite index of `(item_id, warehouse_id)`. This structure lets you assign high safety stocks to high-volume downtown stores and lower buffers to peripheral depots configured under [warehouses](/docs/shop/warehouses).

| Parameter | Function | Example Setting |
| :--- | :--- | :--- |
| **Minimum Quantity** (`min_qty`) | Threshold at which low-stock warnings trigger | `15 units` |
| **Reorder Quantity** (`reorder_qty`) | Suggested replenishment order size | `50 units` |
| **Triggered Alert** | Visual flag raised when `on_hand <= min_qty` | Amber warning badge |

## Configuring a Reorder Rule

1. Open **Shop** > **Products** and select **Reorder** from the sub-navigation.
2. Click **Set Reorder Alert** to open the rule configuration drawer.
3. Select the target product and warehouse facility.
4. Set the **Minimum Quantity** representing your safety buffer.
5. Set the **Reorder Quantity** representing your standard supplier order quantity.
6. Click **Save Rule** to activate monitoring.

```text
Shop > Products > Reorder
  ├── Tab 1: Triggered Alerts (Items currently <= Min Qty)
  └── Tab 2: All Rules (Manage and adjust all configured thresholds)
```

## Managing Triggered Alerts

When on-hand balances fall below minimum quantities, items automatically appear in the **Triggered Alerts** tab:

1. **Review Deficits**: View the current on-hand balance alongside the defined safety minimum and recommended replenishment volume.
2. **Inline Rule Edits**: Store managers can modify threshold values directly within the table cells without reopening the slide-over modal.
3. **Generate Purchase Orders**: Use the flagged item count to create supplier intake lines under [goods receipts (purchases)](/docs/products-inventory/goods-receipts).

To follow a practical operational recipe for managing safety stocks, read [reorder stock before it runs out](/docs/products-inventory/reorder-stock-before-it-runs-out).

```html
<p class="lead">Prevent stockouts with automated reorder rules, threshold alerts, and suggested purchase quantities based on lead times and historical sales velocity.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Automated Reorder Suggestions</div>
  <p>When stock drops below the minimum threshold, BusinessKit generates one-click purchase order drafts grouped by primary supplier.</p>
</div>
<h2>Threshold Parameters</h2>
<ul>
  <li><strong>Min Stock Level:</strong> The safety floor trigger that generates low-stock warning banners.</li>
  <li><strong>Reorder Point (ROP):</strong> Calculated threshold accounting for supplier delivery lead times.</li>
  <li><strong>Max Stock Level:</strong> Prevents overstocking and excessive capital lockup.</li>
</ul>
```

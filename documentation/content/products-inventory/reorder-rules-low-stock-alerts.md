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

## Content / CMS HTML Export

```html
<p>Reorder rules protect your business from running out of top-selling products by <strong>automatically flagging merchandise when quantities breach minimum safe thresholds</strong>. BusinessKit monitors stock movements continuously and displays active warnings across inventory dashboards and purchase workflows.</p>

<p>Reorder alerts track on-hand balances reported under <a href="/docs/products-inventory/stock-levels-by-warehouse">stock levels by warehouse</a>.</p>

<h2>How Reorder Rules Function</h2>

<p>BusinessKit defines reorder rules within <code>shop_reorder_rules</code> using a unique composite index of <code>(item_id, warehouse_id)</code>. This structure lets you assign high safety stocks to high-volume downtown stores and lower buffers to peripheral depots configured under <a href="/docs/shop/warehouses">warehouses</a>.</p>

<table>
  <thead>
    <tr>
      <th>Parameter</th>
      <th>Function</th>
      <th>Example Setting</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Minimum Quantity</strong> (<code>min_qty</code>)</td>
      <td>Threshold at which low-stock warnings trigger</td>
      <td><code>15 units</code></td>
    </tr>
    <tr>
      <td><strong>Reorder Quantity</strong> (<code>reorder_qty</code>)</td>
      <td>Suggested replenishment order size</td>
      <td><code>50 units</code></td>
    </tr>
    <tr>
      <td><strong>Triggered Alert</strong></td>
      <td>Visual flag raised when <code>on_hand &lt;= min_qty</code></td>
      <td>Amber warning badge</td>
    </tr>
  </tbody>
</table>

<h2>Configuring a Reorder Rule</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Products and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Products</strong> and select <strong>Reorder</strong> from the sub-navigation.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Set Reorder Alert to open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Set Reorder Alert</strong> to open the rule configuration drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the target product and warehouse</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the target product and warehouse facility.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Set the Minimum Quantity representing your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Minimum Quantity</strong> representing your safety buffer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Set the Reorder Quantity representing your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Reorder Quantity</strong> representing your standard supplier order quantity.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Save Rule to activate monitoring</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Rule</strong> to activate monitoring.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Shop &gt; Products &gt; Reorder
  ├── Tab 1: Triggered Alerts (Items currently &lt;= Min Qty)
  └── Tab 2: All Rules (Manage and adjust all configured thresholds)</code></pre>

<h2>Managing Triggered Alerts</h2>

<p>When on-hand balances fall below minimum quantities, items automatically appear in the <strong>Triggered Alerts</strong> tab:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Review Deficits</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Review Deficits</strong>: View the current on-hand balance alongside the defined safety minimum and recommended replenishment volume.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Inline Rule Edits</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Inline Rule Edits</strong>: Store managers can modify threshold values directly within the table cells without reopening the slide-over modal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Generate Purchase Orders</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Generate Purchase Orders</strong>: Use the flagged item count to create supplier intake lines under <a href="/docs/products-inventory/goods-receipts">goods receipts (purchases)</a>.</p>
    </div>
  </div>
</div>

<p>To follow a practical operational recipe for managing safety stocks, read <a href="/docs/products-inventory/reorder-stock-before-it-runs-out">reorder stock before it runs out</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an item have different reorder thresholds in different warehouses?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, reorder rules in BusinessKit are stored as unique pairs of item ID and warehouse ID, allowing distinct thresholds per retail or storage location.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">When does an item trigger a low-stock alert?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An alert triggers whenever the total on-hand quantity derived from stock ledger transactions drops to or below the configured minimum quantity.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the recommended reorder quantity field used for?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The reorder quantity specifies the standard batch size or economic order quantity recommended when raising a new purchase order with your supplier.</p>
    </div>
  </div>
</div>
```

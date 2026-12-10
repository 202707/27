---
title: "Warehouse Stock"
subtitle: "Monitor On-Hand Inventory Balances Across Locations"
order: 4
app: "products-inventory"
category: "Stock"
slug: "stock-levels-by-warehouse"
seo_title: "Inventory: Real-Time Stock Levels Across Warehouses"
description: "Monitor on-hand stock quantities, low-stock alerts, and warehouse inventory positions in real time across retail stores and storage facilities in BusinessKit."
keywords:
  - "warehouse stock levels"
  - "on hand inventory"
  - "multi location stock"
  - "inventory balances"
faq:
  - q: "How does BusinessKit calculate current on-hand stock quantity?"
    a: "BusinessKit calculates current stock by aggregating total quantities received minus total quantities sold, adjusted, or transferred out from the stock ledger."
  - q: "Can a product display a negative stock balance?"
    a: "Yes, if backorders are enabled or stock adjustments are posted before receiving supplier invoices, on-hand balances can reflect negative quantities."
  - q: "Can you filter inventory positions by a specific warehouse?"
    a: "Yes, the Position tab provides a warehouse dropdown filter to isolate stock balances for a single retail store or central fulfillment depot."
status: publish
collection: "Stock"
updated: 2026-11-21
---

BusinessKit tracks physical inventory positions in real time across all configured stores, back rooms, and distribution centers. Every stock balance is derived dynamically from verified ledger movements, **ensuring accurate counts without batch drift or caching errors**.

Warehouse positions link directly to physical locations defined under [warehouses](/docs/shop/warehouses).

## The Inventory Position Dashboard

To review current stock levels, open **Shop** > **Products** > **Inventory** and click the **Position** tab.

```text
Shop > Products > Inventory > Position Tab
  ├── Filter: All Warehouses / Central Depot / Retail Store 1
  ├── Search: Filter by Item Name, SKU, or Barcode
  └── Table: Item Name | SKU | Warehouse | Qty on Hand | Reorder Min | Status
```

The table highlights on-hand balances with visual status badges:

| Status Badge | Condition | Required Action |
| :--- | :--- | :--- |
| **In Stock** (Green) | On-hand quantity exceeds reorder minimum | Regular sales operations |
| **Low Stock** (Amber) | On-hand quantity is at or below reorder threshold | Issue supplier purchase order |
| **Out of Stock** (Red) | On-hand quantity is zero or negative | Replenish stock or restrict billing |

To set automated reorder thresholds for specific locations, configure [reorder rules and low-stock alerts](/docs/products-inventory/reorder-rules-low-stock-alerts).

## Zero-Stock and Untracked Items

The Position tab displays products according to two operational rules:

1. **Items with Ledger History**: Any item that has recorded at least one purchase, sale, adjustment, or transfer appears with its calculated balance (`qty_in - qty_out`).
2. **Untracked or New Items**: When an item has **Track Inventory** enabled but no ledger rows exist, BusinessKit displays a zero-balance placeholder row prompting your team to perform an initial count or inward receipt.

For a complete historical breakdown of every stock transaction behind a balance, inspect the [stock ledger](/docs/products-inventory/stock-ledger).

## Relocating Stock Across Locations

When inventory needs to move from a central warehouse to a retail front, avoid deleting and re-adding items. Instead, use [stock adjustments and transfers](/docs/products-inventory/stock-adjustments-transfers) to execute an audited two-way ledger movement that preserves financial valuation.

## Content / CMS HTML Export

```html
<p>BusinessKit tracks physical inventory positions in real time across all configured stores, back rooms, and distribution centers. Every stock balance is derived dynamically from verified ledger movements, <strong>ensuring accurate counts without batch drift or caching errors</strong>.</p>

<p>Warehouse positions link directly to physical locations defined under <a href="/docs/shop/warehouses">warehouses</a>.</p>

<h2>The Inventory Position Dashboard</h2>

<p>To review current stock levels, open <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Inventory</strong> and click the <strong>Position</strong> tab.</p>

<pre><code class="language-plaintext">Shop &gt; Products &gt; Inventory &gt; Position Tab
  ├── Filter: All Warehouses / Central Depot / Retail Store 1
  ├── Search: Filter by Item Name, SKU, or Barcode
  └── Table: Item Name | SKU | Warehouse | Qty on Hand | Reorder Min | Status</code></pre>

<p>The table highlights on-hand balances with visual status badges:</p>

<table>
  <thead>
    <tr>
      <th>Status Badge</th>
      <th>Condition</th>
      <th>Required Action</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>In Stock</strong> (Green)</td>
      <td>On-hand quantity exceeds reorder minimum</td>
      <td>Regular sales operations</td>
    </tr>
    <tr>
      <td><strong>Low Stock</strong> (Amber)</td>
      <td>On-hand quantity is at or below reorder threshold</td>
      <td>Issue supplier purchase order</td>
    </tr>
    <tr>
      <td><strong>Out of Stock</strong> (Red)</td>
      <td>On-hand quantity is zero or negative</td>
      <td>Replenish stock or restrict billing</td>
    </tr>
  </tbody>
</table>

<p>To set automated reorder thresholds for specific locations, configure <a href="/docs/products-inventory/reorder-rules-low-stock-alerts">reorder rules and low-stock alerts</a>.</p>

<h2>Zero-Stock and Untracked Items</h2>

<p>The Position tab displays products according to two operational rules:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Items with Ledger History</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Items with Ledger History</strong>: Any item that has recorded at least one purchase, sale, adjustment, or transfer appears with its calculated balance (<code>qty_in - qty_out</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Untracked or New Items</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Untracked or New Items</strong>: When an item has <strong>Track Inventory</strong> enabled but no ledger rows exist, BusinessKit displays a zero-balance placeholder row prompting your team to perform an initial count or inward receipt.</p>
    </div>
  </div>
</div>

<p>For a complete historical breakdown of every stock transaction behind a balance, inspect the <a href="/docs/products-inventory/stock-ledger">stock ledger</a>.</p>

<h2>Relocating Stock Across Locations</h2>

<p>When inventory needs to move from a central warehouse to a retail front, avoid deleting and re-adding items. Instead, use <a href="/docs/products-inventory/stock-adjustments-transfers">stock adjustments and transfers</a> to execute an audited two-way ledger movement that preserves financial valuation.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit calculate current on-hand stock quantity?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit calculates current stock by aggregating total quantities received minus total quantities sold, adjusted, or transferred out from the stock ledger.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a product display a negative stock balance?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, if backorders are enabled or stock adjustments are posted before receiving supplier invoices, on-hand balances can reflect negative quantities.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you filter inventory positions by a specific warehouse?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, the Position tab provides a warehouse dropdown filter to isolate stock balances for a single retail store or central fulfillment depot.</p>
    </div>
  </div>
</div>
```

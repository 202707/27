---
title: "Stock Levels by Warehouse"
subtitle: "Monitor On-Hand Inventory Balances Across Locations"
order: 5
app: "products-inventory"
category: "Stock"
slug: "stock-levels-by-warehouse"
seo_title: "Check Real-Time Stock Levels by Warehouse in BusinessKit"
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
---

# Stock Levels by Warehouse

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

---
title: "Warehouses"
subtitle: "Set up stores and storage locations"
seo_title: "Shop: Managing Multi-Warehouse Stock Locations"
slug: warehouses
description: "Set up retail stores, central godowns, and transit locations in BusinessKit Shop to accurately track stock levels, receipts, and inter-warehouse transfers."
app: shop
collection: Setup
type: how-to
order: 5
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/stock.rs
  - src-tauri/src/db/schema/shop-ops.rs
related:
  - shop/what-is-shop
  - products-inventory/stock-levels-by-warehouse
  - products-inventory/stock-adjustments-transfers
  - products-inventory/goods-receipts
faq:
  - q: "What is the default warehouse?"
    a: "BusinessKit automatically creates a default location named Main Warehouse. Sales billing and supplier receipts deduct or add stock there unless you pick another location."
  - q: "Can I transfer stock between two different warehouses?"
    a: "Yes. Use the Stock Adjustments and Transfers tool to debit inventory from one warehouse and credit it to another in a single transaction."
---

Warehouses define physical retail shops, storage godowns, and fulfillment centers where your inventory is held and moved.

## Requirements

- An active profile with the **Shop** app installed
- Manager permissions to configure inventory locations

## Default Warehouse

When Shop initializes, BusinessKit automatically creates your first location:

- **Name**: Main Warehouse
- **Type**: Retail Store (`store`)
- **Default Status**: Enabled

All sales invoices and supplier deliveries post to this warehouse by default unless you choose a different location.

## Add a Warehouse

You can register additional retail outlets, backroom stockrooms, or secondary distribution centers.

1. Navigate to **Shop** > **Products & Inventory** > **Stock**.
2. Select **Warehouses**, then select **Add Warehouse**.
3. In the slideout panel, enter the location name in the **Warehouse Name** field (for example, *North Branch Store* or *Central Godown*).
4. Select the **Warehouse Type**:
   - `store`: Front-of-house retail shop counter with cash registers
   - `godown`: Back-office bulk storage or reserve depot
   - `transit`: Temporary holding location for goods moving between locations
5. Enter the physical location in the **Address** field.
6. Toggle **Set as Default** if you want new billing sessions to deduct stock from this location by default.
7. Select **Save Warehouse**.

## Manage Active Locations

You can update location addresses or deactivate old facilities.

1. On the warehouses list, locate your target location.
2. Select **Edit** to modify the display title, address, or type.
3. If a warehouse is decommissioned, set its status to inactive. Existing historical ledger entries remain preserved for auditing.

## Check It Worked

When creating a new sales bill in POS or recording a purchase delivery, the warehouse dropdown displays all your active facilities.

## Next

- [Stock Levels by Warehouse](/docs/products-inventory/stock-levels-by-warehouse): View real-time inventory balances by site.
- [Stock Adjustments and Transfers](/docs/products-inventory/stock-adjustments-transfers): Move stock between two locations.

```html
<p class="lead">Organize physical storage locations, separate back-office godowns from front retail shelves, and track stock transfers across warehouses.</p>
<h2>Warehouse Management Workflows</h2>
<div class="accordion-group">
  <details class="accordion-item" open>
    <summary class="accordion-summary"><strong>1. Default Sales Warehouse</strong></summary>
    <div class="accordion-content">
      <p>Assign your front retail register to decrement stock automatically from a specific physical counter warehouse.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>2. Stock Transfer Orders</strong></summary>
    <div class="accordion-content">
      <p>Move goods between central storage and retail stores with audit-logged stock dispatch and receipt confirmations.</p>
    </div>
  </details>
</div>
```

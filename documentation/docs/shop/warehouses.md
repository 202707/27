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

## Content / CMS HTML Export

```html
<p>Warehouses define physical retail shops, storage godowns, and fulfillment centers where your inventory is held and moved.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Manager permissions to configure inventory locations</li>
</ul>

<h2>Default Warehouse</h2>

<p>When Shop initializes, BusinessKit automatically creates your first location:</p>

<ul>
  <li><strong>Name</strong>: Main Warehouse</li>
  <li><strong>Type</strong>: Retail Store (<code>store</code>)</li>
  <li><strong>Default Status</strong>: Enabled</li>
</ul>

<p>All sales invoices and supplier deliveries post to this warehouse by default unless you choose a different location.</p>

<h2>Add a Warehouse</h2>

<p>You can register additional retail outlets, backroom stockrooms, or secondary distribution centers.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Products &amp;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Products &amp; Inventory</strong> &gt; <strong>Stock</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Warehouses</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Warehouses</strong>, then select <strong>Add Warehouse</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the slideout panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the slideout panel, enter the location name in the <strong>Warehouse Name</strong> field (for example, <em>North Branch Store</em> or <em>Central Godown</em>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the Warehouse Type</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Warehouse Type</strong>:</p>
      <ul>
        <li><code>store</code>: Front-of-house retail shop counter with cash registers</li>
        <li><code>godown</code>: Back-office bulk storage or reserve depot</li>
        <li><code>transit</code>: Temporary holding location for goods moving between locations</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter the physical location</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the physical location in the <strong>Address</strong> field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Toggle Set as Default if you</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle <strong>Set as Default</strong> if you want new billing sessions to deduct stock from this location by default.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Select Save Warehouse</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Warehouse</strong>.</p>
    </div>
  </div>
</div>

<h2>Manage Active Locations</h2>

<p>You can update location addresses or deactivate old facilities.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the warehouses list</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the warehouses list, locate your target location.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Edit to modify the display</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Edit</strong> to modify the display title, address, or type.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. If a warehouse is decommissioned</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If a warehouse is decommissioned, set its status to inactive. Existing historical ledger entries remain preserved for auditing.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>When creating a new sales bill in POS or recording a purchase delivery, the warehouse dropdown displays all your active facilities.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the default warehouse?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit automatically creates a default location named Main Warehouse. Sales billing and supplier receipts deduct or add stock there unless you pick another location.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I transfer stock between two different warehouses?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Use the Stock Adjustments and Transfers tool to debit inventory from one warehouse and credit it to another in a single transaction.</p>
    </div>
  </div>
</div>
```

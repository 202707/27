---
title: "Warehouses"
subtitle: "Create, edit, and manage stock locations"
seo_title: "Shop: Managing Multi-Warehouse Stock Locations"
slug: warehouses
description: "Set up stores, godowns, and transit warehouses in BusinessKit Shop on /dashboard/shop/warehouses/ with default fulfillment routing and stock tracking."
app: shop
collection: Setup
type: how-to
order: 5
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/shop/stock.rs
  - src/routes/dashboard/shop/warehouses/index.tsx
  - src/components/shop/ShopMoreMenu.tsx
related:
  - shop-get-started/what-is-shop
  - pi-stock/stock-levels-by-warehouse
  - pi-stock/stock-adjustments-transfers
  - pi-stock/goods-receipts
faq:
  - q: "What is the default warehouse?"
    a: "BusinessKit automatically creates Main Warehouse on setup. Sales billing and goods receipts post there unless you pick or mark another warehouse as Default."
  - q: "Can I delete my only active warehouse?"
    a: "No. BusinessKit prevents deleting the sole active warehouse so billing and inventory movements always have a valid stock location."
---

Warehouses define retail stores, bulk godowns, and transit depots where your inventory is stored, received, and sold. Manage them directly at `/dashboard/shop/warehouses/` (reachable from the **Shop** overview and **Shop More** menu).

## Add and Configure a Warehouse

1. Open **Shop** > **Warehouses** (`/dashboard/shop/warehouses/`).
2. Click **New Warehouse**.
3. Enter the **Name**, select the **Type** (`Store`, `Godown`, or `Transit`), and enter the physical **Address**.
4. Optionally check **Set as Default** so POS bills and goods receipts select this location automatically.
5. Click **Save**.

## Switch Default, Edit, or Remove a Warehouse

- **Set Default**: Click **Set Default** on any non-default warehouse card to make it the primary location (`Default` badge).
- **Edit**: Update a warehouse's name, type, or street address anytime.
- **Delete Safety**: You can delete extra warehouses once unneeded; BusinessKit blocks deleting your sole active warehouse. Active warehouses appear automatically in the **Inventory** warehouse filter dropdown whenever you have more than one location.

## Next

- [Stock Levels by Warehouse](/docs/pi-stock/stock-levels-by-warehouse): Inspect balances per site.
- [Goods Receipts](/docs/pi-stock/goods-receipts): Receive supplier stock into specific warehouses.

## Content / CMS HTML Export

```html
<p>Warehouses define retail stores, bulk godowns, and transit depots where your inventory is stored, received, and sold. Manage them directly at <code>/dashboard/shop/warehouses/</code> (reachable from the <strong>Shop</strong> overview and <strong>Shop More</strong> menu).</p>

<h2>Manage Warehouse Locations</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Warehouses</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <code>/dashboard/shop/warehouses/</code> from the Shop header menu and click <strong>New Warehouse</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Set Name, Type &amp; Address</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a name, choose <code>Store</code>, <code>Godown</code>, or <code>Transit</code>, fill in the address, and optionally toggle <strong>Set as Default</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Edit, Filter, or Remove</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch defaults anytime, edit addresses, or remove extra locations (your sole active warehouse cannot be deleted). Multi-warehouse profiles also show a <strong>Warehouse</strong> filter across Inventory tabs.</p>
    </div>
  </div>
</div>

<p>Inspect stock per site in <a href="/docs/pi-stock/stock-levels-by-warehouse">Warehouse Stock</a> or receive deliveries in <a href="/docs/pi-stock/goods-receipts">Goods Receipts</a>.</p>
```
---
title: "Units of Measure"
subtitle: "Configure count, weight, and volume units"
seo_title: "Shop: Configuring Units of Measure and Conversions"
slug: units-measure
description: "Configure measurement units in BusinessKit Shop for inventory counting, billing calculations, and fractional quantities across weight, volume, and time."
app: shop
collection: Setup
type: how-to
order: 4
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/units.rs
  - src/routes/dashboard/shop/units/
related:
  - shop/categories-brands-collections
  - products-inventory/products-services-bundles
  - shop/warehouses
  - products-inventory/variants-barcodes
faq:
  - q: "Can I sell items in fractional quantities like 1.5 kg?"
    a: "Yes. When creating or configuring a unit, enabling decimal support allows entering fractional numbers during billing and inventory adjustments."
  - q: "Are standard units created automatically?"
    a: "Yes. When Shop initializes, standard units such as Piece (pcs), Kilogram (kg), Gram (g), and Litre (L) are seeded automatically."
---

Units of measure define how inventory quantities and line item totals are calculated during stock takes, purchase receipts, and point of sale checkout.

## Requirements

- An active profile with the **Shop** app installed
- Administrative permission to modify catalog configuration

## Standard Preset Units

When Shop is initialized, BusinessKit automatically seeds standard measurement units:

| Unit Name | Symbol | Type | Supports Decimals | Default |
| --- | --- | --- | --- | --- |
| Piece | `pcs` | Count | No | Yes |
| Kilogram | `kg` | Weight | Yes | No |
| Gram | `g` | Weight | Yes | No |
| Litre | `L` | Volume | Yes | No |
| Millilitre | `mL` | Volume | Yes | No |
| Meter | `m` | Length | Yes | No |
| Hour | `hr` | Time | Yes | No |
| Box | `box` | Packaging | No | No |

## Add a Custom Unit

You can create specialized units such as cartons, bundles, dozen, or custom service increments.

1. Navigate to **Shop** > **Units & Measurements** (`/dashboard/shop/units`).
2. Select **Add Unit**.
3. In the form, enter the **Unit Name** (such as *Dozen* or *Square Meter*).
4. Enter the **Symbol** (such as *dz* or *sqm*), which appears next to quantities on invoices and thermal receipts.
5. Select the **Unit Type** (`count`, `weight`, `volume`, `length`, `area`, `time`, or `packaging`).
6. Toggle **Allow Decimals** if the unit supports fractional amounts (like 2.5 meters). Leave disabled for discrete units like individual bottles or shirts.
7. Select **Save Unit**.

## Set the Default Unit

The default unit is preselected whenever you add a new item in Products & Inventory.

1. On the **Units & Measurements** table, locate your preferred unit.
2. Select the menu options icon and choose **Set as Default**.
3. All new product drafts adopt this unit automatically.

## Check It Worked

Open **Products & Inventory** and select **Add Product**. The **Unit of Measure** dropdown contains all your configured active units.

## Next

- [Warehouses](/docs/shop/warehouses): Set up storage locations and retail stores.
- [Products, Services and Bundles](/docs/products-inventory/products-services-bundles): Assign units to catalog items.

```html
<p class="lead">Define measurement standards for retail packaging, loose bulk items, and fractional quantities across billing and inventory ledgers.</p>
<div class="info-card" data-variant="info">
  <div class="info-card-title">Base Units vs Derived Units</div>
  <p>Track wholesale stock in boxes or cases while selling in individual pieces or kilograms using automated conversion ratios.</p>
</div>
<h2>Common Measurement Configurations</h2>
<table>
  <thead>
    <tr>
      <th>Unit Code</th>
      <th>Display Name</th>
      <th>Fractional Billing</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>PCS</code></td>
      <td>Pieces / Units</td>
      <td>Integer only (1, 2, 3)</td>
    </tr>
    <tr>
      <td><code>KG</code></td>
      <td>Kilograms</td>
      <td>Supported (e.g. 0.750 kg)</td>
    </tr>
    <tr>
      <td><code>BOX</code></td>
      <td>Carton / Case</td>
      <td>Converted to base units</td>
    </tr>
  </tbody>
</table>
```

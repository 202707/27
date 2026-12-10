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

## Content / CMS HTML Export

```html
<p>Units of measure define how inventory quantities and line item totals are calculated during stock takes, purchase receipts, and point of sale checkout.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Administrative permission to modify catalog configuration</li>
</ul>

<h2>Standard Preset Units</h2>

<p>When Shop is initialized, BusinessKit automatically seeds standard measurement units:</p>

<table>
  <thead>
    <tr>
      <th>Unit Name</th>
      <th>Symbol</th>
      <th>Type</th>
      <th>Supports Decimals</th>
      <th>Default</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Piece</td>
      <td><code>pcs</code></td>
      <td>Count</td>
      <td>No</td>
      <td>Yes</td>
    </tr>
    <tr>
      <td>Kilogram</td>
      <td><code>kg</code></td>
      <td>Weight</td>
      <td>Yes</td>
      <td>No</td>
    </tr>
    <tr>
      <td>Gram</td>
      <td><code>g</code></td>
      <td>Weight</td>
      <td>Yes</td>
      <td>No</td>
    </tr>
    <tr>
      <td>Litre</td>
      <td><code>L</code></td>
      <td>Volume</td>
      <td>Yes</td>
      <td>No</td>
    </tr>
    <tr>
      <td>Millilitre</td>
      <td><code>mL</code></td>
      <td>Volume</td>
      <td>Yes</td>
      <td>No</td>
    </tr>
    <tr>
      <td>Meter</td>
      <td><code>m</code></td>
      <td>Length</td>
      <td>Yes</td>
      <td>No</td>
    </tr>
    <tr>
      <td>Hour</td>
      <td><code>hr</code></td>
      <td>Time</td>
      <td>Yes</td>
      <td>No</td>
    </tr>
    <tr>
      <td>Box</td>
      <td><code>box</code></td>
      <td>Packaging</td>
      <td>No</td>
      <td>No</td>
    </tr>
  </tbody>
</table>

<h2>Add a Custom Unit</h2>

<p>You can create specialized units such as cartons, bundles, dozen, or custom service increments.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Units &amp;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Units &amp; Measurements</strong> (<code>/dashboard/shop/units</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Unit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Unit</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the form</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the form, enter the <strong>Unit Name</strong> (such as <em>Dozen</em> or <em>Square Meter</em>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the Symbol</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the <strong>Symbol</strong> (such as <em>dz</em> or <em>sqm</em>), which appears next to quantities on invoices and thermal receipts.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select the Unit Type</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Unit Type</strong> (<code>count</code>, <code>weight</code>, <code>volume</code>, <code>length</code>, <code>area</code>, <code>time</code>, or <code>packaging</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Toggle Allow Decimals if the unit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle <strong>Allow Decimals</strong> if the unit supports fractional amounts (like 2.5 meters). Leave disabled for discrete units like individual bottles or shirts.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Select Save Unit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Unit</strong>.</p>
    </div>
  </div>
</div>

<h2>Set the Default Unit</h2>

<p>The default unit is preselected whenever you add a new item in Products &amp; Inventory.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the Units &amp; Measurements table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the <strong>Units &amp; Measurements</strong> table, locate your preferred unit.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the menu options icon</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the menu options icon and choose <strong>Set as Default</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. All new product drafts adopt this</div>
    <div data-type="step-content" class="tech-step__content">
      <p>All new product drafts adopt this unit automatically.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>Open <strong>Products &amp; Inventory</strong> and select <strong>Add Product</strong>. The <strong>Unit of Measure</strong> dropdown contains all your configured active units.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I sell items in fractional quantities like 1.5 kg?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When creating or configuring a unit, enabling decimal support allows entering fractional numbers during billing and inventory adjustments.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are standard units created automatically?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When Shop initializes, standard units such as Piece (pcs), Kilogram (kg), Gram (g), and Litre (L) are seeded automatically.</p>
    </div>
  </div>
</div>
```

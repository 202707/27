---
title: "Variants & Barcodes"
subtitle: "Configure Item Options Barcodes and SKUs"
order: 2
app: "products-inventory"
category: "Products"
slug: "variants-barcodes"
seo_title: "Products: Managing Product Variants, SKUs, and Barcodes"
description: "Set up product variants, barcode scanning, price adjustments, and SKU numbers in BusinessKit for rapid point-of-sale checkout and warehouse inventory."
keywords:
  - "product variants"
  - "barcode scanning pos"
  - "sku generator"
  - "inventory barcodes"
faq:
  - q: "Can two product variants share the same barcode in BusinessKit?"
    a: "No, barcode lookups require distinct values across variants to identify the specific item during point-of-sale scanning and stock receiving."
  - q: "What happens if a variant has a price delta instead of a fixed price?"
    a: "A price delta adds or subtracts an amount relative to the parent item base selling price, updating automatically whenever the parent price changes."
  - q: "Can you scan manufacturer UPC and EAN barcodes directly?"
    a: "Yes, you can scan standard UPC, EAN, Code 128, and QR codes directly into the barcode field using any USB or Bluetooth barcode scanner."
status: publish
collection: "Products"
updated: 2026-11-21
---

Product variants let you manage multiple variations of a parent item, such as different sizes, colors, and materials, **without creating redundant standalone product records**. Each variant maintains its own SKU, scannable barcode, price delta, and individual stock quantity.

Variants streamline catalog maintenance while integrating directly with [products, services, and bundles](/docs/products-inventory/products-services-bundles) and checkout registers.

## How Variant Attributes Work

When editing an item, you can generate variant rows manually or specify option dimensions like size and color. Each variant contains dedicated fields for sales and warehouse operations.

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Variant Name** | Descriptive label displayed on receipts | Medium - Navy Blue |
| **SKU** | Unique internal stock keeping unit code | APPL-TSHIRT-MED-BLU |
| **Barcode** | Value scanned at checkout and receiving | 8901234567890 |
| **Price Delta** | Offset applied to parent item selling price | +5.00 |
| **Fixed Price** | Overrides parent price with an explicit rate | 29.99 |
| **Cost Price** | Specific purchase cost for the variation | 14.50 |

For perishable goods or serialized lots requiring expiration management, assign [batches, expiry, and MRP](/docs/products-inventory/batches-expiry-mrp) during warehouse intake.

## Add Variants to a Product

1. Navigate to **Shop** > **Products** and click on the target item.
2. In the product editor slide-over, scroll to the **Variants** section.
3. Click **+ Add Variant** to create an empty variation line.
4. Enter the variant title, such as `Large / Black`.
5. Enter a unique SKU code and scan or type the primary barcode.
6. Set the price adjustment using either a price delta or an explicit selling price.
7. Set the variant cost price and default MRP.
8. If the variant uses separate inventory tracking, toggle **Track Inventory**.
9. Click **Save Product** to update the catalog and generate variant stock balances.

```text
Parent Product: Cotton T-Shirt ($20.00)
  ├── Variant 1: Small ($20.00, SKU: TS-SM, Barcode: 1001)
  ├── Variant 2: Medium ($20.00, SKU: TS-MD, Barcode: 1002)
  └── Variant 3: XL (Delta: +$3.00 -> $23.00, SKU: TS-XL, Barcode: 1003)
```

## Barcode Scanning at Checkout

During active sales inside [bill a walk-in customer and print the invoice](/docs/shop/bill-walk-in-customer-print-invoice), the register search bar continuously monitors barcode scanner input.

When a scanner transmits a decoded barcode followed by an Enter keypress, BusinessKit executes an instant lookup. The matching variant line appends to the current bill without requiring manual modal searches.

Variant stock levels decrease in real time across the active warehouse, updating [stock levels by warehouse](/docs/products-inventory/stock-levels-by-warehouse).

## Content / CMS HTML Export

```html
<p>Product variants let you manage multiple variations of a parent item, such as different sizes, colors, and materials, <strong>without creating redundant standalone product records</strong>. Each variant maintains its own SKU, scannable barcode, price delta, and individual stock quantity.</p>

<p>Variants streamline catalog maintenance while integrating directly with <a href="/docs/products-inventory/products-services-bundles">products, services, and bundles</a> and checkout registers.</p>

<h2>How Variant Attributes Work</h2>

<p>When editing an item, you can generate variant rows manually or specify option dimensions like size and color. Each variant contains dedicated fields for sales and warehouse operations.</p>

<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Variant Name</strong></td>
      <td>Descriptive label displayed on receipts</td>
      <td>Medium - Navy Blue</td>
    </tr>
    <tr>
      <td><strong>SKU</strong></td>
      <td>Unique internal stock keeping unit code</td>
      <td>APPL-TSHIRT-MED-BLU</td>
    </tr>
    <tr>
      <td><strong>Barcode</strong></td>
      <td>Value scanned at checkout and receiving</td>
      <td>8901234567890</td>
    </tr>
    <tr>
      <td><strong>Price Delta</strong></td>
      <td>Offset applied to parent item selling price</td>
      <td>+5.00</td>
    </tr>
    <tr>
      <td><strong>Fixed Price</strong></td>
      <td>Overrides parent price with an explicit rate</td>
      <td>29.99</td>
    </tr>
    <tr>
      <td><strong>Cost Price</strong></td>
      <td>Specific purchase cost for the variation</td>
      <td>14.50</td>
    </tr>
  </tbody>
</table>

<p>For perishable goods or serialized lots requiring expiration management, assign <a href="/docs/products-inventory/batches-expiry-mrp">batches, expiry, and MRP</a> during warehouse intake.</p>

<h2>Add Variants to a Product</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Products</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Products</strong> and click on the target item.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the product editor slide-over</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the product editor slide-over, scroll to the <strong>Variants</strong> section.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click + Add Variant to create</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Variant</strong> to create an empty variation line.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the variant title</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the variant title, such as <code>Large / Black</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter a unique SKU code</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a unique SKU code and scan or type the primary barcode.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Set the price adjustment using either</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the price adjustment using either a price delta or an explicit selling price.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Set the variant cost price</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the variant cost price and default MRP.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. If the variant uses separate inventory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the variant uses separate inventory tracking, toggle <strong>Track Inventory</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Save Product to update</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Product</strong> to update the catalog and generate variant stock balances.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Parent Product: Cotton T-Shirt ($20.00)
  ├── Variant 1: Small ($20.00, SKU: TS-SM, Barcode: 1001)
  ├── Variant 2: Medium ($20.00, SKU: TS-MD, Barcode: 1002)
  └── Variant 3: XL (Delta: +$3.00 -&gt; $23.00, SKU: TS-XL, Barcode: 1003)</code></pre>

<h2>Barcode Scanning at Checkout</h2>

<p>During active sales inside <a href="/docs/shop/bill-walk-in-customer-print-invoice">bill a walk-in customer and print the invoice</a>, the register search bar continuously monitors barcode scanner input.</p>

<p>When a scanner transmits a decoded barcode followed by an Enter keypress, BusinessKit executes an instant lookup. The matching variant line appends to the current bill without requiring manual modal searches.</p>

<p>Variant stock levels decrease in real time across the active warehouse, updating <a href="/docs/products-inventory/stock-levels-by-warehouse">stock levels by warehouse</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can two product variants share the same barcode in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, barcode lookups require distinct values across variants to identify the specific item during point-of-sale scanning and stock receiving.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if a variant has a price delta instead of a fixed price?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A price delta adds or subtracts an amount relative to the parent item base selling price, updating automatically whenever the parent price changes.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you scan manufacturer UPC and EAN barcodes directly?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can scan standard UPC, EAN, Code 128, and QR codes directly into the barcode field using any USB or Bluetooth barcode scanner.</p>
    </div>
  </div>
</div>
```

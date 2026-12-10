---
title: "Batches & Expiry"
subtitle: "Track Manufactured Batches Expiration Dates and MRP"
order: 3
app: "products-inventory"
category: "Products"
slug: "batches-expiry-mrp"
seo_title: "Products: Tracking Batches, Expiration Dates, and MRP"
description: "Track manufactured batch numbers, expiration dates, Maximum Retail Prices, and shelf locations in BusinessKit for pharmaceuticals, food, and FMCG retail."
keywords:
  - "batch tracking inventory"
  - "expiry date management"
  - "maximum retail price mrp"
  - "shelf location stock"
faq:
  - q: "Can an item have multiple active batches with different expiration dates?"
    a: "Yes, BusinessKit tracks distinct batch records per product, each maintaining its own received quantity, remaining balance, and expiry date."
  - q: "What happens when a cashier selects an expired batch during billing?"
    a: "The billing interface flags expired batches with a warning indicator, prompting the cashier or store manager to select valid stock."
  - q: "Is MRP required for every product batch?"
    a: "No, MRP is optional for non-regulated goods, but retail compliance in jurisdictions like India requires printing the batch MRP on customer receipts."
status: publish
collection: "Products"
updated: 2026-11-21
---

Batch tracking enables retail stores, pharmacies, and food distributors to **record lot numbers, shelf locations, and expiration dates** for perishable and regulated merchandise. BusinessKit pairs batch balances with Maximum Retail Price (MRP) limits to prevent selling above statutory pricing caps.

Batch records link directly to inward supplier shipments recorded in [goods receipts (purchases)](/docs/products-inventory/goods-receipts).

## Core Batch Attributes

When receiving inventory or fulfilling invoices, BusinessKit captures detailed attributes for each production lot.

| Attribute | Description | Typical Format |
| :--- | :--- | :--- |
| **Batch Number** | Manufacturer lot identifier | `BATCH-2026-04A` |
| **Expiry Date** | Expiration timestamp preventing stale sales | UNIX timestamp or Date picker |
| **MRP** | Maximum Retail Price ceiling for retail sales | Currency value (for example, `120.00`) |
| **Shelf Location** | Physical bin, aisle, or cooler location | `Aisle 3 / Shelf B` |
| **Qty Remaining** | Live unbilled stock remaining in this batch | Numeric decimal units |

For products sold in multiple colors or sizes alongside batch lots, combine batch tracking with [variants and barcodes](/docs/products-inventory/variants-barcodes).

## Recording Batches During Inward Receipts

Batch numbers enter the database when receiving shipments from suppliers:

1. Open **Shop** > **Products** > **Inventory** and click **Receive Stock**.
2. Select your supplier and target warehouse location.
3. Search and add the incoming item line.
4. In the **Batch No** field, enter the manufacturer lot number.
5. Set the **Expiry Date** from the calendar picker.
6. Enter the line **MRP** alongside unit purchase cost and landing expenses.
7. Click **Confirm Receipt** to insert the lot into `shop_item_batches` and credit the [stock ledger](/docs/products-inventory/stock-ledger).

```text
[Receive Stock]
  ├── Item: Paracetamol 500mg
  ├── Batch No: B-89021
  ├── Expiry: 2027-12-31
  ├── MRP: $12.50
  └── Qty Received: 500 units
```

## Batch Selection on Invoices

During point-of-sale checkout, adding a batch-tracked product presents a batch selection drawer. The cashier reviews available batch numbers, remaining quantities, and upcoming expiry dates.

Selecting a batch binds the line item to that specific lot ID. The completed invoice decrements the batch remaining quantity and records the lot number on the customer invoice.

To automate supplier deliveries and lot pricing updates in a single step, follow [receive a supplier delivery and update selling prices](/docs/products-inventory/receive-supplier-delivery-update-selling-prices).

## Content / CMS HTML Export

```html
<p>Batch tracking enables retail stores, pharmacies, and food distributors to <strong>record lot numbers, shelf locations, and expiration dates</strong> for perishable and regulated merchandise. BusinessKit pairs batch balances with Maximum Retail Price (MRP) limits to prevent selling above statutory pricing caps.</p>

<p>Batch records link directly to inward supplier shipments recorded in <a href="/docs/products-inventory/goods-receipts">goods receipts (purchases)</a>.</p>

<h2>Core Batch Attributes</h2>

<p>When receiving inventory or fulfilling invoices, BusinessKit captures detailed attributes for each production lot.</p>

<table>
  <thead>
    <tr>
      <th>Attribute</th>
      <th>Description</th>
      <th>Typical Format</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Batch Number</strong></td>
      <td>Manufacturer lot identifier</td>
      <td><code>BATCH-2026-04A</code></td>
    </tr>
    <tr>
      <td><strong>Expiry Date</strong></td>
      <td>Expiration timestamp preventing stale sales</td>
      <td>UNIX timestamp or Date picker</td>
    </tr>
    <tr>
      <td><strong>MRP</strong></td>
      <td>Maximum Retail Price ceiling for retail sales</td>
      <td>Currency value (for example, <code>120.00</code>)</td>
    </tr>
    <tr>
      <td><strong>Shelf Location</strong></td>
      <td>Physical bin, aisle, or cooler location</td>
      <td><code>Aisle 3 / Shelf B</code></td>
    </tr>
    <tr>
      <td><strong>Qty Remaining</strong></td>
      <td>Live unbilled stock remaining in this batch</td>
      <td>Numeric decimal units</td>
    </tr>
  </tbody>
</table>

<p>For products sold in multiple colors or sizes alongside batch lots, combine batch tracking with <a href="/docs/products-inventory/variants-barcodes">variants and barcodes</a>.</p>

<h2>Recording Batches During Inward Receipts</h2>

<p>Batch numbers enter the database when receiving shipments from suppliers:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Products &gt; Inventory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Inventory</strong> and click <strong>Receive Stock</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your supplier and target warehouse</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your supplier and target warehouse location.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Search and add the incoming item</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Search and add the incoming item line.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. In the Batch No field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Batch No</strong> field, enter the manufacturer lot number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Set the Expiry Date</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Expiry Date</strong> from the calendar picker.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the line MRP alongside unit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the line <strong>MRP</strong> alongside unit purchase cost and landing expenses.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Confirm Receipt to insert</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Receipt</strong> to insert the lot into <code>shop_item_batches</code> and credit the <a href="/docs/products-inventory/stock-ledger">stock ledger</a>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Receive Stock]
  ├── Item: Paracetamol 500mg
  ├── Batch No: B-89021
  ├── Expiry: 2027-12-31
  ├── MRP: $12.50
  └── Qty Received: 500 units</code></pre>

<h2>Batch Selection on Invoices</h2>

<p>During point-of-sale checkout, adding a batch-tracked product presents a batch selection drawer. The cashier reviews available batch numbers, remaining quantities, and upcoming expiry dates.</p>

<p>Selecting a batch binds the line item to that specific lot ID. The completed invoice decrements the batch remaining quantity and records the lot number on the customer invoice.</p>

<p>To automate supplier deliveries and lot pricing updates in a single step, follow <a href="/docs/products-inventory/receive-supplier-delivery-update-selling-prices">receive a supplier delivery and update selling prices</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an item have multiple active batches with different expiration dates?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit tracks distinct batch records per product, each maintaining its own received quantity, remaining balance, and expiry date.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens when a cashier selects an expired batch during billing?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The billing interface flags expired batches with a warning indicator, prompting the cashier or store manager to select valid stock.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Is MRP required for every product batch?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, MRP is optional for non-regulated goods, but retail compliance in jurisdictions like India requires printing the batch MRP on customer receipts.</p>
    </div>
  </div>
</div>
```

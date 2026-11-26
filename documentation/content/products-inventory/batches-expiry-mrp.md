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

```html
<p class="lead">Maintain strict batch control, audit manufacturing and expiration dates, and support Maximum Retail Price (MRP) mandates for pharmaceuticals and perishable consumer goods.</p>
<h2>Batch Control Pillars</h2>
<div class="accordion-group">
  <details class="accordion-item" open>
    <summary class="accordion-summary"><strong>FEFO Automatic Selection</strong></summary>
    <div class="accordion-content">
      <p>First-Expired-First-Out (FEFO) logic suggests expiring batches first during billing to minimize perishable store waste.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>MRP Enforcement</strong></summary>
    <div class="accordion-content">
      <p>Guarantees invoice selling rates do not exceed the printed Maximum Retail Price for regulatory compliance.</p>
    </div>
  </details>
</div>
```

---
title: "Variants and Barcodes"
subtitle: "Configure Item Options Barcodes and SKUs"
order: 2
app: "products-inventory"
category: "Products"
slug: "variants-barcodes"
seo_title: "Manage Product Variants and Barcodes in BusinessKit"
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
---

# Variants and Barcodes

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

---
title: "Vendor Items"
subtitle: "Manage suppliers and purchasing item costs"
seo_title: "Shop: Managing Vendors, Catalogs, and Purchase Rates"
slug: vendors-vendor-items
description: "Maintain vendor registries, track supplier payment terms, link supplier SKUs to catalog items, and record purchase rates in the BusinessKit Shop workspace."
app: shop
collection: Customers & Vendors
type: how-to
order: 17
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/vendors.rs
  - src/components/shop/VendorLookupSlideOver.tsx
  - src/routes/dashboard/shop/vendors/
related:
  - shop/what-is-shop
  - products-inventory/goods-receipts
  - products-inventory/reorder-rules-low-stock-alerts
  - shop/receive-supplier-delivery-update-selling-prices
faq:
  - q: "Can multiple vendors supply the same catalog product?"
    a: "Yes. You can link multiple suppliers to a single item and designate one supplier as the preferred vendor with their default cost."
  - q: "What is lead time in days used for?"
    a: "Lead time in days measures how long a supplier takes to deliver an order, helping calculate reorder alerts before inventory runs out."
---

Maintain supplier contacts, track commercial terms, and link purchasing costs to catalog items to streamline inventory reordering and purchase receipts.

## Requirements

- An active profile with the **Shop** app installed
- Items registered in your product catalog

## Register a Vendor

Create supplier profiles to store procurement terms, tax credentials, and delivery expectations.

1. Navigate to **Shop** > **Vendors & Suppliers** (`/dashboard/shop/vendors`).
2. Select **Add Vendor**.
3. In the slideout panel, provide the vendor details:
   - **Company / Vendor Name**: Official registered trade name
   - **Contact Phone** and **Email Address**
   - **GSTIN**: Tax identification number for input tax credit claims
   - **Payment Terms**: Commercial terms (for example, `Net 15`, `Net 30`, or `Due on Receipt`)
   - **Lead Time (Days)**: Average days elapsed between placing an order and receiving delivery
4. Select **Save Vendor**.

## Link Items to a Vendor

Establish procurement relationships between suppliers and specific catalog items.

1. Open the vendor from the directory to view the **Vendor Details** slideout.
2. Under the **Supplied Items** section, select **Link Item**.
3. Select the catalog product from the item picker.
4. In the **Purchase Price** field, enter your agreed wholesale purchase cost.
5. In the **Vendor SKU** field, record the supplier's external catalog number.
6. Toggle **Preferred Vendor** if this supplier is your primary source for this item.
7. Select **Save Vendor Item**.

## Track Purchase Receipts and History

Inspect procurement history and delivery receipts from the vendor overview.

1. Open the vendor profile.
2. Select the **Recent Receipts** tab.
3. Review chronological delivery logs, including invoice numbers, received dates, total values, and receiving warehouse destinations.

## Check It Worked

When creating a **Goods Receipt** in Products & Inventory, selecting the vendor automatically populates their linked items, preferred unit purchase prices, and vendor SKUs.

## Next

- [Goods Receipts (Purchases)](/docs/products-inventory/goods-receipts): Receive vendor stock into your warehouses.
- [Receive a Supplier Delivery and Update Selling Prices](/docs/shop/receive-supplier-delivery-update-selling-prices): Follow an end-to-end purchasing workflow.

```html
<p class="lead">Track supplier contacts, purchase history, payment terms, and vendor-specific item codes for seamless purchase order generation.</p>
<h2>Vendor Records</h2>
<p>Each vendor profile links supplier GSTIN identification, payment credit terms (e.g. Net 30), and historical purchase order invoices.</p>
```

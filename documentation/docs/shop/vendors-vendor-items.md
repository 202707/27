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

## Content / CMS HTML Export

```html
<p>Maintain supplier contacts, track commercial terms, and link purchasing costs to catalog items to streamline inventory reordering and purchase receipts.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Items registered in your product catalog</li>
</ul>

<h2>Register a Vendor</h2>

<p>Create supplier profiles to store procurement terms, tax credentials, and delivery expectations.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Vendors &amp;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Vendors &amp; Suppliers</strong> (<code>/dashboard/shop/vendors</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Vendor</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Vendor</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the slideout panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the slideout panel, provide the vendor details:</p>
      <ul>
        <li><strong>Company / Vendor Name</strong>: Official registered trade name</li>
        <li><strong>Contact Phone</strong> and <strong>Email Address</strong></li>
        <li><strong>GSTIN</strong>: Tax identification number for input tax credit claims</li>
        <li><strong>Payment Terms</strong>: Commercial terms (for example, <code>Net 15</code>, <code>Net 30</code>, or <code>Due on Receipt</code>)</li>
        <li><strong>Lead Time (Days)</strong>: Average days elapsed between placing an order and receiving delivery</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Save Vendor</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Vendor</strong>.</p>
    </div>
  </div>
</div>

<h2>Link Items to a Vendor</h2>

<p>Establish procurement relationships between suppliers and specific catalog items.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the vendor from the directory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the vendor from the directory to view the <strong>Vendor Details</strong> slideout.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Under the Supplied Items section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under the <strong>Supplied Items</strong> section, select <strong>Link Item</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the catalog product</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the catalog product from the item picker.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. In the Purchase Price field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Purchase Price</strong> field, enter your agreed wholesale purchase cost.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Vendor SKU field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Vendor SKU</strong> field, record the supplier's external catalog number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Toggle Preferred Vendor if this supplier</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle <strong>Preferred Vendor</strong> if this supplier is your primary source for this item.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Select Save Vendor Item</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Vendor Item</strong>.</p>
    </div>
  </div>
</div>

<h2>Track Purchase Receipts and History</h2>

<p>Inspect procurement history and delivery receipts from the vendor overview.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the vendor profile</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the vendor profile.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the Recent Receipts tab</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Recent Receipts</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review chronological delivery logs</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review chronological delivery logs, including invoice numbers, received dates, total values, and receiving warehouse destinations.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>When creating a <strong>Goods Receipt</strong> in Products &amp; Inventory, selecting the vendor automatically populates their linked items, preferred unit purchase prices, and vendor SKUs.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can multiple vendors supply the same catalog product?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can link multiple suppliers to a single item and designate one supplier as the preferred vendor with their default cost.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is lead time in days used for?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Lead time in days measures how long a supplier takes to deliver an order, helping calculate reorder alerts before inventory runs out.</p>
    </div>
  </div>
</div>
```

---
title: "Goods Receipts"
subtitle: "Receive supplier stock, split vendor payments, and attach bills"
seo_title: "Inventory: Goods Receipts, Vendor Payments, and Bill Files"
slug: goods-receipts
description: "Record supplier shipments in Receive Stock, pay vendor purchase invoices in dated installments, view attached raw bill files, and filter inventory by warehouse or pay status."
app: products-inventory
collection: "Stock"
type: how-to
order: 7
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/shop/stock.rs
  - src-tauri/src/commands/shop/payments.rs
  - src/components/shop/ReceiveStockSlideOver.tsx
  - src/routes/dashboard/shop/products/inventory/index.tsx
related:
  - shop-customers-vendors/vendors-vendor-items
  - pi-products/batches-expiry-mrp
  - pi-stock/stock-ledger
  - shop-setup/warehouses
faq:
  - q: "Can I pay a supplier purchase invoice in multiple dated installments?"
    a: "Yes. Open any saved purchase in Receive Stock or Purchase Invoice View, record partial payments with Payment Date and method, and review the full Payments Made history."
  - q: "Can I attach and view a photo or PDF of the supplier's original bill?"
    a: "Yes. Receipts linked to a Media Library file display a File tab in Purchase Invoice View with built-in rotation controls."
---

Goods receipts record incoming shipments from suppliers, update warehouse stock and landed cost, attach raw bill scans, and support part-by-part dated vendor payments.

## Create a Goods Receipt

1. Open **Shop** > **Products** > **Inventory** (`/dashboard/shop/products/inventory`).
2. Click **Receive Stock** in the toolbar.
3. Choose the receiving **Warehouse** and **Vendor**, enter **Invoice / Bill #** and **Bill Date**, add received items (billed qty, free qty, unit cost, batch/expiry if needed), and enter inward freight details.
4. Enter initial payment details (**Payment Method**, **Payment Date**, transaction reference, and **Amount Paid**), or leave unpaid/partial for later settlement.
5. Click **Receive Stock** to post the `goods_receipt` document, `purchase` stock ledger inflows, and accounting journal entries.

## Record Vendor Installments and Inspect Inventory Filters

- **Part-by-Part Vendor Payments**: Open any saved purchase from the **Purchases** tab in **Receive Stock** (edit mode) or **Purchase Invoice View** to record subsequent vendor installments with custom **Payment Date** values and review **Payments Made** (automatically posting Debit AP / Credit Cash or Bank ledger entries).
- **Raw Bill File Tab**: Switch to the **File** tab inside **Purchase Invoice View** to inspect or rotate attached supplier bill scans.
- **Inventory Toolbar Filters**: Filter the **Purchases**, **Position**, and **Movements** tabs using **Vendor**, **Pay Status**, **Stock Status**, **Movement Type**, and **Warehouse** dropdowns.

## Next

- [Warehouses](/docs/shop-setup/warehouses): Manage stores, godowns, and default warehouse locations.
- [Stock Ledger](/docs/pi-stock/stock-ledger): Inspect movement history by warehouse.

## Content / CMS HTML Export

```html
<p>Goods receipts record incoming shipments from suppliers, update warehouse stock and landed cost, attach raw bill scans, and support part-by-part dated vendor payments.</p>

<h2>Receive Stock &amp; Post Purchase Invoices</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Receive Stock</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <code>/dashboard/shop/products/inventory</code> and click <strong>Receive Stock</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Add Vendor, Lines &amp; Logistics</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Pick a receiving <strong>Warehouse</strong> and <strong>Vendor</strong>, enter bill numbers, billed/free quantities, unit cost, batches, and freight charges.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Record Dated Initial or Installment Payments</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set <strong>Payment Method</strong>, <strong>Payment Date</strong>, reference, and <strong>Amount Paid</strong> at receipt, or record partial vendor installments anytime from <strong>Purchases</strong> with chronological <strong>Payments Made</strong> tracking and accounting entries.</p>
    </div>
  </div>
</div>

<h2>Attachments &amp; Inventory Filters</h2>
<ul>
  <li><strong>File Attachment Viewer:</strong> Open the <strong>File</strong> tab on saved purchase views to inspect and rotate raw bill scans or PDFs.</li>
  <li><strong>Toolbar Filters:</strong> Narrow inventory tables by <strong>Vendor</strong>, <strong>Pay Status</strong>, <strong>Stock Status</strong>, <strong>Movement Type</strong>, and active <strong>Warehouse</strong>.</li>
</ul>

<p>Manage storage locations in <a href="/docs/shop-setup/warehouses">Warehouses</a> or movement logs in <a href="/docs/pi-stock/stock-ledger">Stock Ledger</a>.</p>
```
---
title: "Goods Receipts"
subtitle: "Receive Supplier Shipments and Post Vendor Invoices"
order: 7
app: "products-inventory"
category: "Stock"
slug: "goods-receipts"
seo_title: "Inventory: Receiving Supplier Purchase Orders into Stock"
description: "Record vendor purchase shipments, inward logistics costs, cash discounts, and invoice reference numbers with goods receipts in BusinessKit inventory."
keywords:
  - "goods receipts purchases"
  - "supplier purchase invoices"
  - "vendor intake inventory"
  - "landing cost calculation"
faq:
  - q: "What documents are generated when you save a goods receipt?"
    a: "Saving a goods receipt creates a purchase document in shop_documents, writes positive purchase inflows to shop_stock_ledger, and creates batch records."
  - q: "Can you record freight and logistics costs directly on a receipt?"
    a: "Yes, BusinessKit includes fields for inward freight expenses, transporter name, LR number, and vehicle number to calculate true landed cost."
  - q: "Can you record free scheme quantities provided by suppliers?"
    a: "Yes, each line item on a goods receipt supports a free quantity field, adding units to inventory balance without inflating line item purchase costs."
status: publish
collection: "Stock"
updated: 2026-11-21
---

Goods receipts record incoming commercial shipments from suppliers, establishing legal ownership, inward logistics expenses, and inventory valuation. In BusinessKit, saving a goods receipt **increases warehouse stock levels and updates purchasing history in a single transaction**.

Inward purchasing integrates with contacts defined under [vendors and vendor items](/docs/shop/vendors-vendor-items).

## Inward Receipt Data Fields

When receiving a supplier delivery, BusinessKit captures detailed header and line-level data to ensure accurate cost accounting.

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Vendor** | Linked vendor contact record | Apex Wholesalers Ltd |
| **Vendor Bill #** | Supplier commercial invoice reference | `INV-2026-9042` |
| **Bill Date** | Date issued on supplier tax invoice | `2026-10-15` |
| **Cash Discount** | Cash discount percentage or lump sum deducted | `2.5%` or `$50.00` |
| **Inward Expense** | Freight, handling, and loading surcharges | `$120.00` |
| **Transporter & LR #** | Logistics carrier and Lorry Receipt tracking | `BlueDart - LR88391` |
| **Free Qty** | Bonus scheme units delivered at zero cost | `12 bonus units` |

For items with production lot numbers or statutory price ceilings, assign [batches, expiry, and MRP](/docs/products-inventory/batches-expiry-mrp) directly on the receipt line.

## Creating a Goods Receipt

1. Navigate to **Shop** > **Products** > **Inventory**.
2. Click **Receive Stock** in the upper-right toolbar to open the slide-over.
3. Select the receiving **Warehouse** and the active **Vendor**.
4. Enter the vendor's commercial **Invoice / Bill #** and select the invoice date.
5. Search and add received products to the item table.
6. Enter the **Billed Quantity**, **Free Quantity**, and **Unit Cost Price**.
7. If applicable, enter batch lot numbers, expiration dates, and shelf locations.
8. Enter freight expenses and carrier details in the logistics section.
9. Click **Receive Stock** to finalize the document.

```text
[Receive Stock Header]
  ├── Vendor: Apex Wholesalers | Bill #: INV-9042 | Date: Oct 15
  ├── Logistics: Freight $120.00 | Carrier: Express Cargo | LR: 4492
  └── Lines:
        ├── Item A: 100 Qty @ $10.00 (+ 10 Free)
        └── Item B: 50 Qty @ $24.00 (Batch: B101, Exp: 2028-06)
```

## Inventory and Financial Updates

Upon confirmation, BusinessKit commits the transaction across multiple tables:
- Inserts a permanent document row in `shop_documents` with document type `goods_receipt`.
- Creates `purchase` movement rows in the [stock ledger](/docs/products-inventory/stock-ledger).
- Distributes inward freight proportionately across line items to calculate accurate landing cost.
- Increments on-hand quantities across target warehouses.

To review historical receipts or inspect line-item breakdowns, click the **Purchases** tab in the inventory workspace.

For a step-by-step workflow connecting inward deliveries to updated POS retail rates, follow [receive a supplier delivery and update selling prices](/docs/products-inventory/receive-supplier-delivery-update-selling-prices).

## Content / CMS HTML Export

```html
<p>Goods receipts record incoming commercial shipments from suppliers, establishing legal ownership, inward logistics expenses, and inventory valuation. In BusinessKit, saving a goods receipt <strong>increases warehouse stock levels and updates purchasing history in a single transaction</strong>.</p>

<p>Inward purchasing integrates with contacts defined under <a href="/docs/shop/vendors-vendor-items">vendors and vendor items</a>.</p>

<h2>Inward Receipt Data Fields</h2>

<p>When receiving a supplier delivery, BusinessKit captures detailed header and line-level data to ensure accurate cost accounting.</p>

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
      <td><strong>Vendor</strong></td>
      <td>Linked vendor contact record</td>
      <td>Apex Wholesalers Ltd</td>
    </tr>
    <tr>
      <td><strong>Vendor Bill #</strong></td>
      <td>Supplier commercial invoice reference</td>
      <td><code>INV-2026-9042</code></td>
    </tr>
    <tr>
      <td><strong>Bill Date</strong></td>
      <td>Date issued on supplier tax invoice</td>
      <td><code>2026-10-15</code></td>
    </tr>
    <tr>
      <td><strong>Cash Discount</strong></td>
      <td>Cash discount percentage or lump sum deducted</td>
      <td><code>2.5%</code> or <code>$50.00</code></td>
    </tr>
    <tr>
      <td><strong>Inward Expense</strong></td>
      <td>Freight, handling, and loading surcharges</td>
      <td><code>$120.00</code></td>
    </tr>
    <tr>
      <td><strong>Transporter &amp; LR #</strong></td>
      <td>Logistics carrier and Lorry Receipt tracking</td>
      <td><code>BlueDart - LR88391</code></td>
    </tr>
    <tr>
      <td><strong>Free Qty</strong></td>
      <td>Bonus scheme units delivered at zero cost</td>
      <td><code>12 bonus units</code></td>
    </tr>
  </tbody>
</table>

<p>For items with production lot numbers or statutory price ceilings, assign <a href="/docs/products-inventory/batches-expiry-mrp">batches, expiry, and MRP</a> directly on the receipt line.</p>

<h2>Creating a Goods Receipt</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Products &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Inventory</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Receive Stock in the upper-right</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Receive Stock</strong> in the upper-right toolbar to open the slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the receiving Warehouse</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the receiving <strong>Warehouse</strong> and the active <strong>Vendor</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the vendor's commercial Invoice /</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the vendor's commercial <strong>Invoice / Bill #</strong> and select the invoice date.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Search and add received products</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Search and add received products to the item table.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the Billed Quantity</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the <strong>Billed Quantity</strong>, <strong>Free Quantity</strong>, and <strong>Unit Cost Price</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. If applicable</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If applicable, enter batch lot numbers, expiration dates, and shelf locations.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Enter freight expenses and carrier details</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter freight expenses and carrier details in the logistics section.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Receive Stock to finalize</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Receive Stock</strong> to finalize the document.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Receive Stock Header]
  ├── Vendor: Apex Wholesalers | Bill #: INV-9042 | Date: Oct 15
  ├── Logistics: Freight $120.00 | Carrier: Express Cargo | LR: 4492
  └── Lines:
        ├── Item A: 100 Qty @ $10.00 (+ 10 Free)
        └── Item B: 50 Qty @ $24.00 (Batch: B101, Exp: 2028-06)</code></pre>

<h2>Inventory and Financial Updates</h2>

<p>Upon confirmation, BusinessKit commits the transaction across multiple tables:</p>

<ul>
  <li>Inserts a permanent document row in <code>shop_documents</code> with document type <code>goods_receipt</code>.</li>
  <li>Creates <code>purchase</code> movement rows in the <a href="/docs/products-inventory/stock-ledger">stock ledger</a>.</li>
  <li>Distributes inward freight proportionately across line items to calculate accurate landing cost.</li>
  <li>Increments on-hand quantities across target warehouses.</li>
</ul>

<p>To review historical receipts or inspect line-item breakdowns, click the <strong>Purchases</strong> tab in the inventory workspace.</p>

<p>For a step-by-step workflow connecting inward deliveries to updated POS retail rates, follow <a href="/docs/products-inventory/receive-supplier-delivery-update-selling-prices">receive a supplier delivery and update selling prices</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What documents are generated when you save a goods receipt?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Saving a goods receipt creates a purchase document in shop_documents, writes positive purchase inflows to shop_stock_ledger, and creates batch records.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you record freight and logistics costs directly on a receipt?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit includes fields for inward freight expenses, transporter name, LR number, and vehicle number to calculate true landed cost.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you record free scheme quantities provided by suppliers?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, each line item on a goods receipt supports a free quantity field, adding units to inventory balance without inflating line item purchase costs.</p>
    </div>
  </div>
</div>
```

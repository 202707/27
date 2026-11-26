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

```html
<p class="lead">Receive supplier deliveries, inspect received quantities against purchase orders, and automatically update landed cost averages and inventory levels.</p>
<h2>Goods Receipt Process</h2>
<table>
  <thead>
    <tr>
      <th>Stage</th>
      <th>Key Action</th>
      <th>System Effect</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Inward Delivery</strong></td>
      <td>Unload goods and verify vendor delivery challan</td>
      <td>Draft receipt created</td>
    </tr>
    <tr>
      <td><strong>Quality & Count Check</strong></td>
      <td>Scan batch numbers and verify damaged packaging</td>
      <td>Shortage/damage flagged</td>
    </tr>
    <tr>
      <td><strong>Accept & Settle</strong></td>
      <td>Commit received quantities into inventory</td>
      <td>Stock increments, AP liability posted</td>
    </tr>
  </tbody>
</table>
```

---
title: "Order Invoicing"
subtitle: "Fulfill orders and generate final billing"
seo_title: "Shop: Converting Sales Orders into Settled Invoices"
slug: turn-sales-order-into-invoice
description: "Learn how to convert pending sales orders into completed invoices upon fulfillment, update warehouse inventory, and record payments in BusinessKit Shop."
app: shop
collection: Recipes
type: how-to
order: 25
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/billing.rs
  - src/components/shop/BillingTable.tsx
  - src/components/shop/InvoiceDetailSlideOver.tsx
related:
  - shop/invoices-sales-orders
  - shop/payments-on-bill
  - shop/print-or-download-invoice
  - accounts/how-invoices-post-ledger
faq:
  - q: "Can I adjust quantities when converting an order into an invoice?"
    a: "Yes. If only part of an order is fulfilled, you can edit the billed quantities before generating the final invoice."
  - q: "Does converting a sales order generate a new document number?"
    a: "Yes. The sales order remains archived for tracking, while a new sequential tax invoice number is assigned to the finalized bill."
---

Convert advance customer orders and estimates into finalized tax invoices as goods are fulfilled, packed, or delivered.

## Requirements

- An active profile with the **Shop** app installed
- An existing sales order or estimate in your billing records
- Available inventory in the fulfilling warehouse

## Step 1: Locate the Pending Sales Order

1. Navigate to **Shop** > **Billing** (`/dashboard/shop`).
2. Filter the billing directory table by **Document Type** to show **Sales Orders**.
3. Locate the customer order by buyer name or order number.
4. Select the order row to open the **Order Details** slideout.

## Step 2: Review and Adjust Fulfilled Items

1. In the order details panel, inspect the ordered line items.
2. Select **Convert to Invoice**.
3. The checkout modal opens with all items, agreed wholesale rates, and customer details pre-filled.
4. If an item is out of stock or partially fulfilled, adjust the **Qty** field to reflect the exact items being handed over.

## Step 3: Finalize Payment and Issue Invoice

1. Review the final invoice grand total and tax calculation.
2. Select **Collect Payment**:
   - If the customer pays at pickup, select their payment mode (`cash`, `card`, or `upi`).
   - If the customer has payment terms (for example, Net 30), select **Save on Credit**.
3. Select **Finalize Invoice**.

BusinessKit performs three actions simultaneously:
- Creates a new sequential sales invoice in your records
- Decrements inventory quantities from the fulfillment warehouse
- Marks the original sales order status as fulfilled

## Step 4: Output the Final Invoice

1. The print preview opens automatically.
2. Select **Print Receipt** for counter pickups, or choose **Download PDF** to email the formal A4 tax invoice to the client.

## Check It Worked

On your **Billing Table**, the sales order displays a status of **Fulfilled**, and the new tax invoice appears with an active payment status and full audit links.

## Next

- [Invoices and Sales Orders](/docs/shop/invoices-sales-orders): Manage quotes and recurring orders.
- [How Invoices Post to the Ledger](/docs/accounts/how-invoices-post-ledger): Review the accounting journal entries created by finalized invoices.

```html
<p class="lead">Convert confirmed advance orders or quotations into finalized tax invoices with automatic stock deduction and delivery tracking.</p>
<h2>Conversion Workflow</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Open Sales Order</strong>
      <p>Locate the approved sales order in the <em>Orders</em> tab.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Click Convert to Invoice</strong>
      <p>Items and prices transfer automatically into the invoice composer.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Finalize & Deduct Stock</strong>
      <p>Record payment; inventory decrements from the warehouse upon invoice issuance.</p>
    </div>
  </div>
</div>
```

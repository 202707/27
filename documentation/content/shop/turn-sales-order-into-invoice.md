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

## Content / CMS HTML Export

```html
<p>Convert advance customer orders and estimates into finalized tax invoices as goods are fulfilled, packed, or delivered.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>An existing sales order or estimate in your billing records</li>
  <li>Available inventory in the fulfilling warehouse</li>
</ul>

<h2>Step 1: Locate the Pending Sales Order</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Billing</strong> (<code>/dashboard/shop</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Filter the billing directory table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Filter the billing directory table by <strong>Document Type</strong> to show <strong>Sales Orders</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Locate the customer order by buyer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the customer order by buyer name or order number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the order row to open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the order row to open the <strong>Order Details</strong> slideout.</p>
    </div>
  </div>
</div>

<h2>Step 2: Review and Adjust Fulfilled Items</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the order details panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the order details panel, inspect the ordered line items.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Convert to Invoice</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Convert to Invoice</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The checkout modal opens with all</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The checkout modal opens with all items, agreed wholesale rates, and customer details pre-filled.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. If an item is out</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If an item is out of stock or partially fulfilled, adjust the <strong>Qty</strong> field to reflect the exact items being handed over.</p>
    </div>
  </div>
</div>

<h2>Step 3: Finalize Payment and Issue Invoice</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Review the final invoice grand total</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the final invoice grand total and tax calculation.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Collect Payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Collect Payment</strong>:</p>
      <ul>
        <li>If the customer pays at pickup, select their payment mode (<code>cash</code>, <code>card</code>, or <code>upi</code>).</li>
        <li>If the customer has payment terms (for example, Net 30), select <strong>Save on Credit</strong>.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select Finalize Invoice</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Finalize Invoice</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit performs three actions simultaneously:</p>

<ul>
  <li>Creates a new sequential sales invoice in your records</li>
  <li>Decrements inventory quantities from the fulfillment warehouse</li>
  <li>Marks the original sales order status as fulfilled</li>
</ul>

<h2>Step 4: Output the Final Invoice</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. The print preview opens automatically</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The print preview opens automatically.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Print Receipt for counter pickups</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Print Receipt</strong> for counter pickups, or choose <strong>Download PDF</strong> to email the formal A4 tax invoice to the client.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>On your <strong>Billing Table</strong>, the sales order displays a status of <strong>Fulfilled</strong>, and the new tax invoice appears with an active payment status and full audit links.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I adjust quantities when converting an order into an invoice?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. If only part of an order is fulfilled, you can edit the billed quantities before generating the final invoice.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does converting a sales order generate a new document number?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. The sales order remains archived for tracking, while a new sequential tax invoice number is assigned to the finalized bill.</p>
    </div>
  </div>
</div>
```

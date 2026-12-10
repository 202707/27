---
title: "Invoices & Orders"
subtitle: "Create retail bills and order estimates"
seo_title: "Shop: Creating Invoices, Sales Orders, and Proforma Bills"
slug: invoices-sales-orders
description: "Create retail sales invoices, issue customer estimates, convert sales orders into bills, and track automatic tax splits and ledger entries in BusinessKit Shop."
app: shop
collection: Billing & POS
type: how-to
order: 9
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/billing.rs
  - src/components/shop/NewBillModal.tsx
  - src/components/shop/CustomNewBill.tsx
  - src/components/shop/BillingTable.tsx
related:
  - shop/what-is-shop
  - shop/payments-on-bill
  - shop/print-or-download-invoice
  - shop/turn-sales-order-into-invoice
faq:
  - q: "What is the difference between a sales order and an invoice?"
    a: "A sales order reserves ordered items without deducting stock immediately, whereas an invoice finalizes payment, decrements warehouse inventory, and posts to accounting."
  - q: "Does creating an invoice update my accounting ledger?"
    a: "Yes. When an invoice is created, BusinessKit automatically posts a journal entry debiting Accounts Receivable or Cash and crediting Sales Revenue."
---

Create retail point of sale receipts, generate formal B2B tax invoices, and record sales orders for future fulfillment.

## Requirements

- An active profile with the **Shop** app installed
- Items registered in your product catalog
- An active warehouse location for stock deduction

## Create a Sales Invoice

Use the checkout modal to generate invoices for walk-in retail shoppers or registered clients.

1. Navigate to **Shop** > **Billing** (`/dashboard/shop`).
2. Select **New Bill** or press `Cmd+N` / `Ctrl+N`.
3. In the checkout interface:
   - **Customer**: Select an existing customer or leave as *Walk-in Customer*.
   - **Warehouse**: Choose the fulfillment location (defaults to Main Warehouse).
   - **Document Date**: Current date defaults automatically.
4. Add line items to the cart:
   - Type an item name or SKU in the search input, or scan the product barcode.
   - Adjust the **Quantity** (`qty`).
   - If configured, assign applicable item-level discounts.
5. Review the tax computation: BusinessKit automatically parses the item's tax rate and calculates CGST, SGST, or IGST splits.
6. Select **Collect Payment** to record payment methods, or choose **Save as Draft** to hold the cart.

## Create a Sales Order

When a customer orders items for future delivery or pickup, generate a sales order instead of an invoice.

1. In the billing modal, set the document type selector to **Sales Order**.
2. Select the customer and add the requested products.
3. Review estimated totals, freight charges, and terms.
4. Select **Save Order**.
5. The sales order logs in your directory with a pending status. When the customer arrives for fulfillment, you convert the order directly into a final invoice.

## Check It Worked

The invoice appears on the **Billing Table** with a unique document number, timestamp, customer name, total amount, and payment status (`paid`, `partial`, or `unpaid`).

## Next

- [Payments on a Bill](/docs/shop/payments-on-bill): Collect multi-mode payments across cash, card, and UPI.
- [Print or Download an Invoice](/docs/shop/print-or-download-invoice): Output thermal receipts or PDF invoices.
- [Turn a Sales Order into an Invoice](/docs/shop/turn-sales-order-into-invoice): Convert pending orders into completed sales.

## Content / CMS HTML Export

```html
<p>Create retail point of sale receipts, generate formal B2B tax invoices, and record sales orders for future fulfillment.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Items registered in your product catalog</li>
  <li>An active warehouse location for stock deduction</li>
</ul>

<h2>Create a Sales Invoice</h2>

<p>Use the checkout modal to generate invoices for walk-in retail shoppers or registered clients.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Billing</strong> (<code>/dashboard/shop</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select New Bill or press Cmd+N</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>New Bill</strong> or press <kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">N</kbd> / <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">N</kbd>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the checkout interface</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the checkout interface:</p>
      <ul>
        <li><strong>Customer</strong>: Select an existing customer or leave as <em>Walk-in Customer</em>.</li>
        <li><strong>Warehouse</strong>: Choose the fulfillment location (defaults to Main Warehouse).</li>
        <li><strong>Document Date</strong>: Current date defaults automatically.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Add line items to the cart</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add line items to the cart:</p>
      <ul>
        <li>Type an item name or SKU in the search input, or scan the product barcode.</li>
        <li>Adjust the <strong>Quantity</strong> (<code>qty</code>).</li>
        <li>If configured, assign applicable item-level discounts.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Review the tax computation</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the tax computation: BusinessKit automatically parses the item's tax rate and calculates CGST, SGST, or IGST splits.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select Collect Payment to record payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Collect Payment</strong> to record payment methods, or choose <strong>Save as Draft</strong> to hold the cart.</p>
    </div>
  </div>
</div>

<h2>Create a Sales Order</h2>

<p>When a customer orders items for future delivery or pickup, generate a sales order instead of an invoice.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the billing modal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the billing modal, set the document type selector to <strong>Sales Order</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the customer and add</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the customer and add the requested products.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review estimated totals</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review estimated totals, freight charges, and terms.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Save Order</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Order</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The sales order logs in your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The sales order logs in your directory with a pending status. When the customer arrives for fulfillment, you convert the order directly into a final invoice.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The invoice appears on the <strong>Billing Table</strong> with a unique document number, timestamp, customer name, total amount, and payment status (<code>paid</code>, <code>partial</code>, or <code>unpaid</code>).</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between a sales order and an invoice?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A sales order reserves ordered items without deducting stock immediately, whereas an invoice finalizes payment, decrements warehouse inventory, and posts to accounting.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does creating an invoice update my accounting ledger?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When an invoice is created, BusinessKit automatically posts a journal entry debiting Accounts Receivable or Cash and crediting Sales Revenue.</p>
    </div>
  </div>
</div>
```

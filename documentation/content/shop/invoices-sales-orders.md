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

```html
<p class="lead">Draft sales orders for future fulfillment or generate instant point-of-sale invoices with line-item tax calculations and automated inventory deduction.</p>
<h2>Workflow Comparison</h2>
<table>
  <thead>
    <tr>
      <th>Document Type</th>
      <th>Inventory Status</th>
      <th>Ledger Impact</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Sales Order</strong></td>
      <td>Reserved / Unchanged</td>
      <td>Pending fulfillment</td>
    </tr>
    <tr>
      <td><strong>Tax Invoice</strong></td>
      <td>Decremented immediately</td>
      <td>Revenue & Tax recognized</td>
    </tr>
  </tbody>
</table>
```

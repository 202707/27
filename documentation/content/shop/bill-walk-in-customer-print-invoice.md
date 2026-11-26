---
title: "Walk-In Billing"
subtitle: "Complete retail counter checkout in seconds"
seo_title: "Shop: Step-by-Step Walk-In Checkout and Receipt Printing"
slug: bill-walk-in-customer-print-invoice
description: "Follow this end-to-end recipe in BusinessKit Shop to quickly ring up a walk-in retail customer, record cash or card payments, and print a thermal receipt slip."
app: shop
collection: Recipes
type: how-to
order: 21
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src/components/shop/NewBillModal.tsx
  - src/components/shop/InvoicePrintModal.tsx
  - src-tauri/src/commands/shop/billing.rs
related:
  - shop/invoices-sales-orders
  - shop/payments-on-bill
  - shop/print-or-download-invoice
  - shop/pos-shifts-cash-counting
faq:
  - q: "Do I have to register a walk-in customer's name?"
    a: "No. Leaving the customer selector on Walk-in Customer allows immediate counter checkout without capturing contact or phone details."
  - q: "Can I use hotkeys to speed up counter billing?"
    a: "Yes. Press Cmd+N or Ctrl+N to open a new bill, scan barcodes directly into the search bar, and press Enter to complete payment."
---

Follow this walk-through recipe to ring up items for an anonymous retail counter customer, collect payment, and output a paper receipt in under a minute.

## Requirements

- An active POS shift opened by your cashier
- Items registered with prices in your product catalog
- A connected receipt printer (USB, network, or Bluetooth)

## Step 1: Open a New Bill

1. On your keyboard, press `Cmd+N` (macOS) or `Ctrl+N` (Windows/Linux), or select **New Bill** on the Shop dashboard.
2. The checkout interface opens with **Walk-in Customer** pre-selected.

## Step 2: Add Items to the Cart

1. Focus the product search field.
2. Scan the physical barcode on the product, or type the item name or SKU.
3. The item adds to the invoice lines.
4. If the customer buys multiples, enter the quantity in the **Qty** box.
5. Repeat for all customer items.

## Step 3: Collect Payment

1. Review the computed subtotal, itemized taxes, and **Grand Total**.
2. Select **Collect Payment** (or press Enter).
3. If the customer pays in cash:
   - Select **Cash**.
   - Enter the tendered banknote amount in the cash input.
   - The screen shows the exact change due to hand back to the customer.
4. If the customer pays via card or UPI:
   - Select **Card** or **UPI**.
   - Process the card terminal or present the counter QR code.
5. Select **Complete Sale**.

## Step 4: Print the Receipt

1. When the sale completes, the **Print Preview** modal displays automatically.
2. Verify the layout format is set to **Thermal (80mm)** or **Thermal (58mm)**.
3. Select **Print Receipt** (or press Enter).
4. The printer feeds the paper slip and your cash drawer kicks open.

## Check It Worked

The invoice appears on your billing ledger marked with a green **Paid** badge, cash totals credit to your active shift register, and product inventory quantities decrement by the billed count.

## Next

- [POS Shifts and Cash Counting](/docs/shop/pos-shifts-cash-counting): Reconcile the day's cash receipts at shift close.
- [Sell on Credit and Collect Payment Later](/docs/shop/sell-on-credit-collect-payment-later): Handle accounts for customers who pay on invoice terms.

```html
<p class="lead">A complete step-by-step cashier guide to ringing up walk-in retail purchases, scanning barcodes, taking payment, and printing receipts.</p>
<h2>Checkout Execution Steps</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Scan or Select Items</strong>
      <p>Point barcode scanner at item tags or tap items from the visual catalog grid.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Apply Discounts or Coupons</strong>
      <p>Enter promo codes or select cashier discount presets if applicable.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Collect Payment & Print</strong>
      <p>Select Cash or UPI, enter amount, and press <em>Pay & Print</em> to trigger thermal receipt output.</p>
    </div>
  </div>
</div>
```

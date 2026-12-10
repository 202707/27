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

## Content / CMS HTML Export

```html
<p>Follow this walk-through recipe to ring up items for an anonymous retail counter customer, collect payment, and output a paper receipt in under a minute.</p>

<h2>Requirements</h2>

<ul>
  <li>An active POS shift opened by your cashier</li>
  <li>Items registered with prices in your product catalog</li>
  <li>A connected receipt printer (USB, network, or Bluetooth)</li>
</ul>

<h2>Step 1: Open a New Bill</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On your keyboard</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On your keyboard, press <kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">N</kbd> (macOS) or <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">N</kbd> (Windows/Linux), or select <strong>New Bill</strong> on the Shop dashboard.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The checkout interface opens with Walk-in</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The checkout interface opens with <strong>Walk-in Customer</strong> pre-selected.</p>
    </div>
  </div>
</div>

<h2>Step 2: Add Items to the Cart</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Focus the product search field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Focus the product search field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Scan the physical barcode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Scan the physical barcode on the product, or type the item name or SKU.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The item adds to the invoice</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The item adds to the invoice lines.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. If the customer buys multiples</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the customer buys multiples, enter the quantity in the <strong>Qty</strong> box.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Repeat for all customer items</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Repeat for all customer items.</p>
    </div>
  </div>
</div>

<h2>Step 3: Collect Payment</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Review the computed subtotal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the computed subtotal, itemized taxes, and <strong>Grand Total</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Collect Payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Collect Payment</strong> (or press Enter).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. If the customer pays in cash</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the customer pays in cash:</p>
      <ul>
        <li>Select <strong>Cash</strong>.</li>
        <li>Enter the tendered banknote amount in the cash input.</li>
        <li>The screen shows the exact change due to hand back to the customer.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. If the customer pays via card</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the customer pays via card or UPI:</p>
      <ul>
        <li>Select <strong>Card</strong> or <strong>UPI</strong>.</li>
        <li>Process the card terminal or present the counter QR code.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select Complete Sale</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Complete Sale</strong>.</p>
    </div>
  </div>
</div>

<h2>Step 4: Print the Receipt</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. When the sale completes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When the sale completes, the <strong>Print Preview</strong> modal displays automatically.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Verify the layout format is set</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify the layout format is set to <strong>Thermal (80mm)</strong> or <strong>Thermal (58mm)</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select Print Receipt</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Print Receipt</strong> (or press Enter).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. The printer feeds the paper slip</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The printer feeds the paper slip and your cash drawer kicks open.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The invoice appears on your billing ledger marked with a green <strong>Paid</strong> badge, cash totals credit to your active shift register, and product inventory quantities decrement by the billed count.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do I have to register a walk-in customer's name?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Leaving the customer selector on Walk-in Customer allows immediate counter checkout without capturing contact or phone details.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use hotkeys to speed up counter billing?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Press Cmd+N or Ctrl+N to open a new bill, scan barcodes directly into the search bar, and press Enter to complete payment.</p>
    </div>
  </div>
</div>
```

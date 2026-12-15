---
title: "Bill Payments"
subtitle: "Collect cash, card, and digital payments"
seo_title: "Shop: Split Payments, Cash, and Due Balances"
slug: payments-on-bill
description: "Collect multi-tender payments on retail and B2B invoices across cash, cards, UPI, and bank transfers with automatic balance reconciliation in BusinessKit Shop."
app: shop
collection: Billing & POS
type: how-to
order: 10
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/payments.rs
  - src/components/shop/BillingTable.tsx
  - src/components/shop/InvoiceDetailSlideOver.tsx
related:
  - shop/invoices-sales-orders
  - shop/customers-credit-balances
  - shop/sell-on-credit-collect-payment-later
  - shop/pos-shifts-cash-counting
faq:
  - q: "Can a customer split payment between cash and card?"
    a: "Yes. You can record multiple payment entries against a single invoice until the amount due reaches zero."
  - q: "What happens if a customer pays only part of their bill?"
    a: "The invoice status updates to partial, and the remaining amount due remains open or adds to the customer's outstanding credit ledger."
---

Record customer payments against invoices using cash, card terminals, UPI apps, or direct bank transfers.

## Requirements

- An active profile with the **Shop** app installed
- An existing sales invoice created in your billing ledger

## Collect Payment at Checkout

When finalizing a bill during point of sale checkout, collect the full balance immediately.

1. On the **New Bill** modal, review the calculated **Grand Total**.
2. Select **Collect Payment**.
3. Choose the customer's payment mode:
   - **Cash**: Enter the amount tendered. BusinessKit displays any change due.
   - **Card**: Swipe or tap on your external card terminal and optionally enter the authorization reference code.
   - **UPI**: Present your static QR code or UPI ID for instant mobile payment verification.
   - **Bank Transfer**: Enter the transaction reference number.
4. Select **Complete Sale**.
5. The invoice status updates to **Paid**, and cash sales register in the active shift drawer.

## Record Subsequent Payments

If an invoice was saved as unpaid or partially paid, record payments later when the customer settles their balance.

1. Navigate to **Shop** > **Billing** (`/dashboard/shop`).
2. Locate the invoice on the **Billing Table**.
3. Select the invoice row to open the **Invoice Details** slideout.
4. In the payments summary section, select **Add Payment**.
5. Enter the payment **Amount Received**.
6. Select the **Payment Mode** (`cash`, `card`, `upi`, `bank`, or `cheque`).
7. Enter any transaction reference number or cheque details in the **Reference** input.
8. Select **Save Payment**.

## Check It Worked

The invoice payment breakdown updates immediately. If the cumulative payments equal the grand total, the document status badge updates from **Unpaid** or **Partial** to a green **Paid** badge.

## Next

- [POS Shifts and Cash Counting](/docs/shop/pos-shifts-cash-counting): Reconcile drawer cash with daily receipts.
- [Sell on Credit and Collect Payment Later](/docs/shop/sell-on-credit-collect-payment-later): Issue unpaid invoices to trusted accounts.

## Content / CMS HTML Export

```html
<p>Record customer payments against invoices using cash, card terminals, UPI apps, or direct bank transfers.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>An existing sales invoice created in your billing ledger</li>
</ul>

<h2>Collect Payment at Checkout</h2>

<p>When finalizing a bill during point of sale checkout, collect the full balance immediately.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the New Bill modal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the <strong>New Bill</strong> modal, review the calculated <strong>Grand Total</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Collect Payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Collect Payment</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Choose the customer's payment mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the customer's payment mode:</p>
      <ul>
        <li><strong>Cash</strong>: Enter the amount tendered. BusinessKit displays any change due.</li>
        <li><strong>Card</strong>: Swipe or tap on your external card terminal and optionally enter the authorization reference code.</li>
        <li><strong>UPI</strong>: Present your static QR code or UPI ID for instant mobile payment verification.</li>
        <li><strong>Bank Transfer</strong>: Enter the transaction reference number.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Complete Sale</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Complete Sale</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The invoice status updates to Paid</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The invoice status updates to <strong>Paid</strong>, and cash sales register in the active shift drawer.</p>
    </div>
  </div>
</div>

<h2>Record Subsequent Payments</h2>

<p>If an invoice was saved as unpaid or partially paid, record payments later when the customer settles their balance.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Billing</strong> (<code>/dashboard/shop</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the invoice on the Billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the invoice on the <strong>Billing Table</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the invoice row to open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the invoice row to open the <strong>Invoice Details</strong> slideout.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. In the payments summary section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the payments summary section, select <strong>Add Payment</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter the payment Amount Received</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the payment <strong>Amount Received</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select the Payment Mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Payment Mode</strong> (<code>cash</code>, <code>card</code>, <code>upi</code>, <code>bank</code>, or <code>cheque</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter any transaction reference number</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter any transaction reference number or cheque details in the <strong>Reference</strong> input.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Select Save Payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Payment</strong>.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The invoice payment breakdown updates immediately. If the cumulative payments equal the grand total, the document status badge updates from <strong>Unpaid</strong> or <strong>Partial</strong> to a green <strong>Paid</strong> badge.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a customer split payment between cash and card?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can record multiple payment entries against a single invoice until the amount due reaches zero.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if a customer pays only part of their bill?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The invoice status updates to partial, and the remaining amount due remains open or adds to the customer's outstanding credit ledger.</p>
    </div>
  </div>
</div>
```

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

```html
<p class="lead">Record customer payments using multiple payment methods on a single transaction, accept credit balances, and track partial due settlements.</p>
<div class="info-card" data-variant="info">
  <div class="info-card-title">Split Tender Flexibility</div>
  <p>Accept a combination of cash, card swipe, UPI QR code, and customer wallet points on a single invoice.</p>
</div>
<h2>Payment Recording Sequence</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Select Payment Method</strong>
      <p>Choose Cash, Card, UPI, or Store Credit.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Enter Amount Tendered</strong>
      <p>Input payment amount; change due or outstanding balance recalculates automatically.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Complete Settlement</strong>
      <p>Invoice marks as Paid or Partial with exact ledger entries.</p>
    </div>
  </div>
</div>
```

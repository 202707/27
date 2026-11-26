---
title: "Demo Bills"
subtitle: "Practice checkout without ledger changes"
seo_title: "Shop: Training Staff with Demo Invoices and Sample Data"
slug: try-billing-with-demo-bills
description: "Practice cashier workflows and test receipt printer layouts using demo bills in BusinessKit Shop without altering real accounting ledgers or tax returns."
app: shop
collection: Billing & POS
type: how-to
order: 13
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/demo.rs
  - src/components/shop/DemoBillGenerator.tsx
related:
  - shop/invoices-sales-orders
  - shop/print-or-download-invoice
  - shop/payments-on-bill
  - shop/bill-walk-in-customer-print-invoice
faq:
  - q: "Do demo bills alter my real inventory or stock count?"
    a: "No. Demo bills operate in an isolated sandbox and never decrement inventory stock or post journal entries to your accounting books."
  - q: "Can I print a demo bill on my thermal printer?"
    a: "Yes. Demo bills can be formatted and printed directly to test thermal printer alignment, paper cutting, and logo placement."
---

Use demo bills to train new cashiers, test printer alignment, and practice checkout scenarios without affecting your live sales totals, inventory counts, or tax filings.

## Requirements

- An active profile with the **Shop** app installed
- Access to the billing dashboard

## Why Use Demo Bills

Live billing immediately updates stock balances, credits sales accounts, and logs taxable turnover. Demo bills allow you to:

- Train cashiers on adding items, applying coupons, and splitting tender modes
- Test 58mm and 80mm thermal receipt printer configurations
- Preview customer invoice formats before going live

## Generate a Demo Bill

The Demo Bill Generator creates test receipts safely isolated from your official accounts.

1. Navigate to **Shop** > **Billing** (`/dashboard/shop`).
2. Select **More Options** (or the tools menu) and choose **Demo Bill Generator**.
3. In the demo generator screen, enter sample customer details or click **Generate Sample Data**.
4. Add mock line items, sample prices, and discount percentages.
5. Select a test payment mode (`cash`, `card`, or `upi`).
6. Select **Generate Demo Bill**.

## Test Printer Output and Layouts

Test how the receipt looks on your physical hardware.

1. On the demo bill preview, select your desired layout: **Thermal**, **Standard A4**, or **Dot Matrix**.
2. Select **Print Test Slip** to send the job to your connected printer.
3. Verify that line wraps, tax summaries, business logos, and footer thank-you messages align correctly.
4. Select **Download Sample PDF** to verify PDF generation.

## Check It Worked

Demo bills log in the **Demo Bills History** tab for review. Notice that your real **Billing Table**, inventory stock counts, and **GST Returns** remain completely untouched.

## Next

- [Invoices and Sales Orders](/docs/shop/invoices-sales-orders): Create real, live invoices for customers.
- [Bill a Walk-In Customer and Print the Invoice](/docs/shop/bill-walk-in-customer-print-invoice): Walk through a live retail transaction.

```html
<p class="lead">Train new cashiers and test scanner workflows in a safe sandbox mode using pre-configured demo bills without polluting your official tax registers.</p>
<div class="info-card" data-variant="info">
  <div class="info-card-title">Risk-Free Training Mode</div>
  <p>Demo invoices allow cashiers to practice split payments, discounts, and item additions without affecting real stock counts or tax liability.</p>
</div>
```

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

## Content / CMS HTML Export

```html
<p>Use demo bills to train new cashiers, test printer alignment, and practice checkout scenarios without affecting your live sales totals, inventory counts, or tax filings.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Access to the billing dashboard</li>
</ul>

<h2>Why Use Demo Bills</h2>

<p>Live billing immediately updates stock balances, credits sales accounts, and logs taxable turnover. Demo bills allow you to:</p>

<ul>
  <li>Train cashiers on adding items, applying coupons, and splitting tender modes</li>
  <li>Test 58mm and 80mm thermal receipt printer configurations</li>
  <li>Preview customer invoice formats before going live</li>
</ul>

<h2>Generate a Demo Bill</h2>

<p>The Demo Bill Generator creates test receipts safely isolated from your official accounts.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Billing</strong> (<code>/dashboard/shop</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select More Options and choose Demo</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>More Options</strong> (or the tools menu) and choose <strong>Demo Bill Generator</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the demo generator screen</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the demo generator screen, enter sample customer details or click <strong>Generate Sample Data</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Add mock line items</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add mock line items, sample prices, and discount percentages.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select a test payment mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select a test payment mode (<code>cash</code>, <code>card</code>, or <code>upi</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select Generate Demo Bill</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Generate Demo Bill</strong>.</p>
    </div>
  </div>
</div>

<h2>Test Printer Output and Layouts</h2>

<p>Test how the receipt looks on your physical hardware.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the demo bill preview</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the demo bill preview, select your desired layout: <strong>Thermal</strong>, <strong>Standard A4</strong>, or <strong>Dot Matrix</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Print Test Slip to send</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Print Test Slip</strong> to send the job to your connected printer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Verify that line wraps</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify that line wraps, tax summaries, business logos, and footer thank-you messages align correctly.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Download Sample PDF to verify</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Download Sample PDF</strong> to verify PDF generation.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>Demo bills log in the <strong>Demo Bills History</strong> tab for review. Notice that your real <strong>Billing Table</strong>, inventory stock counts, and <strong>GST Returns</strong> remain completely untouched.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do demo bills alter my real inventory or stock count?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Demo bills operate in an isolated sandbox and never decrement inventory stock or post journal entries to your accounting books.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I print a demo bill on my thermal printer?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Demo bills can be formatted and printed directly to test thermal printer alignment, paper cutting, and logo placement.</p>
    </div>
  </div>
</div>
```

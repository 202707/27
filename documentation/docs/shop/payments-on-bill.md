---
title: "Bill Payments"
subtitle: "Collect dated payments, filter bills, and inspect attachments"
seo_title: "Shop: Split Payments, Payment Dates, Filters, and Due Balances"
slug: payments-on-bill
description: "Record split and dated payments on sales invoices, filter billing tables by customer and payment status, switch table density, and view attached bill files."
app: shop
collection: Billing & POS
type: how-to
order: 10
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/shop/payments.rs
  - src-tauri/src/commands/shop/billing.rs
  - src/components/shop/InvoiceDetailSlideOver.tsx
  - src/routes/dashboard/shop/products/billing/index.tsx
related:
  - shop-billing-pos/invoices-sales-orders
  - shop-customers-vendors/customers-credit-balances
  - shop-recipes/sell-on-credit-collect-payment-later
  - shop-billing-pos/pos-shifts-cash-counting
faq:
  - q: "Can I record an installment payment with an earlier Payment Date?"
    a: "Yes. Both checkout and Invoice Details provide a Payment Date picker so backdated or partial installment receipts show their exact dates in Payments Collected and printed receipts."
  - q: "How do I filter the Billing table for unpaid bills or a specific customer?"
    a: "Use the Billing toolbar search box, Customer lookup button (including Walk-in or 1,000+ searchable customers), and Payment filter dropdown (Paid, Partial, Unpaid, Dues, Confirmed, Draft, Cancelled)."
---

Record full or partial customer payments with custom payment dates, search and filter the **Billing** ledger, and view original bill attachments attached to invoices.

## Collect Payment with Payment Date

1. Open **New Bill** (or click an existing invoice row in **Billing** at `/dashboard/shop/products/billing` or `/dashboard/shop`).
2. Enter the **Amount Received**, pick the **Payment Date**, choose the **Payment Mode** (`cash`, `card`, `upi`, `bank`, or `cheque`), and add any reference note.
3. Click **Save Payment** (or **Complete Sale**).
4. Scroll to **Payments Collected** at the bottom of **Invoice Details** to see date-by-date receipts; printed Dot Matrix, Thermal POS, and Standard A4 formats include the dated payment history automatically.

## Filter Invoices, Toggle Density, and View Attached Files

- **Search & Filters**: Filter invoices by document number/customer/phone, open the searchable **Customer** picker (handles 1,000+ customers plus **Walk-in**), and select **Pay Status** (`All`, `Paid`, `Partial`, `Unpaid`, `Dues`, `Confirmed`, `Draft`, `Cancelled`) while KPI stats remain unfiltered for today's totals.
- **Relaxed | Compact Toggle**: Switch between **Relaxed** (shows Profit and `%` columns) and **Compact** table views.
- **File Attachment Tab**: When an invoice or `/create-new-bill` agent flow has an attached image or PDF, open the **File** tab inside **Invoice Details** or **Print Preview** to inspect and rotate the original bill.

## Next

- [Customer Credit](/docs/shop-customers-vendors/customers-credit-balances): Collect unpaid balances directly from customer drawers.
- [Goods Receipts](/docs/pi-stock/goods-receipts): Record dated installment payments to vendors on purchases.

## Content / CMS HTML Export

```html
<p>Record full or partial customer payments with custom payment dates, search and filter the <strong>Billing</strong> ledger, and view original bill attachments attached to invoices.</p>

<h2>Collect Dated &amp; Split Payments</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open New Bill or Invoice Details</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Finalize a bill in <strong>New Bill</strong> or click any row in <code>/dashboard/shop/products/billing</code> to open <strong>Invoice Details</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Choose Payment Date &amp; Mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter <strong>Amount Received</strong>, set <strong>Payment Date</strong>, select <code>cash</code>, <code>card</code>, <code>upi</code>, <code>bank</code>, or <code>cheque</code>, add a reference, and save.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review Dated Receipts &amp; Original Files</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Inspect chronological receipts in <strong>Payments Collected</strong> (also included in Dot Matrix, Thermal POS, and A4 printouts) or switch to the <strong>File</strong> tab to view and rotate attached raw bill images or PDFs.</p>
    </div>
  </div>
</div>

<h2>Billing Toolbar Filters &amp; Density</h2>
<ul>
  <li><strong>Search &amp; Customer Lookup:</strong> Filter by invoice number, customer name, phone, or <strong>Walk-in</strong> via the scalable customer drawer while top KPI cards still show unfiltered totals.</li>
  <li><strong>Payment Filter:</strong> Filter by <code>Paid</code>, <code>Partial</code>, <code>Unpaid</code>, <code>Dues</code>, <code>Confirmed</code>, <code>Draft</code>, or <code>Cancelled</code>.</li>
  <li><strong>Relaxed | Compact:</strong> Toggle between full profitability columns and compact billing rows.</li>
</ul>

<p>Manage customer credit balances in <a href="/docs/shop-customers-vendors/customers-credit-balances">Customer Credit</a> or supplier bills in <a href="/docs/pi-stock/goods-receipts">Goods Receipts</a>.</p>
```
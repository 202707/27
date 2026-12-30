---
title: "Customer Credit"
subtitle: "Track prior dues, credit limits, and unpaid invoices"
seo_title: "Shop: Managing Customer Prior Dues, Credit Limits, and Ledgers"
slug: customers-credit-balances
description: "Manage customer profiles, edit opening prior dues, track live unpaid invoices, view remaining credit limits, and collect payments from unpaid invoice rows."
app: shop
collection: Customers & Vendors
type: how-to
order: 14
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/shop/customers.rs
  - src/components/shop/CustomerDetailSlideOver.tsx
  - src/components/shop/OutstandingInvoicesSection.tsx
  - src/routes/dashboard/shop/customers/index.tsx
related:
  - shop-get-started/what-is-shop
  - shop-customers-vendors/loyalty-points-wallets
  - shop-recipes/sell-on-credit-collect-payment-later
  - shop-billing-pos/payments-on-bill
faq:
  - q: "How is a customer's total Prior Dues calculated?"
    a: "Total Prior Dues combines any manually entered opening prior dues on the customer record with live unpaid amounts across confirmed invoices in real time."
  - q: "Can I collect payment directly from a customer's unpaid invoice list?"
    a: "Yes. Clicking any unpaid invoice number (such as INV-0035) opens the Invoice Details slideover above the drawer so you can record payments, print, or share."
  - q: "Can store credit be used as a payment mode during checkout?"
    a: "Yes. Customers with positive store credit balances can redeem their credit balance directly to pay for invoices at checkout."
---

Maintain a complete customer directory, manage opening **Prior Dues**, track live unpaid invoice balances, set credit limits, and collect payments directly from outstanding invoices.

## Add a Customer with Prior Dues and Credit Limit

1. Navigate to **Shop** > **Customers** (`/dashboard/shop/customers`).
2. Click **Add Customer** (or click the **Refresh** button to reload live dues).
3. Enter **Full Name** or **Company Name**, phone, email, addresses, and optional **GSTIN**.
4. Enter **Prior Dues (₹)** for any pre-existing opening balance and **Credit Limit (₹)** for the maximum allowed credit (leave at `0` for cash-and-carry clients).
5. Click **Save Customer**.

## Review Live Dues, Remaining Credit, and Clickable Unpaid Invoices

1. On `/dashboard/shop/customers`, rows with both a credit limit and active dues display the **remaining credit** (`credit_limit - credit_used`) alongside the struck-through original **Credit Limit**.
2. Click any customer row to open **Customer Details**.
3. Edit **Credit Limit (₹)** or **Prior / Opening Dues (₹)** inline—when unpaid invoices exist, the drawer shows the exact breakdown (`opening dues + unpaid invoices = total Prior Dues`).
4. Under **Unpaid Invoices**, click any invoice row (such as `INV-0035`) to open **Invoice Details** right on top, collect payment, print, or download PDF; balances refresh automatically once saved.

## Next

- [Bill Payments](/docs/shop-billing-pos/payments-on-bill): Record dated payments and filter invoices.
- [Credit Sales](/docs/shop-recipes/sell-on-credit-collect-payment-later): Issue unpaid bills against credit limits.

## Content / CMS HTML Export

```html
<p>Maintain a complete customer directory, manage opening <strong>Prior Dues</strong>, track live unpaid invoice balances, set credit limits, and collect payments directly from outstanding invoices.</p>

<h2>Add and Update Customer Credit</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Customers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <code>/dashboard/shop/customers</code> and click <strong>Add Customer</strong> (or use the toolbar refresh button to reload live invoice dues).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Set Opening Prior Dues &amp; Credit Limit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter contact details, tax ID, optional <strong>Prior Dues (₹)</strong> for pre-existing balances, and <strong>Credit Limit (₹)</strong>, then click <strong>Save Customer</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Collect Payments from Unpaid Invoice Rows</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open any row's <strong>Customer Details</strong> slideover to review remaining credit, edit <strong>Prior / Opening Dues (₹)</strong> inline, or click any unpaid invoice number (e.g. <code>INV-0035</code>) to open <strong>Invoice Details</strong> and collect payment immediately.</p>
    </div>
  </div>
</div>

<h2>Credit Display &amp; Breakdown</h2>
<ul>
  <li><strong>Remaining Credit Limit:</strong> Customers with active dues show remaining limit before their struck-through total limit in the directory table.</li>
  <li><strong>Combined Prior Dues:</strong> Single-pass aggregation adds opening dues and all confirmed unpaid invoice balances (excluding draft, cancelled, void, or refunded documents).</li>
</ul>

<p>Continue to <a href="/docs/shop-billing-pos/payments-on-bill">Bill Payments</a> or <a href="/docs/shop-recipes/sell-on-credit-collect-payment-later">Credit Sales</a>.</p>
```
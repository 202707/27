---
title: "Credit Sales"
subtitle: "Deliver goods on terms and settle receivables"
seo_title: "Shop: Recording Credit Sales and Collecting Later"
slug: sell-on-credit-collect-payment-later
description: "Learn how to issue unpaid invoices to trusted accounts, track outstanding customer credit balances, and record settlements later in the BusinessKit Shop app."
app: shop
collection: Recipes
type: how-to
order: 22
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/billing.rs
  - src-tauri/src/commands/shop/payments.rs
  - src-tauri/src/commands/shop/customers.rs
related:
  - shop/customers-credit-balances
  - shop/payments-on-bill
  - shop/invoices-sales-orders
  - accounts/how-invoices-post-ledger
faq:
  - q: "Does selling on credit deduct items from inventory immediately?"
    a: "Yes. Stock leaves your warehouse as soon as the invoice is generated, while the financial value records under your Accounts Receivable."
  - q: "Can a customer make partial payments toward multiple open invoices?"
    a: "Yes. You can record payments against specific invoices or credit their general account ledger to settle older invoices first."
---

Follow this workflow to release goods to regular clients on trade credit terms, track their outstanding ledger balance, and collect payments later.

## Requirements

- An active profile with the **Shop** app installed
- A registered customer with an approved credit limit
- Catalog items in stock

## Step 1: Create the Invoice on Credit Terms

1. In the Shop workspace, select **New Bill**.
2. In the **Customer** dropdown, choose the client account.
3. Review their credit status banner at the top of the modal, verifying that their current due plus this new bill will not exceed their approved **Credit Limit**.
4. Add products to the cart as usual.
5. In the payment section, select **Save as Unpaid (On Credit)** rather than tendering cash or card.
6. Select **Finalize Bill**.

BusinessKit decrements physical stock immediately, creates the invoice with an **Unpaid** status, and posts a debit to your Accounts Receivable ledger.

## Step 2: Track Customer Debt

Monitor the customer's balance as days elapse.

1. Navigate to **Shop** > **Customers** (`/dashboard/shop/customers`).
2. Search for the customer name. The table displays their **Outstanding Due** in red text alongside their aging bracket.
3. Select their profile to view all open unpaid invoices and past payment dates.

## Step 3: Record Customer Settlement

When the customer visits or wires payment to settle their account:

1. Open the customer's profile or locate the invoice on the **Billing Table**.
2. Open the invoice details slideout and select **Record Payment**.
3. Enter the amount received.
4. Select the payment method (such as `bank`, `cheque`, `cash`, or `upi`) and enter the bank reference code.
5. Select **Save Payment**.

## Check It Worked

The invoice balance drops to zero, its status pill flips to **Paid**, and the customer's outstanding debt ledger decreases by the received payment amount.

## Next

- [Customers and Credit Balances](/docs/shop/customers-credit-balances): Set credit limits and review store credit balances.
- [How Invoices Post to the Ledger](/docs/accounts/how-invoices-post-ledger): Understand automatic double-entry accounting records.

## Content / CMS HTML Export

```html
<p>Follow this workflow to release goods to regular clients on trade credit terms, track their outstanding ledger balance, and collect payments later.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>A registered customer with an approved credit limit</li>
  <li>Catalog items in stock</li>
</ul>

<h2>Step 1: Create the Invoice on Credit Terms</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the Shop workspace</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the Shop workspace, select <strong>New Bill</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the Customer dropdown</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Customer</strong> dropdown, choose the client account.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review their credit status banner</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review their credit status banner at the top of the modal, verifying that their current due plus this new bill will not exceed their approved <strong>Credit Limit</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Add products to the cart</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add products to the cart as usual.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the payment section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the payment section, select <strong>Save as Unpaid (On Credit)</strong> rather than tendering cash or card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select Finalize Bill</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Finalize Bill</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit decrements physical stock immediately, creates the invoice with an <strong>Unpaid</strong> status, and posts a debit to your Accounts Receivable ledger.</p>

<h2>Step 2: Track Customer Debt</h2>

<p>Monitor the customer's balance as days elapse.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Customers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Customers</strong> (<code>/dashboard/shop/customers</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Search for the customer name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Search for the customer name. The table displays their <strong>Outstanding Due</strong> in red text alongside their aging bracket.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select their profile to view all</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select their profile to view all open unpaid invoices and past payment dates.</p>
    </div>
  </div>
</div>

<h2>Step 3: Record Customer Settlement</h2>

<p>When the customer visits or wires payment to settle their account:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the customer's profile or locate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the customer's profile or locate the invoice on the <strong>Billing Table</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Open the invoice details slideout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the invoice details slideout and select <strong>Record Payment</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the amount received</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the amount received.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the payment method and enter</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the payment method (such as <code>bank</code>, <code>cheque</code>, <code>cash</code>, or <code>upi</code>) and enter the bank reference code.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select Save Payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Payment</strong>.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The invoice balance drops to zero, its status pill flips to <strong>Paid</strong>, and the customer's outstanding debt ledger decreases by the received payment amount.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does selling on credit deduct items from inventory immediately?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Stock leaves your warehouse as soon as the invoice is generated, while the financial value records under your Accounts Receivable.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a customer make partial payments toward multiple open invoices?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can record payments against specific invoices or credit their general account ledger to settle older invoices first.</p>
    </div>
  </div>
</div>
```

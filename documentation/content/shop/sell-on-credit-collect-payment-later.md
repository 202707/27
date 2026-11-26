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

```html
<p class="lead">Workflow for recording sales on credit for trusted buyers, updating customer khata ledgers, and recording balance payments at a later date.</p>
<h2>Step-by-Step Procedure</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Attach Customer Account</strong>
      <p>Search and select the customer profile to verify their credit limit.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Settle as Credit Due</strong>
      <p>Select <em>Credit / Due</em> as the payment method; invoice settles with zero upfront cash.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Collect Later Settlement</strong>
      <p>When the customer pays, open their profile ledger and record a payment against the outstanding bill.</p>
    </div>
  </div>
</div>
```

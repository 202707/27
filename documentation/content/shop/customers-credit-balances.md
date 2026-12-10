---
title: "Customer Credit"
subtitle: "Track customer credit limits and ledgers"
seo_title: "Shop: Managing Customer Accounts and Credit Ledgers"
slug: customers-credit-balances
description: "Manage customer profiles, configure credit limits, track outstanding balances, and view store credit transaction ledgers in the BusinessKit Shop workspace."
app: shop
collection: Customers & Vendors
type: how-to
order: 14
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/customers.rs
  - src/components/shop/CustomerDetailSlideOver.tsx
  - src/routes/dashboard/shop/customers/
related:
  - shop/what-is-shop
  - shop/loyalty-points-wallets
  - shop/sell-on-credit-collect-payment-later
  - shop/price-lists-customer-pricing
faq:
  - q: "What happens if an invoice exceeds a customer's credit limit?"
    a: "BusinessKit alerts the cashier that the customer's credit limit is exceeded and prompts for manager approval or upfront partial payment."
  - q: "Can store credit be used as a payment mode during checkout?"
    a: "Yes. Customers with positive store credit balances can redeem their credit balance directly to pay for invoices at checkout."
---

Maintain a complete customer directory, establish credit limits, track receivables, and manage store credit balances for your clients.

## Requirements

- An active profile with the **Shop** app installed
- Access to the Customers management directory

## Add a Customer

Register customers to keep contact details, tax numbers, and billing history attached to transactions.

1. Navigate to **Shop** > **Customers** (`/dashboard/shop/customers`).
2. Select **Add Customer**.
3. In the slideout panel, provide the primary contact information:
   - **Full Name** or **Company Name**
   - **Phone Number** and **Email Address**
   - **Billing Address** and **Shipping Address**
4. For B2B commercial accounts, enter their **GSTIN** or tax identification number.
5. In the **Credit Limit** field, define the maximum allowable unpaid balance (for example, `₹50,000` or `$2,000`). Leave at zero for strictly cash-and-carry clients.
6. Select **Save Customer**.

## Review Credit and Outstanding Balances

Track receivables and payment histories directly from each customer's profile.

1. Open **Shop** > **Customers**.
2. Select any customer row to open their **Customer Details** slideout.
3. Review the financial metrics card:
   - **Outstanding Due**: Total unpaid balance across past invoices
   - **Credit Limit Remaining**: Difference between approved limit and current debt
   - **Store Credit**: Available prepayments or refund balances
4. Inspect the **Ledger Entries** tab to see chronologically timestamped invoices, settlements, and credit adjustments.

## Adjust Store Credit

You can manually credit or debit a customer's store credit wallet for deposits, advance payments, or courtesy concessions.

1. On the customer details slideout, select **Adjust Credit**.
2. Choose **Credit (Add)** or **Debit (Deduct)**.
3. Enter the adjustment amount and note the reason (such as *Advance deposit for bulk order*).
4. Select **Save Adjustment**.
5. The store credit ledger appends an audit row and recalculates the balance.

## Check It Worked

Select the customer during checkout in **New Bill**. The billing modal shows their available store credit and remaining credit limit.

## Next

- [Loyalty Points and Wallets](/docs/shop/loyalty-points-wallets): Reward customer repeat purchases.
- [Sell on Credit and Collect Payment Later](/docs/shop/sell-on-credit-collect-payment-later): Issue invoices on credit terms.

## Content / CMS HTML Export

```html
<p>Maintain a complete customer directory, establish credit limits, track receivables, and manage store credit balances for your clients.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Access to the Customers management directory</li>
</ul>

<h2>Add a Customer</h2>

<p>Register customers to keep contact details, tax numbers, and billing history attached to transactions.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Customers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Customers</strong> (<code>/dashboard/shop/customers</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Customer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Customer</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the slideout panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the slideout panel, provide the primary contact information:</p>
      <ul>
        <li><strong>Full Name</strong> or <strong>Company Name</strong></li>
        <li><strong>Phone Number</strong> and <strong>Email Address</strong></li>
        <li><strong>Billing Address</strong> and <strong>Shipping Address</strong></li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. For B2B commercial accounts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>For B2B commercial accounts, enter their <strong>GSTIN</strong> or tax identification number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Credit Limit field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Credit Limit</strong> field, define the maximum allowable unpaid balance (for example, <code>₹50,000</code> or <code>$2,000</code>). Leave at zero for strictly cash-and-carry clients.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select Save Customer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Customer</strong>.</p>
    </div>
  </div>
</div>

<h2>Review Credit and Outstanding Balances</h2>

<p>Track receivables and payment histories directly from each customer's profile.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Customers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Customers</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select any customer row to open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select any customer row to open their <strong>Customer Details</strong> slideout.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review the financial metrics card</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the financial metrics card:</p>
      <ul>
        <li><strong>Outstanding Due</strong>: Total unpaid balance across past invoices</li>
        <li><strong>Credit Limit Remaining</strong>: Difference between approved limit and current debt</li>
        <li><strong>Store Credit</strong>: Available prepayments or refund balances</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Inspect the Ledger Entries tab</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Inspect the <strong>Ledger Entries</strong> tab to see chronologically timestamped invoices, settlements, and credit adjustments.</p>
    </div>
  </div>
</div>

<h2>Adjust Store Credit</h2>

<p>You can manually credit or debit a customer's store credit wallet for deposits, advance payments, or courtesy concessions.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the customer details slideout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the customer details slideout, select <strong>Adjust Credit</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Choose Credit or Debit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose <strong>Credit (Add)</strong> or <strong>Debit (Deduct)</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the adjustment amount and note</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the adjustment amount and note the reason (such as <em>Advance deposit for bulk order</em>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Save Adjustment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Adjustment</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The store credit ledger appends</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The store credit ledger appends an audit row and recalculates the balance.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>Select the customer during checkout in <strong>New Bill</strong>. The billing modal shows their available store credit and remaining credit limit.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if an invoice exceeds a customer's credit limit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit alerts the cashier that the customer's credit limit is exceeded and prompts for manager approval or upfront partial payment.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can store credit be used as a payment mode during checkout?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Customers with positive store credit balances can redeem their credit balance directly to pay for invoices at checkout.</p>
    </div>
  </div>
</div>
```

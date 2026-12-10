---
title: "Loyalty Points"
subtitle: "Reward customers and redeem reward points"
seo_title: "Shop: Customer Loyalty Rewards and Store Wallets"
slug: loyalty-points-wallets
description: "Configure customer loyalty reward points, track points ledgers on completed invoices, and redeem reward balances at checkout in the BusinessKit Shop workspace."
app: shop
collection: Customers & Vendors
type: how-to
order: 15
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/customers.rs
  - src/components/shop/CustomerDetailSlideOver.tsx
related:
  - shop/customers-credit-balances
  - shop/discount-codes
  - shop/invoices-sales-orders
  - shop/payments-on-bill
faq:
  - q: "How are loyalty points earned?"
    a: "Points accrue automatically when an invoice finalizes, calculated as a ratio of the taxable sales total."
  - q: "Can points be redeemed directly at the cash register?"
    a: "Yes. When billing a registered customer, cashiers can enter available loyalty points to apply an immediate discount to the bill."
---

Reward recurring shoppers by accumulating loyalty points on purchases and allowing customers to redeem points for discounts during checkout.

## Requirements

- An active profile with the **Shop** app installed
- A registered customer profile attached to the transaction

## How Loyalty Points Accrue

BusinessKit maintains a dedicated points ledger for every customer.

1. When an invoice is created for an identified customer, the system logs the transaction against their customer account.
2. Based on your store ratio (for example, 1 point per ₹100 or $1 spent), points credit to the customer's wallet upon invoice settlement.
3. Every points event records in `shop_loyalty_ledger` with the document reference, timestamp, points earned, and new total balance.

## Check Customer Loyalty Balances

Cashiers and store managers can review accumulated points directly from the customer details panel.

1. Navigate to **Shop** > **Customers** (`/dashboard/shop/customers`).
2. Search for the customer and open their details slideout.
3. Locate the **Loyalty Wallet** card to review:
   - **Current Balance**: Available unredeemed points
   - **Lifetime Earned**: Cumulative points accrued across all purchases
   - **Lifetime Redeemed**: Points used for past discounts
4. Select the **Loyalty Ledger** tab to inspect itemized point histories.

## Redeem Points at Checkout

Cashiers can convert accumulated reward points into an immediate checkout discount.

1. Open **Shop** > **Billing** and select **New Bill**.
2. Select the customer. If they have accumulated points, the interface shows their available balance.
3. Select **Redeem Loyalty Points**.
4. Enter the number of points the customer wants to use.
5. The invoice calculates the monetary discount and deducts it from the subtotal.
6. Complete the checkout. The redeemed points debit from the customer's wallet immediately.

## Adjust Points Manually

Managers can grant courtesy points or correct discrepancies manually.

1. On the customer details slideout, select **Adjust Points**.
2. Select **Add Points** or **Deduct Points**.
3. Enter the points amount and provide an explanation (such as *Birthday promotional reward*).
4. Select **Save Points Adjustment**.

## Check It Worked

The customer's updated points balance reflects on their customer card and appears in the receipt footer of their next printed invoice.

## Next

- [Customer Tags and Campaign Audiences](/docs/shop/customer-tags-campaign-audiences): Segment customers for marketing campaigns.
- [Discount Codes](/docs/shop/discount-codes): Complement points with coupon campaigns.

## Content / CMS HTML Export

```html
<p>Reward recurring shoppers by accumulating loyalty points on purchases and allowing customers to redeem points for discounts during checkout.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>A registered customer profile attached to the transaction</li>
</ul>

<h2>How Loyalty Points Accrue</h2>

<p>BusinessKit maintains a dedicated points ledger for every customer.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. When an invoice is created</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When an invoice is created for an identified customer, the system logs the transaction against their customer account.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Based on your store ratio</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Based on your store ratio (for example, 1 point per ₹100 or $1 spent), points credit to the customer's wallet upon invoice settlement.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Every points event records in shop_loyalty_ledger</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Every points event records in <code>shop_loyalty_ledger</code> with the document reference, timestamp, points earned, and new total balance.</p>
    </div>
  </div>
</div>

<h2>Check Customer Loyalty Balances</h2>

<p>Cashiers and store managers can review accumulated points directly from the customer details panel.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Customers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Customers</strong> (<code>/dashboard/shop/customers</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Search for the customer and open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Search for the customer and open their details slideout.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Locate the Loyalty Wallet card</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the <strong>Loyalty Wallet</strong> card to review:</p>
      <ul>
        <li><strong>Current Balance</strong>: Available unredeemed points</li>
        <li><strong>Lifetime Earned</strong>: Cumulative points accrued across all purchases</li>
        <li><strong>Lifetime Redeemed</strong>: Points used for past discounts</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the Loyalty Ledger tab</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Loyalty Ledger</strong> tab to inspect itemized point histories.</p>
    </div>
  </div>
</div>

<h2>Redeem Points at Checkout</h2>

<p>Cashiers can convert accumulated reward points into an immediate checkout discount.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Billing and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Billing</strong> and select <strong>New Bill</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the customer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the customer. If they have accumulated points, the interface shows their available balance.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select Redeem Loyalty Points</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Redeem Loyalty Points</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the number of points</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the number of points the customer wants to use.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The invoice calculates the monetary discount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The invoice calculates the monetary discount and deducts it from the subtotal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Complete the checkout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Complete the checkout. The redeemed points debit from the customer's wallet immediately.</p>
    </div>
  </div>
</div>

<h2>Adjust Points Manually</h2>

<p>Managers can grant courtesy points or correct discrepancies manually.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the customer details slideout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the customer details slideout, select <strong>Adjust Points</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Points or Deduct Points</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Points</strong> or <strong>Deduct Points</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the points amount and provide</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the points amount and provide an explanation (such as <em>Birthday promotional reward</em>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Save Points Adjustment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Points Adjustment</strong>.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The customer's updated points balance reflects on their customer card and appears in the receipt footer of their next printed invoice.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are loyalty points earned?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Points accrue automatically when an invoice finalizes, calculated as a ratio of the taxable sales total.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can points be redeemed directly at the cash register?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When billing a registered customer, cashiers can enter available loyalty points to apply an immediate discount to the bill.</p>
    </div>
  </div>
</div>
```

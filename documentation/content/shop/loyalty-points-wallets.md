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

```html
<p class="lead">Reward repeat shoppers by awarding loyalty points on purchases and allowing balance redemption during counter checkout.</p>
<h2>Program Parameters</h2>
<table>
  <thead>
    <tr>
      <th>Setting</th>
      <th>Explanation</th>
      <th>Example Rule</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Earn Rate</strong></td>
      <td>Points accrued per currency unit spent</td>
      <td>1 point per $10 spent</td>
    </tr>
    <tr>
      <td><strong>Redemption Value</strong></td>
      <td>Cash equivalent per point redeemed</td>
      <td>100 points = $5.00 discount</td>
    </tr>
  </tbody>
</table>
```

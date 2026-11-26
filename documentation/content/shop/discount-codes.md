---
title: "Discount Codes"
subtitle: "Create promotional coupons and sale discounts"
seo_title: "Shop: Creating and Redeeming Promotional Discount Codes"
slug: discount-codes
description: "Create percentage or flat discount coupon codes with minimum order limits, usage caps, and expiration dates in BusinessKit Shop to run promotional sales."
app: shop
collection: Pricing & Discounts
type: how-to
order: 8
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/discounts.rs
  - src/routes/dashboard/shop/settings/discounts/
related:
  - shop/price-lists-customer-pricing
  - shop/invoices-sales-orders
  - shop/launch-discount-code-sale
  - shop/loyalty-points-wallets
faq:
  - q: "Can I set a maximum cap on percentage discounts?"
    a: "Yes. When creating a percentage discount, you can specify a maximum discount ceiling so large orders do not exceed a designated discount amount."
  - q: "Can discount codes expire automatically?"
    a: "Yes. Enter valid-from and valid-until dates. BusinessKit rejects expired codes automatically when entered during checkout."
---

Create promotional discount codes and coupons to reward customers, run seasonal campaigns, or clear slow-moving inventory.

## Requirements

- An active profile with the **Shop** app installed
- Manager permissions to configure store promotions

## Create a Discount Code

Coupon codes can provide percentage discounts, fixed currency reductions, or buy-one-get-one promotions.

1. Navigate to **Shop** > **Settings** > **Discount Codes & Coupons** (`/dashboard/shop/settings/discounts`).
2. Select **Add Discount Code**.
3. In the **Code** field, enter the coupon identifier customers or cashiers enter (such as `WELCOME10` or `FESTIVE500`). Codes are converted to uppercase automatically.
4. Select the **Discount Type**:
   - `percent`: Reduces subtotal by a percentage (for example, 10% off)
   - `flat`: Deducts a fixed currency amount (for example, ₹200 off)
   - `bogo`: Buy-one-get-one promotional rule
5. In the **Value** field, enter the percentage or flat currency reduction.
6. In the **Minimum Order Value** field, specify any minimum purchase threshold required before the code unlocks.
7. For percentage discounts, optionally set a **Maximum Discount Cap** to prevent excessive deductions on high-value orders.
8. Specify **Usage Limits**:
   - **Total Usage Limit**: Maximum number of times the code can be redeemed overall
   - **Per Customer Limit**: Maximum redemptions per individual customer account
9. Set **Start Date** and **Expiration Date** if the promotion runs for a limited window.
10. Select **Save Discount**.

## Apply a Code at Checkout

Cashiers apply coupon codes during point of sale billing.

1. Open the POS checkout screen and add items to the cart.
2. Select **Add Coupon / Discount**.
3. Enter the coupon code.
4. BusinessKit validates the code against minimum spend requirements, customer limits, and expiration windows.
5. If valid, the cart recalculates subtotal and taxes with the discount applied.

## Check It Worked

On the **Discount Codes** table, monitor the **Usage Count** column to track how many times customers have redeemed each active promotion.

## Next

- [Invoices and Sales Orders](/docs/shop/invoices-sales-orders): Apply discounts to active sales bills.
- [Launch a Discount Code for a Sale](/docs/shop/launch-discount-code-sale): Follow a complete promotional campaign workflow.

```html
<p class="lead">Launch promotional discount codes with validity windows, minimum purchase thresholds, and usage limits across POS registers and online storefronts.</p>
<h2>Discount Configuration Parameters</h2>
<table>
  <thead>
    <tr>
      <th>Parameter</th>
      <th>Description</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Code</strong></td>
      <td>Alphanumeric trigger entered at checkout</td>
      <td><code>FESTIVE20</code></td>
    </tr>
    <tr>
      <td><strong>Discount Type</strong></td>
      <td>Percentage or flat currency deduction</td>
      <td>20% or $10 off</td>
    </tr>
    <tr>
      <td><strong>Min Order Value</strong></td>
      <td>Minimum qualifying subtotal required to activate</td>
      <td>$50.00</td>
    </tr>
  </tbody>
</table>
```

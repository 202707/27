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

## Content / CMS HTML Export

```html
<p>Create promotional discount codes and coupons to reward customers, run seasonal campaigns, or clear slow-moving inventory.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Manager permissions to configure store promotions</li>
</ul>

<h2>Create a Discount Code</h2>

<p>Coupon codes can provide percentage discounts, fixed currency reductions, or buy-one-get-one promotions.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Settings &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Settings</strong> &gt; <strong>Discount Codes &amp; Coupons</strong> (<code>/dashboard/shop/settings/discounts</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Discount Code</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Discount Code</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the Code field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Code</strong> field, enter the coupon identifier customers or cashiers enter (such as <code>WELCOME10</code> or <code>FESTIVE500</code>). Codes are converted to uppercase automatically.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the Discount Type</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Discount Type</strong>:</p>
      <ul>
        <li><code>percent</code>: Reduces subtotal by a percentage (for example, 10% off)</li>
        <li><code>flat</code>: Deducts a fixed currency amount (for example, ₹200 off)</li>
        <li><code>bogo</code>: Buy-one-get-one promotional rule</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Value field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Value</strong> field, enter the percentage or flat currency reduction.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. In the Minimum Order Value field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Minimum Order Value</strong> field, specify any minimum purchase threshold required before the code unlocks.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. For percentage discounts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>For percentage discounts, optionally set a <strong>Maximum Discount Cap</strong> to prevent excessive deductions on high-value orders.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Specify Usage Limits</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Specify <strong>Usage Limits</strong>:</p>
      <ul>
        <li><strong>Total Usage Limit</strong>: Maximum number of times the code can be redeemed overall</li>
        <li><strong>Per Customer Limit</strong>: Maximum redemptions per individual customer account</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Set Start Date and Expiration Date</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set <strong>Start Date</strong> and <strong>Expiration Date</strong> if the promotion runs for a limited window.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">10. Select Save Discount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Discount</strong>.</p>
    </div>
  </div>
</div>

<h2>Apply a Code at Checkout</h2>

<p>Cashiers apply coupon codes during point of sale billing.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the POS checkout screen</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the POS checkout screen and add items to the cart.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Coupon / Discount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Coupon / Discount</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the coupon code</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the coupon code.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit validates the code against minimum</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit validates the code against minimum spend requirements, customer limits, and expiration windows.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. If valid</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If valid, the cart recalculates subtotal and taxes with the discount applied.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>On the <strong>Discount Codes</strong> table, monitor the <strong>Usage Count</strong> column to track how many times customers have redeemed each active promotion.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I set a maximum cap on percentage discounts?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When creating a percentage discount, you can specify a maximum discount ceiling so large orders do not exceed a designated discount amount.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can discount codes expire automatically?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Enter valid-from and valid-until dates. BusinessKit rejects expired codes automatically when entered during checkout.</p>
    </div>
  </div>
</div>
```

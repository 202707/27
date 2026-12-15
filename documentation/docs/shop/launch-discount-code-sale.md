---
title: "Sale Discounts"
subtitle: "Run a limited-time coupon promotion"
seo_title: "Shop: Launching Promotional Discount Codes for Sales"
slug: launch-discount-code-sale
description: "Follow this complete recipe in BusinessKit Shop to create coupon codes, configure order thresholds and date windows, and redeem them smoothly during checkout."
app: shop
collection: Recipes
type: how-to
order: 24
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/discounts.rs
  - src/routes/dashboard/shop/settings/discounts/
related:
  - shop/discount-codes
  - shop/invoices-sales-orders
  - shop/bill-walk-in-customer-print-invoice
  - social/compose-social-post
faq:
  - q: "Can I limit a sale coupon to the first 50 customers?"
    a: "Yes. Set the Total Usage Limit to 50 when creating the code. Once 50 orders redeem the code, it expires automatically."
  - q: "Can a customer combine two discount codes on one bill?"
    a: "No. BusinessKit allows one coupon code per transaction to prevent compounding unintentional margin losses."
---

Set up and launch a seasonal coupon promotion with order minimums, discount caps, and automated expiration dates.

## Requirements

- An active profile with the **Shop** app installed
- Items in stock ready for the promotional campaign

## Step 1: Create the Promotional Coupon

1. Navigate to **Shop** > **Settings** > **Discount Codes & Coupons** (`/dashboard/shop/settings/discounts`).
2. Select **Add Discount Code**.
3. In the **Code** field, enter a punchy coupon code (for example, `SUMMERSALE` or `FESTIVE20`).
4. Set the **Discount Type** to `percent`.
5. In the **Value** field, enter the discount percentage (such as `20` for 20% off).
6. In the **Minimum Order Value** field, enter a qualification spend (for example, `₹1,000` or `$50`) to protect profit margins.
7. In the **Maximum Discount Cap** field, enter a ceiling (such as `₹500` or `$30`) so high-value items do not generate unsustainable losses.
8. Set the **Start Date** to today and the **Expiration Date** to the final day of your campaign.
9. Select **Save Discount**.

## Step 2: Announce the Promotion

Share your code across marketing channels:

- Post the coupon code to your social channels using **Social** (`/dashboard/social`).
- Add a promotional banner to your storefront in **Website** (`/dashboard/pages`).

## Step 3: Redeem the Coupon at Checkout

When customers present the coupon at your retail counter:

1. Open **Shop** > **Billing** and select **New Bill**.
2. Scan or enter the customer's items.
3. Verify that the subtotal satisfies your minimum spend threshold.
4. Select **Add Coupon / Discount**.
5. Enter the coupon code and select **Apply**.
6. The bill shows the deducted discount amount and recalculates the grand total.
7. Complete payment and print the receipt.

## Step 4: Track Campaign Redemptions

Review how the campaign performs in real time.

1. Return to **Shop** > **Settings** > **Discount Codes & Coupons**.
2. Check the **Usage Count** column next to your promotion.
3. Review total redemptions and aggregate sales generated during the promotional window.

## Check It Worked

The printed receipt shows a dedicated discount line item reflecting the applied code, and your discount dashboard tallies each successful redemption.

## Next

- [Discount Codes](/docs/shop/discount-codes): Explore flat-rate and buy-one-get-one coupon options.
- [Billing and Sales Analytics](/docs/shop/billing-sales-analytics): Measure the net profit impact of your promotional sale.

## Content / CMS HTML Export

```html
<p>Set up and launch a seasonal coupon promotion with order minimums, discount caps, and automated expiration dates.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Items in stock ready for the promotional campaign</li>
</ul>

<h2>Step 1: Create the Promotional Coupon</h2>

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
      <p>In the <strong>Code</strong> field, enter a punchy coupon code (for example, <code>SUMMERSALE</code> or <code>FESTIVE20</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Set the Discount Type to percent</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Discount Type</strong> to <code>percent</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Value field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Value</strong> field, enter the discount percentage (such as <code>20</code> for 20% off).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. In the Minimum Order Value field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Minimum Order Value</strong> field, enter a qualification spend (for example, <code>₹1,000</code> or <code>$50</code>) to protect profit margins.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. In the Maximum Discount Cap field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Maximum Discount Cap</strong> field, enter a ceiling (such as <code>₹500</code> or <code>$30</code>) so high-value items do not generate unsustainable losses.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Set the Start Date to today</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Start Date</strong> to today and the <strong>Expiration Date</strong> to the final day of your campaign.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Select Save Discount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Discount</strong>.</p>
    </div>
  </div>
</div>

<h2>Step 2: Announce the Promotion</h2>

<p>Share your code across marketing channels:</p>

<ul>
  <li>Post the coupon code to your social channels using <strong>Social</strong> (<code>/dashboard/social</code>).</li>
  <li>Add a promotional banner to your storefront in <strong>Website</strong> (<code>/dashboard/pages</code>).</li>
</ul>

<h2>Step 3: Redeem the Coupon at Checkout</h2>

<p>When customers present the coupon at your retail counter:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Billing and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Billing</strong> and select <strong>New Bill</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Scan or enter the customer's items</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Scan or enter the customer's items.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Verify that the subtotal satisfies your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify that the subtotal satisfies your minimum spend threshold.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Add Coupon / Discount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Coupon / Discount</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter the coupon code and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the coupon code and select <strong>Apply</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. The bill shows the deducted discount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The bill shows the deducted discount amount and recalculates the grand total.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Complete payment and print the receipt</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Complete payment and print the receipt.</p>
    </div>
  </div>
</div>

<h2>Step 4: Track Campaign Redemptions</h2>

<p>Review how the campaign performs in real time.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Return to Shop &gt; Settings &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Return to <strong>Shop</strong> &gt; <strong>Settings</strong> &gt; <strong>Discount Codes &amp; Coupons</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Check the Usage Count column next</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Check the <strong>Usage Count</strong> column next to your promotion.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review total redemptions and aggregate sales</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review total redemptions and aggregate sales generated during the promotional window.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The printed receipt shows a dedicated discount line item reflecting the applied code, and your discount dashboard tallies each successful redemption.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I limit a sale coupon to the first 50 customers?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Set the Total Usage Limit to 50 when creating the code. Once 50 orders redeem the code, it expires automatically.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a customer combine two discount codes on one bill?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. BusinessKit allows one coupon code per transaction to prevent compounding unintentional margin losses.</p>
    </div>
  </div>
</div>
```

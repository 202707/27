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

```html
<p class="lead">Create and launch time-limited discount coupons for festive sales, weekend promotions, or clearance events.</p>
<h2>Setup Checklist</h2>
<ul>
  <li>Define coupon code name (e.g. <code>DIWALI10</code> or <code>WEEKEND20</code>).</li>
  <li>Set start date and expiration timestamp.</li>
  <li>Configure minimum order requirement and maximum discount cap.</li>
</ul>
```

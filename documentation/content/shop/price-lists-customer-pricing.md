---
title: "Customer Pricing"
subtitle: "Set up wholesale and custom pricing tiers"
seo_title: "Shop: Custom Price Lists and Wholesale Tiers"
slug: price-lists-customer-pricing
description: "Create wholesale price lists, item-level price overrides, and custom tier discounts in BusinessKit Shop to automate specialized customer pricing at checkout."
app: shop
collection: Pricing & Discounts
type: how-to
order: 7
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/price_lists.rs
  - src/routes/dashboard/shop/settings/
related:
  - shop/what-is-shop
  - shop/discount-codes
  - shop/customers-credit-balances
  - shop/give-wholesale-customer-own-prices
faq:
  - q: "What happens if an item is not explicitly listed in a customer's price list?"
    a: "If the price list has a general discount percentage, that discount applies to the base price. Otherwise, the item sells at its standard retail rate."
  - q: "Can different customers be assigned different price lists?"
    a: "Yes. You assign price lists per customer in their contact profile, allowing retail, trade, and VIP clients to receive distinct rates."
---

Create custom price lists to offer wholesale rates, trade pricing, or VIP discounts that apply automatically whenever an assigned customer is billed.

## Requirements

- An active profile with the **Shop** app installed
- Items registered in your product catalog

## Create a Price List

Price lists combine an optional global percentage discount with item-specific fixed price overrides.

1. Navigate to **Shop** > **Settings** > **Price Lists** (`/dashboard/shop/settings/price-lists`).
2. Select **Add Price List**.
3. In the form, enter a descriptive title in the **Price List Name** field (for example, *Wholesale Tier A* or *Distributor Rates*).
4. In the **Default Discount %** field, enter a general percentage discount applied across all catalog items (for example, `15` for 15% off).
5. Under **Item Overrides**, search for specific products that require fixed negotiated prices rather than the standard percentage discount.
6. Enter the custom rate next to each selected item.
7. Select **Save Price List**.

## Assign a Price List to a Customer

Once configured, link the price tier to specific customer accounts.

1. Navigate to **Shop** > **Customers** (`/dashboard/shop/customers`).
2. Select the customer from the directory to open their details slideout.
3. Locate the **Price Tier** or **Price List** selector.
4. Choose the created price list from the dropdown.
5. Select **Save Customer**.

## Automated Price Resolution at Checkout

During point of sale billing or sales order creation:

1. Select the customer in the checkout screen.
2. Add products to the invoice.
3. BusinessKit evaluates prices automatically:
   - If an item has an explicit fixed override in the price list, that custom rate applies.
   - If no item override exists but the price list includes a general percentage discount, that percentage deducts from the standard retail rate.
   - If neither condition matches, the default catalog rate applies.

## Check It Worked

Add an item to a bill for a walk-in customer and note the standard rate. Then select the customer assigned to your wholesale tier. The line item rate updates automatically to the discounted price.

## Next

- [Discount Codes](/docs/shop/discount-codes): Create promotional coupons and temporary sale discounts.
- [Give a Wholesale Customer Their Own Prices](/docs/shop/give-wholesale-customer-own-prices): Walk through a step-by-step wholesale workflow.

```html
<p class="lead">Create tiered pricing rules, wholesale contract schedules, and customer-specific price lists that apply automatically during checkout.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Automated Rate Selection</div>
  <p>When selecting a customer with an assigned price list, item rates instantly switch from default MRP to the negotiated wholesale rate.</p>
</div>
<h2>Pricing Strategies</h2>
<div class="accordion-group">
  <details class="accordion-item" open>
    <summary class="accordion-summary"><strong>Percentage Markdown</strong></summary>
    <div class="accordion-content">
      <p>Deduct a fixed percentage (e.g. 15% off MRP) across entire categories or brands.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>Fixed Contract Rates</strong></summary>
    <div class="accordion-content">
      <p>Override rates with explicit per-item contract prices regardless of regular retail adjustments.</p>
    </div>
  </details>
</div>
```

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

## Content / CMS HTML Export

```html
<p>Create custom price lists to offer wholesale rates, trade pricing, or VIP discounts that apply automatically whenever an assigned customer is billed.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Items registered in your product catalog</li>
</ul>

<h2>Create a Price List</h2>

<p>Price lists combine an optional global percentage discount with item-specific fixed price overrides.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Settings &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Settings</strong> &gt; <strong>Price Lists</strong> (<code>/dashboard/shop/settings/price-lists</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Price List</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Price List</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the form</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the form, enter a descriptive title in the <strong>Price List Name</strong> field (for example, <em>Wholesale Tier A</em> or <em>Distributor Rates</em>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. In the Default Discount % field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Default Discount %</strong> field, enter a general percentage discount applied across all catalog items (for example, <code>15</code> for 15% off).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Under Item Overrides</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under <strong>Item Overrides</strong>, search for specific products that require fixed negotiated prices rather than the standard percentage discount.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the custom rate next</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the custom rate next to each selected item.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Select Save Price List</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Price List</strong>.</p>
    </div>
  </div>
</div>

<h2>Assign a Price List to a Customer</h2>

<p>Once configured, link the price tier to specific customer accounts.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Customers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Customers</strong> (<code>/dashboard/shop/customers</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the customer from the directory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the customer from the directory to open their details slideout.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Locate the Price Tier or Price</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the <strong>Price Tier</strong> or <strong>Price List</strong> selector.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Choose the created price list</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the created price list from the dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select Save Customer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Customer</strong>.</p>
    </div>
  </div>
</div>

<h2>Automated Price Resolution at Checkout</h2>

<p>During point of sale billing or sales order creation:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Select the customer in the checkout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the customer in the checkout screen.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Add products to the invoice</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add products to the invoice.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. BusinessKit evaluates prices automatically</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit evaluates prices automatically:</p>
      <ul>
        <li>If an item has an explicit fixed override in the price list, that custom rate applies.</li>
        <li>If no item override exists but the price list includes a general percentage discount, that percentage deducts from the standard retail rate.</li>
        <li>If neither condition matches, the default catalog rate applies.</li>
      </ul>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>Add an item to a bill for a walk-in customer and note the standard rate. Then select the customer assigned to your wholesale tier. The line item rate updates automatically to the discounted price.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if an item is not explicitly listed in a customer's price list?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>If the price list has a general discount percentage, that discount applies to the base price. Otherwise, the item sells at its standard retail rate.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can different customers be assigned different price lists?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You assign price lists per customer in their contact profile, allowing retail, trade, and VIP clients to receive distinct rates.</p>
    </div>
  </div>
</div>
```

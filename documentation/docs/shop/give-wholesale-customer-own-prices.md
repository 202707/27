---
title: "Wholesale Pricing"
subtitle: "Assign custom wholesale pricing tiers to clients"
seo_title: "Shop: Assigning Wholesale Price Lists to Customers"
slug: give-wholesale-customer-own-prices
description: "Configure custom contract rates and wholesale discount tiers for specific business buyers and auto-apply them at checkout in the BusinessKit Shop workspace."
app: shop
collection: Recipes
type: how-to
order: 23
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/price_lists.rs
  - src-tauri/src/commands/shop/customers.rs
  - src-tauri/src/commands/shop/billing.rs
related:
  - shop/price-lists-customer-pricing
  - shop/customers-credit-balances
  - shop/invoices-sales-orders
  - products-inventory/products-services-bundles
faq:
  - q: "Can a wholesale customer receive retail pricing on items not included in their contract?"
    a: "Yes. Items without explicit price overrides or category discounts automatically sell at the standard catalog retail price."
  - q: "Does the invoice state that a wholesale discount was applied?"
    a: "Yes. Invoices display the item list rate, negotiated discount, and effective unit price."
---

Set up contracted rates and discount tiers for wholesale clients so counter cashiers and sales representatives never have to look up or manually override prices.

## Requirements

- An active profile with the **Shop** app installed
- Products registered in your inventory catalog
- A customer profile created for the wholesale buyer

## Step 1: Create the Wholesale Price Tier

1. Navigate to **Shop** > **Settings** > **Price Lists** (`/dashboard/shop/settings/price-lists`).
2. Select **Add Price List**.
3. In the **Name** field, enter a clear tier title, such as *Contractor Wholesale Tier*.
4. In the **Default Discount %** field, specify a standard percentage off for general products (for example, `15%`).
5. Under **Item Overrides**, add high-volume commodities that have negotiated fixed unit prices (for example, setting a bulk cable spool to `₹3,200` instead of the retail `₹4,000`).
6. Select **Save Price List**.

## Step 2: Assign the Tier to the Customer

1. Navigate to **Shop** > **Customers** (`/dashboard/shop/customers`).
2. Search for the wholesale customer and select their row to open the details panel.
3. Locate the **Price List** selector.
4. Choose your newly created wholesale tier from the dropdown.
5. Select **Save Customer**.

## Step 3: Ring Up an Order at Wholesale Rates

1. Open **Shop** > **Billing** and select **New Bill**.
2. In the **Customer** field, select your wholesale buyer.
3. Add the negotiated products to the cart.
4. Notice that BusinessKit resolves the prices automatically:
   - Items with fixed overrides appear with the negotiated contract rate.
   - Other items reflect the general tier discount percentage.
   - Retail items not covered by the tier retain standard catalog pricing.
5. Proceed to collect payment or save as an unpaid invoice on credit terms.

## Check It Worked

On the billing table, review the generated invoice lines. The line rates reflect the wholesale negotiated figures without any manual cashier adjustments.

## Next

- [Price Lists and Customer Pricing](/docs/shop/price-lists-customer-pricing): Manage and update multiple customer price tiers.
- [Sell on Credit and Collect Payment Later](/docs/shop/sell-on-credit-collect-payment-later): Combine wholesale pricing with trade credit.

## Content / CMS HTML Export

```html
<p>Set up contracted rates and discount tiers for wholesale clients so counter cashiers and sales representatives never have to look up or manually override prices.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Products registered in your inventory catalog</li>
  <li>A customer profile created for the wholesale buyer</li>
</ul>

<h2>Step 1: Create the Wholesale Price Tier</h2>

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
    <div data-type="step-title" class="tech-step__title">3. In the Name field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Name</strong> field, enter a clear tier title, such as <em>Contractor Wholesale Tier</em>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. In the Default Discount % field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Default Discount %</strong> field, specify a standard percentage off for general products (for example, <code>15%</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Under Item Overrides</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under <strong>Item Overrides</strong>, add high-volume commodities that have negotiated fixed unit prices (for example, setting a bulk cable spool to <code>₹3,200</code> instead of the retail <code>₹4,000</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select Save Price List</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Price List</strong>.</p>
    </div>
  </div>
</div>

<h2>Step 2: Assign the Tier to the Customer</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Customers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Customers</strong> (<code>/dashboard/shop/customers</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Search for the wholesale customer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Search for the wholesale customer and select their row to open the details panel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Locate the Price List selector</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the <strong>Price List</strong> selector.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Choose your newly created wholesale tier</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose your newly created wholesale tier from the dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select Save Customer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Customer</strong>.</p>
    </div>
  </div>
</div>

<h2>Step 3: Ring Up an Order at Wholesale Rates</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Billing and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Billing</strong> and select <strong>New Bill</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the Customer field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Customer</strong> field, select your wholesale buyer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Add the negotiated products</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add the negotiated products to the cart.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Notice that BusinessKit resolves the prices</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Notice that BusinessKit resolves the prices automatically:</p>
      <ul>
        <li>Items with fixed overrides appear with the negotiated contract rate.</li>
        <li>Other items reflect the general tier discount percentage.</li>
        <li>Retail items not covered by the tier retain standard catalog pricing.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Proceed to collect payment or save</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Proceed to collect payment or save as an unpaid invoice on credit terms.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>On the billing table, review the generated invoice lines. The line rates reflect the wholesale negotiated figures without any manual cashier adjustments.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a wholesale customer receive retail pricing on items not included in their contract?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Items without explicit price overrides or category discounts automatically sell at the standard catalog retail price.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does the invoice state that a wholesale discount was applied?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Invoices display the item list rate, negotiated discount, and effective unit price.</p>
    </div>
  </div>
</div>
```

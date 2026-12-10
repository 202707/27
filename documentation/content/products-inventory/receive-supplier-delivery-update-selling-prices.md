---
title: "Receive Deliveries"
subtitle: "Process Vendor Deliveries and Adjust Selling Margins"
order: 9
app: "products-inventory"
category: "Recipes"
slug: "receive-supplier-delivery-update-selling-prices"
seo_title: "Inventory: Receiving Deliveries and Updating Selling Rates"
description: "Follow this practical step-by-step recipe to log incoming supplier purchase deliveries, verify batch costs, and adjust retail selling prices in BusinessKit."
keywords:
  - "receive supplier delivery recipe"
  - "update selling prices retail"
  - "purchase intake workflow"
  - "vendor delivery reconciliation"
faq:
  - q: "Does updating the purchase cost automatically update existing retail prices?"
    a: "No, BusinessKit preserves existing selling prices until you manually edit the product or price list, preventing unexpected retail rate shifts during checkout."
  - q: "Can you update both standard price and customer tier prices after delivery?"
    a: "Yes, you can edit the base item price under Products and adjust specific wholesale or VIP tier rates in the price lists module."
  - q: "How are freight surcharges reflected in the new item cost?"
    a: "BusinessKit divides total inward logistics expenses across received items, updating the landing cost field used for profit margin calculations."
status: publish
collection: "Recipes"
updated: 2026-11-21
---

When wholesale vendor costs increase or packaging designs change, receiving a delivery requires **logging inward stock counts and adjusting retail selling prices**. This recipe walks through recording commercial purchase invoices, allocating freight expenses, and updating catalog rates to maintain healthy profit margins.

Receipts write permanent purchase documents into [goods receipts (purchases)](/docs/products-inventory/goods-receipts).

## Step 1: Record the Supplier Inward Delivery

1. Open **Shop** > **Products** > **Inventory** and click **Receive Stock**.
2. Select your receiving warehouse and choose the supplier contact.
3. Enter the vendor's commercial invoice number in the **Ref Number** field.
4. Set the **Vendor Bill Date** matching the supplier receipt.
5. In the items table, search for each delivered product and enter the verified quantities.
6. Enter the line item **Unit Cost Price** stated on the supplier invoice.
7. If your supplier included free promotional units, enter them in the **Free Qty** column.
8. If the delivery involves regulated goods, assign lot numbers and expiry dates using [batches, expiry, and MRP](/docs/products-inventory/batches-expiry-mrp).
9. In the **Inward Expense** field, enter any courier or freight handling charges.
10. Click **Receive Stock** to credit warehouse balances.

```text
Step 1: Supplier Intake
  Vendor Invoice: #INV-88192
  ├── Item: Espresso Beans 1kg (50 bags @ $14.00)
  ├── Inward Freight: $35.00
  └── Calculated Landing Cost: $14.70 / bag
```

## Step 2: Recalculate Profit Margins

With the new landing cost established, determine whether your current retail price covers higher wholesale expenses:

$$\text{Margin \%} = \frac{\text{Selling Price} - \text{Landing Cost}}{\text{Selling Price}} \times 100$$

If landing costs rose from $12.00 to $14.70, maintaining a 40% margin requires raising the retail rate from $20.00 to $24.50.

## Step 3: Update Catalog Selling Prices

1. Navigate to **Shop** > **Products**.
2. Locate the item in the table and click on it to open the editor.
3. Switch to the **Pricing** section.
4. Update the **Selling Price** to your newly calculated retail rate.
5. Verify the **Cost Price** matches the latest landing figure.
6. Update the **Default MRP** ceiling if manufacturer packaging indicates a revised cap.
7. Click **Save Product** to commit the changes to your catalog.

The revised selling price applies immediately to new point-of-sale bills and online storefront listings configured in [products, services, and bundles](/docs/products-inventory/products-services-bundles).

For enterprise accounts with contract agreements, review and update tiered pricing under [price lists and customer pricing](/docs/shop/price-lists-customer-pricing).

## Content / CMS HTML Export

```html
<p>When wholesale vendor costs increase or packaging designs change, receiving a delivery requires <strong>logging inward stock counts and adjusting retail selling prices</strong>. This recipe walks through recording commercial purchase invoices, allocating freight expenses, and updating catalog rates to maintain healthy profit margins.</p>

<p>Receipts write permanent purchase documents into <a href="/docs/products-inventory/goods-receipts">goods receipts (purchases)</a>.</p>

<h2>Step 1: Record the Supplier Inward Delivery</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Products &gt; Inventory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Products</strong> &gt; <strong>Inventory</strong> and click <strong>Receive Stock</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your receiving warehouse and choose</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your receiving warehouse and choose the supplier contact.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the vendor's commercial invoice number</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the vendor's commercial invoice number in the <strong>Ref Number</strong> field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Set the Vendor Bill Date matching</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Vendor Bill Date</strong> matching the supplier receipt.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the items table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the items table, search for each delivered product and enter the verified quantities.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the line item Unit Cost</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the line item <strong>Unit Cost Price</strong> stated on the supplier invoice.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. If your supplier included free promotional</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If your supplier included free promotional units, enter them in the <strong>Free Qty</strong> column.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. If the delivery involves regulated goods</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the delivery involves regulated goods, assign lot numbers and expiry dates using <a href="/docs/products-inventory/batches-expiry-mrp">batches, expiry, and MRP</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. In the Inward Expense field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Inward Expense</strong> field, enter any courier or freight handling charges.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">10. Click Receive Stock to credit warehouse</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Receive Stock</strong> to credit warehouse balances.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Step 1: Supplier Intake
  Vendor Invoice: #INV-88192
  ├── Item: Espresso Beans 1kg (50 bags @ $14.00)
  ├── Inward Freight: $35.00
  └── Calculated Landing Cost: $14.70 / bag</code></pre>

<h2>Step 2: Recalculate Profit Margins</h2>

<p>With the new landing cost established, determine whether your current retail price covers higher wholesale expenses:</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Formula:</strong> <code>Margin % = (Selling Price - Landing Cost / Selling Price) × 100</code></p>
  </div>
</div>

<p>If landing costs rose from $12.00 to $14.70, maintaining a 40% margin requires raising the retail rate from $20.00 to $24.50.</p>

<h2>Step 3: Update Catalog Selling Prices</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Products</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Products</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the item in the table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the item in the table and click on it to open the editor.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Switch to the Pricing section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch to the <strong>Pricing</strong> section.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Update the Selling Price to your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update the <strong>Selling Price</strong> to your newly calculated retail rate.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Verify the Cost Price matches</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify the <strong>Cost Price</strong> matches the latest landing figure.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Update the Default MRP ceiling if</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update the <strong>Default MRP</strong> ceiling if manufacturer packaging indicates a revised cap.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Save Product to commit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Product</strong> to commit the changes to your catalog.</p>
    </div>
  </div>
</div>

<p>The revised selling price applies immediately to new point-of-sale bills and online storefront listings configured in <a href="/docs/products-inventory/products-services-bundles">products, services, and bundles</a>.</p>

<p>For enterprise accounts with contract agreements, review and update tiered pricing under <a href="/docs/shop/price-lists-customer-pricing">price lists and customer pricing</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does updating the purchase cost automatically update existing retail prices?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, BusinessKit preserves existing selling prices until you manually edit the product or price list, preventing unexpected retail rate shifts during checkout.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you update both standard price and customer tier prices after delivery?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can edit the base item price under Products and adjust specific wholesale or VIP tier rates in the price lists module.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are freight surcharges reflected in the new item cost?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit divides total inward logistics expenses across received items, updating the landing cost field used for profit margin calculations.</p>
    </div>
  </div>
</div>
```

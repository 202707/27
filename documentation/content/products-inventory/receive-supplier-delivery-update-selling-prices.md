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

```html
<p class="lead">Step-by-step cashier and warehouse recipe for receiving supplier deliveries, validating purchase costs, and updating retail prices on the shelf.</p>
<h2>Operational Sequence</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Open Goods Receipt Screen</strong>
      <p>Navigate to <em>Inventory</em> > <em>Goods Receipts</em> and click <em>+ New Inward Delivery</em>.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Scan Delivered Items</strong>
      <p>Verify quantities, purchase unit costs, batch numbers, and expiry dates.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Review Margin & Update Rates</strong>
      <p>Adjust retail selling price or MRP if supplier purchase costs have increased.</p>
    </div>
  </div>
</div>
```

---
title: "Build Recipes"
subtitle: "Link Raw Food Ingredients to Finished Dishes"
order: 6
app: "restaurant-cafe"
category: "Kitchen"
slug: "build-recipes"
seo_title: "Restaurant: Building Menu Recipes and Raw Material BOMs"
description: "Configure recipe bills of materials (BOM), raw ingredient proportions, yield quantities, and cooking wastage factors in BusinessKit restaurant inventory."
keywords:
  - "restaurant recipes bom"
  - "food costing inventory"
  - "raw ingredient deduction"
  - "dish yield wastage"
faq:
  - q: "What is a Bill of Materials (BOM) in restaurant management?"
    a: "A restaurant BOM specifies the exact quantity of raw ingredients required to prepare a defined yield of a finished menu item."
  - q: "Can you account for cooking shrinkage and vegetable prep wastage?"
    a: "Yes, each ingredient line supports a wastage percentage field to compensate for trimming, pealing, and moisture loss during cooking."
  - q: "Does saving a recipe deduct raw ingredients from stock automatically?"
    a: "No, defining a recipe creates the BOM formula. Raw ingredients are deducted when kitchen orders or production batches are posted to the stock ledger."
status: publish
collection: "Kitchen"
updated: 2026-11-21
---

A recipe or kitchen Bill of Materials (BOM) links raw groceries, meats, spices, and packaging supplies to finished menu dishes. In BusinessKit, configuring recipes enables food operators to **calculate accurate portion costs, track raw ingredient depletion, and minimize prep waste**.

Dishes configured in recipes originate from your catalog under [products, services, and bundles](/docs/products-inventory/products-services-bundles).

## Recipe Header and Component Structure

Every recipe consists of a header record in `shop_bom_headers` and itemized ingredient rows in `shop_bom_lines`:

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Finished Item** | Menu dish produced by this recipe | Classic Beef Burger |
| **Yield Quantity** | Number of finished portions produced | 1 portion (or 10 portions for batch prep) |
| **Raw Components** | Stock inventory items consumed | Burger Bun, Beef Patty, Lettuce, Sauce |
| **Required Qty** | Unit quantity of raw ingredient needed | 1 Bun, 150g Patty, 30g Lettuce |
| **Wastage Pct** | Allowance for trimming or cooking loss | 5% (Shrinkage on ground beef) |

## Creating a Recipe

1. Navigate to **Shop** > **Restaurant** and select the **Menu** tab.
2. Locate the finished dish in your restaurant catalog and click **Build Recipe**.
3. In the **Recipe Builder** slide-over, verify the **Yield Quantity** (default: `1`).
4. Click **+ Add Ingredient** to insert a component row.
5. Search your inventory for the raw material item (such as `Pizza Dough`, `Mozzarella`, or `Tomato Paste`).
6. Enter the required ingredient portion size.
7. Enter a **Wastage %** if prep trimming or cooking shrinkage applies.
8. Add additional ingredients until all dish components are specified.
9. Click **Save Recipe** to commit the BOM formula to your profile database.

```text
Finished Dish: Margherita Pizza (Yield: 1 Pizza)
  ├── 1x Pizza Dough Ball (Wastage: 0%)
  ├── 120g Mozzarella Cheese (Wastage: 2%)
  ├── 80ml Crushed Tomato Sauce (Wastage: 5%)
  ├── 5g Fresh Basil Leaves (Wastage: 10%)
  └── 1x 12-inch Pizza Delivery Box (Packaging)
```

## Inventory Consumption and Costing

BusinessKit uses your recipe formulas to calculate real-time theoretical food cost:

$$\text{Dish Food Cost} = \sum (\text{Component Cost} \times \text{Required Qty} \times (1 + \text{Wastage \%}))$$

When kitchen tickets fire from [send orders to the kitchen (KOT)](/docs/restaurant-cafe/send-orders-kitchen), stock balances decrement in the background according to verified raw material usage, updating the [stock ledger](/docs/products-inventory/stock-ledger).

To follow a complete dining order through guest seating, prep, and payment, read [take a restaurant order from table to final bill](/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill).

```html
<p class="lead">Link menu dishes to raw ingredient Bill of Materials (BOM) to automatically deduct flour, cheese, and vegetables as meals are ordered.</p>
<div class="info-card" data-variant="info">
  <div class="info-card-title">Automated Ingredient Depletion</div>
  <p>Selling one Margherita Pizza deducts exactly 200g pizza dough, 100g mozzarella, and 50g pizza sauce from your kitchen pantry stock.</p>
</div>
```

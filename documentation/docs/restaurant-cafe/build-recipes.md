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

## Content / CMS HTML Export

```html
<p>A recipe or kitchen Bill of Materials (BOM) links raw groceries, meats, spices, and packaging supplies to finished menu dishes. In BusinessKit, configuring recipes enables food operators to <strong>calculate accurate portion costs, track raw ingredient depletion, and minimize prep waste</strong>.</p>

<p>Dishes configured in recipes originate from your catalog under <a href="/docs/products-inventory/products-services-bundles">products, services, and bundles</a>.</p>

<h2>Recipe Header and Component Structure</h2>

<p>Every recipe consists of a header record in <code>shop_bom_headers</code> and itemized ingredient rows in <code>shop_bom_lines</code>:</p>

<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Finished Item</strong></td>
      <td>Menu dish produced by this recipe</td>
      <td>Classic Beef Burger</td>
    </tr>
    <tr>
      <td><strong>Yield Quantity</strong></td>
      <td>Number of finished portions produced</td>
      <td>1 portion (or 10 portions for batch prep)</td>
    </tr>
    <tr>
      <td><strong>Raw Components</strong></td>
      <td>Stock inventory items consumed</td>
      <td>Burger Bun, Beef Patty, Lettuce, Sauce</td>
    </tr>
    <tr>
      <td><strong>Required Qty</strong></td>
      <td>Unit quantity of raw ingredient needed</td>
      <td>1 Bun, 150g Patty, 30g Lettuce</td>
    </tr>
    <tr>
      <td><strong>Wastage Pct</strong></td>
      <td>Allowance for trimming or cooking loss</td>
      <td>5% (Shrinkage on ground beef)</td>
    </tr>
  </tbody>
</table>

<h2>Creating a Recipe</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Restaurant</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Restaurant</strong> and select the <strong>Menu</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the finished dish in your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the finished dish in your restaurant catalog and click <strong>Build Recipe</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the Recipe Builder slide-over</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Recipe Builder</strong> slide-over, verify the <strong>Yield Quantity</strong> (default: <code>1</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click + Add Ingredient to insert</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Ingredient</strong> to insert a component row.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Search your inventory for the raw</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Search your inventory for the raw material item (such as <code>Pizza Dough</code>, <code>Mozzarella</code>, or <code>Tomato Paste</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the required ingredient portion size</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the required ingredient portion size.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter a Wastage % if prep</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a <strong>Wastage %</strong> if prep trimming or cooking shrinkage applies.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Add additional ingredients until all dish</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add additional ingredients until all dish components are specified.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Save Recipe to commit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Recipe</strong> to commit the BOM formula to your profile database.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Finished Dish: Margherita Pizza (Yield: 1 Pizza)
  ├── 1x Pizza Dough Ball (Wastage: 0%)
  ├── 120g Mozzarella Cheese (Wastage: 2%)
  ├── 80ml Crushed Tomato Sauce (Wastage: 5%)
  ├── 5g Fresh Basil Leaves (Wastage: 10%)
  └── 1x 12-inch Pizza Delivery Box (Packaging)</code></pre>

<h2>Inventory Consumption and Costing</h2>

<p>BusinessKit uses your recipe formulas to calculate real-time theoretical food cost:</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Formula:</strong> <code>Dish Food Cost = \sum (Component Cost × Required Qty × (1 + Wastage %))</code></p>
  </div>
</div>

<p>When kitchen tickets fire from <a href="/docs/restaurant-cafe/send-orders-kitchen">send orders to the kitchen (KOT)</a>, stock balances decrement in the background according to verified raw material usage, updating the <a href="/docs/products-inventory/stock-ledger">stock ledger</a>.</p>

<p>To follow a complete dining order through guest seating, prep, and payment, read <a href="/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill">take a restaurant order from table to final bill</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is a Bill of Materials (BOM) in restaurant management?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A restaurant BOM specifies the exact quantity of raw ingredients required to prepare a defined yield of a finished menu item.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you account for cooking shrinkage and vegetable prep wastage?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, each ingredient line supports a wastage percentage field to compensate for trimming, pealing, and moisture loss during cooking.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does saving a recipe deduct raw ingredients from stock automatically?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, defining a recipe creates the BOM formula. Raw ingredients are deducted when kitchen orders or production batches are posted to the stock ledger.</p>
    </div>
  </div>
</div>
```

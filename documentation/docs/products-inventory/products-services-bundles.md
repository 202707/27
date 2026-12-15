---
title: "Products & Bundles"
subtitle: "Configure Physical Goods Services and Product Bundles"
order: 1
app: "products-inventory"
category: "Products"
slug: "products-services-bundles"
seo_title: "Products: Configuring Physical Goods, Services, and Bundles"
description: "Configure physical goods, service charges, and product bundles in BusinessKit with dedicated tax rates, categories, and inventory tracking settings."
keywords:
  - "businesskit products"
  - "physical goods inventory"
  - "services billing"
  - "product bundles pos"
faq:
  - q: "What is the difference between physical goods and services in BusinessKit?"
    a: "Physical goods allow inventory tracking and warehouse stock movements. Services bypass stock balances while appearing directly on invoices and sales orders."
  - q: "Can a product have multiple tax rates?"
    a: "No, each product or service links to a single tax rate rule that determines applicable GST, VAT, or sales tax during billing."
  - q: "How do you hide an inactive product from the POS terminal?"
    a: "Edit the product in the products table and toggle the active status off, or use the product filter toggle to isolate inactive catalog items."
status: publish
collection: "Products"
updated: 2026-11-21
---

BusinessKit categorizes catalog items into physical inventory, non-stock services, and bundled kits to **streamline point-of-sale checkout and warehouse reconciliation**. You define standard selling prices, default purchase costs, tax codes, and inventory tracking rules from a unified slide-over panel.

Catalog items appear across [invoices and sales orders](/docs/shop/invoices-sales-orders), customer price lists, and inventory valuation reports.

## Item Types Overview

Every item created in BusinessKit belongs to a specific item type that dictates how stock balances and order line calculations behave.

| Item Type | Inventory Tracking | Costing Support | Primary Use Case |
| :--- | :--- | :--- | :--- |
| **Physical Item** | Supported across warehouses | Standard cost and landed cost | Retail products, packaged goods, raw materials |
| **Service** | Non-inventoried | Labor and markup margin | Repair fees, consulting, delivery charges |
| **Bundle Kit** | Component-level deduction | Aggregated component cost | Gift baskets, combo meals, equipment sets |

For items with variations in size, color, or packaging, configure [variants and barcodes](/docs/products-inventory/variants-barcodes) instead of creating separate base products.

## Create a Product or Service

1. Navigate to **Shop** > **Products** from the main navigation sidebar.
2. Click **+ Add Product** in the upper-right toolbar to open the editor slide-over.
3. In the **Basic** section, enter the product name and choose the item type.
4. Select a category from [categories, brands, and collections](/docs/shop/categories-brands-collections) to organize your catalog.
5. Assign a base unit of measure from [units of measure](/docs/shop/units-measure), such as pieces, kilograms, or hours.
6. Enter a unique SKU code or allow BusinessKit to generate an internal identifier.
7. Switch to the **Pricing** section to set the standard selling price, cost price, and default Maximum Retail Price (MRP).
8. Under **Settings**, enable **Track Inventory** if you manage physical stock balances.
9. Click **Save Product** to commit the record to your profile database.

```text
[Shop] > [Products] > [+ Add Product]
  ├── Basic: Name, SKU, Category, Brand, Unit
  ├── Pricing: Selling Price, Cost Price, MRP, Tax Rate
  └── Settings: Is Active, Track Inventory
```

## Inventory Tracking Controls

When **Track Inventory** is enabled on a physical product, BusinessKit prevents negative billing stock when backorders are disabled. Every purchase, sale, return, and transfer updates the real-time stock balance visible under [stock levels by warehouse](/docs/products-inventory/stock-levels-by-warehouse).

For non-stock items such as delivery surcharges or installation services, turn off **Track Inventory**. Invoices record the revenue line without creating entries in the warehouse stock ledger.

## Content / CMS HTML Export

```html
<p>BusinessKit categorizes catalog items into physical inventory, non-stock services, and bundled kits to <strong>streamline point-of-sale checkout and warehouse reconciliation</strong>. You define standard selling prices, default purchase costs, tax codes, and inventory tracking rules from a unified slide-over panel.</p>

<p>Catalog items appear across <a href="/docs/shop/invoices-sales-orders">invoices and sales orders</a>, customer price lists, and inventory valuation reports.</p>

<h2>Item Types Overview</h2>

<p>Every item created in BusinessKit belongs to a specific item type that dictates how stock balances and order line calculations behave.</p>

<table>
  <thead>
    <tr>
      <th>Item Type</th>
      <th>Inventory Tracking</th>
      <th>Costing Support</th>
      <th>Primary Use Case</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Physical Item</strong></td>
      <td>Supported across warehouses</td>
      <td>Standard cost and landed cost</td>
      <td>Retail products, packaged goods, raw materials</td>
    </tr>
    <tr>
      <td><strong>Service</strong></td>
      <td>Non-inventoried</td>
      <td>Labor and markup margin</td>
      <td>Repair fees, consulting, delivery charges</td>
    </tr>
    <tr>
      <td><strong>Bundle Kit</strong></td>
      <td>Component-level deduction</td>
      <td>Aggregated component cost</td>
      <td>Gift baskets, combo meals, equipment sets</td>
    </tr>
  </tbody>
</table>

<p>For items with variations in size, color, or packaging, configure <a href="/docs/products-inventory/variants-barcodes">variants and barcodes</a> instead of creating separate base products.</p>

<h2>Create a Product or Service</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Products</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Products</strong> from the main navigation sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add Product</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Product</strong> in the upper-right toolbar to open the editor slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the Basic section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Basic</strong> section, enter the product name and choose the item type.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select a category from categories</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select a category from <a href="/docs/shop/categories-brands-collections">categories, brands, and collections</a> to organize your catalog.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Assign a base unit of measure</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Assign a base unit of measure from <a href="/docs/shop/units-measure">units of measure</a>, such as pieces, kilograms, or hours.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter a unique SKU code</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a unique SKU code or allow BusinessKit to generate an internal identifier.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Switch to the Pricing section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch to the <strong>Pricing</strong> section to set the standard selling price, cost price, and default Maximum Retail Price (MRP).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Under Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under <strong>Settings</strong>, enable <strong>Track Inventory</strong> if you manage physical stock balances.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Save Product to commit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Product</strong> to commit the record to your profile database.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Shop] &gt; [Products] &gt; [+ Add Product]
  ├── Basic: Name, SKU, Category, Brand, Unit
  ├── Pricing: Selling Price, Cost Price, MRP, Tax Rate
  └── Settings: Is Active, Track Inventory</code></pre>

<h2>Inventory Tracking Controls</h2>

<p>When <strong>Track Inventory</strong> is enabled on a physical product, BusinessKit prevents negative billing stock when backorders are disabled. Every purchase, sale, return, and transfer updates the real-time stock balance visible under <a href="/docs/products-inventory/stock-levels-by-warehouse">stock levels by warehouse</a>.</p>

<p>For non-stock items such as delivery surcharges or installation services, turn off <strong>Track Inventory</strong>. Invoices record the revenue line without creating entries in the warehouse stock ledger.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between physical goods and services in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Physical goods allow inventory tracking and warehouse stock movements. Services bypass stock balances while appearing directly on invoices and sales orders.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a product have multiple tax rates?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, each product or service links to a single tax rate rule that determines applicable GST, VAT, or sales tax during billing.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do you hide an inactive product from the POS terminal?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Edit the product in the products table and toggle the active status off, or use the product filter toggle to isolate inactive catalog items.</p>
    </div>
  </div>
</div>
```

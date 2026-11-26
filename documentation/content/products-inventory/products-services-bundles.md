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

```html
<p class="lead">Configure physical retail inventory, billable services, and bundled combo packages with customized tax rules, pricing schedules, and stock tracking settings.</p>
<h2>Item Classifications</h2>
<table>
  <thead>
    <tr>
      <th>Item Type</th>
      <th>Inventory Tracking</th>
      <th>Costing Support</th>
      <th>Typical Application</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Physical Item</strong></td>
      <td>Real-time across warehouses</td>
      <td>Landed & standard purchase cost</td>
      <td>Retail goods, packaged goods, raw materials</td>
    </tr>
    <tr>
      <td><strong>Service</strong></td>
      <td>Non-inventoried</td>
      <td>Labor & margin markup</td>
      <td>Consulting, repair labor, delivery charges</td>
    </tr>
    <tr>
      <td><strong>Bundle Kit</strong></td>
      <td>Component deduction</td>
      <td>Combined item cost</td>
      <td>Gift hampers, combo meals, equipment bundles</td>
    </tr>
  </tbody>
</table>
<div class="faq-section">
  <h2>Frequently Asked Questions</h2>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>What is the difference between physical goods and services?</strong></summary>
    <div class="accordion-content">
      <p>Physical goods adjust warehouse stock levels upon purchase and sale. Services appear directly on invoices and sales orders without impacting inventory ledgers.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>Can an item link to multiple tax rates?</strong></summary>
    <div class="accordion-content">
      <p>No, each item assigns a single primary tax rule that calculates applicable GST, VAT, or sales tax at checkout.</p>
    </div>
  </details>
</div>
```

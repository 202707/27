---
title: "Categories & Brands"
subtitle: "Organize products by category and maker"
seo_title: "Shop: Setting Up Categories, Brands, and Collections"
slug: categories-brands-collections
description: "Structure your retail catalog in BusinessKit Shop by setting up parent-child categories, manufacturer brands, and curated promotional product collections."
app: shop
collection: Setup
type: how-to
order: 3
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/categories.rs
  - src-tauri/src/commands/shop/brands.rs
  - src-tauri/src/commands/shop/collections.rs
  - src/routes/dashboard/shop/categories/
  - src/routes/dashboard/shop/brands/
  - src/routes/dashboard/shop/collections/
related:
  - shop/what-is-shop
  - shop/units-measure
  - products-inventory/products-services-bundles
  - products-inventory/variants-barcodes
faq:
  - q: "Can a category have sub-categories?"
    a: "Yes. When creating a category, you can select an existing category as its parent to build multi-level product hierarchies."
  - q: "Can one product belong to multiple collections?"
    a: "Yes. While items typically belong to a single primary category, you can add them to multiple seasonal or promotional collections."
---

Classify your items using categories, brands, and collections to speed up point of sale lookups and organize your online inventory.

## Requirements

- An active profile with the **Shop** application installed
- Permission to edit inventory catalog settings

## Create Categories

Categories establish the structural hierarchy of your catalog.

1. Navigate to **Shop** > **Categories** (`/dashboard/shop/categories`).
2. Select **Add Category**.
3. In the slideout panel, enter the **Category Name**.
4. To establish a sub-category, choose a parent from the **Parent Category** dropdown.
5. Review the auto-generated **Slug** or customize it for public URLs.
6. Select **Save Category**.

## Register Brands

Brands record product manufacturers and suppliers, allowing cashiers and customers to filter products by producer.

1. Navigate to **Shop** > **Brands** (`/dashboard/shop/brands`).
2. Select **Add Brand**.
3. Enter the brand name in the **Brand Name** input.
4. Optionally provide an image URL in the **Logo URL** field.
5. Select **Save Brand**.

## Build Collections

Collections group products across different categories for seasonal promotions, featured displays, or POS shortcut tabs.

1. Navigate to **Shop** > **Collections** (`/dashboard/shop/collections`).
2. Select **Add Collection**.
3. Enter a title, such as *Summer Clearance* or *Counter Impulse Buys*.
4. Specify a description and sort order.
5. Select **Save Collection**.
6. When editing products, check the corresponding collection boxes to assign items.

## Check It Worked

When adding or editing items in **Products & Inventory**, your registered categories, brands, and collections appear in the classification selectors.

## Next

- [Units of Measure](/docs/shop/units-measure): Define pieces, kilograms, liters, and service units.
- [Products, Services and Bundles](/docs/products-inventory/products-services-bundles): Add items to your organized catalog.

```html
<p class="lead">Structure your retail catalog into organized categories, brands, and visual collections for quick cashier lookup and public storefront browsing.</p>
<h2>Taxonomy Structure</h2>
<table>
  <thead>
    <tr>
      <th>Grouping Type</th>
      <th>Primary Function</th>
      <th>Database Storage</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Categories</strong></td>
      <td>Hierarchical product classifications with inherited tax rates</td>
      <td><code>categories</code> table</td>
    </tr>
    <tr>
      <td><strong>Brands</strong></td>
      <td>Manufacturer and vendor branding for customer filtering</td>
      <td><code>brands</code> table</td>
    </tr>
    <tr>
      <td><strong>Collections</strong></td>
      <td>Curated product groups for seasonal sales and featured storefront displays</td>
      <td><code>collections</code> table</td>
    </tr>
  </tbody>
</table>
<div class="faq-section">
  <h2>Frequently Asked Questions</h2>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>Can a product belong to multiple collections?</strong></summary>
    <div class="accordion-content">
      <p>Yes. While an item has one primary category, it can be linked to multiple promotional collections.</p>
    </div>
  </details>
</div>
```

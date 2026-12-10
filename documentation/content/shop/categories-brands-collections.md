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

## Content / CMS HTML Export

```html
<p>Classify your items using categories, brands, and collections to speed up point of sale lookups and organize your online inventory.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> application installed</li>
  <li>Permission to edit inventory catalog settings</li>
</ul>

<h2>Create Categories</h2>

<p>Categories establish the structural hierarchy of your catalog.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Categories</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Categories</strong> (<code>/dashboard/shop/categories</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Category</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the slideout panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the slideout panel, enter the <strong>Category Name</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. To establish a sub-category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>To establish a sub-category, choose a parent from the <strong>Parent Category</strong> dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Review the auto-generated Slug or customize</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the auto-generated <strong>Slug</strong> or customize it for public URLs.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select Save Category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Category</strong>.</p>
    </div>
  </div>
</div>

<h2>Register Brands</h2>

<p>Brands record product manufacturers and suppliers, allowing cashiers and customers to filter products by producer.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Brands</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Brands</strong> (<code>/dashboard/shop/brands</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Brand</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Brand</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the brand name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the brand name in the <strong>Brand Name</strong> input.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Optionally provide an image URL</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Optionally provide an image URL in the <strong>Logo URL</strong> field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select Save Brand</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Brand</strong>.</p>
    </div>
  </div>
</div>

<h2>Build Collections</h2>

<p>Collections group products across different categories for seasonal promotions, featured displays, or POS shortcut tabs.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Collections</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Collections</strong> (<code>/dashboard/shop/collections</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Add Collection</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Add Collection</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter a title</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a title, such as <em>Summer Clearance</em> or <em>Counter Impulse Buys</em>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Specify a description and sort order</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Specify a description and sort order.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select Save Collection</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Collection</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. When editing products</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When editing products, check the corresponding collection boxes to assign items.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>When adding or editing items in <strong>Products &amp; Inventory</strong>, your registered categories, brands, and collections appear in the classification selectors.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a category have sub-categories?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When creating a category, you can select an existing category as its parent to build multi-level product hierarchies.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can one product belong to multiple collections?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. While items typically belong to a single primary category, you can add them to multiple seasonal or promotional collections.</p>
    </div>
  </div>
</div>
```

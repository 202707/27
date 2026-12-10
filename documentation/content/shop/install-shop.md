---
title: "Install Shop"
subtitle: "Enable retail and point of sale tools"
seo_title: "Shop: How to Install and Initialize Shop Schema"
slug: install-shop
description: "Install the Shop application into your profile database, provision retail and inventory schemas, and access POS billing tools directly on desktop and mobile."
app: shop
collection: Get Started
type: how-to
order: 2
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src/routes/apps/index.tsx
  - src-tauri/src/commands/app_commands.rs
  - src-tauri/src/db/schema/shop.rs
  - src-tauri/src/db/schema/shop_ops.rs
related:
  - shop/what-is-shop
  - shop/categories-brands-collections
  - apps/browse-apps
  - apps/upgrade-unlock-premium-apps
faq:
  - q: "What database tables are created when Shop installs?"
    a: "Installing Shop provisions 8 core billing tables and 35 retail operations tables covering products, shifts, price lists, customer wallets, and restaurant layouts."
  - q: "Do I need a separate license for Restaurant or Hotel features?"
    a: "No. The Shop installation includes the complete suite, including restaurant floor management and hotel guest folios."
---

Install the Shop application into your profile database to enable retail checkout, inventory management, price lists, and shift tracking.

## Requirements

- An active profile open in BusinessKit
- A Pro or Business plan license allocated to your organization or profile
- Active connection to your profile's Turso database

## Install the App

Shop is available in the Business & POS section of the application catalog.

1. In the left navigation sidebar, select **Apps**.
2. Locate the **Shop** card under the **Business & POS** category.
3. If the card displays **Upgrade**, assign a Pro license seat to this profile in **Settings** > **Organizations**.
4. Select **Install**.
5. BusinessKit runs DDL commands to establish the required billing and operations tables in your database.
6. Once installation completes, the app routes automatically to `/dashboard/shop`.

## Open Shop After Installation

Once installed, Shop integrates into your main navigation flow.

1. Open the left sidebar and select **Shop**.
2. Alternatively, select **Open** on the Shop card in the Apps catalog.
3. The landing screen displays quick links to Products & Inventory, Restaurant & Café, Hotel & Stays, Customers, and Price Lists.

## Check It Worked

The Shop card displays an **INSTALLED** badge with an **Open** button, and the sidebar exposes Shop routes and POS shortcuts.

## Next

- [Categories, Brands and Collections](/docs/shop/categories-brands-collections): Group and classify items in your inventory.
- [Invoices and Sales Orders](/docs/shop/invoices-sales-orders): Start creating retail bills and sales orders.

## Content / CMS HTML Export

```html
<p>Install the Shop application into your profile database to enable retail checkout, inventory management, price lists, and shift tracking.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile open in BusinessKit</li>
  <li>A Pro or Business plan license allocated to your organization or profile</li>
  <li>Active connection to your profile's Turso database</li>
</ul>

<h2>Install the App</h2>

<p>Shop is available in the Business &amp; POS section of the application catalog.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the left navigation sidebar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the left navigation sidebar, select <strong>Apps</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the Shop card under</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the <strong>Shop</strong> card under the <strong>Business &amp; POS</strong> category.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. If the card displays Upgrade</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the card displays <strong>Upgrade</strong>, assign a Pro license seat to this profile in <strong>Settings</strong> &gt; <strong>Organizations</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Install</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Install</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. BusinessKit runs DDL commands to establish</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit runs DDL commands to establish the required billing and operations tables in your database.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Once installation completes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Once installation completes, the app routes automatically to <code>/dashboard/shop</code>.</p>
    </div>
  </div>
</div>

<h2>Open Shop After Installation</h2>

<p>Once installed, Shop integrates into your main navigation flow.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the left sidebar and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the left sidebar and select <strong>Shop</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Alternatively</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Alternatively, select <strong>Open</strong> on the Shop card in the Apps catalog.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The landing screen displays quick links</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The landing screen displays quick links to Products &amp; Inventory, Restaurant &amp; Café, Hotel &amp; Stays, Customers, and Price Lists.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The Shop card displays an <strong>INSTALLED</strong> badge with an <strong>Open</strong> button, and the sidebar exposes Shop routes and POS shortcuts.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What database tables are created when Shop installs?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Installing Shop provisions 8 core billing tables and 35 retail operations tables covering products, shifts, price lists, customer wallets, and restaurant layouts.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do I need a separate license for Restaurant or Hotel features?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. The Shop installation includes the complete suite, including restaurant floor management and hotel guest folios.</p>
    </div>
  </div>
</div>
```

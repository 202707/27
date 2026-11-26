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

```html
<p class="lead">Installing the Shop application provisions all billing registers, customer tables, shift ledgers, and inventory matrices directly into your profile database.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Provisioning Integrity</div>
  <p>Installation executes local SQLite DDL migrations safely in a transactional boundary without overwriting existing product or account records.</p>
</div>
<h2>Installation Sequence</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Open App Store</strong>
      <p>Navigate to <em>Apps</em> from the primary desktop sidebar and locate the <strong>Shop</strong> card.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Run Schema Migration</strong>
      <p>Click <strong>Install</strong> to provision <code>shop_bills</code>, <code>shop_items</code>, <code>shop_shifts</code>, and related tables.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Verify Workspace Access</strong>
      <p>The <em>Shop</em> launcher immediately activates in your dashboard and navigation drawer.</p>
    </div>
  </div>
</div>
<div class="faq-section">
  <h2>Frequently Asked Questions</h2>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>Does installing Shop alter my existing Link in Bio or Store items?</strong></summary>
    <div class="accordion-content">
      <p>No. Shop shares the core product catalog and extends it with wholesale price lists, batches, and shift registers.</p>
    </div>
  </details>
</div>
```

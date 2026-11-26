---
title: "What Is Shop"
subtitle: "Retail point of sale and inventory system"
seo_title: "Shop: POS Billing, Inventory, and Retail Architecture"
slug: what-is-shop
description: "Learn how BusinessKit Shop manages point of sale billing, multi-warehouse inventory, customer pricing, and shifts from a unified retail command center."
app: shop
collection: Get Started
type: concept
order: 1
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/
  - src/routes/dashboard/shop/index.tsx
  - src/components/shop/
related:
  - shop/install-shop
  - shop/invoices-sales-orders
  - products-inventory/products-services-bundles
  - shop/billing-sales-analytics
faq:
  - q: "Can I use Shop for both retail stores and restaurants?"
    a: "Yes. Shop includes specialized workflows for retail point of sale, dining table orders with kitchen tickets, and hotel room reservations."
  - q: "Does Shop support barcode scanners and receipt printers?"
    a: "Yes. You can scan barcodes directly during checkout and print formatted thermal receipts or downloadable PDF invoices."
---

Shop is BusinessKit's retail and commerce engine. It handles point of sale checkout, inventory movements, customer credit balances, custom wholesale price tiers, cashier shifts, and sales invoicing from one central workspace.

## Core Capabilities

Shop coordinates physical store operations and service billing across three main domains.

### 1. Point of Sale & Invoicing
Create walk-in retail receipts or detailed B2B tax invoices with itemized taxes, discounts, and custom payment splits across cash, card, and UPI. Dedicated shift registers track opening float and cash drawer reconciliations.

### 2. Products & Inventory Control
Maintain items, service packages, and variant matrices with barcodes, batch numbers, and expiry tracking. Stock levels adjust automatically as bills finalize, deliveries arrive from suppliers, or transfers move between warehouses.

### 3. Customer & Supplier Accounts
Track customer credit limits, outstanding balances, and reward loyalty points. Assign customer-specific price lists so wholesale buyers receive contracted discounts automatically during checkout.

## Hospitality Modules

In addition to standard counter checkout, Shop integrates specialized suites:

- **Restaurant & Café**: Visual table floor layouts, waiter table assignments, and kitchen order ticket (KOT) queue management.
- **Hotel & Stays**: Room booking calendars, check-in registration, running guest folios, and RevPAR metrics.

## Next

- [Install Shop](/docs/shop/install-shop): Provision Shop schema into your profile database.
- [Invoices and Sales Orders](/docs/shop/invoices-sales-orders): Learn billing and checkout workflows.
- [Categories, Brands and Collections](/docs/shop/categories-brands-collections): Set up your product catalog structure.

```html
<p class="lead">Shop is BusinessKit's centralized retail operating engine, unifying counter point-of-sale checkout, inventory tracking, customer accounts, and sales invoicing into one offline-first workspace.</p>
<div class="info-card" data-variant="info">
  <div class="info-card-title">Multi-Sector Retail Engine</div>
  <p>Shop scales seamlessly across retail boutiques, wholesale distributors, restaurants with kitchen displays (KOT), and boutique hotels with guest folios.</p>
</div>
<h2>Core Operational Pillars</h2>
<div class="accordion-group">
  <details class="accordion-item" open>
    <summary class="accordion-summary"><strong>1. Point of Sale & Quick Billing</strong></summary>
    <div class="accordion-content">
      <p>Scan barcodes or tap product grids to generate walk-in receipts or B2B tax invoices. Supports split payments across cash, card, and UPI, plus drawer float reconciliation.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>2. Real-Time Stock & Warehouse Balances</strong></summary>
    <div class="accordion-content">
      <p>Maintain multi-location inventory, track batch numbers and expiration dates, and automate reorder alerts as goods are sold or received.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>3. Customer Accounts & Credit Ledgers</strong></summary>
    <div class="accordion-content">
      <p>Issue store credit, manage customer loyalty points, and assign contracted wholesale price lists to repeat buyers.</p>
    </div>
  </details>
</div>
<div class="faq-section">
  <h2>Frequently Asked Questions</h2>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>Can I use Shop for both retail stores and restaurants?</strong></summary>
    <div class="accordion-content">
      <p>Yes. Shop includes specialized workflows for retail point of sale, dining table orders with kitchen tickets, and hotel room reservations.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>Does Shop support barcode scanners and receipt printers?</strong></summary>
    <div class="accordion-content">
      <p>Yes. You can scan barcodes directly during checkout and print formatted thermal receipts or downloadable PDF invoices.</p>
    </div>
  </details>
</div>
```

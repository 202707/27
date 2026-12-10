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

## Content / CMS HTML Export

```html
<p>Shop is BusinessKit's retail and commerce engine. It handles point of sale checkout, inventory movements, customer credit balances, custom wholesale price tiers, cashier shifts, and sales invoicing from one central workspace.</p>

<h2>Core Capabilities</h2>

<p>Shop coordinates physical store operations and service billing across three main domains.</p>

<h3>1. Point of Sale &amp; Invoicing</h3>

<p>Create walk-in retail receipts or detailed B2B tax invoices with itemized taxes, discounts, and custom payment splits across cash, card, and UPI. Dedicated shift registers track opening float and cash drawer reconciliations.</p>

<h3>2. Products &amp; Inventory Control</h3>

<p>Maintain items, service packages, and variant matrices with barcodes, batch numbers, and expiry tracking. Stock levels adjust automatically as bills finalize, deliveries arrive from suppliers, or transfers move between warehouses.</p>

<h3>3. Customer &amp; Supplier Accounts</h3>

<p>Track customer credit limits, outstanding balances, and reward loyalty points. Assign customer-specific price lists so wholesale buyers receive contracted discounts automatically during checkout.</p>

<h2>Hospitality Modules</h2>

<p>In addition to standard counter checkout, Shop integrates specialized suites:</p>

<ul>
  <li><strong>Restaurant &amp; Café</strong>: Visual table floor layouts, waiter table assignments, and kitchen order ticket (KOT) queue management.</li>
  <li><strong>Hotel &amp; Stays</strong>: Room booking calendars, check-in registration, running guest folios, and RevPAR metrics.</li>
</ul>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use Shop for both retail stores and restaurants?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Shop includes specialized workflows for retail point of sale, dining table orders with kitchen tickets, and hotel room reservations.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does Shop support barcode scanners and receipt printers?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can scan barcodes directly during checkout and print formatted thermal receipts or downloadable PDF invoices.</p>
    </div>
  </div>
</div>
```

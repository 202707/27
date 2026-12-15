---
title: "Table to Bill"
subtitle: "Manage Full Dining Cycle from Seating to Settlement"
order: 7
app: "restaurant-cafe"
category: "Recipes"
slug: "take-restaurant-order-from-table-final-bill"
seo_title: "Restaurant: Complete Dining Order from Table to Final Bill"
description: "Follow this complete operational recipe to seat restaurant guests, fire kitchen orders, track dining courses, and settle final guest checks in BusinessKit."
keywords:
  - "restaurant order to bill recipe"
  - "table billing workflow"
  - "dining room pos settlement"
  - "guest check checkout"
faq:
  - q: "Can items from multiple separate KOT tickets merge onto one customer bill?"
    a: "Yes, BusinessKit automatically consolidates all fulfilled and pending kitchen ticket items for that table location into a single unified invoice."
  - q: "Can a customer split their final check across cash and card payments?"
    a: "Yes, the payment settlement modal supports split tender, allowing guests to pay partially with cash, credit card, or digital UPI wallets."
  - q: "What happens to the table card on the floor grid once the bill is settled?"
    a: "Settling the bill marks the table status as available and turns the table card green, making it immediately available for the next seating."
status: publish
collection: "Recipes"
updated: 2026-11-21
---

Running a smooth dining shift requires synchronizing front-of-house hostesses, floor servers, and kitchen line cooks. This recipe guides your restaurant team through the **complete operational cycle from seating guests and firing kitchen tickets to printing customer checks and settling payments**.

Tables and floor plans are created under [set up tables and the floor layout](/docs/restaurant-cafe/set-up-tables-floor-layout).

## Step 1: Seat Guests and Designate a Server

1. Open **Shop** > **Restaurant** and view the **Tables** floor grid.
2. Click on an available green table card corresponding to the party's assigned seat.
3. In the table drawer, change the status to `occupied` and record the party count.
4. Select the designated server using [assign waiters to tables](/docs/restaurant-cafe/assign-waiters-tables).
5. Click **Confirm Seating**. The table card turns blue on the floor grid.

```text
Step 1: Seat Dining Party
  Floor Grid: Table 5 (Main Dining Room)
  Party Size: 4 Guests
  Assigned Waiter: Alex Rivera
  Table Status: Changed from Available to Occupied
```

## Step 2: Fire Initial Beverage and Appetizer KOT

1. With Table 5 open in the slide-over, click **+ Add Items / Send KOT**.
2. Select beverages and appetizer courses.
3. Attach cooking modifications (such as `Extra Crispy Fries` or `Ice on the Side`).
4. Click **Send to Kitchen** via [send orders to the kitchen (KOT)](/docs/restaurant-cafe/send-orders-kitchen).
5. The culinary team receives and acknowledges the ticket inside [manage the kitchen queue](/docs/restaurant-cafe/manage-kitchen-queue).

When guests finish their starters and choose main courses, repeat Step 2 to fire the entree KOT. BusinessKit tracks all courses under the same active table ticket.

## Step 3: Review Table Tab and Print the Guest Check

1. When the dining party requests the check, open the Table 5 card on the floor grid.
2. Click **View Order / Generate Bill**.
3. BusinessKit pools all KOT dish lines into a unified invoice preview.
4. Verify dish quantities, service charges, applicable GST/VAT, and promotional discounts.
5. Click **Print Check** to print an interim customer bill slip for table presentation.

```text
Table 5 Guest Check Summary:
  ├── 2x Sparkling Water ($8.00)
  ├── 1x Truffle Fries ($12.00)
  ├── 2x Ribeye Steak 300g ($76.00)
  ├── 2x Pasta Carbonara ($44.00)
  ├── Subtotal: $140.00 | Tax (10%): $14.00
  └── Grand Total: $154.00
```

## Step 4: Settle Payment and Clear the Table

1. When the guest presents payment, click **Settle Payment** in the table drawer.
2. Select the payment method (Cash, Card, QR Code / UPI, or Split Payment).
3. If paying with cash, enter the tendered amount to view exact change due.
4. Click **Complete Payment**.
5. BusinessKit commits the settled invoice to sales records and updates profile accounts.
6. The table card transitions back to **Available (Green)**, ready for the next party.

## Content / CMS HTML Export

```html
<p>Running a smooth dining shift requires synchronizing front-of-house hostesses, floor servers, and kitchen line cooks. This recipe guides your restaurant team through the <strong>complete operational cycle from seating guests and firing kitchen tickets to printing customer checks and settling payments</strong>.</p>

<p>Tables and floor plans are created under <a href="/docs/restaurant-cafe/set-up-tables-floor-layout">set up tables and the floor layout</a>.</p>

<h2>Step 1: Seat Guests and Designate a Server</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Restaurant and view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Restaurant</strong> and view the <strong>Tables</strong> floor grid.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click on an available green table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click on an available green table card corresponding to the party's assigned seat.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the table drawer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the table drawer, change the status to <code>occupied</code> and record the party count.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the designated server using assign</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the designated server using <a href="/docs/restaurant-cafe/assign-waiters-tables">assign waiters to tables</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Confirm Seating</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Seating</strong>. The table card turns blue on the floor grid.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Step 1: Seat Dining Party
  Floor Grid: Table 5 (Main Dining Room)
  Party Size: 4 Guests
  Assigned Waiter: Alex Rivera
  Table Status: Changed from Available to Occupied</code></pre>

<h2>Step 2: Fire Initial Beverage and Appetizer KOT</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. With Table 5 open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>With Table 5 open in the slide-over, click <strong>+ Add Items / Send KOT</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select beverages and appetizer courses</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select beverages and appetizer courses.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Attach cooking modifications</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Attach cooking modifications (such as <code>Extra Crispy Fries</code> or <code>Ice on the Side</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Send to Kitchen via send</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Send to Kitchen</strong> via <a href="/docs/restaurant-cafe/send-orders-kitchen">send orders to the kitchen (KOT)</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The culinary team receives and acknowledges</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The culinary team receives and acknowledges the ticket inside <a href="/docs/restaurant-cafe/manage-kitchen-queue">manage the kitchen queue</a>.</p>
    </div>
  </div>
</div>

<p>When guests finish their starters and choose main courses, repeat Step 2 to fire the entree KOT. BusinessKit tracks all courses under the same active table ticket.</p>

<h2>Step 3: Review Table Tab and Print the Guest Check</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. When the dining party requests</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When the dining party requests the check, open the Table 5 card on the floor grid.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click View Order / Generate Bill</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>View Order / Generate Bill</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. BusinessKit pools all KOT dish lines</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit pools all KOT dish lines into a unified invoice preview.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Verify dish quantities</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify dish quantities, service charges, applicable GST/VAT, and promotional discounts.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Print Check to print</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Print Check</strong> to print an interim customer bill slip for table presentation.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Table 5 Guest Check Summary:
  ├── 2x Sparkling Water ($8.00)
  ├── 1x Truffle Fries ($12.00)
  ├── 2x Ribeye Steak 300g ($76.00)
  ├── 2x Pasta Carbonara ($44.00)
  ├── Subtotal: $140.00 | Tax (10%): $14.00
  └── Grand Total: $154.00</code></pre>

<h2>Step 4: Settle Payment and Clear the Table</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. When the guest presents payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When the guest presents payment, click <strong>Settle Payment</strong> in the table drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the payment method</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the payment method (Cash, Card, QR Code / UPI, or Split Payment).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. If paying with cash</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If paying with cash, enter the tendered amount to view exact change due.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Complete Payment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Complete Payment</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. BusinessKit commits the settled invoice</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit commits the settled invoice to sales records and updates profile accounts.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. The table card transitions back</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The table card transitions back to <strong>Available (Green)</strong>, ready for the next party.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can items from multiple separate KOT tickets merge onto one customer bill?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit automatically consolidates all fulfilled and pending kitchen ticket items for that table location into a single unified invoice.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a customer split their final check across cash and card payments?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, the payment settlement modal supports split tender, allowing guests to pay partially with cash, credit card, or digital UPI wallets.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens to the table card on the floor grid once the bill is settled?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Settling the bill marks the table status as available and turns the table card green, making it immediately available for the next seating.</p>
    </div>
  </div>
</div>
```

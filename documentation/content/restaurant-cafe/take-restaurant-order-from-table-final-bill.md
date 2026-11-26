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

```html
<p class="lead">End-to-end operational guide for seating guests, taking table orders, firing KOTs, adding desserts, printing check receipts, and collecting payment.</p>
<h2>Full Dining Cycle</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Seat Guests & Open Table</strong>
      <p>Tap vacant table on floor map, enter guest count, and assign server.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Take Order & Fire KOT</strong>
      <p>Add appetizers and mains; click <em>Fire KOT</em> to send tickets to kitchen.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Print Check & Settle Payment</strong>
      <p>Print bill for customer review, collect cash/card/UPI, and clear table for next party.</p>
    </div>
  </div>
</div>
```

---
title: "Table Reservations"
subtitle: "Book Dining Time Slots and Prevent Overbooking"
order: 2
app: "restaurant-cafe"
category: "Floor"
slug: "take-table-reservations"
seo_title: "Restaurant: Taking and Managing Table Reservations"
description: "Book dining time slots, manage guest party sizes, track reservation source channels, and prevent double-booking dining tables using BusinessKit restaurant tools."
keywords:
  - "table reservations"
  - "restaurant booking system"
  - "dining time slots"
  - "prevent table overbooking"
faq:
  - q: "How does BusinessKit prevent double-booking a table?"
    a: "The booking engine queries shop_reservations for overlapping time ranges on that location, blocking conflicts before a reservation is confirmed."
  - q: "Can walk-in guests be seated at a reserved table?"
    a: "BusinessKit alerts hostesses if a walk-in seating overlaps an upcoming reservation slot, allowing managers to reassign tables proactively."
  - q: "What reservation source channels are supported?"
    a: "Reservations record direct phone bookings, walk-ins, online website forms, and third-party portals like Zomato or EazyDiner."
status: publish
collection: "Floor"
updated: 2026-11-21
---

BusinessKit includes an automated reservation ledger that **prevents overlapping dining bookings and manages table turnover**. Hostesses can check live slot availability, record guest party sizes, and transition reservations from confirmed bookings to seated dining tables.

Reservations link directly to physical dining spots created under [set up tables and the floor layout](/docs/restaurant-cafe/set-up-tables-floor-layout).

## Reservation Lifecycle

Every table booking moves through defined status states to ensure host and waitstaff alignment:

| Status | Meaning | Floor Impact |
| :--- | :--- | :--- |
| `hold` | Temporary reservation hold awaiting confirmation | Blocks slot tentatively |
| `confirmed` | Verified guest booking with contact phone | Badges table purple on floor grid |
| `checked_in` | Guest has arrived and been seated | Changes table status to `occupied` |
| `checked_out` | Dining concluded and bill settled | Clears reservation and frees table |
| `cancelled` | Guest cancelled or failed to arrive | Releases time slot immediately |

## Booking a Reservation

1. Open **Shop** > **Restaurant** and click the **Reservations** tab.
2. Click **+ New Reservation** to display the booking modal.
3. Select the customer or enter a new guest name and contact number.
4. Select the target table and verify seating capacity matches the party size.
5. Set the **Reservation Date** and the scheduled start and end timestamps.
6. Choose the **Source Channel** (such as `Direct Phone`, `Website`, or `Walk-in`).
7. Enter special dining requests, dietary restrictions, or celebration notes.
8. Click **Confirm Reservation**.

```text
[New Reservation]
  ├── Guest: Eleanor Vance (+1 555-0192)
  ├── Table: Table 4 (Capacity: 4)
  ├── Time: 19:30 - 21:30 (2 hours)
  ├── Party Size: 3 Guests
  └── Notes: High chair requested for toddler
```

## Seating Arriving Guests

When guests arrive at the restaurant host stand:
1. Locate the reservation on the daily timeline or calendar list.
2. Click **Check In**.
3. BusinessKit updates the reservation state to `checked_in` and switches the table card color on the floor layout to blue (`occupied`).
4. Select [assign waiters to tables](/docs/restaurant-cafe/assign-waiters-tables) to designate the primary server.
5. Servers can immediately begin firing appetizers and beverages through [send orders to the kitchen (KOT)](/docs/restaurant-cafe/send-orders-kitchen).

To review the entire dining sequence from check-in to checkout, visit [take a restaurant order from table to final bill](/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill).

## Content / CMS HTML Export

```html
<p>BusinessKit includes an automated reservation ledger that <strong>prevents overlapping dining bookings and manages table turnover</strong>. Hostesses can check live slot availability, record guest party sizes, and transition reservations from confirmed bookings to seated dining tables.</p>

<p>Reservations link directly to physical dining spots created under <a href="/docs/restaurant-cafe/set-up-tables-floor-layout">set up tables and the floor layout</a>.</p>

<h2>Reservation Lifecycle</h2>

<p>Every table booking moves through defined status states to ensure host and waitstaff alignment:</p>

<table>
  <thead>
    <tr>
      <th>Status</th>
      <th>Meaning</th>
      <th>Floor Impact</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>hold</code></td>
      <td>Temporary reservation hold awaiting confirmation</td>
      <td>Blocks slot tentatively</td>
    </tr>
    <tr>
      <td><code>confirmed</code></td>
      <td>Verified guest booking with contact phone</td>
      <td>Badges table purple on floor grid</td>
    </tr>
    <tr>
      <td><code>checked_in</code></td>
      <td>Guest has arrived and been seated</td>
      <td>Changes table status to <code>occupied</code></td>
    </tr>
    <tr>
      <td><code>checked_out</code></td>
      <td>Dining concluded and bill settled</td>
      <td>Clears reservation and frees table</td>
    </tr>
    <tr>
      <td><code>cancelled</code></td>
      <td>Guest cancelled or failed to arrive</td>
      <td>Releases time slot immediately</td>
    </tr>
  </tbody>
</table>

<h2>Booking a Reservation</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Restaurant and click</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Restaurant</strong> and click the <strong>Reservations</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + New Reservation to display</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ New Reservation</strong> to display the booking modal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the customer or enter</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the customer or enter a new guest name and contact number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the target table and verify</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the target table and verify seating capacity matches the party size.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Set the Reservation Date</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the <strong>Reservation Date</strong> and the scheduled start and end timestamps.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Choose the Source Channel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the <strong>Source Channel</strong> (such as <code>Direct Phone</code>, <code>Website</code>, or <code>Walk-in</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter special dining requests</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter special dining requests, dietary restrictions, or celebration notes.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Click Confirm Reservation</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Reservation</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[New Reservation]
  ├── Guest: Eleanor Vance (+1 555-0192)
  ├── Table: Table 4 (Capacity: 4)
  ├── Time: 19:30 - 21:30 (2 hours)
  ├── Party Size: 3 Guests
  └── Notes: High chair requested for toddler</code></pre>

<h2>Seating Arriving Guests</h2>

<p>When guests arrive at the restaurant host stand:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Locate the reservation on the daily</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the reservation on the daily timeline or calendar list.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Check</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Check In</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. BusinessKit updates the reservation state</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit updates the reservation state to <code>checked_in</code> and switches the table card color on the floor layout to blue (<code>occupied</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select assign waiters to tables</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <a href="/docs/restaurant-cafe/assign-waiters-tables">assign waiters to tables</a> to designate the primary server.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Servers can immediately begin firing appetizers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Servers can immediately begin firing appetizers and beverages through <a href="/docs/restaurant-cafe/send-orders-kitchen">send orders to the kitchen (KOT)</a>.</p>
    </div>
  </div>
</div>

<p>To review the entire dining sequence from check-in to checkout, visit <a href="/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill">take a restaurant order from table to final bill</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit prevent double-booking a table?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The booking engine queries shop_reservations for overlapping time ranges on that location, blocking conflicts before a reservation is confirmed.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can walk-in guests be seated at a reserved table?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit alerts hostesses if a walk-in seating overlaps an upcoming reservation slot, allowing managers to reassign tables proactively.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What reservation source channels are supported?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Reservations record direct phone bookings, walk-ins, online website forms, and third-party portals like Zomato or EazyDiner.</p>
    </div>
  </div>
</div>
```

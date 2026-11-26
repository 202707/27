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

```html
<p class="lead">Book dining reservations in advance, capture guest dietary preferences, log arrival timestamps, and avoid double-booking during peak hours.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Live Table Color Indicators</div>
  <p>Tables visually display statuses on the floor map: Green (Vacant), Red (Occupied / Billed), Yellow (Reserved), and Blue (Bill Printed).</p>
</div>
```

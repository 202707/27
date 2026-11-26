---
title: "Manage Reservations"
subtitle: "Track Guest Bookings Dates and Source Channels"
order: 4
app: "hotel-stays"
category: "Reservations"
slug: "manage-stay-reservations"
seo_title: "Hotel: Managing Guest Reservations and Direct Bookings"
description: "Track hotel reservations, manage arrival dates and booking channels, prevent date conflicts, and update reservation statuses in BusinessKit Stays management."
keywords:
  - "hotel reservations management"
  - "stay booking engine"
  - "guest reservation tracking"
  - "room booking calendar"
faq:
  - q: "What booking statuses exist in the Stays reservation ledger?"
    a: "Reservations move through hold, confirmed, checked_in, checked_out, cancelled, and no_show statuses."
  - q: "How does BusinessKit check room availability before saving a reservation?"
    a: "The booking engine queries shop_reservations for overlapping slot timestamps, returning an error if another confirmed or active booking occupies the room."
  - q: "Can you change reservation dates after a booking has been confirmed?"
    a: "Yes, front-desk staff can modify arrival or departure dates provided the new date window is free of conflicting bookings."
status: publish
collection: "Reservations"
updated: 2026-11-21
---

The Stays reservation ledger records every upcoming, active, and completed guest booking. In BusinessKit, front-desk managers can **create direct bookings, assign rooms, prevent date collisions, and monitor reservation channels**, ensuring accurate room allocations and dependable arrivals.

Physical lodging units are configured under [set up rooms](/docs/hotel-stays/set-up-rooms).

## Reservation Lifecycle

Every stay reservation created in `shop_reservations` moves through a defined state progression:

| Status | Stage Meaning | Room Availability Impact |
| :--- | :--- | :--- |
| `hold` | Tentative inquiry held pending deposit | Blocks calendar temporarily |
| `confirmed` | Verified reservation with deposit or credit card | Blocks dates and reserves room |
| `checked_in` | Guest arrived and active folio opened | Room status changes to `occupied` |
| `checked_out` | Stay concluded and folio settled | Clears room for housekeeping |
| `cancelled` | Booking cancelled by guest or operator | Releases dates back to inventory |
| `no_show` | Guest failed to arrive by cutoff time | Releases room and records penalty |

## Creating a New Reservation

1. Open **Shop** > **Stays** and click the **Reservations** tab.
2. Click **+ New Reservation** in the upper toolbar.
3. Select the target room or suite from available lodging units.
4. Choose the primary customer contact or enter a new guest name and phone number.
5. Select the **Check-in Date** and **Check-out Date** from the calendar picker.
6. Enter the **Party Size** (number of adults and children).
7. Select the **Source Channel** (`Direct Phone`, `Walk-in`, `Airbnb`, `Booking.com`, or `Corporate`).
8. If booked via an online agent, enter the external confirmation reference number.
9. Enter any guest preferences, special arrangements, or arrival flight notes.
10. Click **Confirm Reservation**.

```text
[New Reservation]
  ├── Guest: Jonathan Miller (+1 555-0482)
  ├── Room: Deluxe Suite (Room 302)
  ├── Dates: Oct 24, 2026 to Oct 28, 2026 (4 Nights)
  ├── Party: 2 Adults
  ├── Channel: Direct Phone
  └── Calculated Room Tariff: $720.00
```

## Adding Room Occupants and Verifying Identity

After creating a reservation, capture individual guest identities and passport details under [register booking guests](/docs/hotel-stays/register-booking-guests).

When the guest arrives on their scheduled check-in date, receptionists use [check guests in and out](/docs/hotel-stays/check-guests-in-out) to transition the booking into active house occupancy.

To view all scheduled arrivals for the current shift, open [see today's arrivals and departures](/docs/hotel-stays/see-today-arrivals-departures).

```html
<p class="lead">Create walk-in guest reservations, process phone inquiries, assign available rooms, and track advance booking deposit receipts.</p>
<h2>Booking Status Flow</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Tentative / Inquired</strong>
      <p>Dates held temporarily pending confirmation or advance deposit.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Confirmed</strong>
      <p>Advance deposit received; room locked on the stay calendar.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Checked In</strong>
      <p>Guest arrives; active folio opens for restaurant and room service charges.</p>
    </div>
  </div>
</div>
```

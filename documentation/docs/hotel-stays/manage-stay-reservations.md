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

## Content / CMS HTML Export

```html
<p>The Stays reservation ledger records every upcoming, active, and completed guest booking. In BusinessKit, front-desk managers can <strong>create direct bookings, assign rooms, prevent date collisions, and monitor reservation channels</strong>, ensuring accurate room allocations and dependable arrivals.</p>

<p>Physical lodging units are configured under <a href="/docs/hotel-stays/set-up-rooms">set up rooms</a>.</p>

<h2>Reservation Lifecycle</h2>

<p>Every stay reservation created in <code>shop_reservations</code> moves through a defined state progression:</p>

<table>
  <thead>
    <tr>
      <th>Status</th>
      <th>Stage Meaning</th>
      <th>Room Availability Impact</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>hold</code></td>
      <td>Tentative inquiry held pending deposit</td>
      <td>Blocks calendar temporarily</td>
    </tr>
    <tr>
      <td><code>confirmed</code></td>
      <td>Verified reservation with deposit or credit card</td>
      <td>Blocks dates and reserves room</td>
    </tr>
    <tr>
      <td><code>checked_in</code></td>
      <td>Guest arrived and active folio opened</td>
      <td>Room status changes to <code>occupied</code></td>
    </tr>
    <tr>
      <td><code>checked_out</code></td>
      <td>Stay concluded and folio settled</td>
      <td>Clears room for housekeeping</td>
    </tr>
    <tr>
      <td><code>cancelled</code></td>
      <td>Booking cancelled by guest or operator</td>
      <td>Releases dates back to inventory</td>
    </tr>
    <tr>
      <td><code>no_show</code></td>
      <td>Guest failed to arrive by cutoff time</td>
      <td>Releases room and records penalty</td>
    </tr>
  </tbody>
</table>

<h2>Creating a New Reservation</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Stays and click</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Stays</strong> and click the <strong>Reservations</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + New Reservation</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ New Reservation</strong> in the upper toolbar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the target room or suite</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the target room or suite from available lodging units.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Choose the primary customer contact</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the primary customer contact or enter a new guest name and phone number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select the Check-in Date and Check-out</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Check-in Date</strong> and <strong>Check-out Date</strong> from the calendar picker.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the Party Size</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the <strong>Party Size</strong> (number of adults and children).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Select the Source Channel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Source Channel</strong> (<code>Direct Phone</code>, <code>Walk-in</code>, <code>Airbnb</code>, <code>Booking.com</code>, or <code>Corporate</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. If booked via an online agent</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If booked via an online agent, enter the external confirmation reference number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Enter any guest preferences</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter any guest preferences, special arrangements, or arrival flight notes.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">10. Click Confirm Reservation</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Reservation</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[New Reservation]
  ├── Guest: Jonathan Miller (+1 555-0482)
  ├── Room: Deluxe Suite (Room 302)
  ├── Dates: Oct 24, 2026 to Oct 28, 2026 (4 Nights)
  ├── Party: 2 Adults
  ├── Channel: Direct Phone
  └── Calculated Room Tariff: $720.00</code></pre>

<h2>Adding Room Occupants and Verifying Identity</h2>

<p>After creating a reservation, capture individual guest identities and passport details under <a href="/docs/hotel-stays/register-booking-guests">register booking guests</a>.</p>

<p>When the guest arrives on their scheduled check-in date, receptionists use <a href="/docs/hotel-stays/check-guests-in-out">check guests in and out</a> to transition the booking into active house occupancy.</p>

<p>To view all scheduled arrivals for the current shift, open <a href="/docs/hotel-stays/see-today-arrivals-departures">see today's arrivals and departures</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What booking statuses exist in the Stays reservation ledger?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Reservations move through hold, confirmed, checked_in, checked_out, cancelled, and no_show statuses.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit check room availability before saving a reservation?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The booking engine queries shop_reservations for overlapping slot timestamps, returning an error if another confirmed or active booking occupies the room.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you change reservation dates after a booking has been confirmed?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, front-desk staff can modify arrival or departure dates provided the new date window is free of conflicting bookings.</p>
    </div>
  </div>
</div>
```

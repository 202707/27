---
title: "Check-In & Check-Out"
subtitle: "Manage Front-Desk Guest Arrivals and Key Returns"
order: 6
app: "hotel-stays"
category: "Reservations"
slug: "check-guests-in-out"
seo_title: "Hotel: Seamless Front Desk Check-In and Check-Out"
description: "Check hotel guests in and out, open stay folios, inspect running room tabs, and clear rooms for housekeeping in BusinessKit front-desk hospitality management."
keywords:
  - "hotel check in process"
  - "guest check out workflow"
  - "open stay folio"
  - "room housekeeping status"
faq:
  - q: "What system changes occur when you check in a guest?"
    a: "Checking in shifts the reservation status to checked_in, changes the room card to occupied (blue), and opens an active stay folio in shop_folios."
  - q: "Can a guest check out if there is an outstanding balance on their room folio?"
    a: "No, BusinessKit requires settling or transferring all open folio charges before completing the checkout action and releasing the room."
  - q: "What happens to the room after check-out is complete?"
    a: "The room status transitions to maintenance or dirty, signaling housekeeping staff to clean and sanitize the room for the next guest."
status: publish
collection: "Reservations"
updated: 2026-11-21
---

Front-desk check-in and check-out workflows control property access, key issuance, and final payment collection. In BusinessKit, performing check-in **activates room occupancy and initializes a billing folio**, while check-out verifies zero balances, archives the stay, and triggers room cleaning.

Bookings originate from [manage stay reservations](/docs/hotel-stays/manage-stay-reservations) and verified guest records in [register booking guests](/docs/hotel-stays/register-booking-guests).

## The Check-in Flow

When arriving guests present themselves at the reception desk:

1. Locate the booking in [see today's arrivals and departures](/docs/hotel-stays/see-today-arrivals-departures) or search by guest name.
2. Click **Check In** to display the check-in verification panel.
3. Verify government identification and party size.
4. Review calculated room charges based on scheduled nights.
5. Hand over room keys and click **Confirm Check-in**.

```text
[Check-in Action]
  ├── Reservation: #RES-3921 (Room 204)
  ├── Guest: Catherine Sinclair
  ├── Stay: 3 Nights @ $140.00 / night
  └── System Updates:
        ├── shop_reservations: status -> 'checked_in'
        ├── shop_locations: status -> 'occupied'
        └── shop_folios: open new stay folio with room charge lines
```

The room card on the Stays grid shifts from purple (`reserved`) to blue (`occupied`).

## During the Stay: Running Room Charges

While in-house, guests can charge room service meals, laundry, extra bed fees, and minibar consumptions directly to their room. Front-desk and restaurant staff post these expenses to the open room account managed in [manage guest folios and settle bills](/docs/hotel-stays/manage-guest-folios-settle-bills).

## The Check-out Flow

When guests return keys on their departure date:

1. Open the occupied room card on the Stays grid.
2. Click **Check Out** to review the running folio summary.
3. Review all posted room charges, taxes, and incidental add-ons.
4. Collect outstanding payments via Cash, Credit Card, or UPI.
5. Once the folio balance reaches zero, click **Complete Check-out**.

BusinessKit marks the reservation `checked_out`, finalizes the invoice document, and marks the room card amber (`maintenance / cleaning`), signaling housekeeping to refresh the unit.

## Content / CMS HTML Export

```html
<p>Front-desk check-in and check-out workflows control property access, key issuance, and final payment collection. In BusinessKit, performing check-in <strong>activates room occupancy and initializes a billing folio</strong>, while check-out verifies zero balances, archives the stay, and triggers room cleaning.</p>

<p>Bookings originate from <a href="/docs/hotel-stays/manage-stay-reservations">manage stay reservations</a> and verified guest records in <a href="/docs/hotel-stays/register-booking-guests">register booking guests</a>.</p>

<h2>The Check-in Flow</h2>

<p>When arriving guests present themselves at the reception desk:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Locate the booking in see today's</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the booking in <a href="/docs/hotel-stays/see-today-arrivals-departures">see today's arrivals and departures</a> or search by guest name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Check In to display</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Check In</strong> to display the check-in verification panel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Verify government identification and party size</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify government identification and party size.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Review calculated room charges based</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review calculated room charges based on scheduled nights.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Hand over room keys and click</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Hand over room keys and click <strong>Confirm Check-in</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Check-in Action]
  ├── Reservation: #RES-3921 (Room 204)
  ├── Guest: Catherine Sinclair
  ├── Stay: 3 Nights @ $140.00 / night
  └── System Updates:
        ├── shop_reservations: status -&gt; &#x27;checked_in&#x27;
        ├── shop_locations: status -&gt; &#x27;occupied&#x27;
        └── shop_folios: open new stay folio with room charge lines</code></pre>

<p>The room card on the Stays grid shifts from purple (<code>reserved</code>) to blue (<code>occupied</code>).</p>

<h2>During the Stay: Running Room Charges</h2>

<p>While in-house, guests can charge room service meals, laundry, extra bed fees, and minibar consumptions directly to their room. Front-desk and restaurant staff post these expenses to the open room account managed in <a href="/docs/hotel-stays/manage-guest-folios-settle-bills">manage guest folios and settle bills</a>.</p>

<h2>The Check-out Flow</h2>

<p>When guests return keys on their departure date:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the occupied room card</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the occupied room card on the Stays grid.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Check Out to review</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Check Out</strong> to review the running folio summary.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review all posted room charges</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review all posted room charges, taxes, and incidental add-ons.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Collect outstanding payments via Cash</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Collect outstanding payments via Cash, Credit Card, or UPI.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Once the folio balance reaches zero</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Once the folio balance reaches zero, click <strong>Complete Check-out</strong>.</p>
    </div>
  </div>
</div>

<p>BusinessKit marks the reservation <code>checked_out</code>, finalizes the invoice document, and marks the room card amber (<code>maintenance / cleaning</code>), signaling housekeeping to refresh the unit.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What system changes occur when you check in a guest?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Checking in shifts the reservation status to checked_in, changes the room card to occupied (blue), and opens an active stay folio in shop_folios.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a guest check out if there is an outstanding balance on their room folio?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, BusinessKit requires settling or transferring all open folio charges before completing the checkout action and releasing the room.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens to the room after check-out is complete?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The room status transitions to maintenance or dirty, signaling housekeeping staff to clean and sanitize the room for the next guest.</p>
    </div>
  </div>
</div>
```

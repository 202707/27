---
title: "Complete Stay Cycle"
subtitle: "Guide Guest Arrival Folio Charges and Checkout Billing"
order: 10
app: "hotel-stays"
category: "Recipes"
slug: "check-in-hotel-guest-settle-stay"
seo_title: "Hotel: Step-by-Step Guest Check-In to Final Checkout Settlement"
description: "Follow this complete operational recipe to check in arriving hotel guests, record room incidental charges, and settle checkout folios using BusinessKit Stays."
keywords:
  - "hotel check in recipe"
  - "guest stay settlement workflow"
  - "front desk folio checkout"
  - "hotel reception operations"
faq:
  - q: "Can room charges be collected as an advance deposit upon check-in?"
    a: "Yes, front-desk staff can record an advance deposit on the stay folio during check-in, applying credit toward the final bill."
  - q: "What should you do if an in-house guest requests an extended departure?"
    a: "Modify the reservation departure date in the room drawer, adding the extra night's tariff to the folio after verifying room availability."
  - q: "How does BusinessKit archive completed stay records?"
    a: "When a folio is settled and check-out is confirmed, the reservation state changes to checked_out and the record moves to the completed stays archive."
status: publish
collection: "Recipes"
updated: 2026-11-21
---

Greeting guests smoothly and closing out bills efficiently forms the foundation of great hospitality service. This recipe walks front-desk staff through the **full lifecycle of a guest stay, from verifying reservations and issuing room keys to logging incidentals and settling final checkout statements**.

Rooms and amenities are configured under [set up rooms](/docs/hotel-stays/set-up-rooms).

## Step 1: Verify Reservation and Register Identity

1. Open **Shop** > **Stays** and view the **Reservations** tab or the daily arrivals list.
2. Search and click on the guest's confirmed reservation card.
3. In the reservation drawer, click **+ Add Guest** under [register booking guests](/docs/hotel-stays/register-booking-guests).
4. Request government photo identification (Passport, National ID, or Driver's License).
5. Enter the guest's ID number, nationality, and emergency phone contact.
6. Verify whether any accompanying party members are staying in the room.

```text
Step 1: Guest Arrival & ID Verification
  Reservation: #RES-4102
  Guest: Liam Gallagher (Passport: 89012345A, Ireland)
  Room Assigned: Room 208 (Deluxe King)
  Stay Duration: 3 Nights (Oct 24 - Oct 27)
```

## Step 2: Confirm Check-in and Open Stay Folio

1. Review the room tariff breakdown and advance payment policies.
2. Click **Check In** via [check guests in and out](/docs/hotel-stays/check-guests-in-out).
3. BusinessKit initializes an active stay folio, posts nightly accommodation charges, and marks Room 208 occupied (`blue`) on the property grid.
4. Hand the room keys and welcome booklet to the guest.

## Step 3: Post Incidental Charges During the Stay

As the guest incurs additional expenses on property:

1. Open the occupied Room 208 card on the Stays grid.
2. Click **View Folio** under [manage guest folios and settle bills](/docs/hotel-stays/manage-guest-folios-settle-bills).
3. Click **+ Add Charge**.
4. Select the charge category (such as `Room Service`, `Laundry`, or `Spa`).
5. Enter the description and monetary amount.
6. Click **Post Charge**. The balance due updates immediately.

```text
Running Folio Summary (Room 208):
  ├── Oct 24: Accommodation Night 1 - $130.00
  ├── Oct 25: Accommodation Night 2 - $130.00
  ├── Oct 26: Accommodation Night 3 - $130.00
  ├── Oct 25: Evening Dinner Room Service - $48.50
  ├── Oct 26: Laundry Pressing - $14.00
  ├── Taxes (10%): $45.25
  └── Total Due at Checkout: $497.75
```

## Step 4: Settle Payment and Complete Check-out

1. When the guest approaches the front desk to depart, open the Room 208 folio.
2. Present the itemized folio statement on screen or print a preview copy.
3. Once the guest confirms all items, click **Settle Folio**.
4. Choose the payment method (Cash, Credit Card, or Split Tender).
5. Process the payment transaction and confirm the zero-balance status.
6. Click **Complete Check-out**.
7. Collect room keys and mark the room ready for housekeeping turnover.

## Content / CMS HTML Export

```html
<p>Greeting guests smoothly and closing out bills efficiently forms the foundation of great hospitality service. This recipe walks front-desk staff through the <strong>full lifecycle of a guest stay, from verifying reservations and issuing room keys to logging incidentals and settling final checkout statements</strong>.</p>

<p>Rooms and amenities are configured under <a href="/docs/hotel-stays/set-up-rooms">set up rooms</a>.</p>

<h2>Step 1: Verify Reservation and Register Identity</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Stays and view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Stays</strong> and view the <strong>Reservations</strong> tab or the daily arrivals list.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Search and click on the guest's</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Search and click on the guest's confirmed reservation card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the reservation drawer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the reservation drawer, click <strong>+ Add Guest</strong> under <a href="/docs/hotel-stays/register-booking-guests">register booking guests</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Request government photo identification</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Request government photo identification (Passport, National ID, or Driver's License).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter the guest's ID number</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the guest's ID number, nationality, and emergency phone contact.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Verify whether any accompanying party members</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify whether any accompanying party members are staying in the room.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Step 1: Guest Arrival &amp; ID Verification
  Reservation: #RES-4102
  Guest: Liam Gallagher (Passport: 89012345A, Ireland)
  Room Assigned: Room 208 (Deluxe King)
  Stay Duration: 3 Nights (Oct 24 - Oct 27)</code></pre>

<h2>Step 2: Confirm Check-in and Open Stay Folio</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Review the room tariff breakdown</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the room tariff breakdown and advance payment policies.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Check In via check guests</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Check In</strong> via <a href="/docs/hotel-stays/check-guests-in-out">check guests in and out</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. BusinessKit initializes an active stay folio</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit initializes an active stay folio, posts nightly accommodation charges, and marks Room 208 occupied (<code>blue</code>) on the property grid.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Hand the room keys and welcome</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Hand the room keys and welcome booklet to the guest.</p>
    </div>
  </div>
</div>

<h2>Step 3: Post Incidental Charges During the Stay</h2>

<p>As the guest incurs additional expenses on property:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the occupied Room 208 card</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the occupied Room 208 card on the Stays grid.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click View Folio under manage guest</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>View Folio</strong> under <a href="/docs/hotel-stays/manage-guest-folios-settle-bills">manage guest folios and settle bills</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click + Add Charge</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Charge</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the charge category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the charge category (such as <code>Room Service</code>, <code>Laundry</code>, or <code>Spa</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter the description and monetary amount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the description and monetary amount.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Post Charge</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Post Charge</strong>. The balance due updates immediately.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Running Folio Summary (Room 208):
  ├── Oct 24: Accommodation Night 1 - $130.00
  ├── Oct 25: Accommodation Night 2 - $130.00
  ├── Oct 26: Accommodation Night 3 - $130.00
  ├── Oct 25: Evening Dinner Room Service - $48.50
  ├── Oct 26: Laundry Pressing - $14.00
  ├── Taxes (10%): $45.25
  └── Total Due at Checkout: $497.75</code></pre>

<h2>Step 4: Settle Payment and Complete Check-out</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. When the guest approaches the front</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When the guest approaches the front desk to depart, open the Room 208 folio.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Present the itemized folio statement</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Present the itemized folio statement on screen or print a preview copy.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Once the guest confirms all items</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Once the guest confirms all items, click <strong>Settle Folio</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Choose the payment method</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the payment method (Cash, Credit Card, or Split Tender).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Process the payment transaction and confirm</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Process the payment transaction and confirm the zero-balance status.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Complete Check-out</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Complete Check-out</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Collect room keys and mark</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Collect room keys and mark the room ready for housekeeping turnover.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can room charges be collected as an advance deposit upon check-in?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, front-desk staff can record an advance deposit on the stay folio during check-in, applying credit toward the final bill.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What should you do if an in-house guest requests an extended departure?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Modify the reservation departure date in the room drawer, adding the extra night's tariff to the folio after verifying room availability.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit archive completed stay records?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>When a folio is settled and check-out is confirmed, the reservation state changes to checked_out and the record moves to the completed stays archive.</p>
    </div>
  </div>
</div>
```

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

```html
<p class="lead">Complete operational recipe for welcoming a hotel guest at front desk, logging check-in, tracking stay folio charges, and settling final bill upon departure.</p>
<h2>Step-by-Step Front Desk Sequence</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Front Desk Check-In</strong>
      <p>Verify ID, capture signature on digital registration card, and issue room key.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Post Incidental Charges</strong>
      <p>Route dining, room service, or laundry charges to the active guest folio.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Settle & Check Out</strong>
      <p>Print itemized stay invoice, collect balance via cash/card/UPI, and release room to housekeeping.</p>
    </div>
  </div>
</div>
```

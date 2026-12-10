---
title: "Guest Folios"
subtitle: "Record Incidentals Room Charges and Final Settlements"
order: 8
app: "hotel-stays"
category: "Billing"
slug: "manage-guest-folios-settle-bills"
seo_title: "Hotel: Managing Running Guest Folios and Room Charges"
description: "Manage running hotel guest folios, record room service or laundry incidentals, and settle final checkout invoices across payment methods in BusinessKit."
keywords:
  - "hotel guest folio"
  - "room incidental billing"
  - "stay settlement invoice"
  - "guest check out bill"
faq:
  - q: "What is a hotel guest folio in BusinessKit?"
    a: "A guest folio is a running master tab associated with a reservation that aggregates accommodation tariffs, room service, minibar, and tax charges."
  - q: "Can staff post incidental expenses to a room during the stay?"
    a: "Yes, front-desk and service staff can add charges categorized as room_service, laundry, minibar, or other to the active stay folio at any time."
  - q: "Can a guest folio be settled using multiple payment modes?"
    a: "Yes, BusinessKit supports split settlements, recording partial payments in cash, credit cards, or digital wallets until the balance reaches zero."
status: publish
collection: "Billing"
updated: 2026-11-21
---

A guest folio acts as the financial master tab for an entire guest stay. In BusinessKit, a folio **accumulates accommodation room tariffs, restaurant dining bills, laundry charges, and taxes into a unified statement**, ensuring all incidentals are accounted for before departure.

Nightly room tariffs and date overrides are defined under [set room rates and booking rules](/docs/hotel-stays/set-room-rates-booking-rules).

## Folio Lifecycle and Charge Categories

When a guest reservation is checked in, BusinessKit automatically initializes a stay folio in `shop_folios` with status `open`. Every debit line item is assigned to a specific category:

| Category | Typical Items | Originating Department |
| :--- | :--- | :--- |
| `room_rate` | Nightly room accommodation charges | Automatically generated on check-in |
| `room_service` | Dining, breakfast trays, late-night snacks | Restaurant POS or kitchen terminal |
| `laundry` | Dry cleaning and pressing services | Housekeeping / Laundry service |
| `minibar` | Beverages and snacks consumed in room | Minibar replenishment team |
| `tax` | Statutory GST, VAT, or city tourism tax | Automated calculation rule |
| `other` | Airport transfer, spa treatment, damage fee | Front desk / Concierge desk |

Check-in initialization is handled under [check guests in and out](/docs/hotel-stays/check-guests-in-out).

## Posting an Incidental Charge to a Room Folio

1. Open **Shop** > **Stays** and click on the occupied room card.
2. In the stay slide-over, click **View Folio** to display the running tab.
3. Click **+ Add Charge**.
4. Select the category (such as `Room Service` or `Laundry`).
5. Enter a clear description (for example, `Breakfast Room Service - 2 Omelets & Coffee`).
6. Input the charge amount.
7. Click **Post Charge** to append the line to the folio ledger.

```text
Stay Folio: Room 301 - Catherine Sinclair
  ├── Oct 24: Room Tariff (Night 1) - $140.00
  ├── Oct 25: Room Tariff (Night 2) - $140.00
  ├── Oct 25: Laundry Service (2 Shirts, Pressing) - $18.00
  ├── Oct 26: Minibar Consumption (Sparkling Water) - $6.00
  ├── Taxes & Levies (12%): $36.48
  └── Total Folio Charges: $340.48
```

## Settling the Folio at Checkout

When the guest prepares to depart:

1. Open the room folio and review all itemized lines with the guest.
2. If discrepancies arise, staff can void or adjust erroneous lines before final checkout.
3. Click **Settle Folio**.
4. Choose the tender method or enter split amounts matching [payments on a bill](/docs/shop/payments-on-bill).
5. Confirm the payment transaction.
6. Click **Print Statement** or **Email Folio** to provide the guest with an official receipt.

Upon zero balance confirmation, BusinessKit marks the folio `settled`, archives the reservation record, and updates accounting revenue books.

For a complete front-desk check-in and checkout walkthrough, read [check in a hotel guest and settle their stay](/docs/hotel-stays/check-in-hotel-guest-settle-stay).

## Content / CMS HTML Export

```html
<p>A guest folio acts as the financial master tab for an entire guest stay. In BusinessKit, a folio <strong>accumulates accommodation room tariffs, restaurant dining bills, laundry charges, and taxes into a unified statement</strong>, ensuring all incidentals are accounted for before departure.</p>

<p>Nightly room tariffs and date overrides are defined under <a href="/docs/hotel-stays/set-room-rates-booking-rules">set room rates and booking rules</a>.</p>

<h2>Folio Lifecycle and Charge Categories</h2>

<p>When a guest reservation is checked in, BusinessKit automatically initializes a stay folio in <code>shop_folios</code> with status <code>open</code>. Every debit line item is assigned to a specific category:</p>

<table>
  <thead>
    <tr>
      <th>Category</th>
      <th>Typical Items</th>
      <th>Originating Department</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>room_rate</code></td>
      <td>Nightly room accommodation charges</td>
      <td>Automatically generated on check-in</td>
    </tr>
    <tr>
      <td><code>room_service</code></td>
      <td>Dining, breakfast trays, late-night snacks</td>
      <td>Restaurant POS or kitchen terminal</td>
    </tr>
    <tr>
      <td><code>laundry</code></td>
      <td>Dry cleaning and pressing services</td>
      <td>Housekeeping / Laundry service</td>
    </tr>
    <tr>
      <td><code>minibar</code></td>
      <td>Beverages and snacks consumed in room</td>
      <td>Minibar replenishment team</td>
    </tr>
    <tr>
      <td><code>tax</code></td>
      <td>Statutory GST, VAT, or city tourism tax</td>
      <td>Automated calculation rule</td>
    </tr>
    <tr>
      <td><code>other</code></td>
      <td>Airport transfer, spa treatment, damage fee</td>
      <td>Front desk / Concierge desk</td>
    </tr>
  </tbody>
</table>

<p>Check-in initialization is handled under <a href="/docs/hotel-stays/check-guests-in-out">check guests in and out</a>.</p>

<h2>Posting an Incidental Charge to a Room Folio</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Stays and click</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Stays</strong> and click on the occupied room card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the stay slide-over</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the stay slide-over, click <strong>View Folio</strong> to display the running tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click + Add Charge</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Charge</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the category (such as <code>Room Service</code> or <code>Laundry</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter a clear description</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a clear description (for example, <code>Breakfast Room Service - 2 Omelets &amp; Coffee</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Input the charge amount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Input the charge amount.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Post Charge to append</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Post Charge</strong> to append the line to the folio ledger.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Stay Folio: Room 301 - Catherine Sinclair
  ├── Oct 24: Room Tariff (Night 1) - $140.00
  ├── Oct 25: Room Tariff (Night 2) - $140.00
  ├── Oct 25: Laundry Service (2 Shirts, Pressing) - $18.00
  ├── Oct 26: Minibar Consumption (Sparkling Water) - $6.00
  ├── Taxes &amp; Levies (12%): $36.48
  └── Total Folio Charges: $340.48</code></pre>

<h2>Settling the Folio at Checkout</h2>

<p>When the guest prepares to depart:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the room folio and review</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the room folio and review all itemized lines with the guest.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. If discrepancies arise</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If discrepancies arise, staff can void or adjust erroneous lines before final checkout.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click Settle Folio</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Settle Folio</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Choose the tender method or enter</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the tender method or enter split amounts matching <a href="/docs/shop/payments-on-bill">payments on a bill</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Confirm the payment transaction</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Confirm the payment transaction.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Print Statement or Email Folio</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Print Statement</strong> or <strong>Email Folio</strong> to provide the guest with an official receipt.</p>
    </div>
  </div>
</div>

<p>Upon zero balance confirmation, BusinessKit marks the folio <code>settled</code>, archives the reservation record, and updates accounting revenue books.</p>

<p>For a complete front-desk check-in and checkout walkthrough, read <a href="/docs/hotel-stays/check-in-hotel-guest-settle-stay">check in a hotel guest and settle their stay</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is a hotel guest folio in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A guest folio is a running master tab associated with a reservation that aggregates accommodation tariffs, room service, minibar, and tax charges.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can staff post incidental expenses to a room during the stay?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, front-desk and service staff can add charges categorized as room_service, laundry, minibar, or other to the active stay folio at any time.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a guest folio be settled using multiple payment modes?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit supports split settlements, recording partial payments in cash, credit cards, or digital wallets until the balance reaches zero.</p>
    </div>
  </div>
</div>
```

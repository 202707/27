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

```html
<p class="lead">Aggregate room night tariffs, restaurant orders, minibar charges, laundry services, and spa appointments into a single running guest folio.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Room-Charge Routing</div>
  <p>Waiters and café staff can charge restaurant bills directly to Room 204 with guest signature confirmation.</p>
</div>
```

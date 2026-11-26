---
title: "Guest Profiles"
subtitle: "Record Guest Identification Details and Party Members"
order: 5
app: "hotel-stays"
category: "Reservations"
slug: "register-booking-guests"
seo_title: "Hotel: Registering Guest Details and ID Verification"
description: "Register hotel booking guests, capture government IDs, passport numbers, and party members in BusinessKit for statutory guest registration compliance."
keywords:
  - "hotel guest registration"
  - "guest id verification"
  - "stay party members"
  - "hospitality compliance check in"
faq:
  - q: "What government ID types are supported for guest registration?"
    a: "BusinessKit supports Passport, National ID (such as Aadhaar), Driver's License, and Voter ID documents."
  - q: "Can you register multiple guests under a single room reservation?"
    a: "Yes, you can register all traveling party members on a single reservation while designating one primary guest for billing."
  - q: "Is guest identification information searchable later for return visits?"
    a: "Yes, guest phone numbers and document IDs link to the central contacts directory, speeding up check-in on future return stays."
status: publish
collection: "Reservations"
updated: 2026-11-21
---

Hospitality regulations and local police compliance require accommodations to **record identity proof, nationality, and contact details for all staying guests**. In BusinessKit, front-desk staff can register primary bookers and accompanying party members directly on the reservation record.

Guest registration builds upon room bookings established under [manage stay reservations](/docs/hotel-stays/manage-stay-reservations).

## Guest Record Information

Each guest entered in `shop_booking_guests` includes statutory identification fields:

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Guest Name** | Full legal name matching government ID | Catherine Sinclair |
| **Phone & Email** | Contact coordinates for receipts and folios | `+1 555-0819` / `csinclair@example.com` |
| **ID Type** | Category of official identification presented | Passport, Driver's License, Aadhaar |
| **ID Number** | Unique government document serial number | `P1928374A` |
| **Nationality** | Country of citizenship | United Kingdom, Canada, Australia |
| **Primary Guest** | Toggle designating primary bill payer | Yes (Primary) / No (Party Member) |

## Adding Guests to a Reservation

1. Open **Shop** > **Stays** and navigate to the **Reservations** tab.
2. Click on the targeted guest reservation to open the details slide-over.
3. Scroll to the **Guests** section and click **+ Add Guest**.
4. Enter the guest's legal full name.
5. Input phone number and email address.
6. Select the **ID Type** from the dropdown menu.
7. Enter the document serial number and specify nationality.
8. If this guest is the principal booking contact responsible for room charges, toggle **Primary Guest**.
9. Click **Save Guest**.

```text
[Reservation #RES-4091]
  ├── Primary Guest: Catherine Sinclair (Passport: P1928374A, UK)
  └── Accompanying Guest: David Sinclair (Passport: P9821734B, UK)
```

## Compliance and Fast Returns

When returning guests visit your property, entering their phone number or government document ID pre-fills their contact record. Front-desk staff verify existing credentials and attach the profile to the new stay without retyping identity records.

With guest identification recorded, receptionists proceed to [check guests in and out](/docs/hotel-stays/check-guests-in-out) and open room tabs in [manage guest folios and settle bills](/docs/hotel-stays/manage-guest-folios-settle-bills).

To follow a complete arrival and registration procedure, review [check in a hotel guest and settle their stay](/docs/hotel-stays/check-in-hotel-guest-settle-stay).

```html
<p class="lead">Capture primary guest contact details, store national ID / passport records for police compliance, and record repeat guest preferences.</p>
<h2>Regulatory Compliance Details</h2>
<p>Maintain government-mandated guest registers including nationality, passport/Aadhaar number, arrival from city, and departure destination.</p>
```

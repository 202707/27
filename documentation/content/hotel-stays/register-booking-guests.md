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

## Content / CMS HTML Export

```html
<p>Hospitality regulations and local police compliance require accommodations to <strong>record identity proof, nationality, and contact details for all staying guests</strong>. In BusinessKit, front-desk staff can register primary bookers and accompanying party members directly on the reservation record.</p>

<p>Guest registration builds upon room bookings established under <a href="/docs/hotel-stays/manage-stay-reservations">manage stay reservations</a>.</p>

<h2>Guest Record Information</h2>

<p>Each guest entered in <code>shop_booking_guests</code> includes statutory identification fields:</p>

<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Guest Name</strong></td>
      <td>Full legal name matching government ID</td>
      <td>Catherine Sinclair</td>
    </tr>
    <tr>
      <td><strong>Phone &amp; Email</strong></td>
      <td>Contact coordinates for receipts and folios</td>
      <td><code>+1 555-0819</code> / <code>csinclair@example.com</code></td>
    </tr>
    <tr>
      <td><strong>ID Type</strong></td>
      <td>Category of official identification presented</td>
      <td>Passport, Driver's License, Aadhaar</td>
    </tr>
    <tr>
      <td><strong>ID Number</strong></td>
      <td>Unique government document serial number</td>
      <td><code>P1928374A</code></td>
    </tr>
    <tr>
      <td><strong>Nationality</strong></td>
      <td>Country of citizenship</td>
      <td>United Kingdom, Canada, Australia</td>
    </tr>
    <tr>
      <td><strong>Primary Guest</strong></td>
      <td>Toggle designating primary bill payer</td>
      <td>Yes (Primary) / No (Party Member)</td>
    </tr>
  </tbody>
</table>

<h2>Adding Guests to a Reservation</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Stays and navigate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Stays</strong> and navigate to the <strong>Reservations</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click on the targeted guest reservation</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click on the targeted guest reservation to open the details slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Scroll to the Guests section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Scroll to the <strong>Guests</strong> section and click <strong>+ Add Guest</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the guest's legal full name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the guest's legal full name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Input phone number and email address</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Input phone number and email address.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select the ID Type</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>ID Type</strong> from the dropdown menu.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter the document serial number</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the document serial number and specify nationality.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. If this guest is the principal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If this guest is the principal booking contact responsible for room charges, toggle <strong>Primary Guest</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Save Guest</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Guest</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Reservation #RES-4091]
  ├── Primary Guest: Catherine Sinclair (Passport: P1928374A, UK)
  └── Accompanying Guest: David Sinclair (Passport: P9821734B, UK)</code></pre>

<h2>Compliance and Fast Returns</h2>

<p>When returning guests visit your property, entering their phone number or government document ID pre-fills their contact record. Front-desk staff verify existing credentials and attach the profile to the new stay without retyping identity records.</p>

<p>With guest identification recorded, receptionists proceed to <a href="/docs/hotel-stays/check-guests-in-out">check guests in and out</a> and open room tabs in <a href="/docs/hotel-stays/manage-guest-folios-settle-bills">manage guest folios and settle bills</a>.</p>

<p>To follow a complete arrival and registration procedure, review <a href="/docs/hotel-stays/check-in-hotel-guest-settle-stay">check in a hotel guest and settle their stay</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What government ID types are supported for guest registration?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit supports Passport, National ID (such as Aadhaar), Driver's License, and Voter ID documents.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you register multiple guests under a single room reservation?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can register all traveling party members on a single reservation while designating one primary guest for billing.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Is guest identification information searchable later for return visits?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, guest phone numbers and document IDs link to the central contacts directory, speeding up check-in on future return stays.</p>
    </div>
  </div>
</div>
```

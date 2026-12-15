---
title: "Arrivals & Departures"
subtitle: "Monitor Daily Check-Ins Check-Outs and Stayovers"
order: 7
app: "hotel-stays"
category: "Reservations"
slug: "see-today-arrivals-departures"
seo_title: "Hotel: Managing Daily Arrivals, Departures, and Housekeeping"
description: "Monitor daily hotel guest check-ins, departures, stayovers, and in-house counts in BusinessKit to streamline reception shifts and housekeeping schedules."
keywords:
  - "hotel arrivals departures"
  - "daily check in list"
  - "housekeeping stayovers"
  - "front desk shift summary"
faq:
  - q: "What metrics are included in the daily Stays summary dashboard?"
    a: "The dashboard summarizes Expected Arrivals, Expected Departures, Continuing Stayovers, and Total In-House Guests for the current calendar date."
  - q: "Can receptionists execute check-in directly from the Arrivals list?"
    a: "Yes, each arrival row includes an actionable Check In button that opens the identity verification and key issuance modal."
  - q: "How do departure lists help housekeeping staff prioritize room turnover?"
    a: "Housekeeping supervisors filter departure lists to identify rooms vacating before noon, scheduling cleaning teams for immediate turnover."
status: publish
collection: "Reservations"
updated: 2026-11-21
---

The daily Stays summary dashboard provides front-desk receptionists and housekeeping supervisors with an **instant snapshot of all operational guest movements occurring during the current shift**. It tracks scheduled arrivals, impending departures, and continuing stayovers.

Daily movements update live as staff execute actions through [check guests in and out](/docs/hotel-stays/check-guests-in-out).

## The Daily Operations Dashboard

To view today's movement metrics, open **Shop** > **Stays** and click the **Today** sub-navigation tab:

```text
Shop > Stays > Today Summary
  ├── [Arrivals (4)]      -> Guests scheduled to check in today
  ├── [Departures (3)]    -> In-house guests scheduled to check out today
  ├── [Stayovers (8)]     -> Guests remaining through tomorrow or later
  └── [In-House (11)]     -> Total rooms currently occupied on property
```

| Movement Metric | Operational Significance | Action Triggered |
| :--- | :--- | :--- |
| **Arrivals** | Confirmed reservations landing today | Prepare key cards, verify identity in [manage stay reservations](/docs/hotel-stays/manage-stay-reservations) |
| **Departures** | Guests vacating rooms today | Review open folios, settle balances, inspect rooms |
| **Stayovers** | Continuing multi-night reservations | Schedule daily linen change and room touch-up |
| **In-House** | Total active guest occupancy | Coordinate breakfast counts and parking capacity |

## Reviewing the Arrivals List

The **Arrivals** section lists incoming parties sorted by estimated arrival time. Each entry details:
1. **Guest Name & Phone**: Quick contact reference for delayed flights or directions.
2. **Room Allocation**: Assigned suite or lodging unit.
3. **Party Size**: Number of guests arriving.
4. **Channel Tag**: Direct booking, Airbnb, or OTA channel.
5. **One-Click Check-in**: A prominent button launching the check-in modal.

## Prioritizing Departures for Housekeeping

The **Departures** section highlights vacating guests:
- **Pending Checkout**: Guests who have not yet returned keys. Staff can verify expected departure times.
- **Completed Checkout**: Guests whose folios have settled to zero. The associated room status switches to dirty, notifying cleaners to sanitize the room.

To analyze long-term trends across arrivals and room demand, consult [understand occupancy and revenue](/docs/hotel-stays/understand-occupancy-revenue).

For step-by-step receptionist instructions, follow [check in a hotel guest and settle their stay](/docs/hotel-stays/check-in-hotel-guest-settle-stay).

## Content / CMS HTML Export

```html
<p>The daily Stays summary dashboard provides front-desk receptionists and housekeeping supervisors with an <strong>instant snapshot of all operational guest movements occurring during the current shift</strong>. It tracks scheduled arrivals, impending departures, and continuing stayovers.</p>

<p>Daily movements update live as staff execute actions through <a href="/docs/hotel-stays/check-guests-in-out">check guests in and out</a>.</p>

<h2>The Daily Operations Dashboard</h2>

<p>To view today's movement metrics, open <strong>Shop</strong> &gt; <strong>Stays</strong> and click the <strong>Today</strong> sub-navigation tab:</p>

<pre><code class="language-plaintext">Shop &gt; Stays &gt; Today Summary
  ├── [Arrivals (4)]      -&gt; Guests scheduled to check in today
  ├── [Departures (3)]    -&gt; In-house guests scheduled to check out today
  ├── [Stayovers (8)]     -&gt; Guests remaining through tomorrow or later
  └── [In-House (11)]     -&gt; Total rooms currently occupied on property</code></pre>

<table>
  <thead>
    <tr>
      <th>Movement Metric</th>
      <th>Operational Significance</th>
      <th>Action Triggered</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Arrivals</strong></td>
      <td>Confirmed reservations landing today</td>
      <td>Prepare key cards, verify identity in <a href="/docs/hotel-stays/manage-stay-reservations">manage stay reservations</a></td>
    </tr>
    <tr>
      <td><strong>Departures</strong></td>
      <td>Guests vacating rooms today</td>
      <td>Review open folios, settle balances, inspect rooms</td>
    </tr>
    <tr>
      <td><strong>Stayovers</strong></td>
      <td>Continuing multi-night reservations</td>
      <td>Schedule daily linen change and room touch-up</td>
    </tr>
    <tr>
      <td><strong>In-House</strong></td>
      <td>Total active guest occupancy</td>
      <td>Coordinate breakfast counts and parking capacity</td>
    </tr>
  </tbody>
</table>

<h2>Reviewing the Arrivals List</h2>

<p>The <strong>Arrivals</strong> section lists incoming parties sorted by estimated arrival time. Each entry details:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Guest Name &amp; Phone</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Guest Name &amp; Phone</strong>: Quick contact reference for delayed flights or directions.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Room Allocation</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Room Allocation</strong>: Assigned suite or lodging unit.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Party Size</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Party Size</strong>: Number of guests arriving.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Channel Tag</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Channel Tag</strong>: Direct booking, Airbnb, or OTA channel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. One-Click Check-in</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>One-Click Check-in</strong>: A prominent button launching the check-in modal.</p>
    </div>
  </div>
</div>

<h2>Prioritizing Departures for Housekeeping</h2>

<p>The <strong>Departures</strong> section highlights vacating guests:</p>

<ul>
  <li><strong>Pending Checkout</strong>: Guests who have not yet returned keys. Staff can verify expected departure times.</li>
  <li><strong>Completed Checkout</strong>: Guests whose folios have settled to zero. The associated room status switches to dirty, notifying cleaners to sanitize the room.</li>
</ul>

<p>To analyze long-term trends across arrivals and room demand, consult <a href="/docs/hotel-stays/understand-occupancy-revenue">understand occupancy and revenue</a>.</p>

<p>For step-by-step receptionist instructions, follow <a href="/docs/hotel-stays/check-in-hotel-guest-settle-stay">check in a hotel guest and settle their stay</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What metrics are included in the daily Stays summary dashboard?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The dashboard summarizes Expected Arrivals, Expected Departures, Continuing Stayovers, and Total In-House Guests for the current calendar date.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can receptionists execute check-in directly from the Arrivals list?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, each arrival row includes an actionable Check In button that opens the identity verification and key issuance modal.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do departure lists help housekeeping staff prioritize room turnover?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Housekeeping supervisors filter departure lists to identify rooms vacating before noon, scheduling cleaning teams for immediate turnover.</p>
    </div>
  </div>
</div>
```

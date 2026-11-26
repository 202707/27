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

```html
<p class="lead">Front desk daily dashboard displaying expected guest check-ins, scheduled check-outs, stay-over extensions, and room cleaning queues.</p>
<h2>Daily Operations Board</h2>
<table>
  <thead>
    <tr>
      <th>Operational Bucket</th>
      <th>Key Focus</th>
      <th>Target Status</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Today's Arrivals</strong></td>
      <td>Ensure assigned rooms are inspected and clean before check-in time</td>
      <td>Clean / Ready</td>
    </tr>
    <tr>
      <td><strong>Today's Departures</strong></td>
      <td>Reconcile minibar and restaurant tabs before guest departs</td>
      <td>Folio Zeroed</td>
    </tr>
    <tr>
      <td><strong>Stay-Overs</strong></td>
      <td>Schedule daily housekeeping and towel refreshment</td>
      <td>Occupied / Serviced</td>
    </tr>
  </tbody>
</table>
```

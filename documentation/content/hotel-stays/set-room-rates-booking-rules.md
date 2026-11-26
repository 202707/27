---
title: "Rates & Rules"
subtitle: "Configure Nightly Tariffs Seasonal Overrides and Rules"
order: 2
app: "hotel-stays"
category: "Rooms & Rates"
slug: "set-room-rates-booking-rules"
seo_title: "Hotel: Configuring Seasonal Room Rates and Booking Rules"
description: "Set nightly room rates, holiday price overrides, minimum length of stay, and check-in or check-out hours in BusinessKit for hotels and vacation rentals."
keywords:
  - "hotel room rates"
  - "seasonal price overrides"
  - "stay booking rules"
  - "minimum length of stay"
faq:
  - q: "How do date-specific rate overrides work in BusinessKit?"
    a: "Date overrides take precedence over standard base rates for specific calendar dates, allowing holiday surcharges and weekend pricing without altering base tariffs."
  - q: "Can you enforce a minimum stay duration for peak festival seasons?"
    a: "Yes, you can configure minimum nights rules globally or per room, rejecting reservation attempts shorter than the required duration."
  - q: "Where are default check-in and check-out times configured?"
    a: "Standard check-in and check-out hours are stored in the room booking rules JSON config and print directly on guest confirmation receipts."
status: publish
collection: "Rooms & Rates"
updated: 2026-11-21
---

Dynamic room pricing and clear booking policies prevent undercharging during peak seasons and protect your property against scheduling disruptions. In BusinessKit, hoteliers can **define base nightly tariffs, calendar date rate overrides, and operational length-of-stay rules**, ensuring consistent reservation quotes.

Lodging units and base room capacities are configured under [set up rooms](/docs/hotel-stays/set-up-rooms).

## Pricing Hierarchy

When BusinessKit calculates total room charges for a guest reservation, it evaluates rates night by night:

$$\text{Total Room Charge} = \sum_{d = \text{Check-in}}^{\text{Check-out}-1} \text{Nightly Rate}(d)$$

1. **Date Override**: If a specific date exists in the room's rate overrides calendar (such as New Year's Eve), BusinessKit uses that custom figure.
2. **Standard Base Rate**: If no date override is defined, BusinessKit applies the standard room base nightly rate.

```text
Reservation: Dec 30 to Jan 2 (3 Nights)
  ├── Dec 30 (Base Rate): $150.00
  ├── Dec 31 (Holiday Override): $280.00
  ├── Jan 01 (Holiday Override): $240.00
  └── Total Room Charge: $670.00
```

## Configuring Date Rate Overrides

1. Open **Shop** > **Stays** and click on the targeted room card.
2. Click **Rate Calendar** to open the interactive monthly calendar view.
3. Select individual dates or drag across date ranges (such as peak summer weekends).
4. Enter the revised nightly tariff in the rate input field.
5. Click **Apply Rate Overrides**.
6. Click **Save Calendar** to commit the updates to `shop_locations`.

## Defining Booking Rules and Policies

Beyond pricing, each lodging unit supports operational parameters that govern guest stays:

| Rule Setting | Description | Example |
| :--- | :--- | :--- |
| **Minimum Nights** | Minimum booking duration required | `2 nights` (Weekend rule) |
| **Maximum Nights** | Upper limit on continuous occupancy | `30 nights` |
| **Check-in Time** | Earliest standard guest check-in hour | `14:00` (2:00 PM) |
| **Check-out Time** | Latest standard departure hour | `11:00` (11:00 AM) |
| **House Rules** | Property policies printed on vouchers | "No smoking, quiet hours after 22:00" |

To update these policies:
1. Open the room editor and scroll to **Booking Rules**.
2. Set the minimum nights threshold and standard arrival and departure hours.
3. Enter house rule summaries.
4. Click **Save Rules**.

These nightly rates calculate room charges automatically when booking reservations in [manage stay reservations](/docs/hotel-stays/manage-stay-reservations) and posting stay folios under [manage guest folios and settle bills](/docs/hotel-stays/manage-guest-folios-settle-bills).

To sync your availability calendar with external online travel agencies, configure [sync room calendars with booking sites (iCal)](/docs/hotel-stays/sync-room-calendars-with-booking-sites).

```html
<p class="lead">Set seasonal weekday/weekend tariff rates, define minimum stay requirements during holiday rushes, and configure advance deposit rules.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Dynamic Seasonal Tariffs</div>
  <p>Set custom date ranges for holiday peaks with automatic multiplier rates across room types.</p>
</div>
```

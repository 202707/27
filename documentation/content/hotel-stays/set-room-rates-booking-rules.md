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

## Content / CMS HTML Export

```html
<p>Dynamic room pricing and clear booking policies prevent undercharging during peak seasons and protect your property against scheduling disruptions. In BusinessKit, hoteliers can <strong>define base nightly tariffs, calendar date rate overrides, and operational length-of-stay rules</strong>, ensuring consistent reservation quotes.</p>

<p>Lodging units and base room capacities are configured under <a href="/docs/hotel-stays/set-up-rooms">set up rooms</a>.</p>

<h2>Pricing Hierarchy</h2>

<p>When BusinessKit calculates total room charges for a guest reservation, it evaluates rates night by night:</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Formula:</strong> <code>Total Room Charge = \sum_{d = Check-in}^{Check-out-1} Nightly Rate(d)</code></p>
  </div>
</div>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Date Override</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Date Override</strong>: If a specific date exists in the room's rate overrides calendar (such as New Year's Eve), BusinessKit uses that custom figure.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Standard Base Rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Standard Base Rate</strong>: If no date override is defined, BusinessKit applies the standard room base nightly rate.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Reservation: Dec 30 to Jan 2 (3 Nights)
  ├── Dec 30 (Base Rate): $150.00
  ├── Dec 31 (Holiday Override): $280.00
  ├── Jan 01 (Holiday Override): $240.00
  └── Total Room Charge: $670.00</code></pre>

<h2>Configuring Date Rate Overrides</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Stays and click</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Stays</strong> and click on the targeted room card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Rate Calendar to open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Rate Calendar</strong> to open the interactive monthly calendar view.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select individual dates or drag across</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select individual dates or drag across date ranges (such as peak summer weekends).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the revised nightly tariff</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the revised nightly tariff in the rate input field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Apply Rate Overrides</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Apply Rate Overrides</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Save Calendar to commit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Calendar</strong> to commit the updates to <code>shop_locations</code>.</p>
    </div>
  </div>
</div>

<h2>Defining Booking Rules and Policies</h2>

<p>Beyond pricing, each lodging unit supports operational parameters that govern guest stays:</p>

<table>
  <thead>
    <tr>
      <th>Rule Setting</th>
      <th>Description</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Minimum Nights</strong></td>
      <td>Minimum booking duration required</td>
      <td><code>2 nights</code> (Weekend rule)</td>
    </tr>
    <tr>
      <td><strong>Maximum Nights</strong></td>
      <td>Upper limit on continuous occupancy</td>
      <td><code>30 nights</code></td>
    </tr>
    <tr>
      <td><strong>Check-in Time</strong></td>
      <td>Earliest standard guest check-in hour</td>
      <td><code>14:00</code> (2:00 PM)</td>
    </tr>
    <tr>
      <td><strong>Check-out Time</strong></td>
      <td>Latest standard departure hour</td>
      <td><code>11:00</code> (11:00 AM)</td>
    </tr>
    <tr>
      <td><strong>House Rules</strong></td>
      <td>Property policies printed on vouchers</td>
      <td>"No smoking, quiet hours after 22:00"</td>
    </tr>
  </tbody>
</table>

<p>To update these policies:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the room editor and scroll</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the room editor and scroll to <strong>Booking Rules</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Set the minimum nights threshold</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the minimum nights threshold and standard arrival and departure hours.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter house rule summaries</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter house rule summaries.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Save Rules</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Rules</strong>.</p>
    </div>
  </div>
</div>

<p>These nightly rates calculate room charges automatically when booking reservations in <a href="/docs/hotel-stays/manage-stay-reservations">manage stay reservations</a> and posting stay folios under <a href="/docs/hotel-stays/manage-guest-folios-settle-bills">manage guest folios and settle bills</a>.</p>

<p>To sync your availability calendar with external online travel agencies, configure <a href="/docs/hotel-stays/sync-room-calendars-with-booking-sites">sync room calendars with booking sites (iCal)</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do date-specific rate overrides work in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Date overrides take precedence over standard base rates for specific calendar dates, allowing holiday surcharges and weekend pricing without altering base tariffs.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you enforce a minimum stay duration for peak festival seasons?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can configure minimum nights rules globally or per room, rejecting reservation attempts shorter than the required duration.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where are default check-in and check-out times configured?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Standard check-in and check-out hours are stored in the room booking rules JSON config and print directly on guest confirmation receipts.</p>
    </div>
  </div>
</div>
```

---
title: "Calendar Sync (iCal)"
subtitle: "Synchronize Room Availability Across Online Travel Channels"
order: 3
app: "hotel-stays"
category: "Rooms & Rates"
slug: "sync-room-calendars-with-booking-sites"
seo_title: "Hotel: Syncing Room Availability with Booking Portals (iCal)"
description: "Synchronize room availability with Airbnb, Booking.com, and VRBO using two-way iCal calendar feeds in BusinessKit to eliminate costly double bookings."
keywords:
  - "ical calendar sync"
  - "airbnb calendar import"
  - "booking com calendar feed"
  - "channel manager ical"
faq:
  - q: "What is an iCal calendar feed in hotel management?"
    a: "An iCal feed is a standard calendar URL that exports room reservation dates and blocks across platforms like Airbnb, VRBO, and Google Calendar."
  - q: "How does BusinessKit prevent double bookings across external channels?"
    a: "When an external booking imports via iCal, BusinessKit blocks those dates in shop_reservations, preventing local front-desk staff from booking that room."
  - q: "Does iCal synchronization transmit guest contact details and prices?"
    a: "No, standard iCal feeds only exchange blocked dates and booking status; guest identity and payment information remain in the source OTA portal."
status: publish
collection: "Rooms & Rates"
updated: 2026-11-21
---

Listing your properties across multiple Online Travel Agencies (OTAs) such as Airbnb, Booking.com, and VRBO expands occupancy but introduces the risk of calendar clashes. BusinessKit provides **two-way iCal synchronization to export local bookings and import external reservation blocks**, keeping all calendars aligned.

Physical rooms and suites are set up under [set up rooms](/docs/hotel-stays/set-up-rooms).

## How iCal Calendar Sync Operates

The iCal synchronization architecture functions through two complementary data streams:

```text
[BusinessKit Stays] ── Export iCal URL ──> [Airbnb / Booking.com]
(Blocks OTA dates when front-desk books room locally)

[Airbnb / Booking.com] ── Import iCal Feed ──> [BusinessKit Stays]
(Blocks Stays grid dates when an online traveler books)
```

| Stream | Direction | Function |
| :--- | :--- | :--- |
| **Export Feed** | BusinessKit to OTA | Provides a unique web URL that OTAs poll to block dates booked by direct walk-in guests |
| **Import Feed** | OTA to BusinessKit | Ingests `.ics` calendar files from OTAs to record external reservation holds in your profile DB |

## Exporting Your BusinessKit Calendar to OTAs

1. Navigate to **Shop** > **Stays** and select the target room.
2. In the room details slide-over, locate the **Channel Sync (iCal)** section.
3. Click **Copy iCal Export URL** to copy the secure calendar endpoint.
4. Log into your OTA host portal (such as Airbnb Host Dashboard or Booking.com Extranet).
5. Navigate to **Pricing and Availability** > **Sync Calendars** > **Import Calendar**.
6. Paste the copied BusinessKit URL and give it a label (such as `BusinessKit Local Bookings`).
7. Save the configuration. The OTA will poll this link periodically to block local bookings.

## Importing OTA Calendars into BusinessKit

1. In your OTA host dashboard, locate the calendar export option and copy their `.ics` feed URL.
2. Return to BusinessKit and open the target room's **Channel Sync** panel.
3. Click **+ Add External Calendar**.
4. Select the channel provider (`Airbnb`, `Booking.com`, `VRBO`, or `Custom`).
5. Paste the external calendar URL into the feed address field.
6. Click **Sync Now** to execute the initial import.

BusinessKit fetches the calendar file, parses event blocks, and inserts `hold` or `confirmed` records into `shop_reservations` with source channel tags.

Imported bookings display the OTA name on reservation cards managed under [manage stay reservations](/docs/hotel-stays/manage-stay-reservations).

Arriving OTA guests appear automatically in daily check-in lists visible on [see today's arrivals and departures](/docs/hotel-stays/see-today-arrivals-departures).

For operational reception workflows, follow [check in a hotel guest and settle their stay](/docs/hotel-stays/check-in-hotel-guest-settle-stay).

## Content / CMS HTML Export

```html
<p>Listing your properties across multiple Online Travel Agencies (OTAs) such as Airbnb, Booking.com, and VRBO expands occupancy but introduces the risk of calendar clashes. BusinessKit provides <strong>two-way iCal synchronization to export local bookings and import external reservation blocks</strong>, keeping all calendars aligned.</p>

<p>Physical rooms and suites are set up under <a href="/docs/hotel-stays/set-up-rooms">set up rooms</a>.</p>

<h2>How iCal Calendar Sync Operates</h2>

<p>The iCal synchronization architecture functions through two complementary data streams:</p>

<pre><code class="language-plaintext">[BusinessKit Stays] ── Export iCal URL ──&gt; [Airbnb / Booking.com]
(Blocks OTA dates when front-desk books room locally)

[Airbnb / Booking.com] ── Import iCal Feed ──&gt; [BusinessKit Stays]
(Blocks Stays grid dates when an online traveler books)</code></pre>

<table>
  <thead>
    <tr>
      <th>Stream</th>
      <th>Direction</th>
      <th>Function</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Export Feed</strong></td>
      <td>BusinessKit to OTA</td>
      <td>Provides a unique web URL that OTAs poll to block dates booked by direct walk-in guests</td>
    </tr>
    <tr>
      <td><strong>Import Feed</strong></td>
      <td>OTA to BusinessKit</td>
      <td>Ingests <code>.ics</code> calendar files from OTAs to record external reservation holds in your profile DB</td>
    </tr>
  </tbody>
</table>

<h2>Exporting Your BusinessKit Calendar to OTAs</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Stays</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Stays</strong> and select the target room.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the room details slide-over</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the room details slide-over, locate the <strong>Channel Sync (iCal)</strong> section.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click Copy iCal Export URL</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Copy iCal Export URL</strong> to copy the secure calendar endpoint.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Log into your OTA host portal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Log into your OTA host portal (such as Airbnb Host Dashboard or Booking.com Extranet).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Navigate to Pricing and Availability &gt;</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Pricing and Availability</strong> &gt; <strong>Sync Calendars</strong> &gt; <strong>Import Calendar</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Paste the copied BusinessKit URL</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Paste the copied BusinessKit URL and give it a label (such as <code>BusinessKit Local Bookings</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Save the configuration</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Save the configuration. The OTA will poll this link periodically to block local bookings.</p>
    </div>
  </div>
</div>

<h2>Importing OTA Calendars into BusinessKit</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In your OTA host dashboard</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In your OTA host dashboard, locate the calendar export option and copy their <code>.ics</code> feed URL.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Return to BusinessKit and open</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Return to BusinessKit and open the target room's <strong>Channel Sync</strong> panel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click + Add External Calendar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add External Calendar</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the channel provider</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the channel provider (<code>Airbnb</code>, <code>Booking.com</code>, <code>VRBO</code>, or <code>Custom</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Paste the external calendar URL</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Paste the external calendar URL into the feed address field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Sync Now to execute</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Sync Now</strong> to execute the initial import.</p>
    </div>
  </div>
</div>

<p>BusinessKit fetches the calendar file, parses event blocks, and inserts <code>hold</code> or <code>confirmed</code> records into <code>shop_reservations</code> with source channel tags.</p>

<p>Imported bookings display the OTA name on reservation cards managed under <a href="/docs/hotel-stays/manage-stay-reservations">manage stay reservations</a>.</p>

<p>Arriving OTA guests appear automatically in daily check-in lists visible on <a href="/docs/hotel-stays/see-today-arrivals-departures">see today's arrivals and departures</a>.</p>

<p>For operational reception workflows, follow <a href="/docs/hotel-stays/check-in-hotel-guest-settle-stay">check in a hotel guest and settle their stay</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is an iCal calendar feed in hotel management?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An iCal feed is a standard calendar URL that exports room reservation dates and blocks across platforms like Airbnb, VRBO, and Google Calendar.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit prevent double bookings across external channels?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>When an external booking imports via iCal, BusinessKit blocks those dates in shop_reservations, preventing local front-desk staff from booking that room.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does iCal synchronization transmit guest contact details and prices?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, standard iCal feeds only exchange blocked dates and booking status; guest identity and payment information remain in the source OTA portal.</p>
    </div>
  </div>
</div>
```

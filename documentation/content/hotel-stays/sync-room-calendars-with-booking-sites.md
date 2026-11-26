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

```html
<p class="lead">Synchronize live room availability with online travel agents (OTAs) such as Airbnb and Booking.com using standard two-way iCal feeds.</p>
<h2>Sync Architecture</h2>
<ul>
  <li><strong>Export Feed:</strong> BusinessKit generates an iCal URL for each room to block booked dates on OTAs.</li>
  <li><strong>Import Feed:</strong> Paste OTA calendar links into BusinessKit to block rooms when booked online.</li>
</ul>
```

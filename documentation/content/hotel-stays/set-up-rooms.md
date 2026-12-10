---
title: "Set Up Rooms"
subtitle: "Configure Hotel Rooms Suites and Villas"
order: 1
app: "hotel-stays"
category: "Rooms & Rates"
slug: "set-up-rooms"
seo_title: "Hotel: Setting Up Rooms, Suites, and Amenities"
description: "Configure hotel rooms, suites, villas, amenities, and guest capacities in BusinessKit for boutique hotels, resorts, homestays, and vacation rental properties."
keywords:
  - "hotel room setup"
  - "lodging unit management"
  - "resort suite inventory"
  - "stay amenities configuration"
faq:
  - q: "What accommodation types can be configured in BusinessKit?"
    a: "You can configure individual hotel rooms, luxury suites, standalone holiday villas, serviced apartments, and shared hostel dorm beds."
  - q: "Can you assign visual amenities to rooms?"
    a: "Yes, you can tag each room with amenities such as Air Conditioning, Free WiFi, King Bed, Ocean View, Kitchenette, or Balcony."
  - q: "What room statuses are tracked on the lodging grid?"
    a: "Rooms transition through Available, Occupied, Reserved, Maintenance, and Blocked statuses with visual color badges."
status: publish
collection: "Rooms & Rates"
updated: 2026-11-21
---

BusinessKit lets hoteliers, boutique resort operators, and villa hosts **create and manage lodging units with room capacities, base tariffs, and visual amenities**. Rooms appear as interactive cards on the lodging grid, giving front desk staff real-time visibility over room availability.

Configured rooms link directly to [set room rates and booking rules](/docs/hotel-stays/set-room-rates-booking-rules).

## Room Attributes Overview

Lodging units stored in `shop_locations` with location type `room` include operational fields for housekeeping and reservations:

| Attribute | Purpose | Example |
| :--- | :--- | :--- |
| **Room Name & Number** | Physical guest unit identifier | Room 204, Sunset Villa, Garden Suite |
| **Floor / Wing** | Building zone for housekeeping routing | 2nd Floor, East Wing, Beachfront Block |
| **Guest Capacity** | Maximum adult and child occupancy | 2 Adults, 4 Guests (Family Suite) |
| **Base Nightly Rate** | Standard weekday tariff before overrides | $120.00 / night |
| **Amenities** | Scored features displayed on check-in cards | AC, WiFi, Ocean View, King Bed |
| **Room Status** | Live operational state | Available, Occupied, Reserved, Blocked |

## Adding a Room to Your Property

1. Open **Shop** > **Stays** from the main navigation sidebar.
2. Ensure you are viewing the **Rooms** overview tab.
3. Click **+ Add Room** in the upper toolbar to open the creation drawer.
4. Enter the room title (such as `Deluxe Ocean View`) and physical room number (such as `301`).
5. Select or enter the building wing or floor name.
6. Specify the maximum guest capacity.
7. Enter the default base nightly rate.
8. Check relevant amenity tags to aid receptionists during telephone reservations.
9. Click **Save Room** to add the unit to your property grid.

```text
[Shop] > [Stays] > [+ Add Room]
  ├── Name: Sunset Villa
  ├── Number: V-02
  ├── Wing: Beachfront Block
  ├── Capacity: 4 Guests
  ├── Base Rate: $350.00 / night
  └── Amenities: ["Private Pool", "WiFi", "Kitchenette", "Sea View"]
```

## Monitoring Room Housekeeping and Status

The Stays grid provides color-coded cards representing physical units:

- **Available (Green)**: Cleaned, inspected, and ready for immediate guest check-in.
- **Occupied (Blue)**: Guest is actively staying in the room with an open stay folio.
- **Reserved (Purple)**: An upcoming reservation is confirmed for today or future dates.
- **Maintenance (Amber)**: Blocked for deep cleaning, plumbing repair, or seasonal renovation.

Clicking any occupied room opens the stay details drawer to review guest folios or execute [check guests in and out](/docs/hotel-stays/check-guests-in-out).

To manage bookings across future dates, proceed to [manage stay reservations](/docs/hotel-stays/manage-stay-reservations).

For a complete front-desk operational guide, follow [check in a hotel guest and settle their stay](/docs/hotel-stays/check-in-hotel-guest-settle-stay).

## Content / CMS HTML Export

```html
<p>BusinessKit lets hoteliers, boutique resort operators, and villa hosts <strong>create and manage lodging units with room capacities, base tariffs, and visual amenities</strong>. Rooms appear as interactive cards on the lodging grid, giving front desk staff real-time visibility over room availability.</p>

<p>Configured rooms link directly to <a href="/docs/hotel-stays/set-room-rates-booking-rules">set room rates and booking rules</a>.</p>

<h2>Room Attributes Overview</h2>

<p>Lodging units stored in <code>shop_locations</code> with location type <code>room</code> include operational fields for housekeeping and reservations:</p>

<table>
  <thead>
    <tr>
      <th>Attribute</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Room Name &amp; Number</strong></td>
      <td>Physical guest unit identifier</td>
      <td>Room 204, Sunset Villa, Garden Suite</td>
    </tr>
    <tr>
      <td><strong>Floor / Wing</strong></td>
      <td>Building zone for housekeeping routing</td>
      <td>2nd Floor, East Wing, Beachfront Block</td>
    </tr>
    <tr>
      <td><strong>Guest Capacity</strong></td>
      <td>Maximum adult and child occupancy</td>
      <td>2 Adults, 4 Guests (Family Suite)</td>
    </tr>
    <tr>
      <td><strong>Base Nightly Rate</strong></td>
      <td>Standard weekday tariff before overrides</td>
      <td>$120.00 / night</td>
    </tr>
    <tr>
      <td><strong>Amenities</strong></td>
      <td>Scored features displayed on check-in cards</td>
      <td>AC, WiFi, Ocean View, King Bed</td>
    </tr>
    <tr>
      <td><strong>Room Status</strong></td>
      <td>Live operational state</td>
      <td>Available, Occupied, Reserved, Blocked</td>
    </tr>
  </tbody>
</table>

<h2>Adding a Room to Your Property</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Stays</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Stays</strong> from the main navigation sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Ensure you are viewing the Rooms</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Ensure you are viewing the <strong>Rooms</strong> overview tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click + Add Room</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Room</strong> in the upper toolbar to open the creation drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the room title and physical</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the room title (such as <code>Deluxe Ocean View</code>) and physical room number (such as <code>301</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select or enter the building wing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select or enter the building wing or floor name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Specify the maximum guest capacity</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Specify the maximum guest capacity.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter the default base nightly rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the default base nightly rate.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Check relevant amenity tags to aid</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Check relevant amenity tags to aid receptionists during telephone reservations.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Click Save Room to add</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Room</strong> to add the unit to your property grid.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Shop] &gt; [Stays] &gt; [+ Add Room]
  ├── Name: Sunset Villa
  ├── Number: V-02
  ├── Wing: Beachfront Block
  ├── Capacity: 4 Guests
  ├── Base Rate: $350.00 / night
  └── Amenities: [&quot;Private Pool&quot;, &quot;WiFi&quot;, &quot;Kitchenette&quot;, &quot;Sea View&quot;]</code></pre>

<h2>Monitoring Room Housekeeping and Status</h2>

<p>The Stays grid provides color-coded cards representing physical units:</p>

<ul>
  <li><strong>Available (Green)</strong>: Cleaned, inspected, and ready for immediate guest check-in.</li>
  <li><strong>Occupied (Blue)</strong>: Guest is actively staying in the room with an open stay folio.</li>
  <li><strong>Reserved (Purple)</strong>: An upcoming reservation is confirmed for today or future dates.</li>
  <li><strong>Maintenance (Amber)</strong>: Blocked for deep cleaning, plumbing repair, or seasonal renovation.</li>
</ul>

<p>Clicking any occupied room opens the stay details drawer to review guest folios or execute <a href="/docs/hotel-stays/check-guests-in-out">check guests in and out</a>.</p>

<p>To manage bookings across future dates, proceed to <a href="/docs/hotel-stays/manage-stay-reservations">manage stay reservations</a>.</p>

<p>For a complete front-desk operational guide, follow <a href="/docs/hotel-stays/check-in-hotel-guest-settle-stay">check in a hotel guest and settle their stay</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What accommodation types can be configured in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can configure individual hotel rooms, luxury suites, standalone holiday villas, serviced apartments, and shared hostel dorm beds.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you assign visual amenities to rooms?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can tag each room with amenities such as Air Conditioning, Free WiFi, King Bed, Ocean View, Kitchenette, or Balcony.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What room statuses are tracked on the lodging grid?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Rooms transition through Available, Occupied, Reserved, Maintenance, and Blocked statuses with visual color badges.</p>
    </div>
  </div>
</div>
```

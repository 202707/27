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

```html
<p class="lead">Configure room categories, deluxe suites, dorm beds, and attached amenities with base pricing schedules and guest capacity limits.</p>
<h2>Room Category Structure</h2>
<table>
  <thead>
    <tr>
      <th>Room Type</th>
      <th>Max Adults / Children</th>
      <th>Key Amenities</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Standard Deluxe</strong></td>
      <td>2 Adults / 1 Child</td>
      <td>King bed, AC, Wi-Fi, Ensuite bath</td>
    </tr>
    <tr>
      <td><strong>Executive Suite</strong></td>
      <td>3 Adults / 2 Children</td>
      <td>Living area, balcony, jacuzzi, workstation</td>
    </tr>
    <tr>
      <td><strong>Family Dorm</strong></td>
      <td>4 to 6 Guests</td>
      <td>Bunk beds, lockers, shared lounge</td>
    </tr>
  </tbody>
</table>
```

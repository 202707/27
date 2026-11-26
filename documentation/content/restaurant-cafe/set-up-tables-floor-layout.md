---
title: "Tables & Layout"
subtitle: "Configure Dining Tables Sections and Seating Capacity"
order: 1
app: "restaurant-cafe"
category: "Floor"
slug: "set-up-tables-floor-layout"
seo_title: "Restaurant: Setting Up Dining Tables and Floor Layout"
description: "Configure dining tables, seating capacities, floor sections, and live occupancy statuses in BusinessKit for efficient restaurant and café service workflows."
keywords:
  - "restaurant table setup"
  - "dining floor layout"
  - "table seating capacity"
  - "pos table management"
faq:
  - q: "Can you organize tables across different dining floors or outdoor zones?"
    a: "Yes, you can assign tables to specific floor sections such as Main Dining, Terrace, Patio, or Rooftop Lounge."
  - q: "What table occupancy statuses does BusinessKit track?"
    a: "Tables transition through available, occupied, reserved, and maintenance statuses with corresponding color-coded visual cards on the grid."
  - q: "Can you customize base cover charges or minimum spending per table?"
    a: "Yes, each table configuration supports an optional base rate field to enforce minimum billing or private dining room cover charges."
status: publish
collection: "Floor"
updated: 2026-11-21
---

BusinessKit provides a visual table grid that mirrors your physical dining room, **enabling hostesses and floor managers to monitor live seating availability at a glance**. You define seating capacities, floor sections, and amenities for each dining spot.

Configured dining spots link directly with [take table reservations](/docs/restaurant-cafe/take-table-reservations) and waitstaff assignments.

## Table Attributes and Capacity

Every table record stored in `shop_locations` contains structural details that govern reservation limits and billing rules:

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Table Name / Number** | Visual identifier on the floor grid | Table 4, Booth B, Counter 1 |
| **Floor / Section** | Dining zone for quick filtering | Main Floor, Terrace, Bar Area |
| **Seating Capacity** | Maximum guest capacity per table | 2-top, 4-top, 8-person banquet |
| **Amenities** | Distinguishing table characteristics | Window view, Booth, High-top, AC |
| **Base Cover Rate** | Optional minimum spend or hire fee | $50.00 (Private dining room) |

## Adding a New Table

1. Open **Shop** > **Restaurant** from the primary navigation bar.
2. Ensure you are viewing the **Tables** tab.
3. Click **+ Add Table** in the upper toolbar to display the creation slide-over.
4. Enter the table name (for example, `Table 12`) and physical table number.
5. Select or type the floor section name (such as `Terrace`).
6. Enter guest seating capacity.
7. Select applicable amenity tags to assist host staff during busy dinner rushes.
8. Click **Save Table** to add the card to your interactive grid.

```text
[Shop] > [Restaurant] > [+ Add Table]
  ├── Name: Table 6
  ├── Floor: Outdoor Patio
  ├── Capacity: 4 Guests
  └── Amenities: ["Garden View", "Shaded Umbrella"]
```

## Reading the Visual Floor Grid

The floor layout presents dining spots as responsive cards categorized by section tabs. Color coding conveys table status in real time:

- **Available (Green)**: The table is clean, vacated, and ready to seat arriving walk-in guests.
- **Occupied (Blue)**: Guests are actively dining with an open ticket or running kitchen ticket.
- **Reserved (Purple)**: A confirmed reservation is scheduled for an upcoming dining window.
- **Maintenance (Amber)**: The table is blocked for cleaning, repair, or reserved for VIP walk-ins.

Clicking any occupied table opens the active ticket drawer, allowing servers to inspect running orders or execute [assign waiters to tables](/docs/restaurant-cafe/assign-waiters-tables).

To send food orders from a seated table to your culinary team, proceed to [send orders to the kitchen (KOT)](/docs/restaurant-cafe/send-orders-kitchen).

For an end-to-end service walkthrough, follow [take a restaurant order from table to final bill](/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill).

```html
<p class="lead">Design your restaurant or café floor plan, create dining sections such as indoor halls, outdoor patios, and bar counters, and configure table seating capacities.</p>
<h2>Floor Layout Configuration</h2>
<table>
  <thead>
    <tr>
      <th>Zone / Section</th>
      <th>Table Numbering</th>
      <th>Capacity Range</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Main Dining Hall</strong></td>
      <td>T1 - T20</td>
      <td>2, 4, or 6 seats</td>
    </tr>
    <tr>
      <td><strong>Outdoor Terrace</strong></td>
      <td>O1 - O10</td>
      <td>4 to 8 seats</td>
    </tr>
    <tr>
      <td><strong>Bar Counter</strong></td>
      <td>B1 - B8</td>
      <td>Single barstools</td>
    </tr>
  </tbody>
</table>
```

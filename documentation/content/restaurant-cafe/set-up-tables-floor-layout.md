---
title: "Set Up Tables and the Floor Layout"
subtitle: "Configure Dining Tables Sections and Seating Capacity"
order: 1
app: "restaurant-cafe"
category: "Floor"
slug: "set-up-tables-floor-layout"
seo_title: "Set Up Restaurant Tables and Floor Layout BusinessKit"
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
---

# Set Up Tables and the Floor Layout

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

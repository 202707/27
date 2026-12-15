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

## Content / CMS HTML Export

```html
<p>BusinessKit provides a visual table grid that mirrors your physical dining room, <strong>enabling hostesses and floor managers to monitor live seating availability at a glance</strong>. You define seating capacities, floor sections, and amenities for each dining spot.</p>

<p>Configured dining spots link directly with <a href="/docs/restaurant-cafe/take-table-reservations">take table reservations</a> and waitstaff assignments.</p>

<h2>Table Attributes and Capacity</h2>

<p>Every table record stored in <code>shop_locations</code> contains structural details that govern reservation limits and billing rules:</p>

<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Purpose</th>
      <th>Example</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Table Name / Number</strong></td>
      <td>Visual identifier on the floor grid</td>
      <td>Table 4, Booth B, Counter 1</td>
    </tr>
    <tr>
      <td><strong>Floor / Section</strong></td>
      <td>Dining zone for quick filtering</td>
      <td>Main Floor, Terrace, Bar Area</td>
    </tr>
    <tr>
      <td><strong>Seating Capacity</strong></td>
      <td>Maximum guest capacity per table</td>
      <td>2-top, 4-top, 8-person banquet</td>
    </tr>
    <tr>
      <td><strong>Amenities</strong></td>
      <td>Distinguishing table characteristics</td>
      <td>Window view, Booth, High-top, AC</td>
    </tr>
    <tr>
      <td><strong>Base Cover Rate</strong></td>
      <td>Optional minimum spend or hire fee</td>
      <td>$50.00 (Private dining room)</td>
    </tr>
  </tbody>
</table>

<h2>Adding a New Table</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Restaurant</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Restaurant</strong> from the primary navigation bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Ensure you are viewing the Tables</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Ensure you are viewing the <strong>Tables</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click + Add Table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Table</strong> in the upper toolbar to display the creation slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the table name and physical</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the table name (for example, <code>Table 12</code>) and physical table number.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select or type the floor section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select or type the floor section name (such as <code>Terrace</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter guest seating capacity</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter guest seating capacity.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Select applicable amenity tags to assist</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select applicable amenity tags to assist host staff during busy dinner rushes.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Click Save Table to add</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Table</strong> to add the card to your interactive grid.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Shop] &gt; [Restaurant] &gt; [+ Add Table]
  ├── Name: Table 6
  ├── Floor: Outdoor Patio
  ├── Capacity: 4 Guests
  └── Amenities: [&quot;Garden View&quot;, &quot;Shaded Umbrella&quot;]</code></pre>

<h2>Reading the Visual Floor Grid</h2>

<p>The floor layout presents dining spots as responsive cards categorized by section tabs. Color coding conveys table status in real time:</p>

<ul>
  <li><strong>Available (Green)</strong>: The table is clean, vacated, and ready to seat arriving walk-in guests.</li>
  <li><strong>Occupied (Blue)</strong>: Guests are actively dining with an open ticket or running kitchen ticket.</li>
  <li><strong>Reserved (Purple)</strong>: A confirmed reservation is scheduled for an upcoming dining window.</li>
  <li><strong>Maintenance (Amber)</strong>: The table is blocked for cleaning, repair, or reserved for VIP walk-ins.</li>
</ul>

<p>Clicking any occupied table opens the active ticket drawer, allowing servers to inspect running orders or execute <a href="/docs/restaurant-cafe/assign-waiters-tables">assign waiters to tables</a>.</p>

<p>To send food orders from a seated table to your culinary team, proceed to <a href="/docs/restaurant-cafe/send-orders-kitchen">send orders to the kitchen (KOT)</a>.</p>

<p>For an end-to-end service walkthrough, follow <a href="/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill">take a restaurant order from table to final bill</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you organize tables across different dining floors or outdoor zones?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can assign tables to specific floor sections such as Main Dining, Terrace, Patio, or Rooftop Lounge.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What table occupancy statuses does BusinessKit track?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Tables transition through available, occupied, reserved, and maintenance statuses with corresponding color-coded visual cards on the grid.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you customize base cover charges or minimum spending per table?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, each table configuration supports an optional base rate field to enforce minimum billing or private dining room cover charges.</p>
    </div>
  </div>
</div>
```

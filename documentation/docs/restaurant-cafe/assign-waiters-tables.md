---
title: "Assign Waiters"
subtitle: "Delegate Table Stations and Track Server Accountability"
order: 3
app: "restaurant-cafe"
category: "Floor"
slug: "assign-waiters-tables"
seo_title: "Restaurant: Assigning Waiters and Captains to Tables"
description: "Assign waitstaff to dining tables, track server commissions, and streamline kitchen ticket attribution across dining rooms and patios in BusinessKit."
keywords:
  - "assign waiters tables"
  - "restaurant server stations"
  - "waiter commission tracking"
  - "dining staff assignment"
faq:
  - q: "Can a waiter be assigned to multiple dining tables simultaneously?"
    a: "Yes, servers can manage an entire station of multiple tables across a dining room or outdoor patio during active service."
  - q: "Does the assigned waiter name print on the kitchen order ticket (KOT)?"
    a: "Yes, BusinessKit includes the server name at the top of every kitchen ticket to ensure cooks know which staff member handles food runner duties."
  - q: "Can you reassign a table to another server midway through service?"
    a: "Yes, floor managers can change the assigned waiter from the table drawer, updating active kitchen tickets and commission tracking automatically."
status: publish
collection: "Floor"
updated: 2026-11-21
---

Assigning dedicated service staff to dining stations ensures prompt guest hospitality and **establishes clear accountability for table orders, food running, and tip commissions**. In BusinessKit, floor captains can designate servers during guest seating or reassign tables when shift breaks occur.

Staff records and commission rates are managed under [shop staff](/docs/shop/shop-staff).

## Why Assign Waitstaff to Tables?

Designating a waiter for each occupied dining spot impacts front-of-house and back-of-house operations:

| Benefit | Operational Impact |
| :--- | :--- |
| **Kitchen Communication** | Kitchen tickets identify the server responsible for delivering hot food |
| **Commission & Tips** | Settled bills credit sales performance and service commissions accurately |
| **Guest Service Speed** | Floor managers know exactly which staff member attends to each table section |
| **Order Auditing** | Eliminates order entry confusion when multiple waiters share a terminal |

Dining tables and seating zones are set up under [set up tables and the floor layout](/docs/restaurant-cafe/set-up-tables-floor-layout).

## How to Assign a Waiter to an Occupied Table

1. Navigate to **Shop** > **Restaurant** and open the **Tables** floor grid.
2. Click on the targeted dining table card.
3. In the slide-over table panel, locate the **Assigned Waiter** selector.
4. Select the staff member from the active server dropdown.
5. Click **Update Assignment**.

```text
[Table 4 Slide-Over]
  ├── Status: Occupied (3 Guests)
  ├── Active Order: #T4-001
  ├── Assigned Waiter: [Marcus Chen (Server)]
  └── [Update Assignment] -> Commits staff_id to active tickets
```

BusinessKit invokes `shop_update_table_waiter`, updating all active kitchen documents associated with that table location in the database.

## Waiter Name Attribution on Kitchen Orders

Whenever a server enters food or beverage items, the order inherits the table's assigned staff ID. When submitting orders through [send orders to the kitchen (KOT)](/docs/restaurant-cafe/send-orders-kitchen), the physical ticket printed in the kitchen or displayed on kitchen monitors prominently features the server's name.

When the dining party finishes dessert, the final checkout bill preserves this staff assignment, feeding into server performance analytics described in [take a restaurant order from table to final bill](/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill).

## Content / CMS HTML Export

```html
<p>Assigning dedicated service staff to dining stations ensures prompt guest hospitality and <strong>establishes clear accountability for table orders, food running, and tip commissions</strong>. In BusinessKit, floor captains can designate servers during guest seating or reassign tables when shift breaks occur.</p>

<p>Staff records and commission rates are managed under <a href="/docs/shop/shop-staff">shop staff</a>.</p>

<h2>Why Assign Waitstaff to Tables?</h2>

<p>Designating a waiter for each occupied dining spot impacts front-of-house and back-of-house operations:</p>

<table>
  <thead>
    <tr>
      <th>Benefit</th>
      <th>Operational Impact</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Kitchen Communication</strong></td>
      <td>Kitchen tickets identify the server responsible for delivering hot food</td>
    </tr>
    <tr>
      <td><strong>Commission &amp; Tips</strong></td>
      <td>Settled bills credit sales performance and service commissions accurately</td>
    </tr>
    <tr>
      <td><strong>Guest Service Speed</strong></td>
      <td>Floor managers know exactly which staff member attends to each table section</td>
    </tr>
    <tr>
      <td><strong>Order Auditing</strong></td>
      <td>Eliminates order entry confusion when multiple waiters share a terminal</td>
    </tr>
  </tbody>
</table>

<p>Dining tables and seating zones are set up under <a href="/docs/restaurant-cafe/set-up-tables-floor-layout">set up tables and the floor layout</a>.</p>

<h2>How to Assign a Waiter to an Occupied Table</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Restaurant</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Restaurant</strong> and open the <strong>Tables</strong> floor grid.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click on the targeted dining table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click on the targeted dining table card.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the slide-over table panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the slide-over table panel, locate the <strong>Assigned Waiter</strong> selector.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the staff member</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the staff member from the active server dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Update Assignment</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Update Assignment</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Table 4 Slide-Over]
  ├── Status: Occupied (3 Guests)
  ├── Active Order: #T4-001
  ├── Assigned Waiter: [Marcus Chen (Server)]
  └── [Update Assignment] -&gt; Commits staff_id to active tickets</code></pre>

<p>BusinessKit invokes <code>shop_update_table_waiter</code>, updating all active kitchen documents associated with that table location in the database.</p>

<h2>Waiter Name Attribution on Kitchen Orders</h2>

<p>Whenever a server enters food or beverage items, the order inherits the table's assigned staff ID. When submitting orders through <a href="/docs/restaurant-cafe/send-orders-kitchen">send orders to the kitchen (KOT)</a>, the physical ticket printed in the kitchen or displayed on kitchen monitors prominently features the server's name.</p>

<p>When the dining party finishes dessert, the final checkout bill preserves this staff assignment, feeding into server performance analytics described in <a href="/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill">take a restaurant order from table to final bill</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a waiter be assigned to multiple dining tables simultaneously?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, servers can manage an entire station of multiple tables across a dining room or outdoor patio during active service.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does the assigned waiter name print on the kitchen order ticket (KOT)?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit includes the server name at the top of every kitchen ticket to ensure cooks know which staff member handles food runner duties.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you reassign a table to another server midway through service?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, floor managers can change the assigned waiter from the table drawer, updating active kitchen tickets and commission tracking automatically.</p>
    </div>
  </div>
</div>
```

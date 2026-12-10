---
title: "Kitchen Queue"
subtitle: "Coordinate Kitchen Orders and Track Meal Preparation"
order: 5
app: "restaurant-cafe"
category: "Kitchen"
slug: "manage-kitchen-queue"
seo_title: "Restaurant: Kitchen Display System and Order Queue"
description: "Coordinate kitchen tickets, advance cooking stages, prioritize rush orders, and streamline back-of-house meal preparation using the BusinessKit kitchen queue."
keywords:
  - "kitchen queue management"
  - "kitchen display system kds"
  - "kot order status"
  - "restaurant food prep tracking"
faq:
  - q: "What status stages do kitchen tickets move through?"
    a: "Tickets advance from Pending to Cooking, Ready, and Served, or can be Cancelled if an item is voided before preparation begins."
  - q: "How do cooks know if an order has been waiting too long?"
    a: "The kitchen queue displays elapsed wait timers on each KOT card, shifting card colors from neutral to amber and red as prep times increase."
  - q: "Can line cooks view preparation notes and ingredient instructions?"
    a: "Yes, dish cards display custom notes and can link to ingredient specifications defined in the recipe builder."
status: publish
collection: "Kitchen"
updated: 2026-11-21
---

The Kitchen Display Queue acts as the central command screen for head chefs, expeditors, and line cooks. In BusinessKit, the queue **organizes incoming orders chronologically, monitors preparation elapsed times, and notifies waitstaff when dishes are plated**, eliminating delays between kitchen pass and dining room.

Tickets enter this workflow whenever front-of-house servers execute [send orders to the kitchen (KOT)](/docs/restaurant-cafe/send-orders-kitchen).

## The Kitchen Order Workflow

Kitchen tickets move through four operational states:

```text
[Pending] ────> [Cooking] ────> [Ready] ────> [Served]
(Order fired)   (Chefs prepping) (Plated at pass) (Delivered to table)
```

| Status | Color Badge | Meaning | Kitchen Action |
| :--- | :--- | :--- | :--- |
| **Pending** | Slate / Gray | New order ticket just arrived from register | Line cook acknowledges ticket and fires pans |
| **Cooking** | Blue | Meal is actively on stove, grill, or fryer | Culinary team prepares items according to ticket notes |
| **Ready** | Amber / Green | Plates are dressed and waiting at the pass | Expeditor dings runner bell to summon waitstaff |
| **Served** | Subdued Gray | Waiter has delivered dishes to table | Ticket archived from active kitchen display |

Server names shown on tickets reflect designated staff from [assign waiters to tables](/docs/restaurant-cafe/assign-waiters-tables).

## Operating the Kitchen Display Screen

1. Open **Shop** > **Restaurant** and select the **Kitchen** tab.
2. The board organizes open tickets as responsive cards sorted by elapsed wait time.
3. Review ticket headers showing table location, server name, ticket ID, and time elapsed.
4. Inspect item lines with custom notes (such as `Allergy: No Peanuts`).
5. Click **Start Cooking** to shift the card status from `pending` to `cooking`.
6. When dishes are finished and plated at the service pass, click **Mark Ready**.
7. Once the food runner delivers the course to guests, click **Mark Served** to clear the card.

## Handling Item Voids and Modifications

If a guest changes their mind or orders an extra portion before a dish enters the pan:
- Front-of-house servers update the line in the table drawer.
- The kitchen card reflects the updated dish quantity immediately.
- If a line is reduced to zero, BusinessKit strikes through or deletes the line from the display, preventing kitchen food waste.

For restaurants managing raw material consumption alongside kitchen output, link dishes to [build recipes](/docs/restaurant-cafe/build-recipes).

To see how kitchen tickets integrate into invoice settlements, read [take a restaurant order from table to final bill](/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill).

## Content / CMS HTML Export

```html
<p>The Kitchen Display Queue acts as the central command screen for head chefs, expeditors, and line cooks. In BusinessKit, the queue <strong>organizes incoming orders chronologically, monitors preparation elapsed times, and notifies waitstaff when dishes are plated</strong>, eliminating delays between kitchen pass and dining room.</p>

<p>Tickets enter this workflow whenever front-of-house servers execute <a href="/docs/restaurant-cafe/send-orders-kitchen">send orders to the kitchen (KOT)</a>.</p>

<h2>The Kitchen Order Workflow</h2>

<p>Kitchen tickets move through four operational states:</p>

<pre><code class="language-plaintext">[Pending] ────&gt; [Cooking] ────&gt; [Ready] ────&gt; [Served]
(Order fired)   (Chefs prepping) (Plated at pass) (Delivered to table)</code></pre>

<table>
  <thead>
    <tr>
      <th>Status</th>
      <th>Color Badge</th>
      <th>Meaning</th>
      <th>Kitchen Action</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Pending</strong></td>
      <td>Slate / Gray</td>
      <td>New order ticket just arrived from register</td>
      <td>Line cook acknowledges ticket and fires pans</td>
    </tr>
    <tr>
      <td><strong>Cooking</strong></td>
      <td>Blue</td>
      <td>Meal is actively on stove, grill, or fryer</td>
      <td>Culinary team prepares items according to ticket notes</td>
    </tr>
    <tr>
      <td><strong>Ready</strong></td>
      <td>Amber / Green</td>
      <td>Plates are dressed and waiting at the pass</td>
      <td>Expeditor dings runner bell to summon waitstaff</td>
    </tr>
    <tr>
      <td><strong>Served</strong></td>
      <td>Subdued Gray</td>
      <td>Waiter has delivered dishes to table</td>
      <td>Ticket archived from active kitchen display</td>
    </tr>
  </tbody>
</table>

<p>Server names shown on tickets reflect designated staff from <a href="/docs/restaurant-cafe/assign-waiters-tables">assign waiters to tables</a>.</p>

<h2>Operating the Kitchen Display Screen</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Shop &gt; Restaurant and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Shop</strong> &gt; <strong>Restaurant</strong> and select the <strong>Kitchen</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The board organizes open tickets</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The board organizes open tickets as responsive cards sorted by elapsed wait time.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review ticket headers showing table location</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review ticket headers showing table location, server name, ticket ID, and time elapsed.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Inspect item lines with custom notes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Inspect item lines with custom notes (such as <code>Allergy: No Peanuts</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Start Cooking to shift</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Start Cooking</strong> to shift the card status from <code>pending</code> to <code>cooking</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. When dishes are finished and plated</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When dishes are finished and plated at the service pass, click <strong>Mark Ready</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Once the food runner delivers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Once the food runner delivers the course to guests, click <strong>Mark Served</strong> to clear the card.</p>
    </div>
  </div>
</div>

<h2>Handling Item Voids and Modifications</h2>

<p>If a guest changes their mind or orders an extra portion before a dish enters the pan:</p>

<ul>
  <li>Front-of-house servers update the line in the table drawer.</li>
  <li>The kitchen card reflects the updated dish quantity immediately.</li>
  <li>If a line is reduced to zero, BusinessKit strikes through or deletes the line from the display, preventing kitchen food waste.</li>
</ul>

<p>For restaurants managing raw material consumption alongside kitchen output, link dishes to <a href="/docs/restaurant-cafe/build-recipes">build recipes</a>.</p>

<p>To see how kitchen tickets integrate into invoice settlements, read <a href="/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill">take a restaurant order from table to final bill</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What status stages do kitchen tickets move through?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Tickets advance from Pending to Cooking, Ready, and Served, or can be Cancelled if an item is voided before preparation begins.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do cooks know if an order has been waiting too long?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The kitchen queue displays elapsed wait timers on each KOT card, shifting card colors from neutral to amber and red as prep times increase.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can line cooks view preparation notes and ingredient instructions?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, dish cards display custom notes and can link to ingredient specifications defined in the recipe builder.</p>
    </div>
  </div>
</div>
```

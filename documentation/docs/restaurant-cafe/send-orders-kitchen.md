---
title: "Kitchen Orders (KOT)"
subtitle: "Fire Kitchen Order Tickets and Custom Cooking Notes"
order: 4
app: "restaurant-cafe"
category: "Kitchen"
slug: "send-orders-kitchen"
seo_title: "Restaurant: Sending Orders to the Kitchen with KOTs"
description: "Fire Kitchen Order Tickets (KOT) from table registers to prep stations, add special dietary instructions, and track dining courses in BusinessKit restaurants."
keywords:
  - "kitchen order ticket kot"
  - "send orders kitchen"
  - "restaurant prep printing"
  - "food preparation ticket"
faq:
  - q: "What is a KOT in restaurant operations?"
    a: "A Kitchen Order Ticket (KOT) is an itemized instruction voucher sent to chefs and prep cooks detailing dishes ordered, table number, and dietary modifications."
  - q: "Can servers add special preparation instructions per dish?"
    a: "Yes, each dish line supports individual cooking notes like no onion, extra spicy, gluten-free, or dressing on the side."
  - q: "Can a table send multiple KOT tickets over the course of a meal?"
    a: "Yes, guests can order appetizers first, entrees later, and desserts last, generating separate chronological KOT tickets linked to the same table ticket."
status: publish
collection: "Kitchen"
updated: 2026-11-21
---

A Kitchen Order Ticket (KOT) bridges front-of-house service staff and back-of-house culinary teams. In BusinessKit, firing a KOT **creates an official prep document in the database and pushes dish requirements to the kitchen display queue**, preventing lost orders and verbal miscommunications.

Tables and service stations are configured under [set up tables and the floor layout](/docs/restaurant-cafe/set-up-tables-floor-layout).

## The KOT Data Structure

Each KOT generated in BusinessKit writes a row to `shop_documents` with document type `kot`. Every line item records specific culinary details:

| Field | Purpose | Example |
| :--- | :--- | :--- |
| **Doc Number** | Sequential ticket identifier | `KOT-1042` |
| **Location ID** | Associated dining table or counter | Table 7 |
| **Waiter Name** | Server responsible for the station | Assigned via [assign waiters to tables](/docs/restaurant-cafe/assign-waiters-tables) |
| **Status** | Kitchen processing state | `pending`, `cooking`, `ready`, `served` |
| **Cooking Notes** | Custom dietary or cooking requests | "Gluten-free pasta, garlic on side" |

## Sending a KOT from an Occupied Table

1. From the **Tables** floor grid, click the occupied table card to open the order drawer.
2. Click **+ Add Items** or **Send KOT**.
3. Browse food categories or scan barcodes to add dishes to the ticket.
4. Adjust item quantities as requested by guests.
5. Click the note icon beside any dish to attach special preparation instructions.
6. Verify the assigned server name.
7. Click **Send to Kitchen** (or press the keyboard shortcut `Ctrl+Enter` / `Cmd+Enter`).

```text
[Table 7: Send KOT]
  ├── Assigned Waiter: Sarah Jenkins
  ├── Dishes:
  │     ├── 2x Margherita Pizza (Notes: "Well done crust")
  │     ├── 1x Caesar Salad (Notes: "Dressing on the side")
  │     └── 2x Iced Lemon Tea
  └── [Send to Kitchen] -> Generates KOT-1042
```

## Kitchen Display System (KDS) and Printing

Once transmitted, BusinessKit performs two actions simultaneously:

1. **Digital Queue Update**: The ticket appears instantly on kitchen monitor screens managed under [manage the kitchen queue](/docs/restaurant-cafe/manage-kitchen-queue).
2. **Thermal Receipt Printing**: If a thermal receipt printer is configured at the hot line or drink bar, BusinessKit formats a clear slip displaying table number, timestamp, server name, and dish quantities.

When guests request additional rounds of food or dessert, follow the exact same steps. BusinessKit appends subsequent KOTs to the running table tab without overwriting previously prepared courses.

To finalize the order and produce the customer check, read [take a restaurant order from table to final bill](/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill).

## Content / CMS HTML Export

```html
<p>A Kitchen Order Ticket (KOT) bridges front-of-house service staff and back-of-house culinary teams. In BusinessKit, firing a KOT <strong>creates an official prep document in the database and pushes dish requirements to the kitchen display queue</strong>, preventing lost orders and verbal miscommunications.</p>

<p>Tables and service stations are configured under <a href="/docs/restaurant-cafe/set-up-tables-floor-layout">set up tables and the floor layout</a>.</p>

<h2>The KOT Data Structure</h2>

<p>Each KOT generated in BusinessKit writes a row to <code>shop_documents</code> with document type <code>kot</code>. Every line item records specific culinary details:</p>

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
      <td><strong>Doc Number</strong></td>
      <td>Sequential ticket identifier</td>
      <td><code>KOT-1042</code></td>
    </tr>
    <tr>
      <td><strong>Location ID</strong></td>
      <td>Associated dining table or counter</td>
      <td>Table 7</td>
    </tr>
    <tr>
      <td><strong>Waiter Name</strong></td>
      <td>Server responsible for the station</td>
      <td>Assigned via <a href="/docs/restaurant-cafe/assign-waiters-tables">assign waiters to tables</a></td>
    </tr>
    <tr>
      <td><strong>Status</strong></td>
      <td>Kitchen processing state</td>
      <td><code>pending</code>, <code>cooking</code>, <code>ready</code>, <code>served</code></td>
    </tr>
    <tr>
      <td><strong>Cooking Notes</strong></td>
      <td>Custom dietary or cooking requests</td>
      <td>"Gluten-free pasta, garlic on side"</td>
    </tr>
  </tbody>
</table>

<h2>Sending a KOT from an Occupied Table</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. From the Tables floor grid</div>
    <div data-type="step-content" class="tech-step__content">
      <p>From the <strong>Tables</strong> floor grid, click the occupied table card to open the order drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add Items or Send</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Items</strong> or <strong>Send KOT</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Browse food categories or scan barcodes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Browse food categories or scan barcodes to add dishes to the ticket.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Adjust item quantities as requested</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Adjust item quantities as requested by guests.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click the note icon beside any</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the note icon beside any dish to attach special preparation instructions.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Verify the assigned server name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify the assigned server name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Send to Kitchen</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Send to Kitchen</strong> (or press the keyboard shortcut <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">Enter</kbd> / <kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">Enter</kbd>).</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Table 7: Send KOT]
  ├── Assigned Waiter: Sarah Jenkins
  ├── Dishes:
  │     ├── 2x Margherita Pizza (Notes: &quot;Well done crust&quot;)
  │     ├── 1x Caesar Salad (Notes: &quot;Dressing on the side&quot;)
  │     └── 2x Iced Lemon Tea
  └── [Send to Kitchen] -&gt; Generates KOT-1042</code></pre>

<h2>Kitchen Display System (KDS) and Printing</h2>

<p>Once transmitted, BusinessKit performs two actions simultaneously:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Digital Queue Update</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Digital Queue Update</strong>: The ticket appears instantly on kitchen monitor screens managed under <a href="/docs/restaurant-cafe/manage-kitchen-queue">manage the kitchen queue</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Thermal Receipt Printing</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Thermal Receipt Printing</strong>: If a thermal receipt printer is configured at the hot line or drink bar, BusinessKit formats a clear slip displaying table number, timestamp, server name, and dish quantities.</p>
    </div>
  </div>
</div>

<p>When guests request additional rounds of food or dessert, follow the exact same steps. BusinessKit appends subsequent KOTs to the running table tab without overwriting previously prepared courses.</p>

<p>To finalize the order and produce the customer check, read <a href="/docs/restaurant-cafe/take-restaurant-order-from-table-final-bill">take a restaurant order from table to final bill</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is a KOT in restaurant operations?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A Kitchen Order Ticket (KOT) is an itemized instruction voucher sent to chefs and prep cooks detailing dishes ordered, table number, and dietary modifications.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can servers add special preparation instructions per dish?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, each dish line supports individual cooking notes like no onion, extra spicy, gluten-free, or dressing on the side.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a table send multiple KOT tickets over the course of a meal?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, guests can order appetizers first, entrees later, and desserts last, generating separate chronological KOT tickets linked to the same table ticket.</p>
    </div>
  </div>
</div>
```

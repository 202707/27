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

```html
<p class="lead">Fire table orders directly to thermal kitchen printers or digital Kitchen Display Systems (KDS) with seat numbers and special cooking notes.</p>
<h2>KOT Ticket Details</h2>
<table>
  <thead>
    <tr>
      <th>Ticket Field</th>
      <th>Function</th>
      <th>Example Output</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Table & Waiter</strong></td>
      <td>Identifies dining party and responsible server</td>
      <td>Table T-04 / Server: Alex</td>
    </tr>
    <tr>
      <td><strong>Item & Quantity</strong></td>
      <td>Ordered dish count with modifiers</td>
      <td>2x Woodfired Pizza (No Onions)</td>
    </tr>
    <tr>
      <td><strong>Timestamp & Round</strong></td>
      <td>Firing time and running order iteration</td>
      <td>19:42 · Round 2 (Add-on)</td>
    </tr>
  </tbody>
</table>
```

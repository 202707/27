---
title: "Manage the Kitchen Queue"
subtitle: "Coordinate Kitchen Orders and Track Meal Preparation"
order: 5
app: "restaurant-cafe"
category: "Kitchen"
slug: "manage-kitchen-queue"
seo_title: "Manage Kitchen Order Queue and KDS in BusinessKit"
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
---

# Manage the Kitchen Queue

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

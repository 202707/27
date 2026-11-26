---
title: "Shop Staff"
subtitle: "Manage cashiers, waiters, and sales staff"
seo_title: "Shop: Staff Roles, Cashiers, and Permissions"
slug: shop-staff
description: "Register cashiers, restaurant waiters, and sales personnel in BusinessKit Shop to assign shift registers, track commissions, and log bill authorship."
app: shop
collection: Setup
type: how-to
order: 6
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src/components/shop/AddStaffSlideOver.tsx
  - src/components/shop/ShopStaffSelector.tsx
  - src-tauri/src/commands/shop/shift.rs
  - src-tauri/src/commands/shop/restaurant.rs
related:
  - shop/what-is-shop
  - shop/pos-shifts-cash-counting
  - restaurant-cafe/assign-waiters-tables
  - shop/invoices-sales-orders
faq:
  - q: "Can staff earn sales commissions on bills?"
    a: "Yes. When creating or editing a staff member, enter a commission percentage to compute commission earnings on finalized sales invoices."
  - q: "Do cashiers need separate login accounts?"
    a: "No. Cashiers select their name from the staff picker in the top bar or shift modal without requiring individual WorkOS user accounts."
---

Register sales clerks, cashiers, and restaurant staff to assign POS cash drawer shifts, attribute sales orders, and calculate commissions.

## Requirements

- An active profile with the **Shop** app installed
- Administrative access to configure retail staff members

## Add a Staff Member

You can register employees across retail, food service, and hospitality roles.

1. Navigate to **Shop** > **Staff** or open the staff dropdown in the top bar and select **Add Staff**.
2. In the slideout panel, enter the employee's name in the **Full Name** field.
3. Select their **Role**:
   - `cashier`: Operates checkout counters and opens daily cash shifts
   - `waiter`: Takes floor table orders and sends kitchen order tickets
   - `manager`: Authorizes returns, approves discounts, and reconciles drawers
   - `chef`: Receives and marks kitchen tickets in the restaurant queue
   - `salesperson`: Earns sales commissions on high-ticket retail items
4. Optionally provide their **Department** (such as *Floor*, *Kitchen*, or *Front Desk*), **Phone Number**, and **Email**.
5. In the **Commission %** field, specify any percentage rate earned on completed invoices.
6. Select **Save Staff**.

## Switch Active Staff at Checkout

Counter staff can quickly switch active operators between customer transactions without signing out of the system.

1. Locate the **Staff Picker** in the top navigation bar or at the top of the POS billing screen.
2. Select the current staff name to open the employee list.
3. Choose the active operator.
4. Subsequent bills, table orders, and cash drawer actions attribute to that selected team member.

## Edit or Deactivate Staff

When roles change or staff members depart, update their status without altering historical receipts.

1. On the **Staff Directory** list, select **Edit** next to the employee name.
2. Update contact details or adjust commission percentages.
3. If an employee departs, mark them inactive. Inactive staff members no longer appear in the POS selector, but their past sales history remains preserved.

## Check It Worked

Select the staff dropdown in the top bar. Your registered team members appear with their roles, allowing instant selection during shifts and checkout.

## Next

- [POS Shifts and Cash Counting](/docs/shop/pos-shifts-cash-counting): Open and close cash drawer registers with staff assignments.
- [Assign Waiters to Tables](/docs/restaurant-cafe/assign-waiters-tables): Allocate restaurant floor staff to specific tables.

```html
<p class="lead">Manage counter cashiers, sales representatives, and store managers with role-based access control across billing registers and financial reports.</p>
<h2>Role Permission Matrix</h2>
<table>
  <thead>
    <tr>
      <th>Role</th>
      <th>POS Checkout</th>
      <th>Manual Discounts</th>
      <th>Profit Reports</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Cashier</strong></td>
      <td>Allowed</td>
      <td>Restricted</td>
      <td>Hidden</td>
    </tr>
    <tr>
      <td><strong>Manager</strong></td>
      <td>Allowed</td>
      <td>Allowed</td>
      <td>Visible</td>
    </tr>
    <tr>
      <td><strong>Owner</strong></td>
      <td>Full Access</td>
      <td>Full Access</td>
      <td>Full Access</td>
    </tr>
  </tbody>
</table>
```

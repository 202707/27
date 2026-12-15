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

## Content / CMS HTML Export

```html
<p>Register sales clerks, cashiers, and restaurant staff to assign POS cash drawer shifts, attribute sales orders, and calculate commissions.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Administrative access to configure retail staff members</li>
</ul>

<h2>Add a Staff Member</h2>

<p>You can register employees across retail, food service, and hospitality roles.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Staff</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Staff</strong> or open the staff dropdown in the top bar and select <strong>Add Staff</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the slideout panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the slideout panel, enter the employee's name in the <strong>Full Name</strong> field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select their Role</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select their <strong>Role</strong>:</p>
      <ul>
        <li><code>cashier</code>: Operates checkout counters and opens daily cash shifts</li>
        <li><code>waiter</code>: Takes floor table orders and sends kitchen order tickets</li>
        <li><code>manager</code>: Authorizes returns, approves discounts, and reconciles drawers</li>
        <li><code>chef</code>: Receives and marks kitchen tickets in the restaurant queue</li>
        <li><code>salesperson</code>: Earns sales commissions on high-ticket retail items</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Optionally provide their Department</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Optionally provide their <strong>Department</strong> (such as <em>Floor</em>, <em>Kitchen</em>, or <em>Front Desk</em>), <strong>Phone Number</strong>, and <strong>Email</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Commission % field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Commission %</strong> field, specify any percentage rate earned on completed invoices.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select Save Staff</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Staff</strong>.</p>
    </div>
  </div>
</div>

<h2>Switch Active Staff at Checkout</h2>

<p>Counter staff can quickly switch active operators between customer transactions without signing out of the system.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Locate the Staff Picker</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the <strong>Staff Picker</strong> in the top navigation bar or at the top of the POS billing screen.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the current staff name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the current staff name to open the employee list.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Choose the active operator</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the active operator.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Subsequent bills</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Subsequent bills, table orders, and cash drawer actions attribute to that selected team member.</p>
    </div>
  </div>
</div>

<h2>Edit or Deactivate Staff</h2>

<p>When roles change or staff members depart, update their status without altering historical receipts.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the Staff Directory list</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the <strong>Staff Directory</strong> list, select <strong>Edit</strong> next to the employee name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Update contact details or adjust commission</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update contact details or adjust commission percentages.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. If an employee departs</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If an employee departs, mark them inactive. Inactive staff members no longer appear in the POS selector, but their past sales history remains preserved.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>Select the staff dropdown in the top bar. Your registered team members appear with their roles, allowing instant selection during shifts and checkout.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can staff earn sales commissions on bills?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. When creating or editing a staff member, enter a commission percentage to compute commission earnings on finalized sales invoices.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do cashiers need separate login accounts?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Cashiers select their name from the staff picker in the top bar or shift modal without requiring individual WorkOS user accounts.</p>
    </div>
  </div>
</div>
```

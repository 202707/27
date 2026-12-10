---
title: "POS Shifts"
subtitle: "Open registers and reconcile cash drawers"
seo_title: "Shop: Shift Management, Opening Float, and Cash Counting"
slug: pos-shifts-cash-counting
description: "Open cash drawer registers with opening floats, track real-time payments, and reconcile cash counting at shift close to detect drawer variances in Shop."
app: shop
collection: Billing & POS
type: how-to
order: 11
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/shift.rs
  - src/components/shop/ShiftRegisterModal.tsx
related:
  - shop/what-is-shop
  - shop/shop-staff
  - shop/payments-on-bill
  - shop/billing-sales-analytics
faq:
  - q: "What is an opening float?"
    a: "An opening float is the initial cash placed into the till at the start of a shift to provide coins and bills for customer change."
  - q: "How is cash drawer variance calculated?"
    a: "Variance is the difference between counted physical cash at shift close and expected cash (opening float plus cash sales minus refunds and payouts)."
---

Manage physical cash registers by opening daily cashier shifts, recording cash drawer payouts, and reconciling counted cash during shift close.

## Requirements

- An active profile with the **Shop** app installed
- A registered staff member assigned to the register

## Open a Shift

Before ringing up the first sale of the day, open a register shift to establish the starting cash float.

1. Navigate to **Shop** > **Billing** or select the shift status indicator in the top bar.
2. Select **Open Shift**.
3. In the shift modal:
   - **Staff Member**: Choose the cashier responsible for the drawer.
   - **Opening Float**: Enter the starting cash amount placed in the till for customer change (for example, `₹2,000` or `$100`).
   - **Notes**: Enter optional opening remarks (such as *Morning Counter 1*).
4. Select **Start Shift**.
5. The shift status indicator switches to an active green indicator.

## Monitor Shift Telemetry

While the shift remains open, BusinessKit tracks sales in real time:

- **Cash Sales**: Cumulative cash collected across finalized invoices
- **Digital Sales**: Card, UPI, and bank transfer receipts processed during the shift
- **Cash Payouts**: Petty cash withdrawn from the drawer for immediate store expenses

## Close a Shift and Reconcile Cash

At the end of a cashier's working hours, perform a blind cash count to close the register and detect discrepancies.

1. In the top bar or billing dashboard, select **Close Shift**.
2. Count the physical banknotes and coins in the cash drawer.
3. In the **Counted Cash** field, enter the exact physical currency count.
4. If petty cash was paid out during the shift, enter that value in **Cash Payouts**.
5. Select **Reconcile & Close Shift**.
6. BusinessKit generates a **Z-Report** summary displaying:
   - Expected Cash = Opening Float + Cash Sales - Refunds - Payouts
   - Actual Counted Cash
   - **Variance**: Indicates whether the drawer balanced perfectly, finished over, or finished short.

## Check It Worked

The closed shift archives into your historical shift log with timestamped opening and closing details, staff attribution, and variance figures for auditing.

## Next

- [Billing and Sales Analytics](/docs/shop/billing-sales-analytics): Review daily revenue and payment mode distributions.
- [Print or Download an Invoice](/docs/shop/print-or-download-invoice): Output thermal shift reports and receipts.

## Content / CMS HTML Export

```html
<p>Manage physical cash registers by opening daily cashier shifts, recording cash drawer payouts, and reconciling counted cash during shift close.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>A registered staff member assigned to the register</li>
</ul>

<h2>Open a Shift</h2>

<p>Before ringing up the first sale of the day, open a register shift to establish the starting cash float.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Billing</strong> or select the shift status indicator in the top bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select Open Shift</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Open Shift</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the shift modal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the shift modal:</p>
      <ul>
        <li><strong>Staff Member</strong>: Choose the cashier responsible for the drawer.</li>
        <li><strong>Opening Float</strong>: Enter the starting cash amount placed in the till for customer change (for example, <code>₹2,000</code> or <code>$100</code>).</li>
        <li><strong>Notes</strong>: Enter optional opening remarks (such as <em>Morning Counter 1</em>).</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select Start Shift</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Start Shift</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The shift status indicator switches</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The shift status indicator switches to an active green indicator.</p>
    </div>
  </div>
</div>

<h2>Monitor Shift Telemetry</h2>

<p>While the shift remains open, BusinessKit tracks sales in real time:</p>

<ul>
  <li><strong>Cash Sales</strong>: Cumulative cash collected across finalized invoices</li>
  <li><strong>Digital Sales</strong>: Card, UPI, and bank transfer receipts processed during the shift</li>
  <li><strong>Cash Payouts</strong>: Petty cash withdrawn from the drawer for immediate store expenses</li>
</ul>

<h2>Close a Shift and Reconcile Cash</h2>

<p>At the end of a cashier's working hours, perform a blind cash count to close the register and detect discrepancies.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the top bar or billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the top bar or billing dashboard, select <strong>Close Shift</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Count the physical banknotes and coins</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Count the physical banknotes and coins in the cash drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the Counted Cash field</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Counted Cash</strong> field, enter the exact physical currency count.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. If petty cash was paid out</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If petty cash was paid out during the shift, enter that value in <strong>Cash Payouts</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select Reconcile &amp; Close Shift</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Reconcile &amp; Close Shift</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. BusinessKit generates a Z-Report summary displaying</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit generates a <strong>Z-Report</strong> summary displaying:</p>
      <ul>
        <li>Expected Cash = Opening Float + Cash Sales - Refunds - Payouts</li>
        <li>Actual Counted Cash</li>
        <li><strong>Variance</strong>: Indicates whether the drawer balanced perfectly, finished over, or finished short.</li>
      </ul>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The closed shift archives into your historical shift log with timestamped opening and closing details, staff attribution, and variance figures for auditing.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is an opening float?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An opening float is the initial cash placed into the till at the start of a shift to provide coins and bills for customer change.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How is cash drawer variance calculated?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Variance is the difference between counted physical cash at shift close and expected cash (opening float plus cash sales minus refunds and payouts).</p>
    </div>
  </div>
</div>
```

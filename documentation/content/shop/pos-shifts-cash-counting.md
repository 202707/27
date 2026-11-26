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

```html
<p class="lead">Open cashier shifts with starting cash floats, monitor live register sales, and perform end-of-day drawer counting to identify discrepancies.</p>
<h2>Shift Reconciliation Process</h2>
<div class="accordion-group">
  <details class="accordion-item" open>
    <summary class="accordion-summary"><strong>1. Shift Opening</strong></summary>
    <div class="accordion-content">
      <p>Enter opening float cash balance before any sales transactions are accepted.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>2. Real-Time Shift Monitoring</strong></summary>
    <div class="accordion-content">
      <p>Inspect collected cash, digital payment totals, and refund deductions throughout the active shift.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>3. Cash Drawer Count & Close</strong></summary>
    <div class="accordion-content">
      <p>Input denomination counts; the register flags exact overage or shortage totals upon closing.</p>
    </div>
  </details>
</div>
```

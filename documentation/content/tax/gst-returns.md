---
title: "GST Returns"
subtitle: "Track Outward Supplies and Monthly Tax Summaries"
order: 3
app: "tax"
category: "Returns"
slug: "gst-returns"
seo_title: "Tax: Generating GSTR-1 and GSTR-3B Tax Returns"
description: "Generate GSTR-1 outward sales tables, summarize GSTR-3B tax liabilities, and track filing status with ARN numbers in BusinessKit GST return management."
keywords:
  - "gstr 1 return summary"
  - "gstr 3b monthly filing"
  - "gst liability calculation"
  - "arn tracking gst"
faq:
  - q: "What is the difference between GSTR-1 and GSTR-3B in BusinessKit?"
    a: "GSTR-1 summarizes detailed outward sales by invoice, customer GSTIN, and rate slab. GSTR-3B summarizes aggregate tax liability, eligible ITC, and net tax payable."
  - q: "How are confirmed invoices pulled into a tax return period?"
    a: "BusinessKit queries all confirmed sales documents within the specified calendar month or quarter, aggregating taxable values and tax components automatically."
  - q: "Can you log an official Acknowledgement Reference Number (ARN) once filed?"
    a: "Yes, you can mark the period as filed and record the government portal ARN number to maintain an immutable compliance record."
status: publish
collection: "Returns"
updated: 2026-11-21
---

Periodic GST returns reconcile sales revenue with statutory tax collections, ensuring accurate remittance to revenue authorities. In BusinessKit, the GST return engine **pulls data from confirmed sales invoices and inward purchases to compile GSTR-1 outward tables and GSTR-3B liability summaries**, eliminating manual data entry.

Tax jurisdiction settings and entity GSTIN details are established under [choose your tax regime](/docs/tax/choose-tax-regime).

## GSTR-1 vs GSTR-3B Overview

BusinessKit organizes tax return calculations into two statutory tables:

| Return Type | Reporting Focus | Frequency | Key Data Generated |
| :--- | :--- | :--- | :--- |
| **GSTR-1** | Outward supplies of goods and services | Monthly / Quarterly | B2B invoices with buyer GSTIN, B2C large, B2C small, and HSN summaries |
| **GSTR-3B** | Self-assessed summary of liabilities & ITC | Monthly | Total outward tax liability, eligible ITC, and net cash tax payable |

## Generating a GSTR Return Summary

1. Navigate to **Tax** > **GST** from the primary dashboard navigation.
2. Select the target **Tax Period** using the `MM-YYYY` selector (for example, `10-2026`).
3. Select the return type: **GSTR-1** or **GSTR-3B**.
4. BusinessKit queries profile invoices via `fin_get_gst_return_summary` and displays calculated totals:
   - **Total Taxable Turnover**: Total value of goods and services supplied.
   - **CGST Collected**: Central tax liability from intra-state transactions.
   - **SGST Collected**: State tax liability from intra-state transactions.
   - **IGST Collected**: Integrated tax liability from inter-state supplies.
   - **Eligible ITC**: Inward tax credits calculated from [vendor input tax credit](/docs/tax/vendor-input-tax-credit).
   - **Net Tax Liability**: Outward tax minus eligible ITC.

```text
[GST Return Summary: 10-2026]
  ├── Total Taxable Sales: $48,200.00
  ├── Output Tax Collected:
  │     ├── CGST (9%): $3,600.00
  │     ├── SGST (9%): $3,600.00
  │     └── IGST (18%): $1,476.00
  ├── Less: Inward Input Tax Credit (ITC): $4,200.00
  └── Net Tax Payable: $4,476.00
```

## Marking Returns as Filed

Once you upload return figures to the government GST portal:
1. Return to the GST overview panel in BusinessKit.
2. Click **Mark Return Filed**.
3. Enter the 15-character **Acknowledgement Reference Number (ARN)** provided by the tax portal.
4. Set the official filing date.
5. Click **Confirm Filing Status**.

The period status transitions from `draft` to `filed`, locking the period against accidental modifications.

For businesses subject to source deductions, monitor statutory withholdings under [track tds and tcs](/docs/tax/track-tds-tcs).

To walk through a complete invoice-to-filing tutorial, review [prepare your gst return from your invoices](/docs/tax/prepare-gst-return-from-invoices).

## Content / CMS HTML Export

```html
<p>Periodic GST returns reconcile sales revenue with statutory tax collections, ensuring accurate remittance to revenue authorities. In BusinessKit, the GST return engine <strong>pulls data from confirmed sales invoices and inward purchases to compile GSTR-1 outward tables and GSTR-3B liability summaries</strong>, eliminating manual data entry.</p>

<p>Tax jurisdiction settings and entity GSTIN details are established under <a href="/docs/tax/choose-tax-regime">choose your tax regime</a>.</p>

<h2>GSTR-1 vs GSTR-3B Overview</h2>

<p>BusinessKit organizes tax return calculations into two statutory tables:</p>

<table>
  <thead>
    <tr>
      <th>Return Type</th>
      <th>Reporting Focus</th>
      <th>Frequency</th>
      <th>Key Data Generated</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>GSTR-1</strong></td>
      <td>Outward supplies of goods and services</td>
      <td>Monthly / Quarterly</td>
      <td>B2B invoices with buyer GSTIN, B2C large, B2C small, and HSN summaries</td>
    </tr>
    <tr>
      <td><strong>GSTR-3B</strong></td>
      <td>Self-assessed summary of liabilities &amp; ITC</td>
      <td>Monthly</td>
      <td>Total outward tax liability, eligible ITC, and net cash tax payable</td>
    </tr>
  </tbody>
</table>

<h2>Generating a GSTR Return Summary</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Tax &gt; GST</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Tax</strong> &gt; <strong>GST</strong> from the primary dashboard navigation.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select the target Tax Period using</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the target <strong>Tax Period</strong> using the <code>MM-YYYY</code> selector (for example, <code>10-2026</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the return type</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the return type: <strong>GSTR-1</strong> or <strong>GSTR-3B</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. BusinessKit queries profile invoices via fin_get_gst_return_summary</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit queries profile invoices via <code>fin_get_gst_return_summary</code> and displays calculated totals:</p>
      <ul>
        <li><strong>Total Taxable Turnover</strong>: Total value of goods and services supplied.</li>
        <li><strong>CGST Collected</strong>: Central tax liability from intra-state transactions.</li>
        <li><strong>SGST Collected</strong>: State tax liability from intra-state transactions.</li>
        <li><strong>IGST Collected</strong>: Integrated tax liability from inter-state supplies.</li>
        <li><strong>Eligible ITC</strong>: Inward tax credits calculated from <a href="/docs/tax/vendor-input-tax-credit">vendor input tax credit</a>.</li>
        <li><strong>Net Tax Liability</strong>: Outward tax minus eligible ITC.</li>
      </ul>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[GST Return Summary: 10-2026]
  ├── Total Taxable Sales: $48,200.00
  ├── Output Tax Collected:
  │     ├── CGST (9%): $3,600.00
  │     ├── SGST (9%): $3,600.00
  │     └── IGST (18%): $1,476.00
  ├── Less: Inward Input Tax Credit (ITC): $4,200.00
  └── Net Tax Payable: $4,476.00</code></pre>

<h2>Marking Returns as Filed</h2>

<p>Once you upload return figures to the government GST portal:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Return to the GST overview panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Return to the GST overview panel in BusinessKit.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Mark Return Filed</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Mark Return Filed</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the 15-character Acknowledgement Reference Number</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the 15-character <strong>Acknowledgement Reference Number (ARN)</strong> provided by the tax portal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Set the official filing date</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Set the official filing date.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Confirm Filing Status</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Confirm Filing Status</strong>.</p>
    </div>
  </div>
</div>

<p>The period status transitions from <code>draft</code> to <code>filed</code>, locking the period against accidental modifications.</p>

<p>For businesses subject to source deductions, monitor statutory withholdings under <a href="/docs/tax/track-tds-tcs">track tds and tcs</a>.</p>

<p>To walk through a complete invoice-to-filing tutorial, review <a href="/docs/tax/prepare-gst-return-from-invoices">prepare your gst return from your invoices</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between GSTR-1 and GSTR-3B in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>GSTR-1 summarizes detailed outward sales by invoice, customer GSTIN, and rate slab. GSTR-3B summarizes aggregate tax liability, eligible ITC, and net tax payable.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are confirmed invoices pulled into a tax return period?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit queries all confirmed sales documents within the specified calendar month or quarter, aggregating taxable values and tax components automatically.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you log an official Acknowledgement Reference Number (ARN) once filed?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can mark the period as filed and record the government portal ARN number to maintain an immutable compliance record.</p>
    </div>
  </div>
</div>
```

---
title: "TDS & TCS"
subtitle: "Record Tax Deducted and Collected at Source"
order: 5
app: "tax"
category: "Documents"
slug: "track-tds-tcs"
seo_title: "Tax: Tracking TDS and TCS Deductions and Challans"
description: "Track Tax Deducted at Source (TDS) and Tax Collected at Source (TCS), log section codes, and record deposit challan numbers using BusinessKit tax tools."
keywords:
  - "track tds tcs"
  - "tax deducted at source"
  - "tax collected at source"
  - "tds challan management"
faq:
  - q: "What is the difference between TDS and TCS?"
    a: "TDS is tax deducted from payments made to vendors, contractors, or landlords. TCS is tax collected from buyers on specific high-value transactions."
  - q: "What statutory section codes are supported in BusinessKit?"
    a: "BusinessKit supports common statutory codes including 194C (Contractor), 194J (Professional fees), 194I (Rent), 194Q (Purchase of goods), and 206C (TCS)."
  - q: "Can you log bank deposit challan numbers against TDS deductions?"
    a: "Yes, you can log the government bank challan identification number (CIN) and deposit date once withholding taxes are remitted."
status: publish
collection: "Documents"
updated: 2026-11-21
---

Statutory withholding regulations require businesses to deduct or collect taxes at the source of commercial payments. In BusinessKit, the TDS/TCS module lets financial controllers **log tax deductions, assign legal section codes, calculate withholding amounts, and record government deposit challan numbers**, ensuring compliance with income tax rules.

Withholding settings operate alongside entity legal profiles in [choose your tax regime](/docs/tax/choose-tax-regime).

## TDS vs TCS Overview

BusinessKit tracks source withholdings in `fin_tds_tcs_entries` according to statutory direction:

| Type | Direction | Responsibility | Common Statutory Sections |
| :--- | :--- | :--- | :--- |
| **TDS** | Deducted from vendor disbursements | You deduct tax before paying supplier; remit balance to government | **194C** (Contractor), **194J** (Professional / Legal), **194I** (Rent), **194Q** (Purchases > threshold) |
| **TCS** | Added to sales invoices | You collect tax from customer on sale; remit to government | **206C(1H)** (High-value goods sales), **206C** (Scrap, minerals, timber) |

Vendor profiles subject to withholding are managed under [vendors and vendor items](/docs/shop/vendors-vendor-items).

## Logging a TDS or TCS Entry

1. Navigate to **Tax** > **TDS/TCS** from the dashboard navigation.
2. Click **+ Log TDS/TCS Entry** to open the recording slide-over.
3. Select the **Entry Type**: `TDS` (Withheld on payment) or `TCS` (Collected on sale).
4. Enter the statutory **Section Code** (such as `194C` or `194J`).
5. Select the associated vendor contact or customer account.
6. Enter the **Base Amount** of the commercial transaction before withholding.
7. Enter the statutory **Rate %** (such as `1.0%`, `2.0%`, or `10.0%`).
8. BusinessKit calculates the withholding amount:

$$\text{Withholding Amount} = \text{Base Amount} \times \frac{\text{Rate \%}}{100}$$

9. Enter the financial reporting **Period** (such as `Q3-2026`).
10. If the tax has already been remitted to the treasury, input the **Challan Number** and deposit timestamp.
11. Click **Save Entry** to record the transaction.

```text
[Log TDS Entry]
  ├── Type: TDS
  ├── Section: 194J (Professional Services)
  ├── Party: Apex Legal Consultants
  ├── Base Amount: $10,000.00
  ├── Rate %: 10.0%
  ├── Calculated TDS Amount: $1,000.00
  └── Net Payable to Vendor: $9,000.00
```

## Remittance and Quarterly Reporting

At the close of each tax month:
- Review unremitted TDS liabilities grouped by section code.
- Generate treasury payment challans and remit funds to the authorized bank.
- Return to the TDS ledger to enter the issued challan reference number, marking the entry deposited.

Withholding entries integrate into your broader tax compliance alongside [gst returns (gstr-1 and gstr-3b)](/docs/tax/gst-returns).

For a complete monthly tax closing routine, follow [prepare your gst return from your invoices](/docs/tax/prepare-gst-return-from-invoices).

## Content / CMS HTML Export

```html
<p>Statutory withholding regulations require businesses to deduct or collect taxes at the source of commercial payments. In BusinessKit, the TDS/TCS module lets financial controllers <strong>log tax deductions, assign legal section codes, calculate withholding amounts, and record government deposit challan numbers</strong>, ensuring compliance with income tax rules.</p>

<p>Withholding settings operate alongside entity legal profiles in <a href="/docs/tax/choose-tax-regime">choose your tax regime</a>.</p>

<h2>TDS vs TCS Overview</h2>

<p>BusinessKit tracks source withholdings in <code>fin_tds_tcs_entries</code> according to statutory direction:</p>

<table>
  <thead>
    <tr>
      <th>Type</th>
      <th>Direction</th>
      <th>Responsibility</th>
      <th>Common Statutory Sections</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>TDS</strong></td>
      <td>Deducted from vendor disbursements</td>
      <td>You deduct tax before paying supplier; remit balance to government</td>
      <td><strong>194C</strong> (Contractor), <strong>194J</strong> (Professional / Legal), <strong>194I</strong> (Rent), <strong>194Q</strong> (Purchases &gt; threshold)</td>
    </tr>
    <tr>
      <td><strong>TCS</strong></td>
      <td>Added to sales invoices</td>
      <td>You collect tax from customer on sale; remit to government</td>
      <td><strong>206C(1H)</strong> (High-value goods sales), <strong>206C</strong> (Scrap, minerals, timber)</td>
    </tr>
  </tbody>
</table>

<p>Vendor profiles subject to withholding are managed under <a href="/docs/shop/vendors-vendor-items">vendors and vendor items</a>.</p>

<h2>Logging a TDS or TCS Entry</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Tax &gt; TDS/TCS</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Tax</strong> &gt; <strong>TDS/TCS</strong> from the dashboard navigation.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Log TDS/TCS Entry</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Log TDS/TCS Entry</strong> to open the recording slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select the Entry Type</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the <strong>Entry Type</strong>: <code>TDS</code> (Withheld on payment) or <code>TCS</code> (Collected on sale).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the statutory Section Code</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the statutory <strong>Section Code</strong> (such as <code>194C</code> or <code>194J</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Select the associated vendor contact</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the associated vendor contact or customer account.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Enter the Base Amount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the <strong>Base Amount</strong> of the commercial transaction before withholding.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Enter the statutory Rate %</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the statutory <strong>Rate %</strong> (such as <code>1.0%</code>, <code>2.0%</code>, or <code>10.0%</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. BusinessKit calculates the withholding amount</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit calculates the withholding amount:</p>
    </div>
  </div>
</div>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Formula:</strong> <code>Withholding Amount = Base Amount × (Rate % / 100)</code></p>
  </div>
</div>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">9. Enter the financial reporting Period</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the financial reporting <strong>Period</strong> (such as <code>Q3-2026</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">10. If the tax has already been</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the tax has already been remitted to the treasury, input the <strong>Challan Number</strong> and deposit timestamp.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">11. Click Save Entry to record</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Entry</strong> to record the transaction.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Log TDS Entry]
  ├── Type: TDS
  ├── Section: 194J (Professional Services)
  ├── Party: Apex Legal Consultants
  ├── Base Amount: $10,000.00
  ├── Rate %: 10.0%
  ├── Calculated TDS Amount: $1,000.00
  └── Net Payable to Vendor: $9,000.00</code></pre>

<h2>Remittance and Quarterly Reporting</h2>

<p>At the close of each tax month:</p>

<ul>
  <li>Review unremitted TDS liabilities grouped by section code.</li>
  <li>Generate treasury payment challans and remit funds to the authorized bank.</li>
  <li>Return to the TDS ledger to enter the issued challan reference number, marking the entry deposited.</li>
</ul>

<p>Withholding entries integrate into your broader tax compliance alongside <a href="/docs/tax/gst-returns">gst returns (gstr-1 and gstr-3b)</a>.</p>

<p>For a complete monthly tax closing routine, follow <a href="/docs/tax/prepare-gst-return-from-invoices">prepare your gst return from your invoices</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between TDS and TCS?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>TDS is tax deducted from payments made to vendors, contractors, or landlords. TCS is tax collected from buyers on specific high-value transactions.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What statutory section codes are supported in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit supports common statutory codes including 194C (Contractor), 194J (Professional fees), 194I (Rent), 194Q (Purchase of goods), and 206C (TCS).</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you log bank deposit challan numbers against TDS deductions?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can log the government bank challan identification number (CIN) and deposit date once withholding taxes are remitted.</p>
    </div>
  </div>
</div>
```

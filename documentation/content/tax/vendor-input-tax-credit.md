---
title: "Input Tax Credit"
subtitle: "Reconcile Purchase Tax and Maximize Inward Credits"
order: 4
app: "tax"
category: "Returns"
slug: "vendor-input-tax-credit"
seo_title: "Tax: Tracking Vendor Input Tax Credit (ITC)"
description: "Reconcile vendor input tax credit (ITC), verify supplier GSTIN compliance ratings, and offset purchase taxes against sales liabilities in BusinessKit."
keywords:
  - "input tax credit itc"
  - "vendor gst reconciliation"
  - "gstr 2b matching"
  - "purchase tax credits"
faq:
  - q: "What is Input Tax Credit (ITC) in BusinessKit?"
    a: "Input Tax Credit represents taxes paid on business purchases and capital goods that can be deducted from outward sales tax liabilities."
  - q: "How does BusinessKit calculate eligible ITC per vendor?"
    a: "BusinessKit aggregates taxable purchases and inward tax components recorded in goods receipts and supplier purchase bills by vendor GSTIN."
  - q: "What is a vendor GST compliance rating?"
    a: "A compliance score indicating whether the supplier files periodic outward returns promptly, ensuring their tax invoices qualify for full ITC claims."
status: publish
collection: "Returns"
updated: 2026-11-21
---

Input Tax Credit (ITC) allows businesses to offset taxes paid on commercial purchases, raw materials, and operating expenses against taxes collected on sales. In BusinessKit, the vendor ITC dashboard **tracks tax paid to distributors, verifies supplier GST compliance, and compiles reconciliation reports**, preventing lost tax credits.

Inward purchase records originate from supplier shipments documented in [goods receipts (purchases)](/docs/products-inventory/goods-receipts).

## How ITC Minimizes Net Tax Liability

When you purchase merchandise for resale or raw materials for manufacturing, taxes paid to suppliers become eligible tax credits:

$$\text{Net Tax Payable} = \text{Output Tax (Sales)} - \text{Input Tax Credit (Purchases)}$$

If your business collects $10,000 in output GST from customers but paid $6,500 in GST to suppliers during the same tax period, claiming ITC reduces your net cash tax remittance to $3,500.

Eligible credits offset tax liabilities reported under [gst returns (gstr-1 and gstr-3b)](/docs/tax/gst-returns).

## Navigating the Vendor ITC Summary

1. Open **Tax** > **GST** and click the **Vendor ITC** tab.
2. Select your reporting period or financial quarter.
3. Review the vendor table generated via `fin_get_vendor_itc_summary`:

| Vendor Name | GSTIN / PAN | Total Bills | Taxable Spend | CGST Paid | SGST Paid | IGST Paid | Total Eligible ITC |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Apex Wholesalers** | 27AABCA1234F1Z5 | 12 | $24,000.00 | $1,080.00 | $1,080.00 | $0.00 | $2,160.00 |
| **National Logistics**| 07BBPCL9876K1Z2 | 6 | $8,500.00 | $0.00 | $0.00 | $1,530.00 | $1,530.00 |
| **Office Depot Hub** | 27AABCO4567M1ZX | 4 | $3,200.00 | $288.00 | $288.00 | $0.00 | $576.00 |

Supplier contact profiles and payment terms are managed in [vendors and vendor items](/docs/shop/vendors-vendor-items).

## Reconciling Inward Credits Against GSTR-2B

To safeguard tax deductions during official audits:
1. Export the BusinessKit Vendor ITC report in CSV or JSON format.
2. Download your GSTR-2B auto-drafted statement from the tax portal.
3. Compare invoice numbers, dates, and taxable values across both records.
4. If a supplier failed to file their outward invoice, flag their contact profile in BusinessKit to halt payment until the invoice appears on the portal.

To prepare a complete monthly return incorporating both sales liabilities and purchase credits, follow [prepare your gst return from your invoices](/docs/tax/prepare-gst-return-from-invoices).

## Content / CMS HTML Export

```html
<p>Input Tax Credit (ITC) allows businesses to offset taxes paid on commercial purchases, raw materials, and operating expenses against taxes collected on sales. In BusinessKit, the vendor ITC dashboard <strong>tracks tax paid to distributors, verifies supplier GST compliance, and compiles reconciliation reports</strong>, preventing lost tax credits.</p>

<p>Inward purchase records originate from supplier shipments documented in <a href="/docs/products-inventory/goods-receipts">goods receipts (purchases)</a>.</p>

<h2>How ITC Minimizes Net Tax Liability</h2>

<p>When you purchase merchandise for resale or raw materials for manufacturing, taxes paid to suppliers become eligible tax credits:</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Formula:</strong> <code>Net Tax Payable = Output Tax (Sales) - Input Tax Credit (Purchases)</code></p>
  </div>
</div>

<p>If your business collects $10,000 in output GST from customers but paid $6,500 in GST to suppliers during the same tax period, claiming ITC reduces your net cash tax remittance to $3,500.</p>

<p>Eligible credits offset tax liabilities reported under <a href="/docs/tax/gst-returns">gst returns (gstr-1 and gstr-3b)</a>.</p>

<h2>Navigating the Vendor ITC Summary</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Tax &gt; GST and click</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Tax</strong> &gt; <strong>GST</strong> and click the <strong>Vendor ITC</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your reporting period or financial</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your reporting period or financial quarter.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review the vendor table generated</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the vendor table generated via <code>fin_get_vendor_itc_summary</code>:</p>
    </div>
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>Vendor Name</th>
      <th>GSTIN / PAN</th>
      <th>Total Bills</th>
      <th>Taxable Spend</th>
      <th>CGST Paid</th>
      <th>SGST Paid</th>
      <th>IGST Paid</th>
      <th>Total Eligible ITC</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Apex Wholesalers</strong></td>
      <td>27AABCA1234F1Z5</td>
      <td>12</td>
      <td>$24,000.00</td>
      <td>$1,080.00</td>
      <td>$1,080.00</td>
      <td>$0.00</td>
      <td>$2,160.00</td>
    </tr>
    <tr>
      <td><strong>National Logistics</strong></td>
      <td>07BBPCL9876K1Z2</td>
      <td>6</td>
      <td>$8,500.00</td>
      <td>$0.00</td>
      <td>$0.00</td>
      <td>$1,530.00</td>
      <td>$1,530.00</td>
    </tr>
    <tr>
      <td><strong>Office Depot Hub</strong></td>
      <td>27AABCO4567M1ZX</td>
      <td>4</td>
      <td>$3,200.00</td>
      <td>$288.00</td>
      <td>$288.00</td>
      <td>$0.00</td>
      <td>$576.00</td>
    </tr>
  </tbody>
</table>

<p>Supplier contact profiles and payment terms are managed in <a href="/docs/shop/vendors-vendor-items">vendors and vendor items</a>.</p>

<h2>Reconciling Inward Credits Against GSTR-2B</h2>

<p>To safeguard tax deductions during official audits:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Export the BusinessKit Vendor ITC report</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Export the BusinessKit Vendor ITC report in CSV or JSON format.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Download your GSTR-2B auto-drafted statement</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Download your GSTR-2B auto-drafted statement from the tax portal.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Compare invoice numbers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Compare invoice numbers, dates, and taxable values across both records.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. If a supplier failed to file</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If a supplier failed to file their outward invoice, flag their contact profile in BusinessKit to halt payment until the invoice appears on the portal.</p>
    </div>
  </div>
</div>

<p>To prepare a complete monthly return incorporating both sales liabilities and purchase credits, follow <a href="/docs/tax/prepare-gst-return-from-invoices">prepare your gst return from your invoices</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is Input Tax Credit (ITC) in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Input Tax Credit represents taxes paid on business purchases and capital goods that can be deducted from outward sales tax liabilities.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How does BusinessKit calculate eligible ITC per vendor?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit aggregates taxable purchases and inward tax components recorded in goods receipts and supplier purchase bills by vendor GSTIN.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is a vendor GST compliance rating?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A compliance score indicating whether the supplier files periodic outward returns promptly, ensuring their tax invoices qualify for full ITC claims.</p>
    </div>
  </div>
</div>
```

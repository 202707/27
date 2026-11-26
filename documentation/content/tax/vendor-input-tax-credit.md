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

```html
<p class="lead">Track Input Tax Credit (ITC) accrued on purchase invoices, compare with vendor GSTR-2B statements, and offset tax liability against collected sales tax.</p>
<h2>ITC Reconciliation Flow</h2>
<div class="steps">
  <div class="step-item">
    <div class="step-num">1</div>
    <div class="step-body">
      <strong>Record Purchase Invoices</strong>
      <p>Log supplier bills with vendor GSTIN and claimed tax breakdown.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">2</div>
    <div class="step-body">
      <strong>Reconcile GSTR-2B</strong>
      <p>Match inward invoices against government portal data to ensure vendor compliance.</p>
    </div>
  </div>
  <div class="step-item">
    <div class="step-num">3</div>
    <div class="step-body">
      <strong>Offset Tax Liability</strong>
      <p>Net eligible ITC against outward tax payable in your monthly GSTR-3B.</p>
    </div>
  </div>
</div>
```

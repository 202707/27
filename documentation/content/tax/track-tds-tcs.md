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

```html
<p class="lead">Manage Tax Deducted at Source (TDS) on contractor payments and Tax Collected at Source (TCS) on high-value scrap or goods sales.</p>
<h2>Section Classifications</h2>
<table>
  <thead>
    <tr>
      <th>Section</th>
      <th>Transaction Type</th>
      <th>Default Threshold / Rate</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>194C</code></td>
      <td>Contractor and Subcontractor Fees</td>
      <td>1% (Individual) / 2% (Company)</td>
    </tr>
    <tr>
      <td><code>194J</code></td>
      <td>Professional and Technical Fees</td>
      <td>2% or 10%</td>
    </tr>
    <tr>
      <td><code>206C(1H)</code></td>
      <td>TCS on Sale of Goods over 50 Lakhs</td>
      <td>0.1% on excess consideration</td>
    </tr>
  </tbody>
</table>
```

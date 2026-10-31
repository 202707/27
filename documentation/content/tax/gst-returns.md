---
title: "GST Returns (GSTR-1 and GSTR-3B)"
subtitle: "Track Outward Supplies and Monthly Tax Summaries"
order: 4
app: "tax"
category: "Returns"
slug: "gst-returns"
seo_title: "File GST Returns GSTR-1 and GSTR-3B in BusinessKit"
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
---

# GST Returns (GSTR-1 and GSTR-3B)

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

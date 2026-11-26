---
title: "Tax Rates"
subtitle: "Create Named Rates and Statutory Tax Slabs"
order: 2
app: "tax"
category: "Setup"
slug: "set-up-tax-rates"
seo_title: "Tax: Configuring Tax Slabs, GST, VAT, and Rates"
description: "Set up named tax rates, GST percentage slabs, and split tax components in BusinessKit to automate sales tax calculations across products and invoices."
keywords:
  - "tax rates setup"
  - "gst slabs configuration"
  - "cgst sgst split"
  - "vat percentage slabs"
faq:
  - q: "Can a single tax rate split into separate state and central components?"
    a: "Yes, BusinessKit supports component breakdowns, allowing an 18% GST rate to split automatically into 9% CGST and 9% SGST for intra-state billing."
  - q: "Can you create a 0% tax-exempt rate for essential goods?"
    a: "Yes, you can configure a dedicated Nil or Exempt rate with a 0% percentage for non-taxable groceries, medicines, or export merchandise."
  - q: "How do you apply a newly created tax rate to existing catalog products?"
    a: "You can assign the tax rate to individual items in the product editor or execute a bulk rate assignment from the tax configuration table."
status: publish
collection: "Setup"
updated: 2026-11-21
---

Configuring statutory tax rates ensures that point-of-sale registers and invoices compute accurate tax liabilities for every transaction. In BusinessKit, tax rates represent **named percentage rules that split into component levies or consolidate into flat taxes**, depending on transaction jurisdiction.

Tax rates operate under your profile's legal framework defined in [choose your tax regime](/docs/tax/choose-tax-regime).

## Standard Rate Slabs and Components

Tax rates stored in `fin_tax_rates` combine a total percentage with a JSON component specification:

| Tax Rate Name | Total Rate % | Component Breakdown | Common Application |
| :--- | :--- | :--- | :--- |
| **GST 0% (Exempt)** | 0.0% | `{"cgst":0, "sgst":0}` | Fresh produce, unbranded grains, books |
| **GST 5%** | 5.0% | `{"cgst":2.5, "sgst":2.5}` | Packaged food, apparel under threshold, medicines |
| **GST 12%** | 12.0% | `{"cgst":6, "sgst":6}` | Processed food items, computers, hotel rooms |
| **GST 18%** | 18.0% | `{"cgst":9, "sgst":9}` | Consumer electronics, software, professional services |
| **GST 28%** | 28.0% | `{"cgst":14, "sgst":14}` | Luxury automobiles, air conditioners, tobacco |
| **VAT Standard 20%**| 20.0% | `{"vat":20}` | General retail merchandise in the UK / EU |

## Creating a Custom Tax Rate

1. Navigate to **Tax** > **Settings** and scroll to the **Tax Rates** section.
2. Click **+ Add Tax Rate** to display the rate creation drawer.
3. Enter a descriptive name (for example, `GST 18%` or `Reduced VAT 5%`).
4. Enter the total tax percentage (such as `18.0`).
5. If using GST, define component splits:
   - **CGST %**: Central tax portion (e.g. `9.0`).
   - **SGST %**: State tax portion (e.g. `9.0`).
   - **IGST %**: Inter-state rate (e.g. `18.0`).
6. Toggle **Active** to make the rate available across product dropdowns.
7. Click **Save Rate**.

```text
[Create Tax Rate]
  ├── Name: GST 18%
  ├── Total Rate: 18.0%
  ├── Components:
  │     ├── CGST: 9.0%
  │     ├── SGST: 9.0%
  │     └── IGST: 18.0%
  └── Status: Active
```

## Linking Tax Rates to Catalog Items

Once created, link tax rates to products in [products, services, and bundles](/docs/products-inventory/products-services-bundles):
1. Open the target product inside the catalog editor.
2. Switch to the **Pricing** tab.
3. Select your tax rate from the **Tax Rate** selector dropdown.
4. Save the product.

When added to invoices, line items compute taxes according to the selected rate. Inward and outward tax totals accumulate into periodic reports accessible under [gst returns (gstr-1 and gstr-3b)](/docs/tax/gst-returns).

For a complete reconciliation tutorial, follow [prepare your gst return from your invoices](/docs/tax/prepare-gst-return-from-invoices).

```html
<p class="lead">Define standard tax slabs, configure compound tax rates, and assign default percentage rates across item categories and service lines.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Intra-State vs Inter-State GST</div>
  <p>In India GST mode, BusinessKit compares the customer's state code with your company GSTIN to automatically apply intra-state (CGST + SGST) or inter-state (IGST).</p>
</div>
```

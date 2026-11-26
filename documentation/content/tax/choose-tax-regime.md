---
title: "Tax Regimes"
subtitle: "Configure Profile Tax Jurisdiction and Statutory Settings"
order: 1
app: "tax"
category: "Setup"
slug: "choose-tax-regime"
seo_title: "Tax: Choosing and Configuring Your Business Tax Regime"
description: "Select your business tax regime, configure GSTIN, VAT, or Sales Tax jurisdictions, and set invoice tax calculation modes in BusinessKit tax settings."
keywords:
  - "tax regime configuration"
  - "gstin setup businesskit"
  - "vat sales tax settings"
  - "invoice tax mode"
faq:
  - q: "What tax regimes can you configure in BusinessKit?"
    a: "BusinessKit supports GST (Goods and Services Tax), VAT (Value Added Tax), US Sales Tax, and None (Non-Taxable) regimes."
  - q: "What is the difference between item-level and global tax mode?"
    a: "Item-level mode applies specific tax rates defined on individual products, while global tax mode applies a single flat tax percentage across the entire invoice subtotal."
  - q: "Can you toggle tax-inclusive pricing on customer bills?"
    a: "Yes, enabling the tax-inclusive setting treats entered product prices as already containing statutory taxes, backing out tax amounts automatically."
status: publish
collection: "Setup"
updated: 2026-11-21
---

Selecting your business tax regime configures invoice calculations, statutory identifiers, and tax return reporting to **comply with local revenue authority mandates**. In BusinessKit, profile tax settings determine whether invoices compute split CGST/SGST, single-rate IGST, European VAT, or state sales tax.

Tax regime rules govern calculations applied across [invoices and sales orders](/docs/shop/invoices-sales-orders).

## Supported Tax Regimes

BusinessKit stores jurisdiction settings in `fin_tax_configs` with four primary tax frameworks:

| Regime | Applicable Regions | Default Tax Components | Primary Identifiers |
| :--- | :--- | :--- | :--- |
| **GST** | India, Australia, Singapore | CGST, SGST, IGST, UTGST | GSTIN (15 characters), State Code |
| **VAT** | UK, European Union, UAE, Gulf | Standard VAT, Reduced VAT, Zero VAT | VAT Registration Number |
| **Sales Tax** | United States, Canada | State Tax, County Tax, City Tax | State Tax Permit ID, Nexus rules |
| **None** | Exempt businesses, SEZ units | Zero tax calculations | Tax Exemption Number / LUT # |

## Step-by-Step Regime Configuration

1. Navigate to **Tax** > **Settings** from the main dashboard sidebar.
2. Under the **Tax Jurisdiction** panel, choose your primary operational framework: `GST`, `VAT`, `Sales Tax`, or `None`.
3. Select your registered **Country** and base operating **Currency**.
4. If operating under Indian GST, enter your 15-character **GSTIN** and registered legal entity name.
5. Enter your business registration address, postal code, and state code.
6. Select your **Tax Mode**:
   - **Item Mode**: Each catalog item determines its own tax rate via [set up tax rates](/docs/tax/set-up-tax-rates).
   - **Global Mode**: Invoices apply a uniform percentage across all billed merchandise.
7. Toggle **Tax Inclusive Pricing** if your retail prices include taxes by default.
8. Click **Save Tax Configuration**.

```text
[Tax Settings]
  ├── Regime: GST (India)
  ├── GSTIN: 27AABCU9603R1ZM
  ├── Legal Name: Acme Retailers Private Limited
  ├── State Code: 27 (Maharashtra)
  ├── Tax Mode: Item-Level
  └── Tax Inclusive: Enabled
```

## Statutory Invoicing Rules

Once configured, BusinessKit enforces statutory invoice requirements:
- Invoices print your registered tax identifier, legal name, and state code in the invoice header.
- Cross-state sales automatically switch from intra-state CGST + SGST to inter-state IGST.
- Exporters operating under Letter of Undertaking can enter their LUT registration number to generate zero-rated export bills.

Sales recorded under this regime populate your periodic tax summaries in [gst returns (gstr-1 and gstr-3b)](/docs/tax/gst-returns).

To follow a complete monthly return preparation workflow, read [prepare your gst return from your invoices](/docs/tax/prepare-gst-return-from-invoices).

```html
<p class="lead">Select your primary jurisdiction tax regime—such as India GST, UK/EU VAT, or US Sales Tax—to configure legal compliance and invoicing fields.</p>
<h2>Supported Regimes</h2>
<table>
  <thead>
    <tr>
      <th>Regime Code</th>
      <th>Jurisdiction</th>
      <th>Key Invoicing Mechanics</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>GST</strong></td>
      <td>India</td>
      <td>CGST, SGST, IGST split based on state of supply; HSN/SAC tracking</td>
    </tr>
    <tr>
      <td><strong>VAT</strong></td>
      <td>UK, Europe, GCC</td>
      <td>Standard, reduced, zero-rate, and reverse charge mechanisms</td>
    </tr>
    <tr>
      <td><strong>SALES_TAX</strong></td>
      <td>United States</td>
      <td>State, county, and city destination nexus tax rates</td>
    </tr>
  </tbody>
</table>
```

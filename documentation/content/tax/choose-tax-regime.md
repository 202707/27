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

## Content / CMS HTML Export

```html
<p>Selecting your business tax regime configures invoice calculations, statutory identifiers, and tax return reporting to <strong>comply with local revenue authority mandates</strong>. In BusinessKit, profile tax settings determine whether invoices compute split CGST/SGST, single-rate IGST, European VAT, or state sales tax.</p>

<p>Tax regime rules govern calculations applied across <a href="/docs/shop/invoices-sales-orders">invoices and sales orders</a>.</p>

<h2>Supported Tax Regimes</h2>

<p>BusinessKit stores jurisdiction settings in <code>fin_tax_configs</code> with four primary tax frameworks:</p>

<table>
  <thead>
    <tr>
      <th>Regime</th>
      <th>Applicable Regions</th>
      <th>Default Tax Components</th>
      <th>Primary Identifiers</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>GST</strong></td>
      <td>India, Australia, Singapore</td>
      <td>CGST, SGST, IGST, UTGST</td>
      <td>GSTIN (15 characters), State Code</td>
    </tr>
    <tr>
      <td><strong>VAT</strong></td>
      <td>UK, European Union, UAE, Gulf</td>
      <td>Standard VAT, Reduced VAT, Zero VAT</td>
      <td>VAT Registration Number</td>
    </tr>
    <tr>
      <td><strong>Sales Tax</strong></td>
      <td>United States, Canada</td>
      <td>State Tax, County Tax, City Tax</td>
      <td>State Tax Permit ID, Nexus rules</td>
    </tr>
    <tr>
      <td><strong>None</strong></td>
      <td>Exempt businesses, SEZ units</td>
      <td>Zero tax calculations</td>
      <td>Tax Exemption Number / LUT #</td>
    </tr>
  </tbody>
</table>

<h2>Step-by-Step Regime Configuration</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Tax &gt; Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Tax</strong> &gt; <strong>Settings</strong> from the main dashboard sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Under the Tax Jurisdiction panel</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Under the <strong>Tax Jurisdiction</strong> panel, choose your primary operational framework: <code>GST</code>, <code>VAT</code>, <code>Sales Tax</code>, or <code>None</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select your registered Country and base</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your registered <strong>Country</strong> and base operating <strong>Currency</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. If operating under Indian GST</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If operating under Indian GST, enter your 15-character <strong>GSTIN</strong> and registered legal entity name.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter your business registration address</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter your business registration address, postal code, and state code.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select your Tax Mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your <strong>Tax Mode</strong>:</p>
      <ul>
        <li><strong>Item Mode</strong>: Each catalog item determines its own tax rate via <a href="/docs/tax/set-up-tax-rates">set up tax rates</a>.</li>
        <li><strong>Global Mode</strong>: Invoices apply a uniform percentage across all billed merchandise.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Toggle Tax Inclusive Pricing if your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle <strong>Tax Inclusive Pricing</strong> if your retail prices include taxes by default.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">8. Click Save Tax Configuration</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Tax Configuration</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Tax Settings]
  ├── Regime: GST (India)
  ├── GSTIN: 27AABCU9603R1ZM
  ├── Legal Name: Acme Retailers Private Limited
  ├── State Code: 27 (Maharashtra)
  ├── Tax Mode: Item-Level
  └── Tax Inclusive: Enabled</code></pre>

<h2>Statutory Invoicing Rules</h2>

<p>Once configured, BusinessKit enforces statutory invoice requirements:</p>

<ul>
  <li>Invoices print your registered tax identifier, legal name, and state code in the invoice header.</li>
  <li>Cross-state sales automatically switch from intra-state CGST + SGST to inter-state IGST.</li>
  <li>Exporters operating under Letter of Undertaking can enter their LUT registration number to generate zero-rated export bills.</li>
</ul>

<p>Sales recorded under this regime populate your periodic tax summaries in <a href="/docs/tax/gst-returns">gst returns (gstr-1 and gstr-3b)</a>.</p>

<p>To follow a complete monthly return preparation workflow, read <a href="/docs/tax/prepare-gst-return-from-invoices">prepare your gst return from your invoices</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What tax regimes can you configure in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit supports GST (Goods and Services Tax), VAT (Value Added Tax), US Sales Tax, and None (Non-Taxable) regimes.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between item-level and global tax mode?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Item-level mode applies specific tax rates defined on individual products, while global tax mode applies a single flat tax percentage across the entire invoice subtotal.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you toggle tax-inclusive pricing on customer bills?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, enabling the tax-inclusive setting treats entered product prices as already containing statutory taxes, backing out tax amounts automatically.</p>
    </div>
  </div>
</div>
```

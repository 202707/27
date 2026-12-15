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

## Content / CMS HTML Export

```html
<p>Configuring statutory tax rates ensures that point-of-sale registers and invoices compute accurate tax liabilities for every transaction. In BusinessKit, tax rates represent <strong>named percentage rules that split into component levies or consolidate into flat taxes</strong>, depending on transaction jurisdiction.</p>

<p>Tax rates operate under your profile's legal framework defined in <a href="/docs/tax/choose-tax-regime">choose your tax regime</a>.</p>

<h2>Standard Rate Slabs and Components</h2>

<p>Tax rates stored in <code>fin_tax_rates</code> combine a total percentage with a JSON component specification:</p>

<table>
  <thead>
    <tr>
      <th>Tax Rate Name</th>
      <th>Total Rate %</th>
      <th>Component Breakdown</th>
      <th>Common Application</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>GST 0% (Exempt)</strong></td>
      <td>0.0%</td>
      <td><code>{&quot;cgst&quot;:0, &quot;sgst&quot;:0}</code></td>
      <td>Fresh produce, unbranded grains, books</td>
    </tr>
    <tr>
      <td><strong>GST 5%</strong></td>
      <td>5.0%</td>
      <td><code>{&quot;cgst&quot;:2.5, &quot;sgst&quot;:2.5}</code></td>
      <td>Packaged food, apparel under threshold, medicines</td>
    </tr>
    <tr>
      <td><strong>GST 12%</strong></td>
      <td>12.0%</td>
      <td><code>{&quot;cgst&quot;:6, &quot;sgst&quot;:6}</code></td>
      <td>Processed food items, computers, hotel rooms</td>
    </tr>
    <tr>
      <td><strong>GST 18%</strong></td>
      <td>18.0%</td>
      <td><code>{&quot;cgst&quot;:9, &quot;sgst&quot;:9}</code></td>
      <td>Consumer electronics, software, professional services</td>
    </tr>
    <tr>
      <td><strong>GST 28%</strong></td>
      <td>28.0%</td>
      <td><code>{&quot;cgst&quot;:14, &quot;sgst&quot;:14}</code></td>
      <td>Luxury automobiles, air conditioners, tobacco</td>
    </tr>
    <tr>
      <td><strong>VAT Standard 20%</strong></td>
      <td>20.0%</td>
      <td><code>{&quot;vat&quot;:20}</code></td>
      <td>General retail merchandise in the UK / EU</td>
    </tr>
  </tbody>
</table>

<h2>Creating a Custom Tax Rate</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Tax &gt; Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Tax</strong> &gt; <strong>Settings</strong> and scroll to the <strong>Tax Rates</strong> section.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add Tax Rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Tax Rate</strong> to display the rate creation drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter a descriptive name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a descriptive name (for example, <code>GST 18%</code> or <code>Reduced VAT 5%</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter the total tax percentage</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the total tax percentage (such as <code>18.0</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. If using GST</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If using GST, define component splits:</p>
      <ul>
        <li><strong>CGST %</strong>: Central tax portion (e.g. <code>9.0</code>).</li>
        <li><strong>SGST %</strong>: State tax portion (e.g. <code>9.0</code>).</li>
        <li><strong>IGST %</strong>: Inter-state rate (e.g. <code>18.0</code>).</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Toggle Active to make the rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle <strong>Active</strong> to make the rate available across product dropdowns.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Save Rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Rate</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Create Tax Rate]
  ├── Name: GST 18%
  ├── Total Rate: 18.0%
  ├── Components:
  │     ├── CGST: 9.0%
  │     ├── SGST: 9.0%
  │     └── IGST: 18.0%
  └── Status: Active</code></pre>

<h2>Linking Tax Rates to Catalog Items</h2>

<p>Once created, link tax rates to products in <a href="/docs/products-inventory/products-services-bundles">products, services, and bundles</a>:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the target product inside</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the target product inside the catalog editor.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Switch to the Pricing tab</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch to the <strong>Pricing</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select your tax rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your tax rate from the <strong>Tax Rate</strong> selector dropdown.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Save the product</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Save the product.</p>
    </div>
  </div>
</div>

<p>When added to invoices, line items compute taxes according to the selected rate. Inward and outward tax totals accumulate into periodic reports accessible under <a href="/docs/tax/gst-returns">gst returns (gstr-1 and gstr-3b)</a>.</p>

<p>For a complete reconciliation tutorial, follow <a href="/docs/tax/prepare-gst-return-from-invoices">prepare your gst return from your invoices</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a single tax rate split into separate state and central components?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit supports component breakdowns, allowing an 18% GST rate to split automatically into 9% CGST and 9% SGST for intra-state billing.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you create a 0% tax-exempt rate for essential goods?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can configure a dedicated Nil or Exempt rate with a 0% percentage for non-taxable groceries, medicines, or export merchandise.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do you apply a newly created tax rate to existing catalog products?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can assign the tax rate to individual items in the product editor or execute a bulk rate assignment from the tax configuration table.</p>
    </div>
  </div>
</div>
```

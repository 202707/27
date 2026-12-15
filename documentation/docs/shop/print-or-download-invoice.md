---
title: "Print Invoices"
subtitle: "Output thermal slips and A4 invoices"
seo_title: "Shop: Thermal Printing, PDF Invoices, and Sharing"
slug: print-or-download-invoice
description: "Print thermal POS receipts, continuous-feed dot-matrix slips, or standard A4 tax invoices and download PDFs for customer distribution in BusinessKit Shop."
app: shop
collection: Billing & POS
type: how-to
order: 12
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src/components/shop/InvoicePrintModal.tsx
  - src/components/shop/InvoiceDetailSlideOver.tsx
related:
  - shop/invoices-sales-orders
  - shop/payments-on-bill
  - shop/bill-walk-in-customer-print-invoice
  - tax/gst-returns
faq:
  - q: "What paper sizes does BusinessKit support for printing?"
    a: "BusinessKit supports 80mm and 58mm thermal receipts, continuous-feed dot-matrix tractor paper, and full-page standard A4 or Letter sizes."
  - q: "Can I send an invoice summary directly over WhatsApp?"
    a: "Yes. The print modal includes a WhatsApp button that formats an itemized billing summary to send directly to your customer's mobile number."
---

Print sales receipts on counter thermal printers, generate continuous-feed tractor paper invoices, or download standard A4 tax PDFs for your clients.

## Requirements

- An active profile with the **Shop** app installed
- A finalized or draft invoice in your billing records
- A connected local printer or PDF viewer

## Open the Print & Preview Modal

You can print directly after completing a sale or from your invoice history table.

1. Navigate to **Shop** > **Billing** (`/dashboard/shop`).
2. Locate the invoice on the table and select the **Print** icon, or open the **Invoice Details** slideout and select **Print / PDF**.
3. The multi-format print modal opens with a live preview of the document.

## Choose Your Document Format

Select the layout that matches your printer hardware and transaction type:

- **Thermal Receipt (80mm / 58mm)**: Vertical slip layout for counter receipt printers. Displays company name, contact numbers, itemized rows, tax summary, and cashier name.
- **Classic Standard (A4)**: Full-page layout for B2B tax invoices. Includes formal billing headers, buyer and seller GSTINs, state codes, bank transfer details, and digital signature blocks.
- **Dot Matrix**: Pre-formatted layout for continuous-feed tractor paper used in wholesale trade and distribution warehouses.

## Print or Save as PDF

Output your document using native operating system print services.

1. In the preview modal, choose **Print** to open your system print dialog.
2. Select your printer destination (such as your thermal USB/network printer or desktop office printer).
3. Alternatively, select **Download PDF** to export a clean digital copy to your device.
4. To message the customer directly, select the **WhatsApp** icon to generate a formatted text summary with document totals and payment links.

## Check It Worked

The invoice sends to your printer spooler, or the exported PDF downloads into your local files with the invoice number in the filename.

## Next

- [Bill a Walk-In Customer and Print the Invoice](/docs/shop/bill-walk-in-customer-print-invoice): Walk through a fast counter checkout recipe.
- [GST Returns (GSTR-1 and GSTR-3B)](/docs/tax/gst-returns): Compile invoice data for quarterly tax filings.

## Content / CMS HTML Export

```html
<p>Print sales receipts on counter thermal printers, generate continuous-feed tractor paper invoices, or download standard A4 tax PDFs for your clients.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>A finalized or draft invoice in your billing records</li>
  <li>A connected local printer or PDF viewer</li>
</ul>

<h2>Open the Print &amp; Preview Modal</h2>

<p>You can print directly after completing a sale or from your invoice history table.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Billing</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Billing</strong> (<code>/dashboard/shop</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Locate the invoice on the table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the invoice on the table and select the <strong>Print</strong> icon, or open the <strong>Invoice Details</strong> slideout and select <strong>Print / PDF</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The multi-format print modal opens</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The multi-format print modal opens with a live preview of the document.</p>
    </div>
  </div>
</div>

<h2>Choose Your Document Format</h2>

<p>Select the layout that matches your printer hardware and transaction type:</p>

<ul>
  <li><strong>Thermal Receipt (80mm / 58mm)</strong>: Vertical slip layout for counter receipt printers. Displays company name, contact numbers, itemized rows, tax summary, and cashier name.</li>
  <li><strong>Classic Standard (A4)</strong>: Full-page layout for B2B tax invoices. Includes formal billing headers, buyer and seller GSTINs, state codes, bank transfer details, and digital signature blocks.</li>
  <li><strong>Dot Matrix</strong>: Pre-formatted layout for continuous-feed tractor paper used in wholesale trade and distribution warehouses.</li>
</ul>

<h2>Print or Save as PDF</h2>

<p>Output your document using native operating system print services.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the preview modal</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the preview modal, choose <strong>Print</strong> to open your system print dialog.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your printer destination</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your printer destination (such as your thermal USB/network printer or desktop office printer).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Alternatively</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Alternatively, select <strong>Download PDF</strong> to export a clean digital copy to your device.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. To message the customer directly</div>
    <div data-type="step-content" class="tech-step__content">
      <p>To message the customer directly, select the <strong>WhatsApp</strong> icon to generate a formatted text summary with document totals and payment links.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>The invoice sends to your printer spooler, or the exported PDF downloads into your local files with the invoice number in the filename.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What paper sizes does BusinessKit support for printing?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit supports 80mm and 58mm thermal receipts, continuous-feed dot-matrix tractor paper, and full-page standard A4 or Letter sizes.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I send an invoice summary directly over WhatsApp?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. The print modal includes a WhatsApp button that formats an itemized billing summary to send directly to your customer's mobile number.</p>
    </div>
  </div>
</div>
```

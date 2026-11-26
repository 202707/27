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

```html
<p class="lead">Output formatted sales documents across standard desktop printers, 2-inch and 3-inch thermal POS receipt rolls, or share digital PDF copies via messaging.</p>
<h2>Printer Support</h2>
<table>
  <thead>
    <tr>
      <th>Format</th>
      <th>Target Hardware</th>
      <th>Features</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Thermal Receipt</strong></td>
      <td>ESC/POS, USB, Network Thermal Printers</td>
      <td>Compact 80mm/58mm rolls, cash drawer trigger</td>
    </tr>
    <tr>
      <td><strong>Standard A4 / Letter</strong></td>
      <td>Laser & Inkjet Printers</td>
      <td>Full B2B tax invoice layout with signature blocks</td>
    </tr>
  </tbody>
</table>
```

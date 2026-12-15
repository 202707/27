---
title: "Search Apps"
subtitle: "Find tools by name or description"
seo_title: "Apps: Search Apps by Feature, Name, or Category"
slug: search-apps
description: "Filter BusinessKit applications by keyword, title, category, or feature description to quickly locate and open specific business tools on desktop and mobile."
app: apps
collection: Browse & Install
type: how-to
order: 2
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src/routes/apps/index.tsx
  - src/components/app/AppTopbar.tsx
related:
  - apps/browse-apps
  - apps/switch-between-grid-list-view
  - apps/install-app
  - apps/free-apps
faq:
  - q: "Does the search query look inside app data or just app titles?"
    a: "Search matches against application names, descriptions, categories, and taglines. It does not query your actual invoices or contacts."
  - q: "How do I clear an active search filter?"
    a: "Select the X icon inside the search bar, or delete the search text manually to display the full catalog again."
---

Search the application catalog to locate specific tools, categories, or features without scrolling through every category section.

## Requirements

- An active BusinessKit session on the Apps page (`/apps`)

## Search on Desktop

Desktop views embed the catalog search bar in the top navigation header.

1. Navigate to the **Apps** page from the sidebar.
2. Select the search field labeled **Search apps...** in the top navigation bar.
3. Type a query, such as `tax`, `pos`, `invoice`, or `crm`.
4. BusinessKit updates the displayed cards in real time, matching terms against app titles, categories, subtitles, and feature taglines.
5. In list view, relevant sub-cards such as Products, Restaurant tables, and Hotel stays also match inventory and hospitality terms.
6. To reset the catalog, select the clear (**X**) icon on the right side of the search input.

## Search on Mobile

On phones and smaller screens, search appears directly above the application grid.

1. Open **Apps** from the bottom dock.
2. Locate the search field at the top of the content area.
3. Tap the input and enter your keyword.
4. The list filters instantly to matching cards.
5. Tap the **X** button to dismiss the search filter.

## Check It Worked

When a search term is entered, only applications matching the keyword remain visible. If no tools match your query, empty category sections hide automatically until the filter clears.

## Next

- [Switch Between Grid and List View](/docs/apps/switch-between-grid-list-view): Change between visual tile cards and row lists.
- [Install an App](/docs/apps/install-app): Add a discovered tool to your profile database.

```html
<p>Filter the BusinessKit application catalog in real time by tool name, operational category, or feature description to quickly locate workspaces on desktop and mobile.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Catalog Scope:</strong> Search matches against application titles, feature descriptions, and category tags. It does not search through your private customer records or invoice numbers.</p>
  </div>
</div>

<h2>Search Steps by Platform</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Focus Search Input</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On desktop, click the <strong>Search apps...</strong> field in the top navigation bar. On mobile devices, tap the search box pinned at the top of the apps view.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Enter Keyword Query</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Type keywords such as <code>pos</code>, <code>tax</code>, <code>invoice</code>, <code>table</code>, or <code>crm</code>. Results filter instantly as you type.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Launch or Clear Filter</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Open</strong> or <strong>Install</strong> on any matching card. To restore the full catalog, click the <strong>✕</strong> clear button inside the search field.</p>
    </div>
  </div>
</div>

<h2>Search Keyword Matching Guide</h2>
<table>
  <thead>
    <tr>
      <th>Search Query</th>
      <th>Matched Workspaces</th>
      <th>Common Use Cases</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>pos</code> or <code>billing</code></td>
      <td>Shop, POS Billing, Shift Register</td>
      <td>Retail counter sales, barcode checkouts, and thermal receipt printing.</td>
    </tr>
    <tr>
      <td><code>tax</code> or <code>gst</code></td>
      <td>Tax Overview, GST Returns, e-Way Bills</td>
      <td>Tax rate configuration, GSTR-1 preparation, and e-Invoicing.</td>
    </tr>
    <tr>
      <td><code>leads</code> or <code>deals</code></td>
      <td>CRM, Contacts, Sales Pipelines</td>
      <td>Managing customer directories, sales pipelines, and follow-up activities.</td>
    </tr>
    <tr>
      <td><code>rooms</code> or <code>tables</code></td>
      <td>Stays (Hotel Folios), Restaurant Tables</td>
      <td>Guest check-in calendars, table turnover, and Kitchen Order Tickets (KOT).</td>
    </tr>
  </tbody>
</table>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">Does the search query look inside app data or just app titles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Search matches against application names, descriptions, categories, and feature taglines. It does not query your actual invoices, contacts, or database rows.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do I clear an active search filter?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Click the ✕ clear button on the right side of the search input, or press the Escape key to reset the catalog view.</p>
    </div>
  </div>
</div>
```

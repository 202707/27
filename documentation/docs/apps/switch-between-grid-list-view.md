---
title: "Grid List View"
subtitle: "Toggle card and table catalog layouts"
seo_title: "Apps: Switch Between Grid and List View in App Directory"
slug: switch-between-grid-list-view
description: "Toggle between visual grid cards and categorized list rows on the BusinessKit Apps page using top bar controls to customize your catalog browsing preferences."
app: apps
collection: Browse & Install
type: how-to
order: 3
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src/components/app/AppTopbar.tsx
  - src/routes/apps/index.tsx
  - src/lib/app-context.tsx
related:
  - apps/browse-apps
  - apps/search-apps
  - apps/install-app
  - dashboard/dashboard-analytics
faq:
  - q: "Does switching views alter the installed state of my apps?"
    a: "No. The view mode only affects visual presentation on the Apps screen and does not modify your data or app installations."
  - q: "Does the app remember my preferred view setting?"
    a: "Yes. BusinessKit maintains your selected view mode within your session context across page navigations."
---

Switch between visual grid cards and compact list sections on the Apps page depending on your screen size and preferred layout.

## Requirements

- An active BusinessKit session on the Apps screen (`/apps`)
- Desktop or tablet interface displaying the top navigation bar

## Switch to Grid View

Grid view presents applications as multi-column visual cards displaying app banners, icons, descriptions, and status badges.

1. In the top navigation bar, locate the view mode toggle to the right of the search input.
2. Select the **Grid** button (represented by a four-square grid icon).
3. The catalog rearranges into a responsive grid that automatically scales between one and four columns depending on your window width and whether the agent sidebar is open.
4. Each card displays the app title, category badge, and action button.

## Switch to List View

List view organizes applications into distinct category sections with horizontal cards, making it easy to scan related tools in groups.

1. In the top navigation bar, select the **List** button (represented by a horizontal list icon).
2. The page reorganizes under category pill headers such as **Business & POS**, **Marketing**, and **Community**.
3. Specialized sub-cards for sub-features—such as Products & Inventory, Restaurant & Café, and Hotel & Stays—appear under their parent suites.
4. Each item provides a concise description and single-click access.

## Check It Worked

Selecting **Grid** shows large cards with preview banners and status pills. Selecting **List** arranges cards into grouped rows under category header badges.

## Next

- [Browse Apps](/docs/apps/browse-apps): Explore all available business modules.
- [Install an App](/docs/apps/install-app): Add an on-demand application to your profile.

```html
<p>Toggle between visual multi-column grid cards and compact categorized list rows on the BusinessKit Apps page to suit your workspace layout and monitor width.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Persistent Session Preference:</strong> Your selected catalog view mode is preserved in application state across navigation sessions. Switching view layouts does not affect installed tools or database schemas.</p>
  </div>
</div>

<h2>Catalog Layout Comparison</h2>
<table>
  <thead>
    <tr>
      <th>Layout Mode</th>
      <th>Display Characteristics</th>
      <th>Recommended Screen / Setup</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Grid View</strong></td>
      <td>Visual 1–4 column tile cards with hero banners, category tags, and action buttons.</td>
      <td>Large widescreen desktop monitors with ample horizontal room.</td>
    </tr>
    <tr>
      <td><strong>List View</strong></td>
      <td>Compact horizontal rows grouped under category pill headers with sub-feature cards.</td>
      <td>Laptops, tablets, or when the autonomous AI agent sidebar is expanded.</td>
    </tr>
  </tbody>
</table>

<h2>How to Switch Catalog View Modes</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Locate View Toggle</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Apps</strong>. In the top navigation bar, find the layout toggle icons located to the right of the search input field.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Switch to Grid Layout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>Grid</strong> icon (four-square grid) to display apps as spacious visual cards with app banners and feature taglines.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Switch to List Layout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>List</strong> icon (horizontal lines) to display apps in grouped category rows with sub-feature badges (e.g., Products, Restaurant, Stays).</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">Does switching views alter the installed state of my apps?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. The view mode only affects visual presentation on the Apps screen and does not modify your data or app installations.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does BusinessKit remember my preferred view setting?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. BusinessKit maintains your selected view mode within your local session context across page navigations.</p>
    </div>
  </div>
</div>
```

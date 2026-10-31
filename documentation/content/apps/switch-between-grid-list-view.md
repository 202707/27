---
title: "Switch Between Grid and List View"
subtitle: "Toggle card and table catalog layouts"
seo_title: "How to Switch Between Grid and List Views in BusinessKit"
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

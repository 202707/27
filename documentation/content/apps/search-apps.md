---
title: "Search Apps"
subtitle: "Find tools by name or description"
seo_title: "How to Search BusinessKit Applications and Workspaces"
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

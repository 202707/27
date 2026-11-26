---
title: "Browse Apps"
subtitle: "Explore the BusinessKit application catalog"
seo_title: "Apps: Browse Apps in the BusinessKit Marketplace"
slug: browse-apps
description: "Browse the BusinessKit application catalog by category, inspect live workspaces and installable tools, and view status labels for your business profile."
app: apps
collection: Browse & Install
type: how-to
order: 1
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src/routes/apps/index.tsx
  - src/components/AppsDashboardCard.tsx
  - src/components/app/AppTopbar.tsx
related:
  - apps/search-apps
  - apps/switch-between-grid-list-view
  - apps/install-app
  - apps/free-apps
faq:
  - q: "Are all apps pre-installed when I create a profile?"
    a: "No. Core workspaces like Content and Website are ready immediately, while specialized apps like Shop and Forms can be installed as needed."
  - q: "What does the Coming Soon label mean?"
    a: "Cards with the Coming Soon label indicate tools currently in development that cannot be opened or installed yet."
---

Browse the Apps page to view available business modules, check installation status, and access installed workspaces.

## Requirements

- An active profile opened in BusinessKit
- Navigation access to the main dashboard sidebar

## Browse the Catalog

BusinessKit groups applications into six functional categories.

1. Select **Apps** in the primary navigation sidebar or navigate to `/apps`.
2. Review the application cards arranged across the category sections:
   - **Business & POS**: Retail point of sale, tax calculations, double-entry accounts, and inventory.
   - **Marketing**: Link in Bio landing pages, website publishing, CRM lead management, and social media scheduling.
   - **Content / Blog**: Content hubs, blog publishing, newsletters, notes, and documentation.
   - **AI & Customer Engagement**: Live chat support, custom AI agents, form builders, and job postings.
   - **Community**: Member spaces, discussion channels, and leaderboards.
   - **Store (Digital)**: Digital downloads, multi-lesson courses, consultations, and ticketed events.
3. Observe the card action button:
   - **Open**: The app is ready to launch. Selecting it takes you into the workspace.
   - **Install**: The app is available on your plan and can be installed into your profile.
   - **Upgrade**: The app requires a paid organization plan or profile license allocation.
   - **Coming Soon**: The tool is under development and cannot be launched yet.

## Check It Worked

Selecting any card labeled **Open** transitions immediately to that tool's workspace, while the left sidebar highlights the active tool.

## Next

- [Search Apps](/docs/apps/search-apps): Filter the catalog by keyword, description, or category.
- [Switch Between Grid and List View](/docs/apps/switch-between-grid-list-view): Change how application cards are presented.
- [Install an App](/docs/apps/install-app): Add on-demand tools to your active profile.

```html
<p>Browse the BusinessKit application catalog to discover modular business tools, inspect installation statuses, and launch active workspaces for your profile.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Profile Workspace Modularity:</strong> Apps are installed per profile into your dedicated Turso database. Installing an app provisions its domain tables without impacting other business profiles in your organization.</p>
  </div>
</div>

<h2>Catalog Categories</h2>
<table>
  <thead>
    <tr>
      <th>Category</th>
      <th>Key Workspaces Included</th>
      <th>Primary Business Functions</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Business &amp; POS</strong></td>
      <td>Shop, Inventory, Accounts, Tax</td>
      <td>Point of sale retail checkouts, stock management, double-entry ledger, and GST/VAT compliance.</td>
    </tr>
    <tr>
      <td><strong>Marketing &amp; Web</strong></td>
      <td>Link in Bio, Website, CRM, Social</td>
      <td>Custom landing pages, domain publishing, lead pipeline tracking, and social post scheduling.</td>
    </tr>
    <tr>
      <td><strong>Content / CMS</strong></td>
      <td>Content, Blog, Newsletter, Docs, Notes</td>
      <td>Rich-text publishing, subscriber newsletters, public documentation hubs, and team notes.</td>
    </tr>
    <tr>
      <td><strong>AI &amp; Automation</strong></td>
      <td>Agent Hub, Chat Agent, Forms, Jobs</td>
      <td>Conversational customer support, autonomous coding/database agents, and form builders.</td>
    </tr>
    <tr>
      <td><strong>Community &amp; Store</strong></td>
      <td>Community, Digital Store</td>
      <td>Private member portals, digital downloads, multi-lesson video courses, and consultations.</td>
    </tr>
  </tbody>
</table>

<h2>How to Browse the Catalog</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Open Apps Page</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Apps</strong> in the main navigation sidebar or press shortcut navigation to open the application directory.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Inspect Application Badges</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Examine card action buttons to determine workspace availability:</p>
      <ul data-type="taskList">
        <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p><strong>Open:</strong> Workspace is provisioned and ready for immediate use.</p></div></li>
        <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p><strong>Install:</strong> Ready to install into your profile database.</p></div></li>
        <li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked" /></label><div><p><strong>Upgrade:</strong> Available on higher subscription tiers.</p></div></li>
        <li data-type="taskItem" data-checked="false"><label><input type="checkbox" /></label><div><p><strong>Coming Soon:</strong> Currently in development.</p></div></li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 3: Launch Active Workspace</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Open</strong> on any active card to transition immediately into its workspace view.</p>
    </div>
  </div>
</div>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">Are all apps pre-installed when I create a profile?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Core workspaces like Content and Website are ready immediately, while specialized apps like Shop, Hospitality, and Forms can be installed on demand.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What does the Coming Soon label mean?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Cards with the Coming Soon label indicate tools currently in active engineering that cannot be installed or launched yet.</p>
    </div>
  </div>
</div>
```

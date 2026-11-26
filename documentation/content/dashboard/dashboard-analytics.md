---
title: "Dashboard Analytics"
subtitle: "Monitor workspace metrics, telemetry, and business performance"
seo_title: "Dashboard: Real-time Business Analytics and Operational Metrics"
slug: dashboard-analytics
description: "Track profile visits, link clicks, revenue telemetry, installed apps, and business details from the centralized BusinessKit dashboard home overview screen."
app: dashboard
collection: Overview
type: concept
order: 1
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/analytics.rs
  - src/routes/dashboard/index.tsx
  - src/components/insights/DashboardInsightsCard.tsx
related:
  - apps/browse-apps
  - settings-account/switch-profiles-organizations
  - link-in-bio/read-link-category-analytics
  - shop/billing-sales-analytics
faq:
  - q: "Where does the dashboard get visitor and sales telemetry?"
    a: "Traffic analytics are recorded at the edge by your deployed Cloudflare Worker and synchronized directly into your profile database, while sales totals come from completed billing records."
  - q: "Are dashboard metrics aggregated across all organization profiles?"
    a: "No. Dashboard metrics strictly reflect the currently active profile to keep individual business metrics and financial data isolated."
  - q: "How frequently do telemetry metrics refresh?"
    a: "Telemetry metrics hydrate on session load from your local profile database cache and refresh upon navigating back to the dashboard or invoking manual deployment synchronization."
---

The BusinessKit dashboard acts as the central command center for your active profile, summarizing visitor activity, revenue telemetry, installed applications, and company tax details in a single view.

## Welcome Overview

At the top of the dashboard, the welcome banner confirms your organization tier and active profile.

- **Organization & Plan**: Displays your company name alongside your active license tier (`PRO`, `BUSINESS`, or `FREE`).
- **Profile Name**: Highlights the business profile currently connected to your database session.
- **Quick Actions**: Provides direct buttons to **Deploy** site updates or **Edit profile** metadata.

## Telemetry & Insights Cards

Below the welcome banner, four dynamic insight cards present real-time key performance indicators:

| Metric | What it tracks | Data Source |
| --- | --- | --- |
| **Total Visits** | Total page requests across your public storefront and landing pages | `profile_analytics.total_visits` |
| **Link Clicks** | Outbound interactions on social, bio, and external links | `profile_analytics.total_link_clicks` |
| **Product Views** | Catalog inspection count for items in your online store | `profile_analytics.total_product_views` |
| **Revenue** | Gross transaction value logged across completed sales orders | `profile_analytics.total_revenue` |

Metrics load from your profile database through an in-memory session cache, ensuring instantaneous hydration whenever you return to the home screen.

## Installed Applications Slider

The dashboard features an application drawer highlighting up to eight active workspaces for quick launching. Autonomous AI Agents hold the primary position, followed by your installed operational tools such as Shop, Tax, Accounts, and CRM. Selecting any card launches its workspace directly.

## Business Details and Quick Links

The lower section of the dashboard groups essential administrative information into four panels:

- **Business Details**: Shows legal entity registration, GSTIN identification, tax regime, and official company address.
- **Support Channels**: Links to official documentation, community support, email, and live messaging.
- **Important Links**: One-click navigation to Profile Settings, Tax Settings, Site Deployment, and Database Schema Status.
- **Workspace & Invites**: Displays your public storefront URL with a quick **Copy** button and team management tools.

## Next

- [Browse Apps](/docs/apps/browse-apps): Expand your profile by adding new business applications.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): Move between different venture workspaces.
- [Read Link and Category Analytics](/docs/link-in-bio/read-link-category-analytics): Inspect granular engagement data.

```html
<p class="lead">The BusinessKit dashboard serves as the central command console for your active business profile, aggregating real-time visitor traffic, revenue metrics, installed applications, and administrative metadata into a unified interface.</p>

<div class="info-card" data-variant="info">
  <div class="info-card-title">Edge Telemetry Synchronization</div>
  <p>Public visitor counts and link interactions are recorded at edge speed by your deployed Cloudflare Worker and synchronized directly to your profile database. Operational metrics such as sales revenue and product orders stream directly from local point-of-sale and billing registers.</p>
</div>

<h2>Core Telemetry Indicators</h2>
<p>Four primary cards provide high-level visibility into your active profile's performance:</p>

<table>
  <thead>
    <tr>
      <th>Metric Card</th>
      <th>Monitored Telemetry</th>
      <th>Underlying Database Field</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Total Visits</strong></td>
      <td>Cumulative page impressions across your storefront and bio links</td>
      <td><code>profile_analytics.total_visits</code></td>
    </tr>
    <tr>
      <td><strong>Link Clicks</strong></td>
      <td>External link, affiliate, and social icon click counts</td>
      <td><code>profile_analytics.total_link_clicks</code></td>
    </tr>
    <tr>
      <td><strong>Product Views</strong></td>
      <td>Catalogue inspection volume for listed store products</td>
      <td><code>profile_analytics.total_product_views</code></td>
    </tr>
    <tr>
      <td><strong>Revenue</strong></td>
      <td>Gross value of settled invoices and checkout sales</td>
      <td><code>profile_analytics.total_revenue</code></td>
    </tr>
  </tbody>
</table>

<h2>Bottom Administrative Consoles</h2>
<p>Below the application launcher grid, four modular panels surface critical configuration details:</p>

<div class="accordion-group">
  <details class="accordion-item" open>
    <summary class="accordion-summary"><strong>1. Business Details Panel</strong></summary>
    <div class="accordion-content">
      <p>Surfaces legal entity registration, active tax regime (e.g. GST, VAT, or Sales Tax), GSTIN / business identification numbers, drug license details where applicable, and registered physical address.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>2. Official Support Channels</strong></summary>
    <div class="accordion-content">
      <p>Direct communication bridges for official documentation, community assistance, technical support ticketing, and messaging channels.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>3. Important Links & System Health</strong></summary>
    <div class="accordion-content">
      <p>Fast-travel links to Profile Settings, Tax Configuration, Edge Deployment triggers, and local database schema provisioning status.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>4. Workspace & Invites</strong></summary>
    <div class="accordion-content">
      <p>Displays your live public storefront URL with one-click copy tools and provides access to team member invitation controls.</p>
    </div>
  </details>
</div>

<div class="faq-section">
  <h2>Frequently Asked Questions</h2>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>Where does the dashboard get visitor and sales telemetry?</strong></summary>
    <div class="accordion-content">
      <p>Traffic analytics are recorded at the edge by your deployed Cloudflare Worker and synchronized directly into your profile database, while sales totals come from completed billing records.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>Are dashboard metrics aggregated across all organization profiles?</strong></summary>
    <div class="accordion-content">
      <p>No. Dashboard metrics strictly reflect the currently active profile to keep individual business metrics and financial data isolated.</p>
    </div>
  </details>
  <details class="accordion-item">
    <summary class="accordion-summary"><strong>How frequently do telemetry metrics refresh?</strong></summary>
    <div class="accordion-content">
      <p>Telemetry metrics hydrate on session load from your local profile database cache and refresh upon navigating back to the dashboard or invoking manual deployment synchronization.</p>
    </div>
  </details>
</div>
```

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

## Content / CMS HTML Export

```html
<p>The BusinessKit dashboard acts as the central command center for your active profile, summarizing visitor activity, revenue telemetry, installed applications, and company tax details in a single view.</p>

<h2>Welcome Overview</h2>

<p>At the top of the dashboard, the welcome banner confirms your organization tier and active profile.</p>

<ul>
  <li><strong>Organization &amp; Plan</strong>: Displays your company name alongside your active license tier (<code>PRO</code>, <code>BUSINESS</code>, or <code>FREE</code>).</li>
  <li><strong>Profile Name</strong>: Highlights the business profile currently connected to your database session.</li>
  <li><strong>Quick Actions</strong>: Provides direct buttons to <strong>Deploy</strong> site updates or <strong>Edit profile</strong> metadata.</li>
</ul>

<h2>Telemetry &amp; Insights Cards</h2>

<p>Below the welcome banner, four dynamic insight cards present real-time key performance indicators:</p>

<table>
  <thead>
    <tr>
      <th>Metric</th>
      <th>What it tracks</th>
      <th>Data Source</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Total Visits</strong></td>
      <td>Total page requests across your public storefront and landing pages</td>
      <td><code>profile_analytics.total_visits</code></td>
    </tr>
    <tr>
      <td><strong>Link Clicks</strong></td>
      <td>Outbound interactions on social, bio, and external links</td>
      <td><code>profile_analytics.total_link_clicks</code></td>
    </tr>
    <tr>
      <td><strong>Product Views</strong></td>
      <td>Catalog inspection count for items in your online store</td>
      <td><code>profile_analytics.total_product_views</code></td>
    </tr>
    <tr>
      <td><strong>Revenue</strong></td>
      <td>Gross transaction value logged across completed sales orders</td>
      <td><code>profile_analytics.total_revenue</code></td>
    </tr>
  </tbody>
</table>

<p>Metrics load from your profile database through an in-memory session cache, ensuring instantaneous hydration whenever you return to the home screen.</p>

<h2>Installed Applications Slider</h2>

<p>The dashboard features an application drawer highlighting up to eight active workspaces for quick launching. Autonomous AI Agents hold the primary position, followed by your installed operational tools such as Shop, Tax, Accounts, and CRM. Selecting any card launches its workspace directly.</p>

<h2>Business Details and Quick Links</h2>

<p>The lower section of the dashboard groups essential administrative information into four panels:</p>

<ul>
  <li><strong>Business Details</strong>: Shows legal entity registration, GSTIN identification, tax regime, and official company address.</li>
  <li><strong>Support Channels</strong>: Links to official documentation, community support, email, and live messaging.</li>
  <li><strong>Important Links</strong>: One-click navigation to Profile Settings, Tax Settings, Site Deployment, and Database Schema Status.</li>
  <li><strong>Workspace &amp; Invites</strong>: Displays your public storefront URL with a quick <strong>Copy</strong> button and team management tools.</li>
</ul>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where does the dashboard get visitor and sales telemetry?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Traffic analytics are recorded at the edge by your deployed Cloudflare Worker and synchronized directly into your profile database, while sales totals come from completed billing records.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are dashboard metrics aggregated across all organization profiles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Dashboard metrics strictly reflect the currently active profile to keep individual business metrics and financial data isolated.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How frequently do telemetry metrics refresh?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Telemetry metrics hydrate on session load from your local profile database cache and refresh upon navigating back to the dashboard or invoking manual deployment synchronization.</p>
    </div>
  </div>
</div>
```

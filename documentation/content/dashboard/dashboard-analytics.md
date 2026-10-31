---
title: "Dashboard Analytics"
subtitle: "Monitor workspace metrics and business performance"
seo_title: "How to Read BusinessKit Dashboard Analytics and Metrics"
slug: dashboard-analytics
description: "Track profile visits, link clicks, revenue telemetry, installed apps, and business details from the centralized BusinessKit dashboard home overview screen."
app: dashboard
collection: Overview
type: concept
order: 1
created: 2026-10-23
updated: 2026-10-23
status: draft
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
    a: "Traffic analytics are recorded by your deployed Cloudflare Worker and synchronized into your profile database, while sales totals come from your billing records."
  - q: "Are dashboard metrics aggregated across all organization profiles?"
    a: "No. Dashboard metrics strictly reflect the currently active profile to keep individual business metrics isolated."
---

The BusinessKit dashboard acts as the central command center for your active profile, summarizing visitor activity, revenue telemetry, installed applications, and company tax details in a single view.

## Welcome Overview

At the top of the dashboard, the welcome banner confirms your organization tier and active profile.

- **Organization & Plan**: Displays your company name alongside your active license tier (`PRO`, `BUSINESS`, or `FREE`).
- **Profile Name**: Highlights the business profile currently connected to your database session.
- **Quick Actions**: Provides direct buttons to **Deploy** site updates or **Edit profile** metadata.

## Telemetry & Insights Cards

Below the welcome banner, four dynamic insight cards present real-time key performance indicators:

| Metric | What it tracks |
| --- | --- |
| Total Visits | Total page requests across your public storefront and landing pages |
| Link Clicks | Outbound interactions on social and external links |
| Product Views | Catalog inspection count for items in your online store |
| Revenue | Gross transaction value logged across completed sales orders |

Metrics load from your profile database through an in-memory session cache, ensuring fast hydration whenever you return to the home screen.

## Installed Applications Slider

The dashboard features an application drawer highlighting up to eight active workspaces for quick launching. Autonomous AI Agents hold the primary position, followed by your installed operational tools such as Shop, Tax, Accounts, and CRM. Selecting any card launches its workspace directly.

## Business Details and Quick Links

The lower section of the dashboard groups essential administrative information into four panels:

- **Business Details**: Shows legal entity registration, GSTIN identification, tax regime, and official company address.
- **Support Channels**: Links to official documentation and support channels.
- **Important Links**: One-click navigation to Profile Settings, Tax Settings, Site Deployment, and Database Schema Status.
- **Workspace & Invites**: Displays your public storefront URL with a quick **Copy** button and team management tools.

## Next

- [Browse Apps](/docs/apps/browse-apps): Expand your profile by adding new business applications.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): Move between different venture workspaces.
- [Read Link and Category Analytics](/docs/link-in-bio/read-link-category-analytics): Inspect granular engagement data.

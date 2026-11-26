---
title: "Link Analytics"
subtitle: "Track Bio Link Clicks Impressions and Referrers"
order: 2
app: "link-in-bio"
category: "Analytics"
slug: "read-link-category-analytics"
seo_title: "Bio: Tracking Link Clicks and Category Analytics"
description: "Monitor link click-through rates, category engagement, visitor devices, and referrer sources in BusinessKit without relying on invasive tracking cookies."
keywords:
  - "link in bio analytics"
  - "biolink click tracking"
  - "category engagement reports"
  - "referrer traffic tracking"
faq:
  - q: "How are public link clicks recorded in BusinessKit?"
    a: "The Cloudflare edge worker logs click events to your profile database whenever visitors click outbound links or product cards."
  - q: "Are link analytics compliant with privacy regulations like GDPR?"
    a: "Yes, BusinessKit tracks aggregated device types, referrers, and countries without storing personal identifying information or using third-party tracking cookies."
  - q: "Can you review analytics for specific link categories?"
    a: "Yes, you can filter engagement metrics across specific category tabs such as Shop, Articles, Tools, or Newsletter."
status: publish
collection: "Analytics"
updated: 2026-11-21
---

Evaluating audience engagement with your bio links reveals which promotional campaigns, products, and external resources capture visitor interest. In BusinessKit, the analytics dashboard **tracks impressions, link clicks, device breakdowns, and top referring platforms in real time**, providing transparent traffic attribution without privacy compromises.

Public landing pages and link categories are configured under [what is link in bio](/docs/link-in-bio/what-is-link-in-bio).

## Key Performance Indicators

BusinessKit tracks essential engagement metrics across `profile_analytics` and `link_analytics`:

| Metric | Measurement | Operational Insight |
| :--- | :--- | :--- |
| **Total Visits** | Total HTTP requests to your public profile | Measures overall brand reach and inbound audience volume |
| **Unique Visitors** | Distinct client sessions over 24 hours | Evaluates net reach versus repeat loyal visitors |
| **Total Link Clicks** | Outbound link button clicks across all cards | Measures click-through rate (CTR) and audience intent |
| **Top Referrers** | Originating platforms (Instagram, Twitter, TikTok) | Identifies your most productive marketing acquisition channels |
| **Device Breakdown** | Mobile vs Desktop vs Tablet traffic share | Optimizes design layout and content formatting |

These metrics aggregate into high-level performance cards visible under [dashboard analytics](/docs/dashboard/dashboard-analytics).

## Accessing Link Analytics

1. Navigate to **Link in Bio** from the dashboard sidebar (or visit `/dashboard/c/links/`).
2. Click the **Analytics** tab in the category sub-navigation bar.
3. Select your reporting window: `Last 7 Days`, `Last 30 Days`, or `Last 12 Months`.
4. Review the timeline chart displaying visit impressions and click volume trends.

```text
Link Analytics Dashboard (Last 30 Days)
  ├── Total Profile Visits: 14,820
  ├── Unique Visitors: 11,400
  ├── Outbound Link Clicks: 3,940 (CTR: 26.6%)
  ├── Top Acquisition Referrers:
  │     ├── Instagram (52%)
  │     ├── YouTube Mobile (24%)
  │     └── Direct / Bio (18%)
  └── Device Share: Mobile (88%) | Desktop (10%) | Tablet (2%)
```

## Inspecting Individual Link and Category Performance

To evaluate the effectiveness of individual promotional buttons:
1. Switch to the **Links Table** view in the analytics panel.
2. Review the list of configured link cards displaying total clicks and click rates.
3. Compare engagement across category tags (such as `shop` links versus `newsletter` signups).
4. Identify underperforming links to reposition them higher on the profile or revise call-to-action wording.

As your traffic scales, deploy site updates to global edge servers via [deploy your site](/docs/website/deploy-site).

Link in Bio analytics is included without charge as part of BusinessKit's [free apps](/docs/apps/free-apps).

```html
<p class="lead">Audit click-through rates, identify top referring social networks, and monitor conversion metrics across all your bio links.</p>
<h2>Analytics Metrics</h2>
<table>
  <thead>
    <tr>
      <th>Metric</th>
      <th>Tracking Scope</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Total Clicks</strong></td>
      <td>Cumulative tap count across all featured bio links</td>
    </tr>
    <tr>
      <td><strong>Top Referrers</strong></td>
      <td>Traffic origin (Instagram, TikTok, Twitter/X, YouTube)</td>
    </tr>
    <tr>
      <td><strong>Category Engagement</strong></td>
      <td>Click distribution across products, booking links, and downloads</td>
    </tr>
  </tbody>
</table>
```

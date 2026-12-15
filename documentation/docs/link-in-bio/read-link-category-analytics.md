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

## Content / CMS HTML Export

```html
<p>Evaluating audience engagement with your bio links reveals which promotional campaigns, products, and external resources capture visitor interest. In BusinessKit, the analytics dashboard <strong>tracks impressions, link clicks, device breakdowns, and top referring platforms in real time</strong>, providing transparent traffic attribution without privacy compromises.</p>

<p>Public landing pages and link categories are configured under <a href="/docs/link-in-bio/what-is-link-in-bio">what is link in bio</a>.</p>

<h2>Key Performance Indicators</h2>

<p>BusinessKit tracks essential engagement metrics across <code>profile_analytics</code> and <code>link_analytics</code>:</p>

<table>
  <thead>
    <tr>
      <th>Metric</th>
      <th>Measurement</th>
      <th>Operational Insight</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Total Visits</strong></td>
      <td>Total HTTP requests to your public profile</td>
      <td>Measures overall brand reach and inbound audience volume</td>
    </tr>
    <tr>
      <td><strong>Unique Visitors</strong></td>
      <td>Distinct client sessions over 24 hours</td>
      <td>Evaluates net reach versus repeat loyal visitors</td>
    </tr>
    <tr>
      <td><strong>Total Link Clicks</strong></td>
      <td>Outbound link button clicks across all cards</td>
      <td>Measures click-through rate (CTR) and audience intent</td>
    </tr>
    <tr>
      <td><strong>Top Referrers</strong></td>
      <td>Originating platforms (Instagram, Twitter, TikTok)</td>
      <td>Identifies your most productive marketing acquisition channels</td>
    </tr>
    <tr>
      <td><strong>Device Breakdown</strong></td>
      <td>Mobile vs Desktop vs Tablet traffic share</td>
      <td>Optimizes design layout and content formatting</td>
    </tr>
  </tbody>
</table>

<p>These metrics aggregate into high-level performance cards visible under <a href="/docs/dashboard/dashboard-analytics">dashboard analytics</a>.</p>

<h2>Accessing Link Analytics</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Link in Bio</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Link in Bio</strong> from the dashboard sidebar (or visit <code>/dashboard/c/links/</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click the Analytics tab</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>Analytics</strong> tab in the category sub-navigation bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select your reporting window</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your reporting window: <code>Last 7 Days</code>, <code>Last 30 Days</code>, or <code>Last 12 Months</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Review the timeline chart displaying visit</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the timeline chart displaying visit impressions and click volume trends.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Link Analytics Dashboard (Last 30 Days)
  ├── Total Profile Visits: 14,820
  ├── Unique Visitors: 11,400
  ├── Outbound Link Clicks: 3,940 (CTR: 26.6%)
  ├── Top Acquisition Referrers:
  │     ├── Instagram (52%)
  │     ├── YouTube Mobile (24%)
  │     └── Direct / Bio (18%)
  └── Device Share: Mobile (88%) | Desktop (10%) | Tablet (2%)</code></pre>

<h2>Inspecting Individual Link and Category Performance</h2>

<p>To evaluate the effectiveness of individual promotional buttons:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Switch to the Links Table view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Switch to the <strong>Links Table</strong> view in the analytics panel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Review the list of configured link</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the list of configured link cards displaying total clicks and click rates.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Compare engagement across category tags</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Compare engagement across category tags (such as <code>shop</code> links versus <code>newsletter</code> signups).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Identify underperforming links to reposition them</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Identify underperforming links to reposition them higher on the profile or revise call-to-action wording.</p>
    </div>
  </div>
</div>

<p>As your traffic scales, deploy site updates to global edge servers via <a href="/docs/website/deploy-site">deploy your site</a>.</p>

<p>Link in Bio analytics is included without charge as part of BusinessKit's <a href="/docs/apps/free-apps">free apps</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are public link clicks recorded in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The Cloudflare edge worker logs click events to your profile database whenever visitors click outbound links or product cards.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are link analytics compliant with privacy regulations like GDPR?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, BusinessKit tracks aggregated device types, referrers, and countries without storing personal identifying information or using third-party tracking cookies.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you review analytics for specific link categories?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can filter engagement metrics across specific category tabs such as Shop, Articles, Tools, or Newsletter.</p>
    </div>
  </div>
</div>
```

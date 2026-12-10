---
title: "Occupancy & RevPAR"
subtitle: "Analyze Hotel Occupancy Rates and Revenue Performance"
order: 9
app: "hotel-stays"
category: "Insights"
slug: "understand-occupancy-revenue"
seo_title: "Hotel: Tracking Occupancy Rates, ADR, and RevPAR Metrics"
description: "Analyze hotel occupancy rates, average daily rates (ADR), RevPAR, and booking channel revenue in BusinessKit to optimize accommodation pricing performance."
keywords:
  - "hotel occupancy analytics"
  - "average daily rate adr"
  - "revenue per available room revpar"
  - "hospitality performance reporting"
faq:
  - q: "What key performance metrics does BusinessKit Stays track?"
    a: "BusinessKit calculates Occupancy Rate Percentage, Average Daily Rate (ADR), Revenue Per Available Room (RevPAR), and Channel Revenue Contribution."
  - q: "How is hotel Occupancy Rate calculated?"
    a: "Occupancy Rate is calculated by dividing total occupied room nights by total available room nights during a specified reporting window, multiplied by 100."
  - q: "Can you analyze revenue by booking channel like Airbnb vs direct bookings?"
    a: "Yes, the Analytics tab breaks down revenue and reservation counts across Direct Phone, Walk-in, Airbnb, and other OTA channels."
status: publish
collection: "Insights"
updated: 2026-11-21
---

Tracking lodging performance metrics empowers hotel general managers and property hosts to **evaluate pricing strategies, identify seasonal booking trends, and maximize property profitability**. BusinessKit aggregates daily folio settlements and room night history into clear financial benchmarks.

Lodging inventory and base tariffs are configured under [set up rooms](/docs/hotel-stays/set-up-rooms).

## Core Hospitality Metrics

BusinessKit computes essential industry benchmarks directly from your database records:

| Metric | Formula | What It Tells You |
| :--- | :--- | :--- |
| **Occupancy Rate** | $\frac{\text{Occupied Room Nights}}{\text{Available Room Nights}} \times 100$ | Percentage of available rooms sold across your property |
| **Average Daily Rate (ADR)** | $\frac{\text{Total Room Revenue}}{\text{Occupied Room Nights}}$ | Average price paid per occupied room night |
| **RevPAR** | $\frac{\text{Total Room Revenue}}{\text{Total Available Rooms}}$ or $\text{ADR} \times \text{Occupancy \%}$ | Total revenue generated across all rooms, occupied or vacant |
| **Total In-House Revenue** | $\sum (\text{Room Charges} + \text{Incidentals})$ | Combined yield including dining, laundry, and minibar |

Tariff rules and calendar pricing are adjusted in [set room rates and booking rules](/docs/hotel-stays/set-room-rates-booking-rules).

## Navigating the Stays Analytics Dashboard

1. Navigate to **Shop** > **Stays** and select the **Analytics** tab.
2. Select your reporting timeframe (such as `This Week`, `This Month`, `Quarterly`, or `Custom Range`).
3. Review top-line cards showing **Occupancy Rate**, **ADR**, **Total Room Revenue**, and **Incidental Revenue**.
4. Inspect the **Occupancy Trend Chart** to spot weekday vs weekend demand patterns.
5. Review the **Channel Distribution Table** to compare direct walk-in margins against third-party OTA commissions.

```text
Stays Analytics Summary (Last 30 Days)
  ├── Total Available Room Nights: 300
  ├── Occupied Room Nights: 240
  ├── Occupancy Rate: 80.0%
  ├── Total Room Revenue: $36,000.00
  ├── Average Daily Rate (ADR): $150.00
  ├── RevPAR: $120.00
  └── Channel Share: Direct (65%) | Airbnb (25%) | Booking.com (10%)
```

## Optimizing Property Yield

Using these analytics, property operators make informed decisions:
- **Low Occupancy, High ADR**: If occupancy lags below 50% on weekdays, lower weekday base rates or run package promotions.
- **High Occupancy, Low ADR**: If your property is constantly booked at 100% capacity weeks in advance, apply date rate overrides to capture higher market demand.
- **High Incidentals**: Analyze guest folios settled under [manage guest folios and settle bills](/docs/hotel-stays/manage-guest-folios-settle-bills) to expand popular offerings like room service breakfasts and guided excursions.

To monitor daily shift movements alongside long-term analytics, consult [see today's arrivals and departures](/docs/hotel-stays/see-today-arrivals-departures).

## Content / CMS HTML Export

```html
<p>Tracking lodging performance metrics empowers hotel general managers and property hosts to <strong>evaluate pricing strategies, identify seasonal booking trends, and maximize property profitability</strong>. BusinessKit aggregates daily folio settlements and room night history into clear financial benchmarks.</p>

<p>Lodging inventory and base tariffs are configured under <a href="/docs/hotel-stays/set-up-rooms">set up rooms</a>.</p>

<h2>Core Hospitality Metrics</h2>

<p>BusinessKit computes essential industry benchmarks directly from your database records:</p>

<table>
  <thead>
    <tr>
      <th>Metric</th>
      <th>Formula</th>
      <th>What It Tells You</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Occupancy Rate</strong></td>
      <td>$\frac{\text{Occupied Room Nights}}{\text{Available Room Nights}} \times 100$</td>
      <td>Percentage of available rooms sold across your property</td>
    </tr>
    <tr>
      <td><strong>Average Daily Rate (ADR)</strong></td>
      <td>$\frac{\text{Total Room Revenue}}{\text{Occupied Room Nights}}$</td>
      <td>Average price paid per occupied room night</td>
    </tr>
    <tr>
      <td><strong>RevPAR</strong></td>
      <td>$\frac{\text{Total Room Revenue}}{\text{Total Available Rooms}}$ or $\text{ADR} \times \text{Occupancy \%}$</td>
      <td>Total revenue generated across all rooms, occupied or vacant</td>
    </tr>
    <tr>
      <td><strong>Total In-House Revenue</strong></td>
      <td>$\sum (\text{Room Charges} + \text{Incidentals})$</td>
      <td>Combined yield including dining, laundry, and minibar</td>
    </tr>
  </tbody>
</table>

<p>Tariff rules and calendar pricing are adjusted in <a href="/docs/hotel-stays/set-room-rates-booking-rules">set room rates and booking rules</a>.</p>

<h2>Navigating the Stays Analytics Dashboard</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Stays</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Stays</strong> and select the <strong>Analytics</strong> tab.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your reporting timeframe</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your reporting timeframe (such as <code>This Week</code>, <code>This Month</code>, <code>Quarterly</code>, or <code>Custom Range</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Review top-line cards showing Occupancy Rate</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review top-line cards showing <strong>Occupancy Rate</strong>, <strong>ADR</strong>, <strong>Total Room Revenue</strong>, and <strong>Incidental Revenue</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Inspect the Occupancy Trend Chart</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Inspect the <strong>Occupancy Trend Chart</strong> to spot weekday vs weekend demand patterns.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Review the Channel Distribution Table</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the <strong>Channel Distribution Table</strong> to compare direct walk-in margins against third-party OTA commissions.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Stays Analytics Summary (Last 30 Days)
  ├── Total Available Room Nights: 300
  ├── Occupied Room Nights: 240
  ├── Occupancy Rate: 80.0%
  ├── Total Room Revenue: $36,000.00
  ├── Average Daily Rate (ADR): $150.00
  ├── RevPAR: $120.00
  └── Channel Share: Direct (65%) | Airbnb (25%) | Booking.com (10%)</code></pre>

<h2>Optimizing Property Yield</h2>

<p>Using these analytics, property operators make informed decisions:</p>

<ul>
  <li><strong>Low Occupancy, High ADR</strong>: If occupancy lags below 50% on weekdays, lower weekday base rates or run package promotions.</li>
  <li><strong>High Occupancy, Low ADR</strong>: If your property is constantly booked at 100% capacity weeks in advance, apply date rate overrides to capture higher market demand.</li>
  <li><strong>High Incidentals</strong>: Analyze guest folios settled under <a href="/docs/hotel-stays/manage-guest-folios-settle-bills">manage guest folios and settle bills</a> to expand popular offerings like room service breakfasts and guided excursions.</li>
</ul>

<p>To monitor daily shift movements alongside long-term analytics, consult <a href="/docs/hotel-stays/see-today-arrivals-departures">see today's arrivals and departures</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What key performance metrics does BusinessKit Stays track?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit calculates Occupancy Rate Percentage, Average Daily Rate (ADR), Revenue Per Available Room (RevPAR), and Channel Revenue Contribution.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How is hotel Occupancy Rate calculated?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Occupancy Rate is calculated by dividing total occupied room nights by total available room nights during a specified reporting window, multiplied by 100.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you analyze revenue by booking channel like Airbnb vs direct bookings?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, the Analytics tab breaks down revenue and reservation counts across Direct Phone, Walk-in, Airbnb, and other OTA channels.</p>
    </div>
  </div>
</div>
```

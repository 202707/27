---
title: "What Is Store"
subtitle: "Sell Digital Products Downloads Courses and Services"
order: 1
app: "store"
category: "Get Started"
slug: "what-is-store"
seo_title: "Store: Online Storefront Architecture and Checkout"
description: "Discover Store in BusinessKit, a built-in digital commerce platform to sell eBooks, video courses, 1:1 meetings, webinars, and custom client services."
keywords:
  - "what is store"
  - "digital products store"
  - "sell ebooks courses"
  - "creator commerce platform"
faq:
  - q: "What types of digital products can you sell with Store?"
    a: "You can sell digital file downloads, multi-lesson courses, 1:1 consultation calls, live webinars, custom services, sponsorships, and event tickets."
  - q: "Is Store included as a free app in BusinessKit?"
    a: "Yes, Store is one of BusinessKit's core free applications available without requiring additional subscription licensing."
  - q: "How are digital files delivered to customers after purchase?"
    a: "Upon verified checkout payment, BusinessKit generates secure, expiring download links delivered directly to the buyer's email and confirmation screen."
status: publish
collection: "Get Started"
updated: 2026-11-21
---

Store is an all-in-one digital creator commerce engine that allows entrepreneurs, consultants, and creators to **monetize digital downloads, video courses, consultation meetings, and live webinars**. Built natively into BusinessKit, Store removes the need for third-party checkout gateways or external course platforms.

Alongside Link in Bio, Store is one of BusinessKit's permanently [free apps](/docs/apps/free-apps).

## Digital Product Types

Store supports eight specialized digital product categories:

| Product Category | Description | Delivery Mechanism |
| :--- | :--- | :--- |
| **Digital Downloads** | eBooks, PDF guides, design assets, software templates | Encrypted, expiring file download links |
| **Courses** | Multi-lesson structured learning curriculum | Gated student portal with progress tracking |
| **1:1 Meetings** | Paid consultation and advisory sessions | Integrated calendar booking with video links |
| **Live Webinars** | Live masterclasses and virtual presentations | Automated attendee registration and access links |
| **Services** | Custom design, coding, or consulting projects | Intake requirements form and milestone tracking |
| **Sponsorships** | Paid shoutouts across newsletter, blog, or social feeds | Deliverable guidelines and publishing schedules |
| **Events & Tickets** | Virtual or in-person workshop tickets | Digital QR admission tickets and capacity limits |
| **Listings** | Curated job boards, directories, and marketplaces | Public directory listings with lead capture |

Physical merchandise and warehouse-tracked inventory are managed separately in [what is shop](/docs/shop/what-is-shop).

## How Store Operates

```text
[Creator Dashboard: Store]
  ├── Configure Product (Price, Digital Assets, Description)
  ├── Edge Checkout (Secure Card, UPI, or Apple Pay)
  └── Instant Fulfillment:
        ├── Automated Email Receipt
        ├── Time-Limited File Download Token
        └── Real-Time Revenue Logging
```

1. **Zero Egress Fees**: Digital download files are stored in Cloudflare R2 object storage, avoiding bandwidth penalties.
2. **Global Edge Checkout**: Public product pages render on edge workers for instant worldwide checkouts.
3. **Integrated Accounting**: Sales transactions automatically post to your general ledger and tax reports.

To enable Store on your profile, proceed to [install Store](/docs/store/install-store).

To launch public storefront pages, deploy your site to the edge using [deploy your site](/docs/website/deploy-site).

## Content / CMS HTML Export

```html
<p>Store is an all-in-one digital creator commerce engine that allows entrepreneurs, consultants, and creators to <strong>monetize digital downloads, video courses, consultation meetings, and live webinars</strong>. Built natively into BusinessKit, Store removes the need for third-party checkout gateways or external course platforms.</p>

<p>Alongside Link in Bio, Store is one of BusinessKit's permanently <a href="/docs/apps/free-apps">free apps</a>.</p>

<h2>Digital Product Types</h2>

<p>Store supports eight specialized digital product categories:</p>

<table>
  <thead>
    <tr>
      <th>Product Category</th>
      <th>Description</th>
      <th>Delivery Mechanism</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Digital Downloads</strong></td>
      <td>eBooks, PDF guides, design assets, software templates</td>
      <td>Encrypted, expiring file download links</td>
    </tr>
    <tr>
      <td><strong>Courses</strong></td>
      <td>Multi-lesson structured learning curriculum</td>
      <td>Gated student portal with progress tracking</td>
    </tr>
    <tr>
      <td><strong>1:1 Meetings</strong></td>
      <td>Paid consultation and advisory sessions</td>
      <td>Integrated calendar booking with video links</td>
    </tr>
    <tr>
      <td><strong>Live Webinars</strong></td>
      <td>Live masterclasses and virtual presentations</td>
      <td>Automated attendee registration and access links</td>
    </tr>
    <tr>
      <td><strong>Services</strong></td>
      <td>Custom design, coding, or consulting projects</td>
      <td>Intake requirements form and milestone tracking</td>
    </tr>
    <tr>
      <td><strong>Sponsorships</strong></td>
      <td>Paid shoutouts across newsletter, blog, or social feeds</td>
      <td>Deliverable guidelines and publishing schedules</td>
    </tr>
    <tr>
      <td><strong>Events &amp; Tickets</strong></td>
      <td>Virtual or in-person workshop tickets</td>
      <td>Digital QR admission tickets and capacity limits</td>
    </tr>
    <tr>
      <td><strong>Listings</strong></td>
      <td>Curated job boards, directories, and marketplaces</td>
      <td>Public directory listings with lead capture</td>
    </tr>
  </tbody>
</table>

<p>Physical merchandise and warehouse-tracked inventory are managed separately in <a href="/docs/shop/what-is-shop">what is shop</a>.</p>

<h2>How Store Operates</h2>

<pre><code class="language-plaintext">[Creator Dashboard: Store]
  ├── Configure Product (Price, Digital Assets, Description)
  ├── Edge Checkout (Secure Card, UPI, or Apple Pay)
  └── Instant Fulfillment:
        ├── Automated Email Receipt
        ├── Time-Limited File Download Token
        └── Real-Time Revenue Logging</code></pre>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Zero Egress Fees</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Zero Egress Fees</strong>: Digital download files are stored in Cloudflare R2 object storage, avoiding bandwidth penalties.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Global Edge Checkout</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Global Edge Checkout</strong>: Public product pages render on edge workers for instant worldwide checkouts.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Integrated Accounting</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Integrated Accounting</strong>: Sales transactions automatically post to your general ledger and tax reports.</p>
    </div>
  </div>
</div>

<p>To enable Store on your profile, proceed to <a href="/docs/store/install-store">install Store</a>.</p>

<p>To launch public storefront pages, deploy your site to the edge using <a href="/docs/website/deploy-site">deploy your site</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What types of digital products can you sell with Store?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can sell digital file downloads, multi-lesson courses, 1:1 consultation calls, live webinars, custom services, sponsorships, and event tickets.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Is Store included as a free app in BusinessKit?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, Store is one of BusinessKit's core free applications available without requiring additional subscription licensing.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are digital files delivered to customers after purchase?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Upon verified checkout payment, BusinessKit generates secure, expiring download links delivered directly to the buyer's email and confirmation screen.</p>
    </div>
  </div>
</div>
```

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

```html
<p class="lead">BusinessKit Store powers self-hosted public e-commerce storefronts, featuring cart checkout, instant UPI/card payments, and real-time inventory synchronization.</p>
<h2>Storefront Architecture</h2>
<ul>
  <li><strong>Serverless Edge Delivery:</strong> Instant page loading powered by Cloudflare Workers and global edge caching.</li>
  <li><strong>Direct Checkout:</strong> Mobile-optimized shopping cart with WhatsApp order routing and online payment gateway integration.</li>
  <li><strong>Unified Inventory:</strong> Shared product catalog between counter POS registers and web storefronts.</li>
</ul>
```

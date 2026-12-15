---
title: "Edit Profile"
subtitle: "Update Business Name Brand Identity and Currency"
order: 1
app: "settings-account"
category: "Profiles & Organizations"
slug: "edit-profile"
seo_title: "Settings: Editing Business Profile Details and Branding"
description: "Update business names, upload company logos, set default currencies, and configure contact details in BusinessKit profile settings to customize invoices."
keywords:
  - "edit business profile"
  - "update company logo"
  - "change default currency"
  - "profile brand settings"
faq:
  - q: "What profile fields can be modified after initial creation?"
    a: "You can update Business Name, Brand Tagline, Logo Avatar, Support Email, Phone Number, Postal Address, and Default Operating Currency."
  - q: "Does changing the business name update the database URL or ID?"
    a: "No, internal database IDs and profile UUIDs remain permanent to prevent breaking existing data links, invoices, and edge worker routes."
  - q: "Where does the uploaded company logo appear?"
    a: "Your company logo appears on printable customer invoices, receipts, payment vouchers, and your public online storefront header."
status: publish
collection: "Profile & Team"
updated: 2026-11-21
---

Keeping company contact coordinates, visual branding, and operating currency settings up to date ensures your public storefront and commercial documents remain professional. In BusinessKit, editing your profile **updates company identity fields across invoices, receipts, and public web portals in a single action**, keeping branding consistent.

Profile creation is introduced in [create your first profile](/docs/get-started/create-first-profile).

## Profile Information Structure

Profile attributes stored in `profiles` govern branding and document headers:

| Field | Purpose | Document / Public Usage |
| :--- | :--- | :--- |
| **Business Name** | Primary commercial trading name | Rendered on invoice headers, storefront titles, and bio cards |
| **Brand Tagline** | Brief marketing slogan | Subtitle on link portals and customer receipts |
| **Logo / Avatar URL** | High-resolution brand emblem | Printed on invoice PDFs and storefront navigation |
| **Support Email & Phone**| Customer service contact details | Printed in invoice footer and receipt contact blocks |
| **Physical Address** | Legal operating address | Required on tax-compliant sales bills and purchase vouchers |
| **Base Currency** | Accounting and catalog currency | Sets default currency symbol across inventory and invoices |

How profile data syncs between central registries and local databases is detailed in [how your data is stored](/docs/settings-account/how-data-is-stored).

## Modifying Profile Settings

1. Open **Settings** > **Profile** from the main dashboard sidebar (or visit `/dashboard/settings`).
2. To change your brand emblem, click the avatar preview to upload a new logo image (PNG, JPG, or WebP).
3. Update the **Business Name** and **Tagline** fields.
4. Input your customer service **Support Email** and official business **Phone Number**.
5. In the **Address** section, enter your street address, city, state/province, and postal code.
6. Verify your **Default Currency** (such as `USD`, `INR`, `EUR`, or `GBP`).
7. Click **Save Changes**.

```text
[Profile Settings]
  ├── Business Name: Acme Artisan Kitchenware
  ├── Tagline: Handcrafted Ceramics & Kitchen Tools
  ├── Support Email: help@acmeartisan.com
  ├── Phone: +1 555-0192
  ├── Base Currency: USD ($)
  └── Logo: [acme-logo-badge.webp] (Attached)
```

BusinessKit invokes `update_profile`, updating the active profile database and syncing changes to the Central database registry.

Updated profile details appear immediately on printable documents configured under [print or download an invoice](/docs/shop/print-or-download-invoice).

To move between multiple company profiles, see [switch profiles and organizations](/docs/settings-account/switch-profiles-organizations).

## Content / CMS HTML Export

```html
<p>Keeping company contact coordinates, visual branding, and operating currency settings up to date ensures your public storefront and commercial documents remain professional. In BusinessKit, editing your profile <strong>updates company identity fields across invoices, receipts, and public web portals in a single action</strong>, keeping branding consistent.</p>

<p>Profile creation is introduced in <a href="/docs/get-started/create-first-profile">create your first profile</a>.</p>

<h2>Profile Information Structure</h2>

<p>Profile attributes stored in <code>profiles</code> govern branding and document headers:</p>

<table>
  <thead>
    <tr>
      <th>Field</th>
      <th>Purpose</th>
      <th>Document / Public Usage</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Business Name</strong></td>
      <td>Primary commercial trading name</td>
      <td>Rendered on invoice headers, storefront titles, and bio cards</td>
    </tr>
    <tr>
      <td><strong>Brand Tagline</strong></td>
      <td>Brief marketing slogan</td>
      <td>Subtitle on link portals and customer receipts</td>
    </tr>
    <tr>
      <td><strong>Logo / Avatar URL</strong></td>
      <td>High-resolution brand emblem</td>
      <td>Printed on invoice PDFs and storefront navigation</td>
    </tr>
    <tr>
      <td><strong>Support Email &amp; Phone</strong></td>
      <td>Customer service contact details</td>
      <td>Printed in invoice footer and receipt contact blocks</td>
    </tr>
    <tr>
      <td><strong>Physical Address</strong></td>
      <td>Legal operating address</td>
      <td>Required on tax-compliant sales bills and purchase vouchers</td>
    </tr>
    <tr>
      <td><strong>Base Currency</strong></td>
      <td>Accounting and catalog currency</td>
      <td>Sets default currency symbol across inventory and invoices</td>
    </tr>
  </tbody>
</table>

<p>How profile data syncs between central registries and local databases is detailed in <a href="/docs/settings-account/how-data-is-stored">how your data is stored</a>.</p>

<h2>Modifying Profile Settings</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Settings &gt; Profile</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Settings</strong> &gt; <strong>Profile</strong> from the main dashboard sidebar (or visit <code>/dashboard/settings</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. To change your brand emblem</div>
    <div data-type="step-content" class="tech-step__content">
      <p>To change your brand emblem, click the avatar preview to upload a new logo image (PNG, JPG, or WebP).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Update the Business Name and Tagline</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Update the <strong>Business Name</strong> and <strong>Tagline</strong> fields.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Input your customer service Support Email</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Input your customer service <strong>Support Email</strong> and official business <strong>Phone Number</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. In the Address section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the <strong>Address</strong> section, enter your street address, city, state/province, and postal code.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Verify your Default Currency</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify your <strong>Default Currency</strong> (such as <code>USD</code>, <code>INR</code>, <code>EUR</code>, or <code>GBP</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">7. Click Save Changes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Changes</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Profile Settings]
  ├── Business Name: Acme Artisan Kitchenware
  ├── Tagline: Handcrafted Ceramics &amp; Kitchen Tools
  ├── Support Email: help@acmeartisan.com
  ├── Phone: +1 555-0192
  ├── Base Currency: USD ($)
  └── Logo: [acme-logo-badge.webp] (Attached)</code></pre>

<p>BusinessKit invokes <code>update_profile</code>, updating the active profile database and syncing changes to the Central database registry.</p>

<p>Updated profile details appear immediately on printable documents configured under <a href="/docs/shop/print-or-download-invoice">print or download an invoice</a>.</p>

<p>To move between multiple company profiles, see <a href="/docs/settings-account/switch-profiles-organizations">switch profiles and organizations</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What profile fields can be modified after initial creation?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>You can update Business Name, Brand Tagline, Logo Avatar, Support Email, Phone Number, Postal Address, and Default Operating Currency.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does changing the business name update the database URL or ID?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No, internal database IDs and profile UUIDs remain permanent to prevent breaking existing data links, invoices, and edge worker routes.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where does the uploaded company logo appear?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Your company logo appears on printable customer invoices, receipts, payment vouchers, and your public online storefront header.</p>
    </div>
  </div>
</div>
```

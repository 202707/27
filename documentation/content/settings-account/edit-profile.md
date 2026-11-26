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

```html
<p class="lead">Update your legal business name, brand logo, contact email, phone number, and physical headquarters address across invoices and public storefronts.</p>
```

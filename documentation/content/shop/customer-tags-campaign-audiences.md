---
title: "Customer Tags"
subtitle: "Segment customers with descriptive labels"
seo_title: "Shop: Segmenting Customers and Campaign Audiences"
slug: customer-tags-campaign-audiences
description: "Segment your customer database in BusinessKit Shop using custom tags to organize campaign audiences, filter wholesale accounts, and target promotions."
app: shop
collection: Customers & Vendors
type: how-to
order: 16
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/customers.rs
  - src/components/shop/CustomerDetailSlideOver.tsx
  - src/routes/dashboard/shop/customers/
related:
  - shop/customers-credit-balances
  - shop/price-lists-customer-pricing
  - crm/what-is-crm
  - crm/add-contact
faq:
  - q: "Can a customer have multiple tags simultaneously?"
    a: "Yes. You can assign as many tags as needed to a single customer profile, such as VIP, Wholesale, and Newsletter Subscriber."
  - q: "Can I filter the customer directory by tag?"
    a: "Yes. Selecting a tag filter on the customer table restricts the view to only accounts bearing that label."
---

Segment your customer directory into targeted audiences using custom tags to filter accounts, deliver tailored promotions, and identify key commercial buyers.

## Requirements

- An active profile with the **Shop** app installed
- Access to the Customers management screen

## Create and Assign Customer Tags

Tags act as flexible labels that you can attach to customer accounts.

1. Navigate to **Shop** > **Customers** (`/dashboard/shop/customers`).
2. Select any customer to open their **Customer Details** slideout.
3. Locate the **Tags** section in the details panel.
4. Type a new tag name (such as `VIP`, `Wholesale`, `Local Regular`, or `Event Sponsor`) and press Enter to create it.
5. Alternatively, select existing tags from the suggestions dropdown to attach them.
6. Select **Save Preferences**.

## Filter Customers by Audience

Use tags to isolate specific groups for sales follow-ups or marketing campaigns.

1. On the **Shop Customers** directory, locate the tag filter bar at the top of the table.
2. Select one or more tags (for example, `Wholesale`).
3. The directory updates in real time to display only customers assigned those tags.
4. Review aggregate statistics, outstanding balances, and contact details for the filtered segment.

## Manage Tag Taxonomy

Maintain a clean set of tags to keep your customer segmentation organized across your team.

1. In the customer slideout or tag settings, inspect existing tags.
2. Remove outdated tags from accounts by clicking the remove (**X**) indicator on the tag badge.
3. When tags are deleted across all accounts, they retire from active suggestions.

## Check It Worked

When viewing the customer table or searching for clients during point of sale checkout, customer names display their associated colored tag badges alongside their contact info.

## Next

- [Vendors and Vendor Items](/docs/shop/vendors-vendor-items): Maintain your supplier catalog and purchase records.
- [Price Lists and Customer Pricing](/docs/shop/price-lists-customer-pricing): Connect pricing rules to customer segments.

```html
<p class="lead">Tag and segment customer profiles by purchasing frequency, high-value status, or product interests to target promotional campaigns.</p>
<h2>Segmentation Examples</h2>
<ul>
  <li><code>VIP</code>: High-volume or wholesale account buyers eligible for priority service.</li>
  <li><code>Wholesale</code>: Contracted buyers with access to dedicated wholesale price tiers.</li>
  <li><code>Inactive-60d</code>: Past customers who haven't placed an order in over 60 days.</li>
</ul>
```

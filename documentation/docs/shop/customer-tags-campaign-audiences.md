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

## Content / CMS HTML Export

```html
<p>Segment your customer directory into targeted audiences using custom tags to filter accounts, deliver tailored promotions, and identify key commercial buyers.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Access to the Customers management screen</li>
</ul>

<h2>Create and Assign Customer Tags</h2>

<p>Tags act as flexible labels that you can attach to customer accounts.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Customers</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Customers</strong> (<code>/dashboard/shop/customers</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select any customer to open their</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select any customer to open their <strong>Customer Details</strong> slideout.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Locate the Tags section</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the <strong>Tags</strong> section in the details panel.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Type a new tag name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Type a new tag name (such as <code>VIP</code>, <code>Wholesale</code>, <code>Local Regular</code>, or <code>Event Sponsor</code>) and press Enter to create it.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Alternatively</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Alternatively, select existing tags from the suggestions dropdown to attach them.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Select Save Preferences</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Save Preferences</strong>.</p>
    </div>
  </div>
</div>

<h2>Filter Customers by Audience</h2>

<p>Use tags to isolate specific groups for sales follow-ups or marketing campaigns.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the Shop Customers directory</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the <strong>Shop Customers</strong> directory, locate the tag filter bar at the top of the table.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select one or more tags</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select one or more tags (for example, <code>Wholesale</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The directory updates in real time</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The directory updates in real time to display only customers assigned those tags.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Review aggregate statistics</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review aggregate statistics, outstanding balances, and contact details for the filtered segment.</p>
    </div>
  </div>
</div>

<h2>Manage Tag Taxonomy</h2>

<p>Maintain a clean set of tags to keep your customer segmentation organized across your team.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the customer slideout or tag</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the customer slideout or tag settings, inspect existing tags.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Remove outdated tags from accounts</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Remove outdated tags from accounts by clicking the remove (<strong>X</strong>) indicator on the tag badge.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. When tags are deleted across all</div>
    <div data-type="step-content" class="tech-step__content">
      <p>When tags are deleted across all accounts, they retire from active suggestions.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>When viewing the customer table or searching for clients during point of sale checkout, customer names display their associated colored tag badges alongside their contact info.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can a customer have multiple tags simultaneously?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can assign as many tags as needed to a single customer profile, such as VIP, Wholesale, and Newsletter Subscriber.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I filter the customer directory by tag?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Selecting a tag filter on the customer table restricts the view to only accounts bearing that label.</p>
    </div>
  </div>
</div>
```

---
title: "Product Reviews"
subtitle: "Collect feedback and publish merchant replies"
seo_title: "Shop: Moderating Customer Reviews and Store Replies"
slug: product-reviews-replies
description: "Collect customer ratings, verify genuine purchases, moderate review content, and publish public replies to buyer feedback in the BusinessKit Shop app."
app: shop
collection: Reviews
type: how-to
order: 18
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/commands/shop/reviews.rs
  - src/routes/dashboard/testimonials/
related:
  - shop/what-is-shop
  - shop/invoices-sales-orders
  - products-inventory/products-services-bundles
  - shop/billing-sales-analytics
faq:
  - q: "What is a verified purchase badge?"
    a: "BusinessKit marks reviews as verified purchases when the review links to a finalized invoice or hotel stay reservation in your database."
  - q: "Can I respond publicly to negative reviews?"
    a: "Yes. Merchants can write and publish responses to any review, which display beneath the customer comment on your public storefront."
---

Gather customer feedback, verify authentic buyers, moderate ratings, and publish merchant replies across products, restaurant bills, and hotel stays.

## Requirements

- An active profile with the **Shop** app installed
- Items, dining orders, or stays recorded in your database

## Review Verification

BusinessKit connects reviews directly to transaction history to prevent spam and fake submissions.

- **Verified Purchase**: When a customer leaves feedback for an item they bought or a stay they booked, the system automatically checks `shop_documents` and flags the review as a **Verified Purchase**.
- **Ratings Scale**: Feedback records standard one- to five-star ratings alongside written text and headline summaries.

## Moderate Customer Reviews

Review incoming comments before publishing them to your public storefront or website.

1. Navigate to **Shop** > **Reviews** or **Testimonials** (`/dashboard/testimonials`).
2. Filter the table by **Status** (`All`, `Published`, or `Pending Review`) or minimum star rating.
3. Select any review to inspect the submission details, attached customer name, and associated invoice ID.
4. Toggle **Publish** to make the review visible publicly, or unpublish inappropriate comments.

## Respond as a Merchant

Write public merchant replies to thank positive reviewers or address complaints constructively.

1. On the review details slideout, locate the **Merchant Response** section.
2. In the text area, compose your response.
3. Select **Submit Reply**.
4. The system timestamps your response (`responded_at`) and displays it indented below the customer's comment on public pages.

## Check It Worked

Published reviews appear on your storefront product detail pages and link-in-bio widgets with verified badges, star breakdowns, and your merchant reply.

## Next

- [Billing and Sales Analytics](/docs/shop/billing-sales-analytics): Monitor customer satisfaction and sales metrics.
- [Products, Services and Bundles](/docs/products-inventory/products-services-bundles): Manage reviewed catalog items.

## Content / CMS HTML Export

```html
<p>Gather customer feedback, verify authentic buyers, moderate ratings, and publish merchant replies across products, restaurant bills, and hotel stays.</p>

<h2>Requirements</h2>

<ul>
  <li>An active profile with the <strong>Shop</strong> app installed</li>
  <li>Items, dining orders, or stays recorded in your database</li>
</ul>

<h2>Review Verification</h2>

<p>BusinessKit connects reviews directly to transaction history to prevent spam and fake submissions.</p>

<ul>
  <li><strong>Verified Purchase</strong>: When a customer leaves feedback for an item they bought or a stay they booked, the system automatically checks <code>shop_documents</code> and flags the review as a <strong>Verified Purchase</strong>.</li>
  <li><strong>Ratings Scale</strong>: Feedback records standard one- to five-star ratings alongside written text and headline summaries.</li>
</ul>

<h2>Moderate Customer Reviews</h2>

<p>Review incoming comments before publishing them to your public storefront or website.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to Shop &gt; Reviews</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to <strong>Shop</strong> &gt; <strong>Reviews</strong> or <strong>Testimonials</strong> (<code>/dashboard/testimonials</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Filter the table by Status</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Filter the table by <strong>Status</strong> (<code>All</code>, <code>Published</code>, or <code>Pending Review</code>) or minimum star rating.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select any review to inspect</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select any review to inspect the submission details, attached customer name, and associated invoice ID.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Toggle Publish to make the review</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle <strong>Publish</strong> to make the review visible publicly, or unpublish inappropriate comments.</p>
    </div>
  </div>
</div>

<h2>Respond as a Merchant</h2>

<p>Write public merchant replies to thank positive reviewers or address complaints constructively.</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. On the review details slideout</div>
    <div data-type="step-content" class="tech-step__content">
      <p>On the review details slideout, locate the <strong>Merchant Response</strong> section.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the text area</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the text area, compose your response.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select Submit Reply</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Submit Reply</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. The system timestamps your response</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The system timestamps your response (<code>responded_at</code>) and displays it indented below the customer's comment on public pages.</p>
    </div>
  </div>
</div>

<h2>Check It Worked</h2>

<p>Published reviews appear on your storefront product detail pages and link-in-bio widgets with verified badges, star breakdowns, and your merchant reply.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is a verified purchase badge?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit marks reviews as verified purchases when the review links to a finalized invoice or hotel stay reservation in your database.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I respond publicly to negative reviews?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Merchants can write and publish responses to any review, which display beneath the customer comment on your public storefront.</p>
    </div>
  </div>
</div>
```

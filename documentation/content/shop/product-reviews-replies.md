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

```html
<p class="lead">Inspect customer ratings, moderate feedback, and publish official store replies to customer reviews on your online storefront.</p>
<h2>Review Management Controls</h2>
<ul>
  <li><strong>Approve / Reject:</strong> Verify verified-buyer status before publishing reviews publicly.</li>
  <li><strong>Public Reply:</strong> Post official vendor clarifications or gratitude responses.</li>
  <li><strong>Rating Analytics:</strong> Track average customer satisfaction scores per product catalog.</li>
</ul>
```

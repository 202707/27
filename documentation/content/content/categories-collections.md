---
title: "Taxonomy & Tags"
subtitle: "Group Content by Topics Tags and Series"
order: 5
app: "content"
category: "Content Hubs"
slug: "categories-collections"
seo_title: "Content: Organizing CMS Content with Categories and Collections"
description: "Organize articles into categories, curated collections, and multi-part series in BusinessKit CMS to improve user navigation and search engine discoverability."
keywords:
  - "content categories"
  - "curated article collections"
  - "multi part article series"
  - "cms content taxonomy"
faq:
  - q: "What is the difference between a category and a collection in BusinessKit CMS?"
    a: "A category is a broad subject taxonomy like Tutorials or News. A collection is a curated, ordered sequence of articles like a 5-part Onboarding Series."
  - q: "Can an article belong to multiple collections?"
    a: "An article binds to one primary category for canonical routing, but can be featured across multiple promotional collections and series carousels."
  - q: "Do categories have dedicated archive landing pages on the public site?"
    a: "Yes, each category generates an automated topic landing page listing all published articles tagged under that category slug."
status: publish
collection: "Content Hubs"
updated: 2026-11-21
---

As your library of guides, blog posts, and technical articles expands, grouping content into logical topics becomes essential for audience retention and search engine optimization. In BusinessKit, categories and collections **provide hierarchical topic taxonomies and curated reading lists**, helping visitors explore related content easily.

Top-level publishing directories are established in [what are content hubs](/docs/content/what-are-content-hubs).

## Categories vs Curated Collections

BusinessKit separates topical organization into two complementary structures:

| Structure | Organization Purpose | Typical Examples |
| :--- | :--- | :--- |
| **Category** | Broad, vertical subject matter bucket | `Tutorials`, `Product Updates`, `Engineering`, `Company News` |
| **Collection** | Curated, sequential multi-part reading journey | `Getting Started with POS`, `Mastering Inventory 101`, `Tax Compliance Series` |

E-commerce merchandise follows a similar structure under [categories, brands and collections](/docs/shop/categories-brands-collections).

## Creating and Assigning a Category

1. Open **Content** > **Categories** from the sub-navigation bar.
2. Click **+ Add Category** to display the creation slide-over.
3. Enter the category name (for example, `Retail Operations`).
4. Review the auto-generated slug (`retail-operations`).
5. Enter a brief description explaining what articles belong in this topic.
6. Click **Save Category**.

```text
[Category Configuration]
  ├── Name: Retail Operations
  ├── Slug: retail-operations
  ├── Description: Best practices for store management, staff shifts, and inventory.
  └── Archive URL: https://store.example.com/blog/category/retail-operations
```

To assign an article to this category, open the article in [create and edit content](/docs/content/create-edit-content) and select the category from the **Category** dropdown menu.

## Curating Article Collections and Multi-Part Series

Collections allow editors to guide readers through ordered multi-step reading paths:

1. In the Content workspace, select **Collections**.
2. Click **+ New Collection**.
3. Enter the collection title (such as `Retail Store Setup Guide`).
4. Select the articles you want to include in the collection.
5. Drag and drop article cards to define the recommended reading sequence (`Part 1`, `Part 2`, `Part 3`).
6. Click **Save Collection**.

On the public website, articles within a collection display previous and next chapter navigation buttons and a series table of contents sidebar.

This structure also powers knowledge bases and educational articles created in [write a blog post](/docs/blog/write-blog-post).

## Content / CMS HTML Export

```html
<p>As your library of guides, blog posts, and technical articles expands, grouping content into logical topics becomes essential for audience retention and search engine optimization. In BusinessKit, categories and collections <strong>provide hierarchical topic taxonomies and curated reading lists</strong>, helping visitors explore related content easily.</p>

<p>Top-level publishing directories are established in <a href="/docs/content/what-are-content-hubs">what are content hubs</a>.</p>

<h2>Categories vs Curated Collections</h2>

<p>BusinessKit separates topical organization into two complementary structures:</p>

<table>
  <thead>
    <tr>
      <th>Structure</th>
      <th>Organization Purpose</th>
      <th>Typical Examples</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Category</strong></td>
      <td>Broad, vertical subject matter bucket</td>
      <td><code>Tutorials</code>, <code>Product Updates</code>, <code>Engineering</code>, <code>Company News</code></td>
    </tr>
    <tr>
      <td><strong>Collection</strong></td>
      <td>Curated, sequential multi-part reading journey</td>
      <td><code>Getting Started with POS</code>, <code>Mastering Inventory 101</code>, <code>Tax Compliance Series</code></td>
    </tr>
  </tbody>
</table>

<p>E-commerce merchandise follows a similar structure under <a href="/docs/shop/categories-brands-collections">categories, brands and collections</a>.</p>

<h2>Creating and Assigning a Category</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open Content &gt; Categories</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open <strong>Content</strong> &gt; <strong>Categories</strong> from the sub-navigation bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + Add Category to display</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ Add Category</strong> to display the creation slide-over.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the category name</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the category name (for example, <code>Retail Operations</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Review the auto-generated slug</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Review the auto-generated slug (<code>retail-operations</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Enter a brief description explaining what</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter a brief description explaining what articles belong in this topic.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Save Category</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Category</strong>.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Category Configuration]
  ├── Name: Retail Operations
  ├── Slug: retail-operations
  ├── Description: Best practices for store management, staff shifts, and inventory.
  └── Archive URL: https://store.example.com/blog/category/retail-operations</code></pre>

<p>To assign an article to this category, open the article in <a href="/docs/content/create-edit-content">create and edit content</a> and select the category from the <strong>Category</strong> dropdown menu.</p>

<h2>Curating Article Collections and Multi-Part Series</h2>

<p>Collections allow editors to guide readers through ordered multi-step reading paths:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the Content workspace</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the Content workspace, select <strong>Collections</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + New Collection</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ New Collection</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter the collection title</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter the collection title (such as <code>Retail Store Setup Guide</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Select the articles you want</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select the articles you want to include in the collection.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Drag and drop article cards</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Drag and drop article cards to define the recommended reading sequence (<code>Part 1</code>, <code>Part 2</code>, <code>Part 3</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Click Save Collection</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Collection</strong>.</p>
    </div>
  </div>
</div>

<p>On the public website, articles within a collection display previous and next chapter navigation buttons and a series table of contents sidebar.</p>

<p>This structure also powers knowledge bases and educational articles created in <a href="/docs/blog/write-blog-post">write a blog post</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What is the difference between a category and a collection in BusinessKit CMS?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>A category is a broad subject taxonomy like Tutorials or News. A collection is a curated, ordered sequence of articles like a 5-part Onboarding Series.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an article belong to multiple collections?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>An article binds to one primary category for canonical routing, but can be featured across multiple promotional collections and series carousels.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do categories have dedicated archive landing pages on the public site?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, each category generates an automated topic landing page listing all published articles tagged under that category slug.</p>
    </div>
  </div>
</div>
```

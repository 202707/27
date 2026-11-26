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

```html
<p class="lead">Organize posts into hierarchical collections and topics for structured documentation trees and reader navigation.</p>
```

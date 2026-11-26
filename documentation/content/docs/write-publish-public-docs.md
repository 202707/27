---
title: "Publish Docs"
subtitle: "Publish Product Guides and Knowledge Base Articles"
seo_title: "Docs: Authoring and Publishing Hierarchical Public Documentation"
slug: write-publish-public-docs
description: "Author customer guides, technical manuals, and knowledge base articles in BusinessKit. Structure documentation collections and publish to your edge website."
app: docs
collection: "Publishing Channels"
type: recipe
order: 9
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src/routes/dashboard/content/
  - src-tauri/src/commands/content.rs
  - src-tauri/src/db/schema/content.rs
related:
  - content/what-are-content-hubs
  - content/format-content-with-rich-text-editor
  - content/publish-unpublish-archive-content
  - website/deploy-site
faq:
  - q: "Where do published docs appear on my website?"
  - a: "Published docs appear under the /docs route of your deployed website, organized by collections and sort order in a navigable sidebar hierarchy."
  - q: "Can I draft documentation pages privately before making them public?"
  - a: "Yes. Every doc page defaults to draft status until you explicitly choose to publish it to your live storefront."
  - q: "How do I control the order in which doc pages appear in the sidebar?"
  - a: "Set numeric order values in the page settings panel to sequence guides logically from introductory topics to advanced developer workflows."
---

**BusinessKit Docs allows you to author customer manuals, onboarding guides, and public technical documentation directly inside your profile workspace.** Documentation articles are organized into nested collections with hierarchical navigation, formatted using rich Markdown components, and deployed to your live website with instant global distribution.

## Documentation Structure

Articles created in Docs are optimized for customer onboarding and developer reference:

| Documentation Component | Purpose | Configuration |
| --- | --- | --- |
| **Document Title** | Primary heading of the guide | Clear, search-oriented title |
| **Collection** | Topic grouping (e.g., Getting Started, API) | Set via [Categories and Collections](/docs/content/categories-collections) |
| **Sort Order** | Position in the sidebar index | Numeric value ordering articles sequentially |
| **Navigation Slug** | URL route on public site | Kebab-case URL path (e.g., `/docs/getting-started`) |
| **Status** | Visibility state | Draft, Published, or Archived |

```text
Public Knowledge Base (/docs)
  ├── Getting Started
  │     ├── 1. Account Setup
  │     └── 2. Creating Your First Order
  ├── Payment Options
  │     ├── 1. Credit Cards & Digital Wallets
  │     └── 2. Invoicing & Bank Transfers
  └── Developer API
        └── 1. Webhook Configuration
```

## Step-by-Step Authoring Guide

### 1. Create a New Document

1. Select **Content** in the dashboard sidebar, then click **Docs** (or navigate to `/dashboard/content/docs`).
2. Click **+ New Doc** in the action bar.
3. Enter your guide's headline. BusinessKit automatically generates a clean URL slug.

### 2. Format Body Content

Use rich text tools to build comprehensive guides:

- **Headings & Subheadings**: Organize content into readable sections.
- **Code Blocks & Syntax**: Provide developer code examples and terminal instructions.
- **Callout Alerts**: Highlight important cautions or best practice tips.
- **Media Embeds**: Insert screenshots and diagrams using [Upload and Manage Media](/docs/content/upload-manage-media).

Styling controls are detailed in [Format Content with the Rich Text Editor](/docs/content/format-content-with-rich-text-editor).

### 3. Assign Collection and Order

1. In the document settings drawer, select the target collection.
2. Enter an integer in the **Order** field (such as `1`, `2`, `3`) to determine the article's position in the public documentation sidebar.
3. Provide an excerpt to display in search previews.

### 4. Publish to Your Live Website

1. Toggle the document status from **Draft** to **Published**.
2. Click **Save Changes**.
3. Deploy your edge site to push the latest documentation updates live. See [Deploy Site](/docs/website/deploy-site).

To manage revisions or retract outdated guides, follow [Publish, Unpublish and Archive Content](/docs/content/publish-unpublish-archive-content).

## Related Documentation

- [What Are Content Hubs](/docs/content/what-are-content-hubs): How blogs, docs, and notes share core infrastructure.
- [Format Content with the Rich Text Editor](/docs/content/format-content-with-rich-text-editor): Rich text formatting controls.
- [Categories and Collections](/docs/content/categories-collections): Organizing articles into topic hierarchies.
- [Deploy Site](/docs/website/deploy-site): Pushing updated documentation pages to your edge domain.

```html
<p class="lead">Organize technical product documentation, API specifications, and user manuals into multi-level sidebar hierarchies.</p>
```

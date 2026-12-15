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

## Content / CMS HTML Export

```html
<p><strong>BusinessKit Docs allows you to author customer manuals, onboarding guides, and public technical documentation directly inside your profile workspace.</strong> Documentation articles are organized into nested collections with hierarchical navigation, formatted using rich Markdown components, and deployed to your live website with instant global distribution.</p>

<h2>Documentation Structure</h2>

<p>Articles created in Docs are optimized for customer onboarding and developer reference:</p>

<table>
  <thead>
    <tr>
      <th>Documentation Component</th>
      <th>Purpose</th>
      <th>Configuration</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Document Title</strong></td>
      <td>Primary heading of the guide</td>
      <td>Clear, search-oriented title</td>
    </tr>
    <tr>
      <td><strong>Collection</strong></td>
      <td>Topic grouping (e.g., Getting Started, API)</td>
      <td>Set via <a href="/docs/content/categories-collections">Categories and Collections</a></td>
    </tr>
    <tr>
      <td><strong>Sort Order</strong></td>
      <td>Position in the sidebar index</td>
      <td>Numeric value ordering articles sequentially</td>
    </tr>
    <tr>
      <td><strong>Navigation Slug</strong></td>
      <td>URL route on public site</td>
      <td>Kebab-case URL path (e.g., <code>/docs/getting-started</code>)</td>
    </tr>
    <tr>
      <td><strong>Status</strong></td>
      <td>Visibility state</td>
      <td>Draft, Published, or Archived</td>
    </tr>
  </tbody>
</table>

<pre><code class="language-plaintext">Public Knowledge Base (/docs)
  ├── Getting Started
  │     ├── 1. Account Setup
  │     └── 2. Creating Your First Order
  ├── Payment Options
  │     ├── 1. Credit Cards &amp; Digital Wallets
  │     └── 2. Invoicing &amp; Bank Transfers
  └── Developer API
        └── 1. Webhook Configuration</code></pre>

<h2>Step-by-Step Authoring Guide</h2>

<h3>1. Create a New Document</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Select Content in the dashboard sidebar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select <strong>Content</strong> in the dashboard sidebar, then click <strong>Docs</strong> (or navigate to <code>/dashboard/content/docs</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + New Doc</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ New Doc</strong> in the action bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Enter your guide's headline</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter your guide's headline. BusinessKit automatically generates a clean URL slug.</p>
    </div>
  </div>
</div>

<h3>2. Format Body Content</h3>

<p>Use rich text tools to build comprehensive guides:</p>

<ul>
  <li><strong>Headings &amp; Subheadings</strong>: Organize content into readable sections.</li>
  <li><strong>Code Blocks &amp; Syntax</strong>: Provide developer code examples and terminal instructions.</li>
  <li><strong>Callout Alerts</strong>: Highlight important cautions or best practice tips.</li>
  <li><strong>Media Embeds</strong>: Insert screenshots and diagrams using <a href="/docs/content/upload-manage-media">Upload and Manage Media</a>.</li>
</ul>

<p>Styling controls are detailed in <a href="/docs/content/format-content-with-rich-text-editor">Format Content with the Rich Text Editor</a>.</p>

<h3>3. Assign Collection and Order</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the document settings drawer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the document settings drawer, select the target collection.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Enter an integer in the Order</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter an integer in the <strong>Order</strong> field (such as <code>1</code>, <code>2</code>, <code>3</code>) to determine the article's position in the public documentation sidebar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Provide an excerpt to display</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Provide an excerpt to display in search previews.</p>
    </div>
  </div>
</div>

<h3>4. Publish to Your Live Website</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Toggle the document status from Draft</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Toggle the document status from <strong>Draft</strong> to <strong>Published</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Save Changes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Save Changes</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Deploy your edge site to push</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Deploy your edge site to push the latest documentation updates live. See <a href="/docs/website/deploy-site">Deploy Site</a>.</p>
    </div>
  </div>
</div>

<p>To manage revisions or retract outdated guides, follow <a href="/docs/content/publish-unpublish-archive-content">Publish, Unpublish and Archive Content</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where do published docs appear on my website?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Published docs appear under the /docs route of your deployed website, organized by collections and sort order in a navigable sidebar hierarchy.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I draft documentation pages privately before making them public?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Every doc page defaults to draft status until you explicitly choose to publish it to your live storefront.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do I control the order in which doc pages appear in the sidebar?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Set numeric order values in the page settings panel to sequence guides logically from introductory topics to advanced developer workflows.</p>
    </div>
  </div>
</div>
```

# BusinessKit Universal CMS & Content Publishing Guide

This reference documents the rich TipTap HTML element specifications, hub blueprints, and MCP publishing conventions supported across BusinessKit's **Content / CMS** engine (`docs`, `guides`, `blog`, `n`, `notes`, and all 30 canonical or custom hubs).

> [!NOTE]
> **Understanding the `tech-*` CSS Class Namespace**:
> You will notice class names such as `tech-callout`, `tech-steps`, `tech-accordion`, and `tech-kbd` in the HTML markup. This `tech-` prefix is strictly an internal CSS namespace used by [TipTapEditor.tsx](file:///Users/2.o/businesskit/src/components/TipTapEditor.tsx) and [ArticleModal.tsx](file:///Users/2.o/businesskit/src/components/ArticleModal.tsx) to prevent styling collisions with Tailwind utility classes.
> 
> The platform domain, database schemas (`cms` and `content`), and agent tools (`blog_post_create`, `content_update`, `content_list`, `content_get`) are universally named **CMS / Content**.

---

## 1. Core Content & Publishing Contract

When publishing or updating content via the agent tools (`blog_post_create`, `content_update`, `content_get`, `content_list`), the content engine enforces strict semantic HTML rules:

1. **Pure Semantic HTML in `body_html`**:
   - **NEVER use Markdown syntax** inside `body_html` (no `##`, `*`, ` ``` `, `- `, or `|col|`).
   - All formatting must be valid, well-formed HTML tags.
2. **Never Emit `<h1>`**:
   - The article or post `title` parameter automatically renders as the page's primary `<h1>`.
   - Top-level content headings inside `body_html` start with `<h2>`, followed by `<h3>`.
3. **Never Use Native `<details>` or Inline `<svg>`**:
   - Use TipTap accordion groups (`data-type="accordion-group"`) instead of `<details>/<summary>`.
   - Use standard callout classes (`tech-callout`) without injecting inline SVGs; icons are handled natively by the editor.
4. **HTML Entity Escaping**:
   - Always HTML-escape `&amp;`, `&lt;`, `&gt;`, and `&quot;` within `<code>` and `<pre>` blocks.
5. **Draft by Default**:
   - Posts are created with `published: 0` unless explicitly requested to publish immediately (`published: 1`).

---

## 2. Supported HTML Elements & Syntax Catalog

### A. Headings & Prose Structure

| Element | Syntax Example | Notes |
| :--- | :--- | :--- |
| **H2 Section** | `<h2>Section Title</h2>` | Primary section divider |
| **H3 Subsection** | `<h3>Subsection Title</h3>` | Sub-category heading |
| **Paragraph** | `<p>Body text goes here...</p>` | Standard text container |
| **Divider** | `<hr />` | Visual horizontal break |
| **Blockquote** | `<blockquote><p>Pull quote or note.</p></blockquote>` | Editorial pull-quotes |
| **Unordered List** | `<ul><li>First item</li><li>Second item</li></ul>` | Standard bullets |
| **Ordered List** | `<ol><li>Step one</li><li>Step two</li></ol>` | Sequential numeric list |

---

### B. Inline Typography & Formatting

- **Bold**: `<strong>bold text</strong>`
- **Italic**: `<em>italicized text</em>`
- **Underline**: `<u>underlined text</u>`
- **Strikethrough**: `<s>struck through text</s>`
- **Inline Code**: `<code>config.json</code>`
- **Hyperlinks**: `<a href="https://example.com" target="_blank" rel="noopener noreferrer">anchor text</a>`
- **Keyboard Shortcuts**: `<kbd class="tech-kbd">⌘</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd>`

---

### C. Info Callout Cards (`data-type="info-card"`)

Renders a styled alert or notification box.

```html
<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Note:</strong> Administrative privileges are required to install desktop packages.</p>
  </div>
</div>
```

Supported modifier classes:
- `tech-callout--info` (Informational)
- `tech-callout--warning` (Cautionary notice)
- `tech-callout--tip` (Best practice / recommendation)

---

### D. Multi-Step Guides (`data-type="steps"`)

Renders sequentially numbered procedural steps with dedicated title bars and content areas.

```html
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 1: Download the Package</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Download the official installer for your operating system.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">Step 2: Run Setup</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Execute the installer and follow the on-screen configuration prompts.</p>
    </div>
  </div>
</div>
```

---

### E. Interactive Accordion FAQs (`data-type="accordion-group"`)

Renders collapsible FAQ accordions. State is controlled via `data-open="true"` or `data-open="false"`.

```html
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="true">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use BusinessKit offline?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Initial installation and cloud operations require connectivity to your Turso Cloud database.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where is the terminal available?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The built-in agent terminal is supported exclusively on desktop (macOS, Windows, Linux).</p>
    </div>
  </div>
</div>
```

---

### F. Code Blocks with Filenames (`<pre data-filename="...">`)

TipTap editor recognizes `data-filename` to display an interactive filename header above the code block.

```html
<pre data-filename="install-linux.sh"><code class="language-bash">sudo dpkg -i businesskit.deb
sudo apt-get install -f</code></pre>
```

Plain code block without header:
```html
<pre><code class="language-rust">fn main() {
    println!("Hello, BusinessKit!");
}</code></pre>
```

---

### G. Interactive Task Lists / Checklists (`data-type="taskList"`)

Renders checklist items with checkbox states.

```html
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true">
    <label><input type="checkbox" checked="checked" /></label>
    <div><p>Complete sign-in with your WorkOS organization account</p></div>
  </li>
  <li data-type="taskItem" data-checked="false">
    <label><input type="checkbox" /></label>
    <div><p>Initialize Turso Cloud remote database schema</p></div>
  </li>
</ul>
```

---

### H. Structured Comparison Tables

Renders responsive tabular data with styled headers.

```html
<table>
  <thead>
    <tr>
      <th>Platform</th>
      <th>Package Format</th>
      <th>Requirements</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>macOS</strong></td>
      <td><code>.dmg</code></td>
      <td>macOS 12+</td>
    </tr>
    <tr>
      <td><strong>Windows</strong></td>
      <td><code>.exe</code> / <code>.msi</code></td>
      <td>Windows 10/11 (standard); Windows 7 (standalone)</td>
    </tr>
  </tbody>
</table>
```

---

### I. Video & Responsive Embeds

- **HTML5 Video**:
  ```html
  <video src="https://example.com/demo.mp4" controls="" playsinline="" preload="metadata" style="width: 100%; height: auto;"></video>
  ```
- **YouTube Embed**:
  ```html
  <div data-youtube-video="">
    <iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" allowfullscreen="true"></iframe>
  </div>
  ```
- **Generic Video Embed**:
  ```html
  <div class="video-wrapper" data-video-embed="true">
    <iframe src="https://player.vimeo.com/video/123456" frameborder="0" allowfullscreen="true"></iframe>
  </div>
  ```

---

## 3. Hub Formats & Blueprints

| Hub (`content_type`) | Category ID | Target Use Case | Recommended Elements |
| :--- | :--- | :--- | :--- |
| **`docs`** | `cat_32` | Documentation & user guides | `<div data-type="steps">`, `<div data-type="info-card">`, `<pre data-filename="...">`, `<kbd class="tech-kbd">`, `<table>`, `<div data-type="accordion-group">` |
| **`guides`** | `cat_36` | Actionable how-to tutorials | Prerequisites callout, sequential steps, interactive task checklists, difficulty badge metadata |
| **`blog`** | `cat_35` | Editorial stories & product updates | Pull-quotes (`<blockquote>`), comparison tables, takeaway callouts, hero image |
| **`n`** | `cat_20` | Conversational newsletters | Opening letter paragraph, scannable H2 sections, call-to-action buttons (`cta_button_text`, `cta_button_url`) |
| **`notes`** | `cat_37` | Brief notes & changelogs | Quick bullet items, code snippets, dates |
| **`compare`** | `cat_40` | Product & competitor comparisons | Verdict callouts, feature comparison tables, buyer FAQs |

---

## 4. MCP Content Publishing Quick Reference

Publish or update articles programmatically using MCP tools:

```json
{
  "name": "blog_post_create",
  "arguments": {
    "title": "Install BusinessKit",
    "slug": "install-businesskit",
    "content_type": "docs",
    "category_id": "cat_32",
    "collection_id": "col_docs_1",
    "published": 1,
    "excerpt": "Download and install BusinessKit on desktop and mobile.",
    "ai_summary": "System requirements, setup walkthrough, and runtimes.",
    "additional_details": [
      { "key": "Platforms", "value": "macOS, Windows, Linux, iOS, Android" },
      { "key": "Level", "value": "Beginner" }
    ],
    "body_html": "<p>Content goes here...</p>"
  }
}
```

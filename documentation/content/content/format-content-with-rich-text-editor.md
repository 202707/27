---
title: "Rich Text Editor"
subtitle: "Style Headings Blockquotes Code and Media Embeds"
order: 3
app: "content"
category: "Content Hubs"
slug: "format-content-with-rich-text-editor"
seo_title: "Content: Formatting Posts with the TipTap Rich Text Editor"
description: "Format articles in BusinessKit CMS with headings, markdown syntax, blockquotes, code blocks, bulleted lists, and embedded images using the rich text editor."
keywords:
  - "rich text editor cms"
  - "article formatting markdown"
  - "code blocks formatting"
  - "media embeds cms"
faq:
  - q: "Does the BusinessKit editor support standard Markdown keyboard shortcuts?"
    a: "Yes, you can use standard markdown shortcuts like # for H1, ## for H2, > for quotes, and triple backticks for syntax-highlighted code blocks."
  - q: "Can you insert images directly into the middle of an article?"
    a: "Yes, you can click the Image icon in the formatting bar to insert and position images from your media library anywhere within the body text."
  - q: "How are external hyperlinks formatted in the editor?"
    a: "Highlight any word or phrase, press Ctrl+K or Cmd+K, paste the target URL, and press Enter to create a clean hyperlink."
status: publish
collection: "Content Hubs"
updated: 2026-11-21
---

Clear typography and visual hierarchy transform technical information into readable, engaging guides. In BusinessKit, the rich text editor **combines visual formatting tools with keyboard Markdown shortcuts, blockquotes, code blocks, and media embeds**, giving writers complete aesthetic control over their publications.

The editor is accessed while composing articles in [create and edit content](/docs/content/create-edit-content).

## Formatting Toolbar and Keyboard Shortcuts

The editor provides a sticky toolbar supporting standard editorial blocks:

| Formatting Element | Shortcut | Operational Usage |
| :--- | :--- | :--- |
| **Heading 2 (`##`)** | `Ctrl+Alt+2` / `Cmd+Opt+2` | Major section breaks and topic divisions |
| **Heading 3 (`###`)** | `Ctrl+Alt+3` / `Cmd+Opt+3` | Sub-points and individual feature explanations |
| **Bold & Italic** | `Cmd+B` / `Cmd+I` | Emphasizing key takeaways and terminology |
| **Bullet & Numbered Lists** | `- ` or `1. ` | Step-by-step procedures and scannable summaries |
| **Blockquote** | `> ` | Highlighting editorial pull-quotes and statutory notices |
| **Code Block** | ` ``` ` | Presenting API requests, commands, and code snippets |
| **Hyperlinks** | `Cmd+K` / `Ctrl+K` | Attaching internal links or external reference citations |

## Inserting Images and Media Embeds

To break up long sections of text with visual illustrations:
1. Position your cursor on an empty line within the editor.
2. Click the **Image** icon in the toolbar.
3. Select an existing asset from the media library or upload a new file following [upload and manage media](/docs/content/upload-manage-media).
4. Enter an accessible **Alt Text** description for screen readers and search engines.
5. Choose your alignment preference (Centered, Full Bleed, or Float).

```text
[Rich Text Content Canvas]
  ## Understanding Edge Cache Latency
  When requests hit Cloudflare edge workers, response times drop below 20ms:
  
  ```bash
  curl -I https://store.example.com/api/v1/catalog
  HTTP/2 200 
  cf-cache-status: HIT
  ```
  
  > Note: Edge caches invalidate automatically whenever articles are updated.
```

## Markdown and HTML Freedom

Authors who prefer writing in pure Markdown can paste raw Markdown text directly into the canvas. BusinessKit parses Markdown syntax instantly into styled blocks, preserving headings, lists, tables, and bold styling without requiring manual reformatting.

These formatting conventions apply directly when writing blog posts in [write a blog post](/docs/blog/write-blog-post).

Once your draft is formatted and proofread, prepare it for public distribution under [publish, unpublish and archive content](/docs/content/publish-unpublish-archive-content).

## Content / CMS HTML Export

```html
<p>Clear typography and visual hierarchy transform technical information into readable, engaging guides. In BusinessKit, the rich text editor <strong>combines visual formatting tools with keyboard Markdown shortcuts, blockquotes, code blocks, and media embeds</strong>, giving writers complete aesthetic control over their publications.</p>

<p>The editor is accessed while composing articles in <a href="/docs/content/create-edit-content">create and edit content</a>.</p>

<h2>Formatting Toolbar and Keyboard Shortcuts</h2>

<p>The editor provides a sticky toolbar supporting standard editorial blocks:</p>

<table>
  <thead>
    <tr>
      <th>Formatting Element</th>
      <th>Shortcut</th>
      <th>Operational Usage</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Heading 2 (<code>##</code>)</strong></td>
      <td><kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">Alt</kbd> + <kbd class="tech-kbd">2</kbd> / <code>Cmd+Opt+2</code></td>
      <td>Major section breaks and topic divisions</td>
    </tr>
    <tr>
      <td><strong>Heading 3 (<code>###</code>)</strong></td>
      <td><kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">Alt</kbd> + <kbd class="tech-kbd">3</kbd> / <code>Cmd+Opt+3</code></td>
      <td>Sub-points and individual feature explanations</td>
    </tr>
    <tr>
      <td><strong>Bold &amp; Italic</strong></td>
      <td><kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">B</kbd> / <kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">I</kbd></td>
      <td>Emphasizing key takeaways and terminology</td>
    </tr>
    <tr>
      <td><strong>Bullet &amp; Numbered Lists</strong></td>
      <td><code>- </code> or <code>1. </code></td>
      <td>Step-by-step procedures and scannable summaries</td>
    </tr>
    <tr>
      <td><strong>Blockquote</strong></td>
      <td><code>&gt; </code></td>
      <td>Highlighting editorial pull-quotes and statutory notices</td>
    </tr>
    <tr>
      <td><strong>Code Block</strong></td>
      <td><code> </code>`<code> </code></td>
      <td>Presenting API requests, commands, and code snippets</td>
    </tr>
    <tr>
      <td><strong>Hyperlinks</strong></td>
      <td><kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">K</kbd> / <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">K</kbd></td>
      <td>Attaching internal links or external reference citations</td>
    </tr>
  </tbody>
</table>

<h2>Inserting Images and Media Embeds</h2>

<p>To break up long sections of text with visual illustrations:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Position your cursor on an empty</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Position your cursor on an empty line within the editor.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click the Image icon</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>Image</strong> icon in the toolbar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select an existing asset</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select an existing asset from the media library or upload a new file following <a href="/docs/content/upload-manage-media">upload and manage media</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Enter an accessible Alt Text description</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Enter an accessible <strong>Alt Text</strong> description for screen readers and search engines.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Choose your alignment preference</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose your alignment preference (Centered, Full Bleed, or Float).</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">[Rich Text Content Canvas]
  ## Understanding Edge Cache Latency
  When requests hit Cloudflare edge workers, response times drop below 20ms:
  </code></pre>

<p>curl -I https://store.example.com/api/v1/catalog HTTP/2 200 cf-cache-status: HIT</p>

<pre><code class="language-plaintext">  
  &gt; Note: Edge caches invalidate automatically whenever articles are updated.</code></pre>

<h2>Markdown and HTML Freedom</h2>

<p>Authors who prefer writing in pure Markdown can paste raw Markdown text directly into the canvas. BusinessKit parses Markdown syntax instantly into styled blocks, preserving headings, lists, tables, and bold styling without requiring manual reformatting.</p>

<p>These formatting conventions apply directly when writing blog posts in <a href="/docs/blog/write-blog-post">write a blog post</a>.</p>

<p>Once your draft is formatted and proofread, prepare it for public distribution under <a href="/docs/content/publish-unpublish-archive-content">publish, unpublish and archive content</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does the BusinessKit editor support standard Markdown keyboard shortcuts?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can use standard markdown shortcuts like # for H1, ## for H2, &gt; for quotes, and triple backticks for syntax-highlighted code blocks.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can you insert images directly into the middle of an article?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes, you can click the Image icon in the formatting bar to insert and position images from your media library anywhere within the body text.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are external hyperlinks formatted in the editor?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Highlight any word or phrase, press Ctrl+K or Cmd+K, paste the target URL, and press Enter to create a clean hyperlink.</p>
    </div>
  </div>
</div>
```

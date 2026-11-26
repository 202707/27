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

```html
<p class="lead">Format articles with the modern TipTap WYSIWYG editor supporting syntax-highlighted code blocks, tables, task lists, and embedded media.</p>
```

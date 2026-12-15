---
title: "Personal Notes"
subtitle: "Capture Thoughts and Structure Personal Workspace Notes"
seo_title: "Notes: Writing, Tagging, and Organizing Private Personal Notes"
slug: write-organize-personal-notes
description: "Capture ideas, format rich text notes, tag categories, and organize private business workspace documentation in BusinessKit. Keep your personal notes synced."
app: notes
collection: "Publishing Channels"
type: recipe
order: 10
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
  - content/categories-collections
  - settings-account/how-data-is-stored
faq:
  - q: "Are notes visible to visitors on my public website?"
  - a: "No. The Notes content hub is private to your profile workspace. Notes are never deployed or rendered on public web storefronts."
  - q: "Can team members in my organization see my personal notes?"
  - a: "Notes live inside the active profile database. Anyone with authorized access to that profile workspace can read and collaborate on stored notes."
  - q: "Can I organize notes by project or tag?"
  - a: "Yes. You can assign category collections and searchable tags to group related meeting notes, supplier checklists, and internal guides."
---

**BusinessKit Notes provides a private scratchpad and internal documentation hub within your business profile.** Unlike public blogs or website pages, notes remain strictly private to your authenticated workspace. You can draft operational checklists, record meeting minutes, organize ideas with tags, and keep all notes synchronized across devices in your profile database.

## Personal Notes Workspace

The Notes hub is integrated directly into BusinessKit's content infrastructure:

```
+───────────────────────────────────────────────────────────+
|                 Profile Workspace Database                |
+─────────────────────────────┬─────────────────────────────+
                              │
             Categorized by type and visibility
                              │
       ┌──────────────────────┼──────────────────────┐
       │                      │                      │
       ▼                      ▼                      ▼
  Blog (Public)          Docs (Public)          Notes (Private)
  - Marketing posts      - User manuals         - Internal SOPs
  - Product launches     - API reference        - Meeting minutes
  - SEO articles         - Knowledge base       - Vendor checklists
```

## How to Create and Organize Notes

### 1. Create a New Note

1. In the dashboard sidebar, select **Content** and click **Notes** (or navigate to `/dashboard/content/notes`).
2. Click **+ New Note** in the top action bar.
3. Type a descriptive title for your note.
4. Begin writing in the distraction-free editor.

Formatting tools mirror the rich text capabilities covered in [Format Content with the Rich Text Editor](/docs/content/format-content-with-rich-text-editor).

### 2. Format Body Content

You can organize unstructured thoughts with formatted elements:

- **Checklists**: Track tasks, inventory audits, or daily opening procedures.
- **Headings & Callouts**: Structure extensive standard operating procedures (SOPs).
- **Code & Snippets**: Save API tokens, JSON payloads, or configuration templates.
- **Embedded Media**: Attach receipts or reference diagrams using [Upload and Manage Media](/docs/content/upload-manage-media).

### 3. Organize with Collections and Tags

To keep high volumes of notes organized:

1. Open the note sidebar drawer.
2. Select or create a collection (such as `Operations`, `Staff Meeting Notes`, or `Supplier Research`) via [Categories and Collections](/docs/content/categories-collections).
3. Add searchable tags to group notes across multiple themes.
4. Use the search bar in the Notes hub to locate notes by keyword instantly.

## Private Data Isolation

Because notes reside in your profile database rather than a centralized note-taking cloud:

- Notes remain isolated to the active profile workspace.
- Switching profiles connects you to that profile's distinct notes repository.
- Signing out clears cached tokens from memory and local storage. See [What Happens When You Sign Out](/docs/settings-account/what-happens-when-you-sign-out).

Review [How Your Data Is Stored](/docs/settings-account/how-data-is-stored) for an overview of profile database security.

## Related Documentation

- [What Are Content Hubs](/docs/content/what-are-content-hubs): Architecture of blogs, docs, and note hubs.
- [Format Content with the Rich Text Editor](/docs/content/format-content-with-rich-text-editor): Text styles, callouts, and lists.
- [Categories and Collections](/docs/content/categories-collections): Organizing items across collections.
- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding profile database storage.

## Content / CMS HTML Export

```html
<p><strong>BusinessKit Notes provides a private scratchpad and internal documentation hub within your business profile.</strong> Unlike public blogs or website pages, notes remain strictly private to your authenticated workspace. You can draft operational checklists, record meeting minutes, organize ideas with tags, and keep all notes synchronized across devices in your profile database.</p>

<h2>Personal Notes Workspace</h2>

<p>The Notes hub is integrated directly into BusinessKit's content infrastructure:</p>

<pre><code class="language-plaintext">+───────────────────────────────────────────────────────────+
|                 Profile Workspace Database                |
+─────────────────────────────┬─────────────────────────────+
                              │
             Categorized by type and visibility
                              │
       ┌──────────────────────┼──────────────────────┐
       │                      │                      │
       ▼                      ▼                      ▼
  Blog (Public)          Docs (Public)          Notes (Private)
  - Marketing posts      - User manuals         - Internal SOPs
  - Product launches     - API reference        - Meeting minutes
  - SEO articles         - Knowledge base       - Vendor checklists</code></pre>

<h2>How to Create and Organize Notes</h2>

<h3>1. Create a New Note</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the dashboard sidebar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the dashboard sidebar, select <strong>Content</strong> and click <strong>Notes</strong> (or navigate to <code>/dashboard/content/notes</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click + New Note</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>+ New Note</strong> in the top action bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Type a descriptive title for your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Type a descriptive title for your note.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Begin writing in the distraction-free editor</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Begin writing in the distraction-free editor.</p>
    </div>
  </div>
</div>

<p>Formatting tools mirror the rich text capabilities covered in <a href="/docs/content/format-content-with-rich-text-editor">Format Content with the Rich Text Editor</a>.</p>

<h3>2. Format Body Content</h3>

<p>You can organize unstructured thoughts with formatted elements:</p>

<ul>
  <li><strong>Checklists</strong>: Track tasks, inventory audits, or daily opening procedures.</li>
  <li><strong>Headings &amp; Callouts</strong>: Structure extensive standard operating procedures (SOPs).</li>
  <li><strong>Code &amp; Snippets</strong>: Save API tokens, JSON payloads, or configuration templates.</li>
  <li><strong>Embedded Media</strong>: Attach receipts or reference diagrams using <a href="/docs/content/upload-manage-media">Upload and Manage Media</a>.</li>
</ul>

<h3>3. Organize with Collections and Tags</h3>

<p>To keep high volumes of notes organized:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the note sidebar drawer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the note sidebar drawer.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select or create a collection</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select or create a collection (such as <code>Operations</code>, <code>Staff Meeting Notes</code>, or <code>Supplier Research</code>) via <a href="/docs/content/categories-collections">Categories and Collections</a>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Add searchable tags to group notes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add searchable tags to group notes across multiple themes.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Use the search bar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Use the search bar in the Notes hub to locate notes by keyword instantly.</p>
    </div>
  </div>
</div>

<h2>Private Data Isolation</h2>

<p>Because notes reside in your profile database rather than a centralized note-taking cloud:</p>

<ul>
  <li>Notes remain isolated to the active profile workspace.</li>
  <li>Switching profiles connects you to that profile's distinct notes repository.</li>
  <li>Signing out clears cached tokens from memory and local storage. See <a href="/docs/settings-account/what-happens-when-you-sign-out">What Happens When You Sign Out</a>.</li>
</ul>

<p>Review <a href="/docs/settings-account/how-data-is-stored">How Your Data Is Stored</a> for an overview of profile database security.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are notes visible to visitors on my public website?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. The Notes content hub is private to your profile workspace. Notes are never deployed or rendered on public web storefronts.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can team members in my organization see my personal notes?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Notes live inside the active profile database. Anyone with authorized access to that profile workspace can read and collaborate on stored notes.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I organize notes by project or tag?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can assign category collections and searchable tags to group related meeting notes, supplier checklists, and internal guides.</p>
    </div>
  </div>
</div>
```

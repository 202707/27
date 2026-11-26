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

```html
<p class="lead">Capture private internal thoughts, code snippets, meeting minutes, and operational checklists securely inside your local workspace.</p>
```

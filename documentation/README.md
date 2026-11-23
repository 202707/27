# BusinessKit Documentation: Agent Quick Start

This folder holds BusinessKit's end-user docs as Markdown. You write one page at a time. Read this file, then load `documentation/SKILL.md` (`businesskit-docs-writer`) for the full rules.

## Fast start

1. Open `documentation/STRUCTURE.md` and pick a page with status `ready` that has no file in `content/` yet.
2. Read the two finished articles in `documentation/examples/` to see the target voice and format.
3. Read the code for that feature. Start from the source hints under the app's heading in `STRUCTURE.md`, then open the Rust command, route and component. Confirm every label and behavior.
4. Write `documentation/content/{app}/{slug}.md` using the template below.
5. Run the fact pass, the humanize pass and the checklist in `SKILL.md`.
6. Reply with the file path, anything you couldn't confirm, and what you'd write next.

## Folder layout

```
documentation/
├── README.md                 this file
├── SKILL.md                  full writing rules and checklist
├── STRUCTURE.md              every page: Title, Slug, Collection, Status
├── NEEDS-CONFIRMATION.md     open questions, and a log of gaps you hit
├── examples/                 reference articles; never published, never linked
│   ├── what-is-businesskit.md
│   └── how-data-is-stored.md
├── assets/                   images used by pages (only if they exist)
└── content/
    └── {app}/
        └── {slug}.md         one page per file
```

URL pattern: `/docs/{app}/{slug}`. Example: `content/crm/add-contact.md` is served at `/docs/crm/add-contact`. Don't create index or sidebar files; navigation is built from frontmatter.

`STRUCTURE.md` has one table per app. Use Title and Slug exactly. Slugs never change after publishing. Status `needs-confirmation` marks a † page: don't write it.

## Article template

```yaml
---
title: "Page title exactly as in STRUCTURE.md"
subtitle: "Short line under the title"          # 3 to 8 words, no period
seo_title: "Search phrase people would type"      # 50 to 60 characters
slug: slug-from-structure                         # same as the filename, no .md
description: "One or two plain sentences on what the reader gets."   # 150 to 160 characters
app: crm
collection: Contacts                              # exactly as in STRUCTURE.md
type: how-to                                      # concept | how-to | reference | troubleshooting
order: 3                                          # the # column in STRUCTURE.md
created: 2026-10-23
updated: 2026-10-23
status: draft                                     # draft | review | published (humans publish)
verified_from:
  - src-tauri/src/commands/crm.rs                 # files you opened to confirm the facts
related:
  - crm/create-deal                               # 2 to 5 pages from STRUCTURE.md
faq:                                              # optional, 2 to 5 items
  - q: "A real question a user would ask?"
    a: "A 1 to 3 sentence answer that is true on its own and matches the page body."
---

Lead paragraph: define the thing in one sentence, then add one or two more.

## First Section
```

Two YAML rules that break pages when missed: wrap every string value in double quotes, and indent each `a:` two spaces under its `- q:`.

The body has no H1 (the site renders `title` and `subtitle`) and no JSON-LD (the site builds it from frontmatter). Put the FAQ in the frontmatter only.

## Collections and Category IDs

Collections serve two essential architectural purposes in BusinessKit:

### 1. Sidebar Hierarchy & Hub Filtering
When creating or syncing `collections` rows in the database:
- **Docs Collections (`cat_32`)**: Every collection row created for technical documentation MUST have `category_id = "cat_32"`.
- **Guides Collections (`cat_36`)**: Every collection row created for guides MUST have `category_id = "cat_36"`.

> [!IMPORTANT]
> Always populate `category_id` when creating a `collections` row. If `category_id` is omitted or null, the collection becomes orphaned from the sidebar navigation and hub views.

### 2. Cross-Hub Interconnection on the UI
While `category_id` on the `collections` row governs where the collection appears in sidebars (e.g., Docs sidebar vs Guides hub), **the same `collection_id` can be used across any CMS hub**.

For example, a single collection `col_billing` can group:
- Technical Reference docs (`category_id = "cat_32"`, `content_type = "docs"`)
- How-To walkthroughs (`category_id = "cat_36"`, `content_type = "guides"`)
- Announcements & insights (`category_id = "cat_35"`, `content_type = "blog"`)
- Video tutorials (`category_id = "cat_21"`, `content_type = "videos"`)

On the frontend UI, when a user views any article in that collection, the interface queries:
```sql
SELECT id, title, slug, category_id, content_type, excerpt 
FROM content 
WHERE collection_id = :current_collection_id AND id != :current_content_id;
```
This renders a rich cross-format **"Related in this collection"** drawer/widget, linking companion guides, videos, and articles together across hubs without needing duplicated category trees.

## Multi-Profile Parallel Agent Operations

BusinessKit users often operate multiple business profiles in parallel (e.g., separate entities, retail vs. wholesale, or separate SaaS apps).

### Architecture & Isolation
- Each profile connects to its own independent Turso (libSQL) database.
- Database writes, journals, contacts, and CMS content are strictly isolated; data never cross-contaminates between profiles.

### Agent Workflow Modes
1. **Sequential Execution (Single MCP Server)**:
   - Call `profile_list` to discover all local organization profiles and see `active_profile`.
   - Call `profile_switch(profile_id = "<target_id>")` before performing operations on another organization.
   - Once switched, the MCP process locks `profile_locked = true` in memory for all subsequent tool calls in that session. You do not need to switch before every single tool call.
2. **True Parallel Multi-Window Execution (Dedicated MCP Servers)**:
   - When running multiple desktop windows or when an agent must execute tool calls across different profiles in the exact same turn:
   - Define dedicated MCP server instances in your `.mcp.json` or agent config, each passing `--profile <profile_id>`:
     ```json
     {
       "mcpServers": {
         "businesskit-main": {
           "command": "/Applications/BusinessKit.app/Contents/MacOS/businesskit",
           "args": ["--mcp", "--profile", "<profile_id_1>"]
         },
         "businesskit-sub": {
           "command": "/Applications/BusinessKit.app/Contents/MacOS/businesskit",
           "args": ["--mcp", "--profile", "<profile_id_2>"]
         }
       }
     }
     ```
   - Each server runs as an independent OS process connected directly to its target database. The agent can dispatch tools across multiple profiles simultaneously without state switching or race conditions.

## Style in one minute

Write like a person who uses the product, explaining it to a colleague. The model is how Shopify's developer docs read (the theme "Create" guide and the headless "Overview"). Read both once, then write your own sentences.

- Open with one plain sentence saying what the thing is or what the reader will do.
- Say "you", use contractions, keep steps as imperatives.
- Be specific: names, UI labels, fields, statuses. Cut sentences that can't be.
- State limits flatly ("The terminal is desktop only.").
- No absolutes (never, always, every, ensures, guarantees) unless a file says so.
- Short headings (1 to 4 words, Title Case): Requirements, Add a Contact, Next.
- No em dashes, emojis or hype words (powerful, seamless, unlock, leverage, robust).
- Vary sentence and section length. Don't give every page the same template.
- Concept pages 200 to 400 words, how-tos 300 to 600.
- End with a short Next section when a natural next page exists.
- Never copy a sentence from Shopify, the examples or the skill.

## Apps and folders

| Folder (`app`) | Covers |
| --- | --- |
| `get-started` | What BusinessKit is, platforms, install, sign in, first profile |
| `apps` | The Apps page: browse, search, install, plans |
| `dashboard` | Dashboard analytics |
| `shop` | Billing, POS, customers, vendors, discounts, loyalty |
| `products-inventory` | Products, variants, batches, stock, goods receipts |
| `restaurant-cafe` | Tables, KOT, kitchen queue, recipes |
| `hotel-stays` | Rooms, rates, reservations, folios |
| `tax` | Tax regimes, GST, e-invoice, e-way bills, TDS and TCS |
| `accounts` | Ledger, journal, bank, expenses, gateways, reports |
| `link-in-bio`, `website` | Link pages and your site |
| `crm` | Contacts, leads, deals |
| `social`, `content`, `blog`, `newsletter`, `notes`, `docs`, `directory` | Publishing and writing |
| `chat-agent` | Live chat and voice calls |
| `agents` | Hosted chat, CLI agents, terminal, tools, slash commands, MCP |
| `forms`, `jobs`, `community` | One folder each |
| `store` | Digital products, courses, calls, tickets |
| `settings-account` | Profiles, organizations, plan and license, data and security |
| `help` | Troubleshooting, FAQ, glossary, support, Roadmap |

Apps are not collections. A collection is a group of pages inside an app, and it lives in the `collection` field.

## Source of truth

Read these before writing. Never write from memory.

| You need | Open |
| --- | --- |
| Which pages to write, titles, slugs | `documentation/STRUCTURE.md` |
| What a feature does and which command powers it | `docs/CODEBASE.md` |
| Tables and domains behind a feature | `docs/DOMAINS.md` |
| App names, plan gating, installable or not | `src/routes/apps/index.tsx` |
| UI labels | the component source in `src/components/` and `src/routes/` |
| How the system fits together | `docs/ARCHITECTURE.md` |
| Anything you can't confirm | log it in `documentation/NEEDS-CONFIRMATION.md` |

## Hard rules

- Document only what the code shows. If you can't find it, leave it out and log it.
- Titles and slugs come from `STRUCTURE.md`. Don't invent pages. Don't write `needs-confirmation` pages.
- Current features only. Upcoming work goes on the Roadmap page in `help`.
- One topic per page; link instead of repeating.
- State who acts, which surface (desktop or mobile), the scope (which profile) and where the data lives.
- Say "profile", not "project". The terminal is desktop only.
- Agent tools and slash commands belong on `agents` pages only.
- No internals (Tauri, Qwik, IPC, table names), except on data and security pages at user level.
- No secrets. Use placeholders such as `YOUR_API_KEY`.
- Never edit `businesskit-web/`. Never change a published slug.
- Run the fact pass and the humanize pass in `SKILL.md` before saving.

## Content / CMS & Rich HTML Elements

BusinessKit's Content and CMS engine supports native TipTap HTML blocks for documentation and publishing across all hubs. See [cms-content-guide.md](file:///Users/2.o/businesskit/documentation/cms-content-guide.md) for the complete reference catalog.

Key blocks supported:
- **Steps**: `<div data-type="steps" class="tech-steps">...</div>`
- **Callouts**: `<div data-type="info-card" class="tech-callout tech-callout--info" role="note">...</div>`
- **Accordions**: `<div data-type="accordion-group" class="tech-accordion">...</div>`
- **Code with Filename**: `<pre data-filename="install.sh"><code class="language-bash">...</code></pre>`
- **Keyboard Keys**: `<kbd class="tech-kbd">⌘</kbd> + <kbd class="tech-kbd">Shift</kbd> + <kbd class="tech-kbd">N</kbd>`
- **Task Lists**: `<ul data-type="taskList"><li data-type="taskItem" data-checked="true">...</li></ul>`
- **Video Embeds**: YouTube and native HTML5 `<video>` tags

## For the human maintainer

These need a decision or a build step before the docs go live:

- Move `docs-outline-all-apps.md` to `documentation/outline.md` if you want to keep it. `STRUCTURE.md` is generated from it and is what agents use; if the outline changes, regenerate `STRUCTURE.md` (the generator script is a throwaway, so ask for it again).
- `STRUCTURE.md` has 263 pages: 194 `ready` and 69 `needs-confirmation`. Answer the questions in `NEEDS-CONFIRMATION.md` to unlock the rest. The Roadmap page needs a list of upcoming work from you.
- Check the two examples against the running app before agents imitate them. They were written from the README and ARCHITECTURE files only.
- The docs site must render `faq` from the frontmatter as a visible FAQ section, and generate `TechArticle`, `BreadcrumbList` and `FAQPage` JSON-LD from it. It should render `subtitle` under the title and add the brand suffix to `seo_title`.
- Decide whether to publish `llms.txt` and a raw `.md` for each page so AI assistants can read them directly.
- Review every `draft` page before changing it to `published`.

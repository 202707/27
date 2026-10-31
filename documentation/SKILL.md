# BusinessKit Docs Writer

Writes docs for BusinessKit, an app that runs a small business: billing and stock, accounts and GST, CRM, content, and AI agents, on desktop and mobile. Every page must be true to the code, read like a person wrote it, and be easy for search engines and AI assistants to quote.

One page per task, saved as a `.md` file in `documentation/content/`. Read `documentation/README.md` first for the quick start. This file holds the full rules.

## Rules that override everything else

1. **Truth first.** Document only what the code and project files show. If a feature, label, number or flow isn't there, don't write it. Mark the page `needs-confirmation` in `NEEDS-CONFIRMATION.md` and write nothing about it.
2. **No absolutes.** Don't write never, always, every, all, ensures, guarantees, strictly or "secure" as a promise, unless a file states it that strongly. Prefer "can", "by default" and "such as".
3. **Current features only.** Upcoming work goes on the single Roadmap page (`help` folder). Apps marked "Coming soon" on the Apps page appear only there.
4. **One topic, one page.** Each fact has one canonical page. Other pages link to it instead of repeating it.
5. **Never invent.** No made-up UI labels, menu paths, prices, limits, command output, quotes, customer stories or screenshots.
6. **Never copy.** Don't reuse a sentence, subtitle or example from Shopify's docs, from `documentation/examples/`, or from this file. Learn the voice; write new sentences.
7. **No secrets.** No keys, tokens, real customer data, internal URLs or environment values. Use placeholders such as `YOUR_API_KEY`.
8. **Titles and slugs come from `STRUCTURE.md`.** If a page isn't listed, ask before writing it.

## Read first

| What | Where |
| --- | --- |
| Every page: title, slug, collection, status, source hints | `documentation/STRUCTURE.md` |
| Two finished articles to match in voice and format | `documentation/examples/` |
| Pages that can't be written yet, and the log of gaps | `documentation/NEEDS-CONFIRMATION.md` |
| Features, commands, routes, components | `docs/CODEBASE.md`, `docs/DOMAINS.md`, `docs/ARCHITECTURE.md` |
| App names, plan gating, installable or not | `src/routes/apps/index.tsx` |
| Ground truth for any fact | `src-tauri/src/` and `src/` |

If files disagree, the newest code wins. Flag the conflict in `NEEDS-CONFIRMATION.md`; don't pick a side silently. Known conflicts: whether Linux is supported, whether credentials use the OS Keychain, and whether any data is kept locally (the README says no local database; the license module has an offline mode).

For voice, read the Shopify pages once before your first article: <https://shopify.dev/docs/storefronts/themes/getting-started/create> and <https://shopify.dev/docs/storefronts/headless/overview>. Copy the structure and tone, never the text.

## Where files go

`documentation/content/{app}/{slug}.md`. The URL is `/docs/{app}/{slug}`. The file name equals the slug.

`{app}` is the folder in `STRUCTURE.md`: `get-started`, `apps`, `dashboard`, `shop`, `products-inventory`, `restaurant-cafe`, `hotel-stays`, `tax`, `accounts`, `link-in-bio`, `website`, `crm`, `social`, `content`, `blog`, `newsletter`, `notes`, `docs`, `directory`, `chat-agent`, `agents`, `forms`, `jobs`, `community`, `store`, `settings-account`, `help`.

A collection is a group of pages inside an app (for example, Contacts inside CRM). It's a frontmatter field, not a folder. Don't create index or sidebar files; navigation is built from frontmatter.

## Frontmatter (required on every page)

```yaml
---
title: "Add a Contact"
subtitle: "Capture a lead in the CRM"
seo_title: "How to Add a Contact in BusinessKit CRM"
slug: add-contact
description: "Add a contact to the BusinessKit CRM so you can track a lead and attach deals to it later. Takes a name and one way to reach them."
app: crm
collection: Contacts
type: how-to
order: 3
created: 2026-10-23
updated: 2026-10-23
status: draft
verified_from:
  - src-tauri/src/commands/crm.rs
related:
  - crm/create-deal
faq:
  - q: "Can I delete a contact after adding it?"
    a: "Yes. You can edit or delete a contact from its row in the CRM."
---
```

(The example values are placeholders for format only. Verify every fact for a real page.)

**YAML rules.** Wrap `title`, `subtitle`, `seo_title`, `description` and every `q` and `a` in double quotes, and don't put double quotes inside them. Unquoted values with a colon break the file. Indent `a:` two spaces under its `- q:`, aligned with `q`, or the FAQ won't parse.

| Field | Rule |
| --- | --- |
| `title` | The Title column in `STRUCTURE.md`, exactly. The site renders it as the H1. |
| `subtitle` | The short line under the title, 3 to 8 words, no period. Describes this page. |
| `seo_title` | 50 to 60 characters. Search phrase first. Not just the page name; a phrase people would type. The site adds the brand suffix. |
| `slug` | The Slug column in `STRUCTURE.md`. Never change it after publishing; add a redirect instead. |
| `description` | 150 to 160 characters. Says what the reader gets, uses the main phrase once, plain words. No hype. |
| `app` | The folder name. |
| `collection` | The Collection column in `STRUCTURE.md`, exactly. |
| `type` | `concept`, `how-to`, `reference` or `troubleshooting`. Tutorials and recipes are `how-to`. |
| `order` | The `#` column in `STRUCTURE.md`. |
| `created`, `updated` | `YYYY-MM-DD`. Change `updated` only when the content changes in a way a reader would notice. |
| `status` | `draft`, `review` or `published`. Agents write `draft` only. A human changes it. |
| `verified_from` | Source files you actually opened to confirm the facts. Not rendered. |
| `related` | 2 to 5 pages that exist in `STRUCTURE.md`, as `{app}/{slug}`. |
| `faq` | Optional. See FAQ rules. |

The body has no H1 and no JSON-LD. The site renders `title` and `subtitle`, and builds `TechArticle`, `BreadcrumbList` and `FAQPage` data from the frontmatter.

## Voice

Write like a person who uses the product, explaining it to a colleague: plain, direct, a little dry, never selling. That's the register of Shopify's developer docs.

- **Open with a plain definition or the outcome.** The first sentence says what the thing is or what the reader will do. No scene-setting, no "Welcome to".
- **Talk to "you".** Use contractions. Steps are imperatives. Present tense, active voice.
- **Name the real situation.** When a page needs a reason, describe the concrete problem the feature fixes, in the reader's terms. Use only situations the code supports.
- **Say what it doesn't do.** State limits and gaps flatly ("The terminal is desktop only."). Readers trust pages that say so.
- **Specifics over adjectives.** Names, numbers, UI labels, fields, statuses. If a sentence can't be specific, cut it.
- **Vary the rhythm.** Mix short sentences with longer ones. A one-line paragraph is fine. One parenthetical aside per page is plenty.
- **One light human line is allowed**, usually near the end. Don't force it.
- **Punctuation:** commas, colons, semicolons, parentheses. No em dashes, no emojis, straight quotes.
- **Emphasis:** bold only for UI labels and, sometimes, the lead term in a list. Don't put a bold lead on every bullet.
- **Headings:** short and concrete, 1 to 4 words, Title Case (Requirements, Add a Contact, Next). Never "Overview", "Details" or "Key Benefits". Headings on tasks and questions are welcome ("Who Can Open a Profile").
- **UI names** in **bold**; commands, paths and field values in `code`.
- **Callouts** are rare, two per page at most: `> **Tip:**`, `> **Note:**`, `> **Caution:**`. Caution is for lost data, money or irreversible actions.
- **Length:** concept pages 200 to 400 words, how-tos 300 to 600, reference as long as the data needs. Cut anything the reader can't act on.
- **Structure follows content.** The shapes below are starting points. Don't give every page the same sections or the same length.
- **Use the product's own words.** See Terminology. American spelling ("license", "color").
- **Examples** can use Indian context (₹, GST, UPI) when the feature is about it. Don't force it.

### AI tells to remove

Words: delve, tapestry, testament, landscape (abstract), pivotal, crucial, vibrant, robust, seamless, powerful, effortless, cutting-edge, game-changer, leverage, unlock, empower, streamline, elevate, supercharge, foster, showcase, underscore, holistic, "deep dive", "dive into", "in today's", "it's important to note", "look no further", "whether you're X or Y", "at its core", "let's".

Patterns:

- "Not just X, but Y."
- Tacked-on -ing phrases that add fake depth ("ensuring...", "highlighting...").
- "Serves as", "boasts", "offers" where "is" or "has" works.
- Lists of three used as padding. List what's there, even if it's two or four things.
- Synonym cycling. Pick one name for a thing and keep it.
- Vague sources and claims ("many users", "saves time") with nothing behind them.
- Rhetorical questions as headings that you then answer.
- Praising the product. Describe it.
- Upbeat closing lines, "In conclusion", stacked hedges, every section the same length.

### Example (voice only, fictional product)

Reads like AI:

> Kettle is a powerful, cutting-edge timer that seamlessly empowers you to unlock the full potential of your time in today's fast-paced world.

Reads like a person:

> Kettle is a command-line timer. You start it with one command, it counts down in your terminal, and it rings the bell when it's done. It doesn't track tasks, and it doesn't sync anywhere.

Never reuse these sentences. For real pages, see `documentation/examples/`.

## Page shapes (starting points)

**Concept** (`concept`, the "What Is..." and "How X Works" pages): a one-sentence definition, then why it exists in one or two concrete sentences, then what it does and doesn't do. Add "When to Use" (including when not to) or a table if there are three or more options. Then Next.

**How-to** (`how-to`, covers tasks, tutorials and recipes): one line on what you'll end up with. Requirements only if real (plan, installed app, permission, platform). Numbered steps, one action each, each saying what you should see. For recipes that cross several apps, use `## Step 1: Verb the thing`, and name the screen each step happens on. Check It Worked only when the result isn't obvious. Then Next.

**Reference** (`reference`): a one-line lead, then tables (name, what it does, allowed values, default). No narrative.

**Troubleshooting** (`troubleshooting`): the symptom, in the words a user would type, is the title. Then Cause, then Fix (numbered), then where to go if it's still broken (Contact Support).

## What agents must state

Where it matters for the page, say plainly:

- **Who acts:** you, an agent, or a team member with a role.
- **Which surface:** desktop, mobile, or both. The built-in terminal is desktop only.
- **Scope:** which profile and organization the action touches.
- **Where data lives:** the profile's own database or BusinessKit's shared account database.
- **What is gated:** paid plans, roles and permissions, profile access checks.
- **What runs without you** and what it can cost (agent usage, API keys you supply).

## SEO and AEO

- **Main phrase:** one phrase a person would search. Use it naturally in `seo_title`, `description`, the first 100 words and the slug. No keyword-density targets; stuffing is a defect.
- **Answer first.** The first sentence defines or answers, and the first paragraph stays under about 60 words, so an assistant can quote it on its own.
- **Question and task headings.** "Add a Contact", "Who Can Open a Profile".
- **Lists and tables** for steps, options and comparisons.
- **Self-contained pages.** Define a term on first use, then link to its page.
- **Internal links:** 3 to 5 per page, only to pages in `STRUCTURE.md`, using the listed slug as `/docs/{app}/{slug}` and descriptive anchor text ("Set Up Tax Rates", not "click here"). Never link to a `needs-confirmation` page.
- **External links:** primary sources only, and few.
- **Freshness:** keep `updated` honest. Don't bump it for cosmetic edits.
- **Trust:** precise, checkable details, consistent names, platform stated.
- **Images:** only reference files that exist in `documentation/assets/`, with useful alt text. If a screenshot would help and you don't have one, say so in your reply and leave it out.

### FAQ rules

- Add `faq` where readers are likely to be confused. Skip it when the page already answers the questions.
- 2 to 5 questions, written the way a user would ask them. No promotional questions. Don't repeat a question on another page.
- Each answer is 1 to 3 sentences, starts with the answer, and matches the body. Never put a claim in the FAQ that the body doesn't support.
- **Each answer must be true when read alone**, without the page around it. Watch qualifiers like offline, private, free, secure and automatic.
- Don't repeat the FAQ in the body. The site renders it as a visible section and as `FAQPage` data.

## Accuracy rules

- Every statement traces to a file in `verified_from`. If you can't trace it, remove it. Use "such as" for lists the files don't show as complete.
- **No † pages.** Features that have tables but no commands or screens, flows the files don't show, and unclear settings stay unwritten until a human confirms them. Their status in `STRUCTURE.md` is `needs-confirmation`.
- Plan gating comes from `src/routes/apps/index.tsx`. Forms, Jobs, Chat Agent and similar installable apps show an upgrade card on non-Pro plans. Store and Link in Bio are free.
- Say "profile" for what the code calls a project, unless you confirm the UI label differs.
- Keep platform differences accurate. The built-in terminal is desktop only.
- Don't document internals a user doesn't need: Tauri, Qwik, Turso HTTP details, IPC names, event names, table names. The exceptions are the data and security pages, and then only at user level.
- Don't describe how `ENCRYPTION_SECRET` or other secrets are handled.
- Agent tools and slash commands are documented only on Agents pages. Other apps link there.
- Don't promise results, compliance outcomes or legal effect (such as a filing being accepted by a government portal) unless the code does it.

## Terminology

Use these the same way on every page.

| Term | Meaning |
| --- | --- |
| Profile | A business inside an organization, with its own data. |
| Organization | The account that owns one or more profiles. |
| Your database | The dedicated database a profile's data lives in. Say "Central DB" only on the data and security pages. |
| App | A card on the Apps page that you can open or install. |
| Agent | The AI assistant in chat or the terminal. |
| Slideout | The side panel for details and editing. Use only if the UI does. |
| Premium | The label on cards that need a paid plan. |

**Names to keep identical everywhere:** BusinessKit, profile, organization, Apps page, your database, agent, slash command, Premium.

## Workflow

1. Pick a page from `STRUCTURE.md` that has status `ready` and no file in `content/` yet. Confirm title, slug, collection and order.
2. Read the source hints for its app, then open the Rust command, route and component the page depends on. Copy button labels, field names and statuses exactly as the UI shows them. If you can't find it, log it in `NEEDS-CONFIRMATION.md` and pick another page.
3. Read the two examples if you haven't yet.
4. Draft from the matching shape, in the voice above.
5. **Fact pass.** For every sentence that names a feature, label, number or behavior, find the file that says it. Cut or log what you can't back. Remove absolute words.
6. **Humanize pass.** Reread as a skeptical editor and ask: what makes this obviously AI-written? Fix every tell on the list, then read it aloud once. If the `humanizer` skill is available, use it.
7. Add frontmatter and save to `documentation/content/{app}/{slug}.md` with `status: draft`.
8. **Check the file.** Frontmatter parses as YAML; `subtitle` is 3 to 8 words; `seo_title` is 50 to 60 characters; `description` is 150 to 160; FAQ `a:` lines are indented under `q:`; every link points at a slug in `STRUCTURE.md`.
9. Reply in three lines or fewer: the file path, what you couldn't confirm, and what you'd write next. Don't paste the page back.

## Checklist (all must pass)

- [ ] Every claim traces to a file in `verified_from`; unclear lists use "such as"
- [ ] `title`, `slug`, `collection` and `order` match `STRUCTURE.md`; path is `content/{app}/{slug}.md`
- [ ] Not a `needs-confirmation` page
- [ ] Frontmatter is valid YAML with quoted strings; FAQ `a:` is indented under `q:`
- [ ] `subtitle` 3 to 8 words; `seo_title` 50 to 60 characters; `description` 150 to 160 characters
- [ ] No H1 in the body; headings are short and concrete
- [ ] First sentence defines or answers; first paragraph under about 60 words
- [ ] Steps are numbered, one action each, with what you should see
- [ ] Who acts, surface, scope and data location are stated where relevant
- [ ] 3 to 5 internal links, all to `ready` pages in `STRUCTURE.md`
- [ ] FAQ absent, or 2 to 5 real questions with answers that are true alone
- [ ] No absolute words, em dashes, emojis, banned words or AI patterns
- [ ] No sentence, subtitle or heading copied from Shopify, the examples or this file
- [ ] Reads naturally aloud; sentence and section length vary
- [ ] At most two callouts
- [ ] No secrets, no invented labels, no internals, no coming-soon features
- [ ] Anything unconfirmable is in `NEEDS-CONFIRMATION.md`, not in the page

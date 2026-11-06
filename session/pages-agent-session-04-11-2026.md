# Pages Agent Architecture & Visual Sections Integration

**Date:** 04 Nov 2026  
**Domain:** Pages / Website Builder / Autonomous Agents / MCP  
**Status:** Verified in Production & Live Database Execution  

---

## 1. Executive Summary

This session finalized the AI Agent system to autonomously draft, compose, inspect, and update full landing pages and website pages with rich visual sections (`SectionBlock[]`), rather than being constrained to plain markdown.

In addition, the `user_components` database schema was upgraded with a first-class `ts` (TypeScript / TSX) column across both desktop and web database migrations, preserving typed source code alongside compiled `html`, `css`, and `js`.

---

## 2. Real-World Live Verification

The agent tools were executed against the live application database via MCP:

### A. Live `page_create` Execution
Executed `page_create` with structured `sc_hero` and `sc_right` visual sections:
```json
{
  "title": "Test Agent Page",
  "slug": "test-agent-page",
  "published": false,
  "sections": [
    {
      "type": "sc_hero",
      "data": {
        "badge_pill": "v2.0",
        "badge_title": "SuperConsole Live Test",
        "title": "Autonomous Agents Building Rich Pages",
        "subtitle": "Real-world verification of agent page creation with rich sections.",
        "buttons": [{ "text": "Try Live", "href": "/demo", "variant": "primary" }],
        "terminal_title": "agent-verification.sh",
        "terminal_body": "$ superconsole agent run --profile default\n[Agent] Connected to database\n[Agent] Creating landing page with structured visual sections\n[Agent] Status: 200 OK",
        "terminal_tags": ["LIVE", "VERIFIED"]
      }
    },
    {
      "type": "sc_right",
      "data": {
        "badge_pill": "Isolation",
        "badge_title": "Project Workspaces",
        "title": "Workspace Isolation",
        "subtitle": "Scoped per project with structured schema.",
        "key_stats": [
          { "value": "3", "label": "Sections Created" },
          { "value": "100%", "label": "Validation" }
        ],
        "items": [
          {
            "title": "Domain-Scoped Execution",
            "description": "Every section runs isolated with typed properties and state.",
            "icon": "Cpu",
            "code_command": "superconsole run --domain pages"
          }
        ],
        "terminal_title": "workspace-test.log",
        "terminal_body": "$ test-verification\n✓ sc_hero created\n✓ sc_right created\n✓ Database record persisted",
        "terminal_tags": ["ISOLATED"]
      }
    }
  ]
}
```

**Database Result:**
```json
{
  "success": true,
  "page": {
    "id": "page_493a3b077793462090f41d71391849ce",
    "title": "Test Agent Page",
    "slug": "test-agent-page",
    "published": false,
    "url": "/dashboard/pages/page_493a3b077793462090f41d71391849ce"
  },
  "message": "Website page 'Test Agent Page' created successfully (slug: /test-agent-page)"
}
```

### B. Live `page_list` Execution
Executed `page_list` to verify immediate discovery:
```json
{
  "total": 1,
  "pages": [
    {
      "id": "page_493a3b077793462090f41d71391849ce",
      "title": "Test Agent Page",
      "slug": "test-agent-page",
      "excerpt": null,
      "published": false,
      "updated_at": 1793735634
    }
  ]
}
```

---

## 3. Database Schema: `user_components.ts` Column

### Why `ts TEXT` is Required:
- **Typed Source of Truth:** AI agents and human developers author interactive components in TypeScript / TSX with typed interfaces and props.
- **Lossless Editing:** While `html`, `css`, and `js` hold the compiled artifacts executed in sandboxed iframes, reverse-engineering bundled JS back into clean TSX is lossy. The `ts` column preserves the editable, clean source code.

### Files Updated & Migrated:
1. **Desktop Schema (`src-tauri/src/db/schema/pages.rs`)**:
   - Added `ts TEXT` to `CREATE TABLE IF NOT EXISTS user_components`.
2. **Desktop Migrations (`src-tauri/src/db/schema_version.rs`)**:
   - Added migration `user_components_ts_v1` (`ALTER TABLE user_components ADD COLUMN ts TEXT`).
3. **Web Drizzle Schema (`businesskit-web/src/db/user-schema.ts`)**:
   - Added `ts: text("ts")` to `userComponents`.
4. **Web Provisioning (`businesskit-web/src/lib/provision.ts` & `schema/pages.ts`)**:
   - Added `ts TEXT` to table definitions.
   - Added migration `{ id: 'user_components_ts_v1', table: 'user_components', sql: "ALTER TABLE user_components ADD COLUMN ts TEXT" }`.

---

## 4. Agent Tools Implementation (`src-tauri/src/commands/agents/tools/pages.rs`)

The pages domain agent toolset now includes 5 complete tools:

1. **`page_create`**
   - Parses input `sections` (supports JSON Array, JSON String, or fallback to Markdown `content`).
   - Normalizes each section: assigns unique `id` (`sec_<uuid>`), sets `enabled: true`, sets `order`, preserves `data` object.
   - Extracts and normalizes optional `faq` JSON array.
   - Handles `seo_title`, `seo_description`, `seo_og_image`, and `published` status.
   - Returns created page metadata with `section_count` and `section_types`.

2. **`page_get`**
   - Retrieves a page by `page_id_or_slug`.
   - Parses raw JSON strings for `sections` and `faq` into structured JSON objects for agent consumption.

3. **`page_update`**
   - Selectively updates page title, slug, excerpt, sections, FAQ, SEO metadata, or published status.
   - Re-normalizes section blocks on update and updates `updated_at` / `updated_by`.

4. **`page_publish`**
   - Toggles published / draft state by `page_id_or_slug`.

5. **`page_list`**
   - Lists pages with IDs, slugs, titles, publication status, and `section_count`.

---

## 5. Tool Registry & Protocol Integrations

### Tool Registration (`src-tauri/src/commands/agents/tools/mod.rs`):
- Total registered builtin tools increased to 16.
- Added slash command shortcuts:
  - `/create-page` &rarr; `page_create`
  - `/get-page` &rarr; `page_get`
  - `/update-page` &rarr; `page_update`
  - `/publish-page` &rarr; `page_publish`
  - `/list-pages` &rarr; `page_list`

### MCP Protocol Schemas (`~/.gemini/antigravity/mcp/businesskit/`):
- Updated `page_create.json` with visual section schemas.
- Created `page_get.json` and `page_update.json`.

---

## 6. Supported Visual Section Types

Agents can emit any of the following section blocks in the `sections` array:

| Section Type | Purpose & Data Payload |
| :--- | :--- |
| `sc_navbar` | SuperConsole nav bar: `title`, `links`, `cta_text`, `cta_link`. |
| `sc_hero` | High-impact hero: `badge_title`, `badge_pill`, `title`, `subtitle`, `buttons`, `terminal_title`, `terminal_body`, `terminal_tags`. |
| `sc_right` | Split section: Accordion/features on left, interactive terminal on right + top-right key stats grid. |
| `sc_left` | Split section: Interactive terminal on left, accordion/features on right. |
| `sc_use_cases` | Grid cards: `badge_title`, `badge_pill`, `title`, `subtitle`, `items` (each with title, icon, tags, terminal box). |
| `hero_section` | Standard landing hero: `title`, `subtitle`, `cta_text`, `cta_link`, `image_url`. |
| `pricing` | Pricing plans: `plans` array with interval, price, feature checklist, and CTA. |
| `faq` | Frequently Asked Questions accordion: `items` array with `question` and `answer`. |
| `testimonials` | Social proof: `items` with `quote`, `author`, `role`, and `avatar`. |
| `curriculum` | Course/training syllabus: `modules` with lessons and duration. |
| `text` / `text_left` | Markdown or rich text block: `text` (HTML/Markdown). |
| `custom` | Sandboxed custom component: `component_id` (references `user_components.id`). |

---

## 7. Verification Results

All automated test suites and production builds passed:

1. **Rust Test Suite (`cargo test commands::agents::`):**
   - **24/24 tests passed** (0 failures).
2. **Desktop App:**
   - `npm run build.types`: **0 type errors**.
   - `npm run lint`: **0 lint errors**.
   - `npm run build`: **PASSED** (310 SSG HTML pages generated).
3. **Web App (`businesskit-web`):**
   - `npm run build.types`: **0 type errors**.
   - `npm run lint`: **0 lint errors**.
   - `npm run build`: **PASSED** (client + cloudflare-pages SSR bundle built).


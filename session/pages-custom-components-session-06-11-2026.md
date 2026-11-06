# Pages Custom Components, Native Section Blueprints & UI Rendering Session

**Date:** 06 Nov 2026  
**Domain:** Pages / Visual Page Builder / Custom Components (`user_components`) / Dynamic MCP / Chat Markdown UI  
**Status:** 100% Tested & Verified across Rust backend, Qwik frontend, and live MCP stdio  

---

## 1. Executive Summary

This session solved critical UX, rendering, and AI architectural challenges across the BusinessKit Website Builder and autonomous copilot systems:

1. **Category is Primary (Not Arbitrary Types)**: Users and agents think in terms of functional categories (`Hero`, `Content`, `Conversion`, `Features`, `Showcase`, `Social Proof`, `Navigation`, `Footer`). A specific type (e.g. `sc_hero`) is an implementation detail. Section discovery is now completely category-driven.
2. **Mandatory Category-Aligned Learning**: Agents building a custom component are strictly mandated by system prompt and tool schema to inspect the **matching native category** first before writing code. An agent building an FAQ must learn from `Content` (`faq`, `about_section`, `text`), an agent building Pricing must learn from `Conversion` (`pricing`, `cta_section`), etc.
3. **Smart Category Alias Resolution**: Querying `category: "faq"` automatically maps to `Content` (returning `faq`, `about_section`, and `text`). Querying `category: "pricing"` automatically maps to `Conversion` (returning `pricing` and `cta_section`). Querying `category: "list"` returns the full category taxonomy.
4. **Native Reference Blueprints**: Enriched all native sections in `sections-catalog.json` with complete, production-grade `reference_html` and scoped `reference_css` blueprints, giving AI agents real code references before crafting bespoke components.
5. **On-Demand Precision Lookups (No 200+ Section Context Flooding)**: Upgraded `page_get_section_schema` to support multi-type arrays (`section_types: ["sc_hero", "hero_section"]`), comma-separated strings, and category lookups. Default catalog browsing returns lightweight summaries without dumping heavy HTML/CSS.
6. **Chat Numbering Bug Fix (`MarkdownRenderer.tsx`)**: Diagnosed and resolved the issue where chat numbered lists showed `5.`, `6.`, `10.` (missing `1.`, `2.`, `3.`, `4.`). The parser was discarding the original item number and using `{idx + 1}.` from the overall message elements array index. Now preserves `{el.num}.`.
7. **Section-by-Section Workflow**: Enforced a strict pipeline in agent prompts: inspect native reference blueprints in the matching category on demand, build modular blocks in `user_components` with `component_create`, and assemble them into `pages` with `page_create` or `page_update`.
8. **Smart Category Inference for Visual Builder**: Custom components created via `component_create` now normalize or auto-detect categories (e.g. `Hero`, `Conversion`, `Features`), ensuring they immediately display in their respective category tabs inside `SectionPickerModal.tsx`.
9. **Multi-Profile Dynamic MCP Sync**: `--profile` CLI flag is now optional. The MCP server dynamically reconnects to the active organization when switched in the desktop app UI without requiring an IDE restart.

---

## 2. Issues Diagnosed and Resolved

### A. The "Disappearing 1, 2, 3, 4" Chat Numbering Bug
* **Symptom**: In chat responses containing ordered lists, the first items rendered as `5.` and `6.`, and a subsequent item rendered as `10.`.
* **Root Cause in `src/components/agents/MarkdownRenderer.tsx`**:
  * Line 86 stripped the list item number: `line.replace(/^\d+\.\s/, "")`.
  * Line 169 rendered: `<span ...>{idx + 1}.</span>`.
  * `idx` was the loop index of the element within the whole message's parsed `elements` array (which included preceding paragraphs, greetings, and spacers). Because there were 4 elements before the first list item, `idx` was 4, rendering `4 + 1 = 5.`!
* **Resolution**:
  * In the parser, captured the number: `const match = line.match(/^(\d+)\.\s/);` and stored `{ type: "oli", num: match[1], content }`.
  * In the renderer, displayed: `<span ...>{el.num || "1"}.</span>`.

### B. Context Flooding from Section Catalog Dumps
* **Problem**: When agents browsed sections or asked for section schemas, dumping all HTML and CSS for dozens or hundreds of sections flooded the LLM context window.
* **Resolution in `src-tauri/src/commands/agents/tools/pages.rs`**:
  * **Default / Browse Mode**: Returns lightweight metadata (`type`, `name`, `theme`, `category`, `description`, `ai_summary`, `when_to_use`) capped at `limit: 12`. It never dumps heavy `reference_html` or `reference_css`.
  * **On-Demand Precision Requests**:
    * `category: "hero"`: Returns only the 2 hero sections (`sc_hero` and `hero_section`) with their complete blueprints.
    * `section_types: ["sc_hero", "hero_section"]`: Returns only the 2 requested sections with complete blueprints.
    * `section_type: "sc_hero"`: Returns that single section object directly.

### C. Missing Custom Components in Modal Categories
* **Problem**: Custom components created by agents defaulted to `collection: "Custom"`, appearing only in a generic "Custom" tab at the bottom of `SectionPickerModal.tsx` rather than under "Hero", "Features", etc.
* **Resolution in `component_create`**:
  * Added smart category normalization (`"hero"` $\rightarrow$ `"Hero"`, `"conversion"` $\rightarrow$ `"Conversion"`, etc.).
  * Added automatic inference from component name or type when `collection` is omitted (e.g. `"Modern Dark Hero"` automatically assigns `collection: "Hero"`).

---

## 3. Real-World Live Verification

### A. Live MCP Stdio: Category Lookups & Category Aliases

#### 1. `category: "content"` (Returns 3 Content sections)
```bash
echo '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"page_get_section_schema","arguments":{"category":"content"}}}' | ./target/debug/businesskit --mcp
```
**Output:**
```json
{
  "category": "Content",
  "count": 3,
  "filter": "category: content",
  "guidance": "MANDATORY: Learn layout structure, typography scale, responsive breakpoints, and CSS variables from these matching category blueprints before building custom components.",
  "sections": [
    { "type": "faq", "name": "FAQ Accordion", "category": "Content", ... },
    { "type": "about_section", "name": "About Business", "category": "Content", ... },
    { "type": "text", "name": "Rich Text / Markdown Block", "category": "Content", ... }
  ]
}
```

#### 2. `category: "faq"` (Category Alias automatically resolves to `Content`)
```bash
echo '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"page_get_section_schema","arguments":{"category":"faq"}}}' | ./target/debug/businesskit --mcp
```
**Output:**
```json
{
  "category": "Content",
  "count": 3,
  "sections": ["faq", "about_section", "text"]
}
```

#### 3. `category: "conversion"` (Returns Pricing & CTA sections)
```bash
echo '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"page_get_section_schema","arguments":{"category":"conversion"}}}' | ./target/debug/businesskit --mcp
```
**Output:**
```json
{
  "category": "Conversion",
  "count": 2,
  "sections": [
    { "type": "pricing", "name": "Pricing Cards Table", "category": "Conversion", ... },
    { "type": "cta_section", "name": "Call to Action Banner", "category": "Conversion", ... }
  ]
}
```

#### 4. `category: "hero"` (Returns both Hero sections)

### B. Live MCP Stdio: `section_types: ["sc_hero", "hero_section"]`
```bash
echo '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"page_get_section_schema","arguments":{"section_types":["sc_hero", "hero_section"]}}}' | ./target/debug/businesskit --mcp
```
**Output:**
```json
{
  "count": 2,
  "requested_types": ["sc_hero", "hero_section"],
  "sections": [
    { "type": "sc_hero", ... },
    { "type": "hero_section", ... }
  ],
  "guidance": "Compare the reference blueprints to craft your bespoke custom component."
}
```

### C. Live MCP Stdio: Lightweight Catalog Browse (`limit: 3`)
```bash
echo '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"page_get_section_schema","arguments":{"limit":3}}}' | ./target/debug/businesskit --mcp
```
**Output:**
```json
{
  "catalog_summary": "BusinessKit native visual sections catalog (single source of truth from pagex).",
  "returned_sections": 3,
  "total_available": 15,
  "available_sections": [
    {
      "type": "sc_navbar",
      "name": "SuperConsole Navbar",
      "theme": "superconsole",
      "category": "Navigation",
      "description": "Header navigation bar with brand, links, login shortcut, sticky option, and CTA button",
      "ai_summary": "Dark/developer aesthetic top navigation bar with brand logo, links, login link, and download/action CTA.",
      "when_to_use": "Always place as the very first section (order: 0) on landing pages to establish brand identity and header navigation."
    },
    {
      "type": "sc_hero",
      "name": "SuperConsole Hero Banner",
      "theme": "superconsole",
      "category": "Hero",
      "ai_summary": "High-impact SaaS/tech hero banner with badge pill, accented headline, dual action buttons, and preview image."
    },
    {
      "type": "hero_section",
      "name": "Classic Hero",
      "theme": "classic",
      "category": "Hero",
      "ai_summary": "Clean, light-themed standard hero banner with title, heading, media box, and highlight pill."
    }
  ],
  "usage": "To inspect the exact code blueprint, schema, and HTML/CSS for specific sections, call page_get_section_schema with section_type (e.g. 'sc_hero'), section_types (e.g. ['sc_hero', 'hero_section']), or category (e.g. 'hero')."
}
```

---

## 4. Test & Verification Summary

| Test Suite | Scope | Result | Details |
| :--- | :--- | :--- | :--- |
| **Rust Unit Tests** | `cargo test --lib commands` | **39 passed; 0 failed** | Commands, Pages, Shop, Taxes, Journal, Prompts |
| **Frontend TypeScript** | `npm run build.types` | **0 errors** | Strict type check on all Qwik components |
| **Frontend Lint** | `npm run lint` | **0 errors** | ESLint clean across all `.ts`/`.tsx` files |
| **Live MCP Stdio** | `target/debug/businesskit --mcp` | **Verified** | Dynamic profile sync, precision category/types lookup |

---

## 5. Artifacts and References

* **Session File**: [`session/pages-custom-components-session-06-11-2026.md`](file:///Users/2.o/businesskit/session/pages-custom-components-session-06-11-2026.md)
* **Markdown Renderer**: [`src/components/agents/MarkdownRenderer.tsx`](file:///Users/2.o/businesskit/src/components/agents/MarkdownRenderer.tsx)
* **Section Tools**: [`src-tauri/src/commands/agents/tools/pages.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/agents/tools/pages.rs)
* **System Prompt Directives**: [`src-tauri/src/commands/agents/prompts/pages.rs`](file:///Users/2.o/businesskit/src-tauri/src/commands/agents/prompts/pages.rs)
* **Catalog Blueprint Master**: [`src/components/pagex/sections-catalog.json`](file:///Users/2.o/businesskit/src/components/pagex/sections-catalog.json)


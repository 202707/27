---
title: "Section Blueprint Schemas"
subtitle: "Inspect category schemas including Lead Capture"
seo_title: "Pages: Inspecting Section Schemas and Production Blueprints"
slug: section-blueprint-schemas
description: "Use page_get_section_schema to inspect Hero, Conversion, Showcase, Social Proof, Content, and Lead Capture schemas before creating custom components."
app: pages
collection: "Native Sections"
type: reference
order: 2
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/agents/tools/pages.rs
  - src/components/pagex/sections-catalog.json
related:
  - pg-sections/assemble-native-sections
  - pg-components/create-custom-components
faq:
  - q: "What parameters does page_get_section_schema accept?"
    a: "It accepts category or section_type filters (including Hero, Conversion, Showcase, Social Proof, Content, and Lead Capture) and returns editable field schemas, nested item_schema arrays, aliases, and default data."
---

Category-aligned inspection ensures agents inspect native blueprints in the target category via `page_get_section_schema` before assembling pages or authoring custom components.

## Supported Schema Categories

- **Hero**: Minimal, split, and `sc_hero` / `landing_hero` layouts.
- **Conversion**: `pricing` tiers, billing switches, and `cta_section` banners.
- **Showcase**: Split demo containers (`sc_use_cases`, `sc_right`, `sc_left`).
- **Social Proof**: Review card alignments (`testimonials`, `people_section`).
- **Content**: Collapsible `faq`, `about_section`, and navigation blocks.
- **Lead Capture**: Full top-level and nested `item_schema` blueprints for `skill_drop`, `drops_showcase`, `chat_drop`, and `resource_vault` (also included in `"list"` queries).

## Next

- [Assemble Native Sections](/docs/pg-sections/assemble-native-sections): Overview of every built-in block.
- [Create Custom Components](/docs/pg-components/create-custom-components): Author custom blocks with automatic backing forms.

## Content / CMS HTML Export

```html
<p>Category-aligned inspection ensures agents inspect native blueprints in the target category via <code>page_get_section_schema</code> before assembling pages or authoring custom components.</p>

<div data-type="info-card" class="tech-callout tech-callout--tip" role="note">
  <div class="tech-callout__content">
    <p><strong>Rule:</strong> Inspect the exact target category (for example <code>Hero</code>, <code>Conversion</code>, <code>Content</code>, or <code>Lead Capture</code>) rather than borrowing markup rules from an unrelated category.</p>
  </div>
</div>

<h2>Inspection Categories</h2>
<ul>
  <li><strong>Hero &amp; Showcase:</strong> Query <code>page_get_section_schema(category: "Hero")</code> or <code>"Showcase"</code> for top banners and <code>sc_*</code> split demos.</li>
  <li><strong>Conversion &amp; Social Proof:</strong> Inspect <code>pricing</code>, <code>cta_section</code>, and <code>testimonials</code> schemas.</li>
  <li><strong>Lead Capture:</strong> Inspect <code>skill_drop</code>, <code>drops_showcase</code>, <code>chat_drop</code>, and <code>resource_vault</code> along with nested <code>item_schema</code> arrays.</li>
</ul>

<p>Review native options in <a href="/docs/pg-sections/assemble-native-sections">Assemble Native Sections</a> or build custom blocks in <a href="/docs/pg-components/create-custom-components">Create Custom Components</a>.</p>
```
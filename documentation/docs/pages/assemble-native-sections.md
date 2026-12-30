---
title: "Assemble Native Sections"
subtitle: "Prebuilt Hero, Lead Capture, Pricing, and Footer blocks"
seo_title: "Pages: Native Section Catalog and Lead Capture Blocks"
slug: assemble-native-sections
description: "Explore BusinessKit's native section catalog: SuperConsole blocks, feature grids, pricing tables, footers, and the Lead Capture suite."
app: pages
collection: "Native Sections"
type: concept
order: 1
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src/components/page/SectionPickerModal.tsx
  - src/components/pagex/sections-catalog.json
  - src/components/pagex/LeadCapture/skill-drop-shared.ts
related:
  - pg-sections/section-blueprint-schemas
  - pg-builder/visual-page-editor
  - pg-components/create-custom-components
faq:
  - q: "Can I customize colors and copy on native sections?"
    a: "Yes. Native sections inherit your profile theme tokens automatically and can be customized through the SlideOver inspector or inline text edits."
  - q: "Where do SuperConsole sections appear in the picker?"
    a: "SuperConsole sections appear inside their matching functional tabs (Hero, Navigation, Features, Showcase, Footer) with a SuperConsole pill badge."
  - q: "How do Lead Capture sections store collected emails?"
    a: "Drops & Files, Drops Showcase, Chat Drop, and Resource Vault save subscriber emails via your profile newsletter subscription endpoint (/api/subscribe) without manual backend wiring."
---

BusinessKit provides prebuilt native sections organized by functional category inside **Section Picker** (`/dashboard/pages/[id]/edit`), including **SuperConsole** blocks placed alongside standard layout blocks.

## Native Section Categories

- **Hero & Navigation**: `sc_hero`, `hero_section`, `landing_hero`, and `sc_navbar`.
- **Features & Showcase**: `sc_use_cases`, `sc_right`, `sc_left`, `featured_section`, `intro_section`, and `show_links`.
- **Lead Capture**:
  - `skill_drop` (**Drops & Files**): 3-step unlocker (link or keyword → optional follow & email gate → unlocked media/downloads/install block).
  - `drops_showcase` (**Drops & Files (Full)**): Full-width creator drops hub with search, pinned banner, locked rows, and bottom drawer.
  - `chat_drop` (**Chat Drop**): Conversational chat-bubble email gate with `?resource=<slug>` deep links and instant unlock confetti.
  - `resource_vault` (**Resource Vault**): 1-email unlock vault with `2col` / `1col` views, auto-derived YouTube thumbnails, and a finder popup.
- **Conversion, Proof & Footer**: `pricing`, `cta_section`, `testimonials`, `people_section`, `faq`, `about_section`, and `sc_footer`.

## Next

- [Section Blueprint Schemas](/docs/pg-sections/section-blueprint-schemas): Inspect category schemas with `page_get_section_schema`.
- [Visual Page Editor](/docs/pg-builder/visual-page-editor): Configure nested section tabs and upload media.

## Content / CMS HTML Export

```html
<p>BusinessKit provides prebuilt native sections organized by functional category inside <strong>Section Picker</strong>, with <strong>SuperConsole</strong> blocks grouped directly inside their matching tabs (<strong>Hero</strong>, <strong>Navigation</strong>, <strong>Features</strong>, <strong>Showcase</strong>, and <strong>Footer</strong>).</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Zero External Dependencies:</strong> Native sections render directly with design tokens (<code>var(--surface-1)</code>, <code>var(--surface-2)</code>, <code>var(--text-primary)</code>, <code>var(--accent)</code>) and work across both light and dark themes.</p>
  </div>
</div>

<h2>Lead Capture Section Suite</h2>
<table>
  <thead>
    <tr>
      <th>Type</th>
      <th>Picker Name</th>
      <th>How It Works</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><code>skill_drop</code></td>
      <td><strong>Drops &amp; Files</strong></td>
      <td>3-step post link or keyword unlocker with configurable follow/email gate and download view</td>
    </tr>
    <tr>
      <td><code>drops_showcase</code></td>
      <td><strong>Drops &amp; Files (Full)</strong></td>
      <td>Searchable creator drops hub with pinned featured banner, locked list, and bottom sheet</td>
    </tr>
    <tr>
      <td><code>chat_drop</code></td>
      <td><strong>Chat Drop</strong></td>
      <td>Chat-bubble email gate supporting <code>?resource=&lt;slug&gt;</code> links and instant reply unlock</td>
    </tr>
    <tr>
      <td><code>resource_vault</code></td>
      <td><strong>Resource Vault</strong></td>
      <td>Single-email unlock vault with <code>2col</code>/<code>1col</code> views and concierge finder popup</td>
    </tr>
  </tbody>
</table>

<h2>Common Landing Page Flow</h2>
<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Header &amp; Hero</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Pair <code>sc_navbar</code> with <code>sc_hero</code> or <code>hero_section</code> for top navigation and primary CTA.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Features, Showcase &amp; Lead Capture</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Combine <code>sc_use_cases</code>, <code>sc_right</code>, or a <strong>Lead Capture</strong> block (<code>skill_drop</code>, <code>resource_vault</code>) to capture subscriber emails.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Social Proof, Pricing &amp; Footer</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Add <code>testimonials</code>, <code>pricing</code>, <code>faq</code>, and <code>sc_footer</code>, then fine-tune blocks in <a href="/docs/pg-builder/visual-page-editor">Visual Page Editor</a>.</p>
    </div>
  </div>
</div>
```
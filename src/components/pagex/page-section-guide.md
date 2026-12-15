# Page Section Guide — Visual Editor & Tooltip System

> **For any developer or AI agent creating or editing page sections in `/src/components/pagex/`**  
> Follow this guide exactly so that every section supports inline canvas editing, visual builder tooltips, the section edit modal, and stays 100% synchronized across desktop (`businesskit`) and web (`businesskit-web`).

---

## 1. Folder Structure & Theming

Sections are organized by component-type folder (or bundled theme folder such as `superconsole/`), with barrel `index.ts` exports in every directory:

```
src/components/pagex/
├── HeroSections/                    # HeroSection, LandingHeroSection, HeroSliderSection*, CoverImageSlider*
├── IntroSections/                   # IntroSection
├── About/                           # AboutSection, TextSection, TextLeftSection
├── ListSections/                    # ShowLinks, ShowLinksCentred, FaqSection, CurriculumSection
├── GridSections/                    # FeaturedSection, PricingSection, TestimonialsSection, PeopleSection
├── CtaSections/                     # CtaSection
├── Navbar/                          # Standalone navbar components
├── Footer/                          # Standalone footer components
├── Contacts/                        # Contact / booking / map components
├── LeadCapture/                     # SkillDropSection, DropsShowcaseSection, ChatDropSection, ResourceVaultSection
├── superconsole/                    # Themed section bundle (Navbar, Hero, UseCases, Left, Right, Footer)
├── sections-catalog.json            # Single source of truth for agent section schemas
└── page-section-guide.md
```

> [!IMPORTANT]
> Any file created in `src/components/pagex/` **must also be mirrored** in `businesskit-web/src/components/pagex/`.

---

## 2. How the Tooltip System Works

When a user clicks any element on the canvas in edit mode, `PageSections.tsx` inspects the DOM and walks up the tree looking for:

| Attribute | Purpose | Example |
|---|---|---|
| `data-field` | Field key path in section data | `"title"`, `"subtitle"`, `"tabs.0.title"`, `"stats.1.value"` |
| `data-element-type` | How the tooltip renders: `text` \| `button` \| `image` \| `box` \| `link` \| `color` | `data-element-type="image"` |
| `data-color-field` | Which data key receives the background / box / dot color | `"badgeDotColor"`, `"buttonBgColor"` |
| `data-current-color` | Current live color value (to initialize the color picker) | `data.buttonBgColor \|\| '#10B981'` |
| `data-default-color` | Fallback text color shown when no override is saved | `"#FAFAF7"`, `"var(--text-primary)"` |
| `data-default-bg` | Fallback background color for button/box elements | `"#141413"`, `"var(--button-primary-bg)"` |
| `data-link-field` | Which data key receives the URL (for buttons/links) | `"buttonUrl"` |

---

## 3. Element-by-Element Patterns

### A. Text Elements (`h1`, `h2`, `h3`, `p`, `span`) — Inline Editable

```tsx
<h2
  data-field="title"
  data-default-color="#FAFAF7"
  contentEditable={editable ? "true" : undefined}
  style={{
    color: data.titleColor || "#FAFAF7",
    cursor: editable ? "text" : "default",
  }}
>
  {renderFormattedText(data.title || "Your agents run 24/7.")}
</h2>
```

**Rules:**
1. **Always add `contentEditable={editable ? "true" : undefined}`** so user can type directly on the canvas.
2. **Always add `data-field`** with the exact field path.
3. **Always use `renderFormattedText(...)`** (see Section 4) to support multi-line text and `<br>` breaks without leaking Qwik comment markers.

---

### B. Eyebrow Badges with Glowing Dot Indicator

```tsx
<div class="sc-badge">
  <span
    class="sc-dot"
    style={{ background: data.badgeDotColor || "#3B82F6" }}
    data-field="badgeDotColor"
    data-color-field="badgeDotColor"
    data-current-color={data.badgeDotColor || "#3B82F6"}
    data-element-type="color"
  />
  <span
    data-field="badgeText"
    data-default-color="#71717A"
    contentEditable={editable ? "true" : undefined}
    style={{ color: "#71717A", cursor: editable ? "text" : "default" }}
  >
    {data.badgeText || "WORKSPACE"}
  </span>
</div>
```

---

### C. Image Elements (`img` or `background-image` overlay)

```tsx
{/* <img> tag pattern */}
<img
  data-field="imageUrl"
  data-element-type="image"
  src={data.imageUrl || "https://placehold.co/640x480"}
  alt="Preview"
  style={{ cursor: editable ? "pointer" : "default" }}
/>

{/* Background-image overlay pattern */}
<div
  data-field="terminalBgImage"
  data-element-type="image"
  style={{
    backgroundImage: `url(${data.terminalBgImage})`,
    cursor: editable ? "pointer" : "default",
  }}
/>
```

---

### D. Buttons & Action Links

```tsx
<a
  data-field="buttonText"
  data-element-type="button"
  data-link-field="buttonUrl"
  data-color-field="buttonBgColor"
  data-current-color={data.buttonBgColor || "#FAFAF7"}
  data-default-color="#141413"
  data-default-bg="#FAFAF7"
  href={!editable ? (data.buttonUrl ?? "#") : "#"}
  onClick$={(e) => editable && e.preventDefault()}
  style={{
    background: data.buttonBgColor || "#FAFAF7",
    color: data.buttonTextColor || "#141413",
    cursor: editable ? "text" : "pointer",
  }}
>
  {data.buttonText || "Download — Free"}
</a>
```

> [!NOTE]
> The tooltip derives text color by appending `Color` to the `data-field` name:
> `data-field="buttonText"` ➔ writes to `buttonTextColor`.

---

### E. Section & Container Backgrounds (`box`)

```tsx
<section
  class="my-section"
  style={{ background: data.bgColor || "#141413" }}
  data-field="bgColor"
  data-element-type="box"
  data-default-bg="#141413"
>
  ...
</section>
```

---

## 4. Multi-Line Text, `<br>` Support & Qwik Sanitization

When rendering formatted text, never output raw HTML that could contain Qwik internal virtual node boundary comments (`<!--qv -->`, `<!--/qv-->`, `class="⭐️..."`).

Always include and use the standard `renderFormattedText` helper:

```tsx
const renderFormattedText = (text: string) => {
  if (!text) return null;
  const cleaned =
    typeof text === "string"
      ? text
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<br\s*\/?[^>]*>/gi, "<br>")
          .replace(/\r\n|\r|\n/g, "<br>")
          .replace(/<\/?(?:span|div|p)[^>]*>/gi, "")
          .replace(/<(?!\/?br\b)[^>]*>/gi, "")
          .trim()
      : text;
  if (typeof cleaned === "string" && /<br\s*\/?>/i.test(cleaned)) {
    const parts = cleaned.split(/<br\s*\/?>/i);
    return (
      <>
        {parts.map((part, index) => (
          <>
            {part}
            {index < parts.length - 1 && <br />}
          </>
        ))}
      </>
    );
  }
  return cleaned;
};
```

---

## 5. Array Fields & Nested Item Lists

For repeated dynamic elements (`tabs`, `stats`, `features`, `faqList`), use `type: 'array'` in your schema:

```ts
export const MySectionSchema = [
  { name: "title", label: "Title", type: "textarea" },
  {
    name: "stats",
    label: "Key Stats",
    type: "array",
    fields: [
      { name: "value", label: "Stat Value", type: "text" },
      { name: "label", label: "Stat Label", type: "text" },
      { name: "description", label: "Stat Description", type: "textarea" },
    ],
  },
  {
    name: "tabs",
    label: "Interactive Tabs",
    type: "array",
    fields: [
      { name: "title", label: "Tab Title", type: "text" },
      { name: "subtitle", label: "Tab Subtitle", type: "textarea" },
      { name: "code", label: "Terminal / Code Output", type: "textarea" },
    ],
  },
];
```

### In JSX (Dot-notation paths):
```tsx
{tabs.map((tab, idx) => (
  <div key={tab.id || idx}>
    <button onClick$={() => (activeTab.value = idx)}>
      <span
        data-field={`tabs.${idx}.title`}
        contentEditable={editable ? "true" : undefined}
      >
        {tab.title}
      </span>
    </button>
    {activeTab.value === idx && (
      <p
        data-field={`tabs.${activeTab.value}.subtitle`}
        contentEditable={editable ? "true" : undefined}
      >
        {tab.subtitle}
      </p>
    )}
  </div>
))}
```

> [!TIP]
> `SectionEditorModal` automatically builds collapsible accordion rows for each item. The header of each collapsed row is determined automatically from `item.title || item.name || item.headline || item.label || item.value || item.breadcrumb`.

---

## 6. Icons & Selectable SVGs

For fields with user-selectable icons (`type: "select"`):

```ts
{
  name: "overviewIcon",
  label: "Icon",
  type: "select",
  options: [
    "inbox", "layers", "terminal", "shield", "cpu", "clock",
    "chart", "lock", "zap", "folder", "code", "activity"
  ],
}
```

Implement a matching `renderIcon(key?: string)` function that outputs clean inline SVG markup with a sensible fallback.

---

## 7. Responsive Design Standards (Desktop, Tablet, Mobile)

All sections must look high-quality, professional, and authentic on physical mobile devices, tablets, and inside the Visual Builder's live device switcher frames.

### A. Horizontal & Vertical Padding Standard
- **Left / Right (Horizontal) Padding:**
  - **Desktop (1025px+):** `4rem`
  - **Tablet (641px - 1024px):** `2rem`
  - **Mobile (≤ 640px):** `1rem`
- **Top / Bottom (Vertical) Padding:**
  - **Preserve Intentional Spacing:** Always maintain intentional top and bottom padding per section design (e.g. Hero body: `5rem` top / `3rem` bottom; split sections: `5.5rem` top / `5.5rem` bottom).
  - **Never use 4-way shorthand** (e.g. `padding: 1rem !important`) that accidentally flattens vertical section spacing. Use `padding-left` and `padding-right` overrides.

### B. Dual Breakpoint Coverage: Physical Media Queries + Visual Builder Simulation
Because the Visual Builder previews mobile (`390px`) and tablet (`768px`) modes inside an iframe / frame on large desktop screens, standard `@media (max-width: 640px)` queries do not trigger on a 1440px monitor.

Every section component must define both:
1. Standard CSS `@media` queries for real browser viewports:
   - `@media (min-width: 641px) and (max-width: 1024px)` (Tablet)
   - `@media (max-width: 640px)` (Mobile)
2. Scoped Visual Builder device mode selectors:
   - `:global([data-device-mode="tablet"]) .my-section`
   - `:global([data-device-mode="mobile"]) .my-section`

```css
/* Example Scoped Component CSS Pattern */
.my-section {
  padding: 5rem 4rem; /* Desktop: intentional top/bottom + 4rem horizontal */
}

@media (min-width: 641px) and (max-width: 1024px) {
  .my-section {
    padding: 5rem 2rem;
  }
}

@media (max-width: 640px) {
  .my-section {
    padding: 3.5rem 1rem;
  }
}

:global([data-device-mode="tablet"]) .my-section {
  padding-left: 2rem !important;
  padding-right: 2rem !important;
}

:global([data-device-mode="mobile"]) .my-section {
  padding-left: 1rem !important;
  padding-right: 1rem !important;
}
```

### C. Responsive Typography Scaling
- **H1 / Main Titles:**
  - Desktop: `clamp(2.5rem, 5.5vw, 4.5rem)`
  - Tablet: `2.5rem`
  - Mobile: `1.875rem` (line-height: `1.15`, letter-spacing: `-0.02em`)
- **H2 / Subheadings:**
  - Desktop: `clamp(2rem, 4vw, 3.25rem)`
  - Tablet: `2.15rem`
  - Mobile: `1.65rem` (line-height: `1.2`)
- **Subtitles & Descriptions:**
  - Desktop: `1.05rem - 1.25rem`
  - Tablet: `1.05rem`
  - Mobile: `0.95rem` (line-height: `1.55`)

### D. Component Layout Collapsing
- **Multi-column and split sections:** Collapse to vertical stack (`flex-direction: column !important`) on tablet and mobile.
- **Tabbed navigation (e.g., UseCases):** Tab navigation list becomes full width (`width: 100% !important; border-right: none !important; border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;`).
- **Button groups:** Set `flex-direction: column !important; width: 100% !important;` with full-width primary/secondary buttons (`width: 100% !important; max-width: 100% !important; justify-content: center !important`).
- **Navbars:** Collapse menu links to mobile hamburger toggle (`.sc-nav-menu { display: none !important; } .sc-mobile-toggle { display: block !important; }`).

### E. App Chrome Protection
Never set `data-device-mode` on `document.documentElement` (`<html>`), because global typography rules with `!important` would bleed into the app topbar, modals, and slide-overs. Device simulation mode must only be applied to `.page-editor-workspace` and `.page-editor-frame`.

---

## 8. SEO & Semantic Accessibility Standards

Search engines, social crawlers, and assistive technologies evaluate page structure, semantic landmarks, and structured microdata. Every section component must adhere to these standards:

### A. Semantic Landmark Roles & Schema.org Microdata
- **Header / Navigation Sections:**
  ```tsx
  <header
    role="banner"
    itemScope
    itemType="https://schema.org/WPHeader"
    class="sc-navbar-header"
  >
    <nav
      role="navigation"
      aria-label="Main Navigation"
      itemScope
      itemType="https://schema.org/SiteNavigationElement"
      class="sc-nav-menu"
    >
      {links.map((link) => (
        <a href={link.url} itemProp="url">
          <span itemProp="name">{link.label}</span>
        </a>
      ))}
    </nav>
  </header>
  ```
- **Footer Sections:**
  ```tsx
  <footer
    role="contentinfo"
    itemScope
    itemType="https://schema.org/WPFooter"
    class="sc-footer-section"
  >
    <nav
      role="navigation"
      aria-label="Footer Navigation"
      itemScope
      itemType="https://schema.org/SiteNavigationElement"
    >
      {/* Footer links */}
    </nav>
  </footer>
  ```
- **Content Sections:**
  - Wrap body sections with `<section>` (never a plain anonymous `<div>` for the outermost container).
  - Add `aria-labelledby="section-title-{id}"` or descriptive `aria-label` when applicable.

### B. Heading Hierarchy (Strict H1 → H2 → H3)
- **Single `<h1>` Rule:** There must be exactly one `<h1>` per page, reserved for the primary hero section (`SuperConsoleHeroSection` or `LandingHeroSection`).
- **Section Headlines (`<h2>`):** All body sections (features, use cases, pricing, testimonials, FAQ, footer) must use `<h2>` for their main headline.
- **Card, Item & Tab Titles (`<h3>` or `<h4>`):** Feature cards, use-case tabs, module titles, and footer column titles must use `<h3>` (or `<h4>` if nested inside an already subdivided subsection).
- **No Level Skipping:** Never skip heading levels (e.g., jumping from `<h1>` directly to `<h4>`).

### C. Image SEO & Web Vitals (LCP / CLS)
- **Descriptive Alt Text:** Every `<img>` tag must include a descriptive `alt` attribute. If an image is purely decorative, use `alt=""` and `aria-hidden="true"`.
- **Preload & Fetch Priority:**
  - Above-the-fold hero images: `loading="eager" fetchPriority="high" decoding="async"`.
  - Below-the-fold images: `loading="lazy" decoding="async"`.
- **Layout Shift Prevention (CLS):** Always provide explicit `width` and `height` attributes or a CSS `aspect-ratio` to avoid layout shifts during asset loading.

### D. Navigation & Social Link Standards
- **External & Social Links:** Use `rel="noopener noreferrer" target="_blank"` and include descriptive `aria-label`s (e.g. `aria-label="Visit our GitHub profile (opens in new tab)"`).
- **Semantic Anchors vs. Buttons:**
  - Use `<a>` tags for navigation destinations that have a URL (`href`).
  - Use `<button type="button">` for UI actions (tab switching, modal opening, mobile drawer toggle).
  - On mobile menu toggle buttons, include `aria-label="Toggle navigation menu"` and `aria-expanded={isMenuOpen.value}`.

---

## 9. Complete Registration Checklist

When creating or modifying a section, always complete every item in this checklist:

### Desktop App (`businesskit`):
- [ ] **Section Component & Schema:** `src/components/pagex/<TypeFolder>/MySection.tsx` (or `superconsole/` for SuperConsole theme)
- [ ] **Folder / Theme Exports:** Export schema, default data, and component in `src/components/pagex/<Folder>/index.ts`
- [ ] **Section Schemas:** Register in `src/components/page/SectionSchemas.ts` (`ComponentSchemas` + `ComponentDefaultData`)
- [ ] **Canvas Renderer:** Add case to `src/components/page/PageSections.tsx`
- [ ] **Section Picker:** Add item under the matching type tab (e.g. Hero, Navigation, Footer, Lead Capture) and SVG preview in `src/components/page/SectionPickerModal.tsx`
- [ ] **Responsive Breakpoints:** Verify desktop (4rem), tablet (2rem), and mobile (1rem) responsive padding and device-mode rules.
- [ ] **SEO Compliance:** Verify HTML5 landmarks (`header[role=banner]`, `footer[role=contentinfo]`, `nav`), single `h1`, and Schema.org microdata.

### Web Portal (`businesskit-web`):
- [ ] **Copy/Sync Component:** `businesskit-web/src/components/pagex/<TypeFolder>/MySection.tsx`
- [ ] **Folder / Theme Exports:** `businesskit-web/src/components/pagex/<Folder>/index.ts`
- [ ] **Section Schemas:** `businesskit-web/src/components/SectionSchemas.ts`
- [ ] **Web Registry:** Register renderer in `businesskit-web/src/components/pagex/registry.tsx`
- [ ] **Documentation Mirror:** Keep `businesskit-web/src/components/pagex/page-section-guide.md` updated.

### Build & Verification:
- [ ] Run `npm run build.types` & `npm run lint` in root.
- [ ] Run `npm --prefix businesskit-web run build.types` & `npm --prefix businesskit-web run lint`.

---

## 10. Dynamic Custom Components (`user_components` & Visual Builder)

For bespoke widgets that are generated by the Autonomous Copilot or imported as custom code:

1. **Storage**: Stored in Turso `user_components` table (`id`, `profile_id`, `name`, `html`, `css`, `js`, `schema`).
2. **Page Reference**: In `page.sections`, referenced as:
   ```json
   { "id": "sec-custom-1", "type": "custom", "component_id": "comp_abc123", "enabled": true }
   ```
3. **Editable Visual Builder Attributes (Required in HTML)**:
   - `contenteditable="true"`: Enables direct canvas typing.
   - `data-field="<fieldName>"`: Identifies the field path (e.g. `data-field="title"`).
   - `data-element-type="text|button|image|link|color"`: Connects to the Visual Builder styling tooltip.
   - Scoped CSS: Always prefix CSS selectors with `.comp-<name>` to avoid styling conflicts.


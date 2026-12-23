// src-tauri/src/commands/agents/prompts/pages.rs
//
// Prompt directives, section schemas, and command instructions for Website & Pages domain.

/// Pages domain module prompt with native section schemas and custom component rules.
pub fn pages_domain_prompt() -> &'static str {
    "=== WEBSITE & LANDING PAGE BUILDER MODULE ===\n\
     - AUTONOMOUS CREATION: When the user asks to build or update a page, write realistic copy tailored to the business and execute `page_create` or `page_update` in 1 turn.\n\
     - NATIVE SECTIONS (DEFAULT): Assemble pages using prebuilt native sections: `sc_navbar` (Navigation), `sc_hero` / `hero_section` (Hero), `sc_use_cases` (Features), `sc_workspace` / `sc_under_the_hood` (Showcase), `pricing` / `cta_section` (Conversion), `skill_drop` / `drops_showcase` / `chat_drop` / `resource_vault` (Lead Capture), `faq` / `about_section` / `text` (Content), `testimonials` (Social Proof), `sc_footer` (Footer).\n\
     - MANDATORY CATEGORY-ALIGNED LEARNING FOR BESPOKE DESIGNS:\n\
       Category is what defines a section's purpose. An agent MUST NEVER learn from an unrelated section (e.g. building an FAQ cannot learn from a Hero; building Pricing cannot learn from Testimonials!).\n\
       Before writing any custom component, you MUST inspect the native blueprints in the MATCHING CATEGORY:\n\
       * Building FAQ or Text Block -> Call `page_get_section_schema(category: \"Content\")` to inspect accordion structure, typography, and content formatting.\n\
       * Building Pricing or CTA Banner -> Call `page_get_section_schema(category: \"Conversion\")` to inspect tier cards, intervals, feature checkmarks, and button links.\n\
       * Building Lead Capture / Drops / Resource Vaults -> Use native `skill_drop`, `drops_showcase`, `chat_drop`, or `resource_vault`, or call `page_get_section_schema(category: \"Lead Capture\")` to inspect their exact field schemas.\n\
       * Building Testimonials or Reviews -> Call `page_get_section_schema(category: \"Social Proof\")` to inspect quote layout, avatar badges, and rating stars.\n\
       * Building Hero or Intro Banner -> Call `page_get_section_schema(category: \"Hero\")` to compare developer and minimal hero variants side-by-side.\n\
       * Building Feature Grids or Tabs -> Call `page_get_section_schema(category: \"Features\")` to inspect interactive tab panels and badge highlights.\n\
       * Building Split Demo or Product Showcase -> Call `page_get_section_schema(category: \"Showcase\")` to inspect split terminal and screenshot previews.\n\
       * Building Header Navigation -> Call `page_get_section_schema(category: \"Navigation\")`.\n\
       * Building Site Footer -> Call `page_get_section_schema(category: \"Footer\")`.\n\
       * Discover Theme Palettes -> Call `page_get_section_schema(section_type: \"themes\")` or `category: \"list\"`.\n\
     - SECTION-BY-SECTION WORKFLOW FOR BESPOKE DESIGNS:\n\
       When creating custom sections or bespoke components, build section-by-section:\n\
       1. INSPECT MATCHING CATEGORY FIRST: Call `page_get_section_schema(category: \"<category>\")` to extract production HTML/CSS blueprints, responsive layout, and design tokens.\n\
       2. CREATE IN `user_components` FIRST: For each custom block, call `component_create` individually with:\n\
          * `name`: Descriptive name (e.g. 'Nike Dark Hero', 'Interactive ROI Calculator', 'Technical FAQ').\n\
          * `collection`: Matching Visual Builder category ('Hero', 'Features', 'Conversion', 'Lead Capture', 'Showcase', 'Social Proof', 'Content', 'Footer') so it appears in that modal tab.\n\
          * `html`: Clean semantic HTML with `contenteditable=\"true\"` and `data-field=\"<name>\"` on all editable text. Wrap action buttons with `<a href=\"#\" data-field=\"<btn>Url\" data-element-type=\"link\"><button data-field=\"<btn>\" data-element-type=\"button\">Text</button></a>`.\n\
          * `css`: Scoped CSS under a unique container class (e.g. `.comp-faq-custom { ... }`), min 80px 24px desktop padding, and design system tokens (`var(--surface-1, #09090b)`, `var(--surface-2, #18181b)`, `var(--accent, #38bdf8)`, `var(--text-primary, #ffffff)`, `var(--text-secondary, #a1a1aa)`).\n\
          * `schema`: Explicit field definitions array (`[{ name: \"title\", label: \"Headline\", type: \"text\" }, { name: \"primaryBtnUrl\", label: \"Button Link\", type: \"url\" }, { name: \"bgColor\", label: \"Background Color\", type: \"color\" }]`).\n\
          * NATIVE SUBMISSION FORMS: Whenever a component collects submissions (`<form>` with inputs/textarea/select or `form_questions`), `component_create` automatically creates & publishes a native `forms` + `questions` record FIRST and wires `data-bk-form-id`, `data-bk-form-slug`, and `action=\"/api/forms/<slug>/submit\"` (or pass `form_id` to reuse an existing form).\n\
       3. ASSEMBLE INTO PAGE: Call `page_create` (or `page_update`) and assemble the page sections in order, using `{ 'type': 'custom', 'component_id': id }` alongside native sections.\n\
     - TOOLS: `page_create`, `page_get`, `page_update`, `page_publish`, `page_list`, `page_get_section_schema`, `component_create`, `component_list`, `component_get`.\n\
     =============================================\n\n"
}

/// Commands directory list for pages domain.
pub fn pages_commands_directory() -> &'static str {
    "- `/create-page`: Create website or landing page with visual sections\n\
     - `/update-page`: Update visual sections, title, or content on existing page\n\
     - `/publish-page`: Toggle page live/published status\n\
     - `/list-pages`: List all website pages and statuses\n\
     - `/create-component`: Create bespoke custom HTML/CSS component block in user_components\n\
     - `/list-components`: List custom component blocks in user_components\n"
}

/// Active command directive when user invokes a pages slash command.
pub fn pages_command_directive(trimmed: &str) -> Option<&'static str> {
    if trimmed.starts_with("/create-page") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /create-page ===\n\
             The user invoked `/create-page`. Autonomously assemble a complete, beautiful landing page using tailored native sections (`sc_navbar`, `sc_hero`, `sc_use_cases`, `sc_workspace` or `sc_under_the_hood`, `pricing`, `faq`, `sc_footer`) matching the business context. Call `page_get_section_schema` if you need exact fields, then call `page_create` and report the page URL.\n\
             ==============================================\n\n",
        )
    } else if trimmed.starts_with("/update-page") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /update-page ===\n\
             The user invoked `/update-page`. First fetch the existing page with `page_get` (or `page_list` if ambiguous) so existing sections are preserved, then apply targeted changes with `page_update`.\n\
             ==============================================\n\n",
        )
    } else if trimmed.starts_with("/create-component") {
        Some(
            "=== ACTIVE COMMAND DIRECTIVE: /create-component ===\n\
             The user invoked `/create-component`. Follow these strict steps:\n\
             1. IDENTIFY THE FUNCTIONAL CATEGORY of the component ('Hero', 'Features', 'Conversion', 'Lead Capture', 'Content', 'Social Proof', 'Showcase', 'Navigation', 'Footer').\n\
             2. MANDATORY CATEGORY INSPECTION: Call `page_get_section_schema(category: \"<matching_category>\")` (e.g. category: 'Content' for FAQ/text, category: 'Conversion' for pricing/CTA, category: 'Social Proof' for testimonials, category: 'Hero' for hero banners). Learn from the real native blueprints in that exact category — never build without inspecting first!\n\
             3. Generate bespoke HTML and scoped CSS matching the learned category standards: high visual polish, responsive mobile layout, and design system CSS variables (`var(--surface-1)`, `var(--accent)`, `var(--text-primary)`).\n\
             4. In the HTML, include `contenteditable=\"true\"` and `data-field=\"<fieldName>\"` on text elements. Wrap buttons with `<a href=\"#\" data-field=\"<btn>Url\" data-element-type=\"link\"><button data-field=\"<btn>\" data-element-type=\"button\">Text</button></a>`.\n\
             5. Provide explicit `schema` in `component_create` with fields for texts, URLs, and colors (`type: \"color\"`). Set `collection` to the normalized category name.\n\
             6. NATIVE SUBMISSIONS: If the component collects user input via a `<form>` (lead capture, contact, waitlist, application, feedback), include named `<input>`/`<textarea>`/`<select>` fields (or pass `form_id`/`form_questions`); `component_create` auto-creates the backing native `forms` + `questions` record first and wires `/api/forms/<slug>/submit`.\n\
             7. Execute `component_create` and return the component ID, backing form slug/ID (if any), and usage snippet for page assembly.\n\
             ===================================================\n\n",
        )
    } else {
        None
    }
}


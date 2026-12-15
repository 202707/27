// src-tauri/src/commands/agents/prompts/content.rs
//
// Modular prompt directives for Blog, Newsletter, Docs, Guides, and user-created custom hubs.
// Sends a compact universal HTML blocks reference by default and injects ONLY the matching
// hub's structured blueprint on demand (never dumps the full CMS hub catalog).

use super::super::tools::content::{canonical_cms_by_id_or_slug, normalize_content_type_alias};

/// Compact base content prompt shared across turns: universal TipTap HTML blocks without catalog bloat.
pub fn content_domain_prompt() -> &'static str {
    "=== WRITING & PUBLISHING (BLOG, NEWSLETTER, DOCS, GUIDES) ===\n\
     - TOOLS: `blog_post_create`, `content_list`, `content_get`, `content_update`, `content_delete`, `content_reorder`, `collection_list`, `collection_create`, `collection_update`, `collection_reorder`, `collection_delete`.\n\
     - CORE HUBS (`content_type`): `blog` (Blog), `n` (Newsletter), `docs` (Docs), `guides` (Guides) — plus any user-created hub slug or `cms_id` (refer to hubs by name like Blog/Docs/Guides, never say \"CMS\" to users).\n\
     - HTML CONTRACT: Write clean semantic HTML in `body_html` — NEVER Markdown (`##`, ``` ``` ```, `- `, `|col|`), NEVER emit `<h1>` (`title` renders as `<h1>`), NEVER use `<details>` or inline `<svg>` in callouts, and HTML-escape `&`, `<`, `>` inside `<code>`.\n\
     - SUPPORTED HTML BLOCKS & INLINE STYLING (ALL HUBS):\n\
       * Headings & Prose: `<h2>`, `<h3>`, `<p>`, `<hr />`, `<blockquote><p>...</p></blockquote>`, `<ul>`, `<ol>`.\n\
       * Inline Styling: `<strong>`, `<em>`, `<u>`, `<s>`, `<a href=\"...\">link</a>`, `<code>inline</code>`, `<kbd class=\"tech-kbd\">⌘</kbd>`.\n\
       * Checklist: `<ul data-type=\"taskList\"><li data-type=\"taskItem\" data-checked=\"false\"><label><input type=\"checkbox\" /></label><div><p>Item</p></div></li></ul>`.\n\
       * Code & Named File: `<pre data-filename=\"file.ext\"><code class=\"language-plaintext\">...</code></pre>` and `<pre><code class=\"language-bash\">...</code></pre>`.\n\
       * Table: `<table><thead><tr><th>Col</th></tr></thead><tbody><tr><td>Val</td></tr></tbody></table>`.\n\
       * Info Callout: `<div data-type=\"info-card\" class=\"tech-callout tech-callout--info\" role=\"note\"><div class=\"tech-callout__content\"><p>Note...</p></div></div>`.\n\
       * Steps: `<div data-type=\"steps\" class=\"tech-steps\"><div data-type=\"step-item\" class=\"tech-step\"><div data-type=\"step-title\" class=\"tech-step__title\">Step Title</div><div data-type=\"step-content\" class=\"tech-step__content\"><p>Details...</p></div></div></div>`.\n\
       * Accordion FAQ: `<div data-type=\"accordion-group\" class=\"tech-accordion\"><div data-type=\"accordion-item\" class=\"tech-accordion__item\" data-open=\"true\"><div data-type=\"accordion-title\" class=\"tech-accordion__summary\">Question</div><div data-type=\"accordion-content\" class=\"tech-accordion__content\"><p>Answer...</p></div></div></div>`.\n\
       * Media & Video Embeds: `<img src=\"...\" alt=\"...\" />`, `<video src=\"...\" controls=\"\" playsinline=\"\" preload=\"metadata\" style=\"width: 100%; height: auto;\"></video>`, `<div data-youtube-video=\"\"><iframe src=\"https://www.youtube.com/embed/VIDEO_ID\" allowfullscreen=\"true\"></iframe></div>`, `<div class=\"video-wrapper\" data-video-embed=\"true\"><iframe src=\"...\" frameborder=\"0\" allowfullscreen=\"true\" allow=\"autoplay; fullscreen; picture-in-picture\"></iframe></div>`.\n\
     - DEFAULTS: Include concise `excerpt` and `ai_summary`. Save as `status: \"draft\"` unless explicitly asked to publish. Match structure & blocks to the target hub.\n\
     =============================================================\n\n"
}

const BLOG_BLUEPRINT: &str = "\
- BLOG FORMAT (`content_type: \"blog\"`):\n\
  * Editorial story, insight, comparison, or product announcement.\n\
  * Opening hook `<p>`, clear `<h2>` / `<h3>` sections, optional `<blockquote><p>...</p></blockquote>` pull-quote, scannable `<ul>`/`<ol>` or `<ul data-type=\"taskList\">`, restrained `<div data-type=\"info-card\">` takeaways, `<table>` for comparisons, `<pre>` for technical examples.\n\
  * Populate `excerpt`, `ai_summary`, `seo_title`, `seo_description`, `seo_keywords`, and `additional_details` (`[{\"key\":\"Topic\",\"value\":\"...\"}]`).";

const NEWSLETTER_BLUEPRINT: &str = "\
- NEWSLETTER FORMAT (`content_type: \"n\"`):\n\
  * Conversational reader-letter style.\n\
  * Warm 1–2 paragraph opener `<p>`, 2–4 scannable `<h2>` sections (Main Story, Quick Reads `<ul>`, Spotlight), optional `<div data-type=\"info-card\">` tip or `<ul data-type=\"taskList\">` action checklist, and clear CTA (`cta_button_text` + `cta_button_url`).\n\
  * Keep scan-friendly — use heavy step/accordion widgets only when writing an interactive tutorial issue.";

const DOCS_BLUEPRINT: &str = "\
- DOCS FORMAT (`content_type: \"docs\"`):\n\
  * Structured technical reference / help article. Set `collection` (call `content_list(content_type: \"docs\")` first when matching existing collections).\n\
  * Structure clearly with `<h2>`/`<h3>`, prerequisites in `<div data-type=\"info-card\">`, multi-step setup in `<div data-type=\"steps\" class=\"tech-steps\">` (with `<div data-type=\"step-content\">`), config files in `<pre data-filename=\"...\">`, keyboard shortcuts in `<kbd class=\"tech-kbd\">`, option matrices in `<table>`, and FAQs/troubleshooting in `<div data-type=\"accordion-group\">`.";

const GUIDE_BLUEPRINT: &str = "\
- GUIDE FORMAT (`content_type: \"guides\"`):\n\
  * Actionable how-to walkthrough. Set `collection` (call `content_list(content_type: \"guides\")` when matching existing guide collections).\n\
  * Outcome opener `<p>`, prerequisites in `<div data-type=\"info-card\">` or `<ul data-type=\"taskList\">`, sequential tutorial inside `<div data-type=\"steps\" class=\"tech-steps\">` (with `<pre>` / `<kbd class=\"tech-kbd\">`), and closing troubleshooting/FAQ in `<div data-type=\"accordion-group\">`.\n\
  * Populate `additional_details` like `[{\"key\":\"Level\",\"value\":\"Beginner\"}]`.";

const CHANGELOG_BLUEPRINT: &str = "\
- CHANGELOG FORMAT (`content_type: \"changelog\"`):\n\
  * Clean `title` without version prefix (e.g. \"Multi-window workspaces\"), version as `slug` (e.g. `0-0-3`), and `additional_details` `[{\"key\":\"Version\",\"value\":\"0.0.3\"},{\"key\":\"Released\",\"value\":\"YYYY-MM-DD\"}]`.\n\
  * Write strictly for end users in Conductor's direct tone: plain sentences, no bold-label prefixes, `Fixed ...` bullets for bugs, and NEVER mention internal file names, DB IDs (`cat_*`), table/column names, hooks, or internal tool names.\n\
  * Lead `<p>` summary, optional `<img>`/`<video>` when available, then sections in this exact order: `<h2>Improvements</h2>`, `<h2>Fixes</h2>`, `<h2>Misc</h2>`, and `<h2>New in <version></h2>` with concise `<ul><li>...</li></ul>` bullets.";

const NOTES_BLUEPRINT: &str = "\
- NOTES FORMAT (`content_type: \"notes\"`):\n\
  * Compact changelog, memo, or TIL (150–400 words): crisp lead `<p>`, bullet list or `<ul data-type=\"taskList\">`, optional `<pre>` or `<div data-type=\"info-card\">`.";

const COMPARE_BLUEPRINT: &str = "\
- COMPARE / ALTERNATIVE FORMAT (`content_type: \"compare\"` or `\"alternative\"`):\n\
  * TL;DR verdict in `<div data-type=\"info-card\">`, side-by-side comparison `<table>`, pros/cons `<ul>`, buyer FAQ `<div data-type=\"accordion-group\">`, and CTA.";

const PROMPT_TEMPLATE_BLUEPRINT: &str = "\
- PROMPT / SKILL / TOOL FORMAT (`content_type: \"prompt\"`, `\"skills\"`, `\"tools\"`, or `\"ai-tools\"`):\n\
  * Copyable template inside `<pre data-filename=\"prompt.txt\"><code class=\"language-plaintext\">...</code></pre>`, parameters `<table>`, usage `<div data-type=\"steps\">`, tips `<div data-type=\"info-card\">`.";

const MEDIA_EVENT_BLUEPRINT: &str = "\
- MEDIA / COURSE / EVENT FORMAT (`content_type: \"podcast\"`, `\"videos\"`, `\"courses\"`, or `\"events\"`):\n\
  * Embed provided video/YouTube upfront (`<video ...>` or `<div data-youtube-video=\"\">`), overview `<p>`, schedule/chapters `<table>` or `<div data-type=\"steps\">`, show notes FAQ `<div data-type=\"accordion-group\">`, `additional_details`, and CTA.";

/// Returns the structural format blueprint tailored for a CMS hub slug (including user-created custom hubs).
pub fn target_blueprint_for_cms_slug(slug: &str, cms_title: Option<&str>) -> String {
    let norm = normalize_content_type_alias(slug);
    match norm.as_str() {
        "blog" => BLOG_BLUEPRINT.to_string(),
        "n" => NEWSLETTER_BLUEPRINT.to_string(),
        "docs" => DOCS_BLUEPRINT.to_string(),
        "guides" => GUIDE_BLUEPRINT.to_string(),
        "notes" => NOTES_BLUEPRINT.to_string(),
        "changelog" => CHANGELOG_BLUEPRINT.to_string(),
        "compare" | "alternative" => COMPARE_BLUEPRINT.to_string(),
        "prompt" | "skills" | "tools" | "ai-tools" => PROMPT_TEMPLATE_BLUEPRINT.to_string(),
        "podcast" | "videos" | "courses" | "events" | "webinars" => MEDIA_EVENT_BLUEPRINT.to_string(),
        other => {
            let label = cms_title
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or(other);
            format!(
                "- CUSTOM HUB FORMAT (`{}` | `content_type: \"{}\"`):\n\
                   * Check existing collections/tone via `content_list(content_type: \"{}\")` when matching existing entries.\n\
                   * Use clean `<h2>`/`<h3>` sections plus the universal TipTap HTML blocks best suited to `{}` (`<div data-type=\"info-card\">`, `<div data-type=\"steps\">`, `<table>`, `<pre data-filename=\"...\">`, `<ul data-type=\"taskList\">`, `<div data-type=\"accordion-group\">`, or video embeds).\n\
                   * Populate `excerpt`, `ai_summary`, `seo_title`, `seo_description`, and `additional_details` where relevant.",
                label, other, other, label
            )
        }
    }
}

/// Extracts an explicit `[cms:<slug>]` marker or a known canonical hub slug token right after
/// `/list-content`, `/seo-audit`, or `/update-content`.
pub fn extract_cms_hint_from_command(trimmed: &str) -> Option<String> {
    let lower = trimmed.trim().to_lowercase();

    // 1. Explicit UI/user scope marker `[cms:<slug>]` (works for built-in and custom user hubs alike)
    if let Some(start) = lower.find("[cms:") {
        let rest = &lower[start + 5..];
        if let Some(end) = rest.find(']') {
            let candidate = rest[..end].trim();
            if !candidate.is_empty()
                && candidate != "all"
                && candidate.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
            {
                return Some(normalize_content_type_alias(candidate));
            }
        }
    }

    // 2. Positional second token on scoped list/seo/update commands
    let mut parts = lower.split_whitespace();
    let cmd = parts.next()?;
    let second = parts.next()?;
    let clean_tok = second.trim_matches(|c: char| c == ':' || c == ',' || c == ';');
    if clean_tok.is_empty() || clean_tok == "all" {
        return None;
    }

    let is_scoped_cmd = matches!(cmd, "/list-content" | "/seo-audit" | "/update-content");
    if !is_scoped_cmd {
        return None;
    }

    if let Some((_, cslug, _)) = canonical_cms_by_id_or_slug(clean_tok) {
        return Some(cslug.to_string());
    }

    None
}

/// Returns compact baseline + ONLY the specific hub blueprint inferred from `message`
/// (and skips injecting duplicate blueprints if Tier 3 command directive already handles it).
pub fn content_domain_prompt_for(message: Option<&str>, has_content_directive: bool) -> String {
    let mut out = String::from(content_domain_prompt());
    if has_content_directive {
        return out;
    }

    let Some(msg) = message else {
        return out;
    };
    let lower = format!(" {} ", msg.trim().to_lowercase());
    if lower.trim().is_empty() {
        return out;
    }

    let mut matched: Vec<&'static str> = Vec::new();
    if lower.contains("newsletter") || lower.contains("digest") || lower.contains("issue") {
        matched.push(NEWSLETTER_BLUEPRINT);
    }
    if lower.contains(" doc ")
        || lower.contains(" docs ")
        || lower.contains("documentation")
        || lower.contains("help center")
        || lower.contains("knowledge base")
        || lower.contains("api doc")
    {
        matched.push(DOCS_BLUEPRINT);
    }
    if lower.contains("guide")
        || lower.contains("tutorial")
        || lower.contains("how-to")
        || lower.contains("how to")
        || lower.contains("walkthrough")
    {
        matched.push(GUIDE_BLUEPRINT);
    }
    if lower.contains("compare")
        || lower.contains("comparison")
        || lower.contains(" vs ")
        || lower.contains("alternative")
    {
        matched.push(COMPARE_BLUEPRINT);
    }
    if lower.contains("changelog")
        || lower.contains("release note")
        || lower.contains(" til ")
        || lower.contains(" memo ")
    {
        matched.push(NOTES_BLUEPRINT);
    }
    if lower.contains("prompt") || lower.contains("ai tool") {
        matched.push(PROMPT_TEMPLATE_BLUEPRINT);
    }
    if lower.contains("podcast")
        || lower.contains("episode")
        || lower.contains("webinar")
        || lower.contains("course")
        || lower.contains("event")
        || lower.contains("video")
    {
        matched.push(MEDIA_EVENT_BLUEPRINT);
    }
    if matched.is_empty()
        && (lower.contains("blog") || lower.contains("post") || lower.contains("article"))
    {
        matched.push(BLOG_BLUEPRINT);
    }

    if !matched.is_empty() {
        out.push_str("=== TARGET FORMAT GUIDE ===\n");
        for section in matched {
            out.push_str(section);
            out.push('\n');
        }
        out.push_str("===========================\n\n");
    }

    out
}

/// Commands directory list for writing & publishing domain.
pub fn content_commands_directory() -> &'static str {
    "- `/write-blog`: Draft or publish a blog article (`blog`)\n\
     - `/write-newsletter`: Draft or publish a newsletter issue (`n`)\n\
     - `/write-docs`: Write structured documentation (`docs`) with steps, file blocks, `<kbd>`, & accordions\n\
     - `/write-guide`: Write a step-by-step how-to guide (`guides`) with prerequisites, steps, & FAQs\n\
     - `/update-content`: Edit HTML body, metadata, collection, or publish status on an existing entry\n\
     - `/list-content`: List blog posts, newsletters, docs, guides, custom hubs, and collections\n\
     - `/seo-audit`: Audit and optimize SEO titles, meta descriptions, keywords, summaries, and headings\n"
}

/// Active built-in command directive when user invokes a writing/publishing slash command.
pub fn content_command_directive(trimmed: &str) -> Option<String> {
    content_command_directive_with_scope(trimmed, None, None, None)
}

/// Active built-in command directive with optional resolved CMS hub scope (`slug`, `id`, `title`).
pub fn content_command_directive_with_scope(
    trimmed: &str,
    scoped_slug: Option<&str>,
    scoped_id: Option<&str>,
    scoped_title: Option<&str>,
) -> Option<String> {
    let lower = trimmed.trim().to_lowercase();
    let effective_slug = scoped_slug
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .or_else(|| extract_cms_hint_from_command(&lower));

    let scope_note = match effective_slug.as_deref() {
        Some(slug) => {
            let label = scoped_title
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or(slug);
            match scoped_id.map(str::trim).filter(|s| !s.is_empty()) {
                Some(cid) => format!(
                    "Target Hub Scope: **{}** (`content_type: \"{}\"`, `cms_id: \"{}\"`). Note: any `[cms:...]` tag in the user prompt is a scope indicator, NOT a slug/title search term.",
                    label, slug, cid
                ),
                None => format!(
                    "Target Hub Scope: **{}** (`content_type: \"{}\"`). Note: any `[cms:...]` tag in the user prompt is a scope indicator, NOT a slug/title search term.",
                    label, slug
                ),
            }
        }
        None => "Scope: All content hubs (or filter if the user names Blog, Newsletter, Docs, Guides, etc.).".to_string(),
    };

    if lower.starts_with("/write-docs") {
        Some(format!(
            "=== ACTIVE COMMAND DIRECTIVE: /write-docs ===\n\
             The user invoked `/write-docs`. Create rich technical documentation (`content_type: \"docs\"`).\n\
             {}\n\
             Execute `blog_post_create` with `content_type: \"docs\"`, `collection`, `excerpt`, `ai_summary`, and `body_html`.\n\
             =============================================\n\n",
            DOCS_BLUEPRINT
        ))
    } else if lower.starts_with("/write-guide") {
        Some(format!(
            "=== ACTIVE COMMAND DIRECTIVE: /write-guide ===\n\
             The user invoked `/write-guide`. Create a practical step-by-step guide (`content_type: \"guides\"`).\n\
             {}\n\
             Execute `blog_post_create` with `content_type: \"guides\"`, `collection`, `excerpt`, `ai_summary`, `additional_details`, and `body_html`.\n\
             ==============================================\n\n",
            GUIDE_BLUEPRINT
        ))
    } else if lower.starts_with("/write-newsletter") {
        Some(format!(
            "=== ACTIVE COMMAND DIRECTIVE: /write-newsletter ===\n\
             The user invoked `/write-newsletter`. Write an engaging newsletter issue (`content_type: \"n\"`).\n\
             {}\n\
             Execute `blog_post_create` with `content_type: \"n\"`, `excerpt`, `ai_summary`, and `body_html`.\n\
             ===================================================\n\n",
            NEWSLETTER_BLUEPRINT
        ))
    } else if lower.starts_with("/write-blog")
        || lower.starts_with("/draft-post")
        || lower.starts_with("/publish-post")
    {
        let cmd_label = if lower.starts_with("/write-blog") {
            "/write-blog"
        } else {
            "/draft-post"
        };
        let target_bp = effective_slug
            .as_deref()
            .filter(|s| *s != "blog")
            .map(|s| target_blueprint_for_cms_slug(s, scoped_title))
            .unwrap_or_else(|| BLOG_BLUEPRINT.to_string());
        Some(format!(
            "=== ACTIVE COMMAND DIRECTIVE: {} ===\n\
             The user invoked `{}`. {}\n\
             {}\n\
             Execute `blog_post_create` immediately with clean HTML in `body_html`.\n\
             ==============================================\n\n",
            cmd_label, cmd_label, scope_note, target_bp
        ))
    } else if lower.starts_with("/update-content") {
        let extra_bp = effective_slug
            .as_deref()
            .map(|s| format!("\n{}\n", target_blueprint_for_cms_slug(s, scoped_title)))
            .unwrap_or_default();
        Some(format!(
            "=== ACTIVE COMMAND DIRECTIVE: /update-content ===\n\
             The user invoked `/update-content`. {}\n\
             Inspect with `content_list` / `content_get` first if you need the ID, slug, or current HTML, then apply clean HTML updates using `content_update` using the supported TipTap HTML blocks.{}\
             ==================================================\n\n",
            scope_note, extra_bp
        ))
    } else if lower.starts_with("/list-content") {
        let filter_hint = effective_slug
            .as_deref()
            .map(|s| format!("Pass `content_type: \"{}\"` to `content_list` and display collections, status, word count, and URL hints.", s))
            .unwrap_or_else(|| "Call `content_list` and group entries cleanly under Blog, Newsletter, Docs, Guides, and any custom hubs (with collection, status, and URL).".to_string());
        Some(format!(
            "=== ACTIVE COMMAND DIRECTIVE: /list-content ===\n\
             The user invoked `/list-content`. {}\n\
             {}\n\
             ================================================\n\n",
            scope_note, filter_hint
        ))
    } else if lower.starts_with("/seo-audit") {
        Some(format!(
            "=== ACTIVE COMMAND DIRECTIVE: /seo-audit ===\n\
             The user invoked `/seo-audit`. {}\n\
             1. Call `content_list` (with `content_type` if scoped above) to inspect entries, or `content_get` if a specific slug/title is named.\n\
             2. Audit `seo_title` (50–60 chars, primary keyword upfront), `seo_description` (140–160 chars), `seo_keywords`, URL `slug`, `excerpt`, `ai_summary`, and `body_html` heading hierarchy (`<h2>`/`<h3>`, no `<h1>`).\n\
             3. Apply requested fixes (or if clearly asked to fix/optimize) via `content_update`, otherwise present concrete findings + before/after SEO rewrites.\n\
             ============================================\n\n",
            scope_note
        ))
    } else {
        None
    }
}

/// Active command directive for a user-created custom command in the Content domain (or bound to a CMS hub).
pub fn custom_content_command_directive(
    slash: &str,
    name: &str,
    description: Option<&str>,
    prompt_template: Option<&str>,
    cms_id: Option<&str>,
    cms_slug: Option<&str>,
    cms_title: Option<&str>,
) -> String {
    let mut out = format!(
        "=== ACTIVE CUSTOM COMMAND: {} ({}) ===\n",
        name.trim(),
        slash.trim()
    );

    if let Some(desc) = description.map(str::trim).filter(|s| !s.is_empty()) {
        out.push_str(&format!("- Purpose: {}\n", desc));
    }

    if let Some(slug) = cms_slug.map(str::trim).filter(|s| !s.is_empty()) {
        let label = cms_title.map(str::trim).filter(|s| !s.is_empty()).unwrap_or(slug);
        match cms_id.map(str::trim).filter(|s| !s.is_empty()) {
            Some(cid) => out.push_str(&format!(
                "- Target Hub: **{}** — pass `content_type: \"{}\"` and `cms_id: \"{}\"` when calling `blog_post_create`, `content_list`, `content_get`, or `content_update` (unless the user explicitly targets another hub).\n",
                label, slug, cid
            )),
            None => out.push_str(&format!(
                "- Target Hub: **{}** — pass `content_type: \"{}\"` to content tools.\n",
                label, slug
            )),
        }
        out.push_str(&target_blueprint_for_cms_slug(slug, cms_title));
        out.push('\n');
    } else {
        out.push_str("- Hub Scope: Flexible across all content hubs (Blog, Newsletter, Docs, Guides, or user-created hubs) — pass the matching `content_type` or `cms_id` if creating/listing/updating.\n");
    }

    if let Some(tpl) = prompt_template.map(str::trim).filter(|s| !s.is_empty()) {
        let stripped = tpl
            .strip_prefix(slash.trim())
            .unwrap_or(tpl)
            .trim();
        if !stripped.is_empty() {
            out.push_str(&format!("- Custom Command Template Guidance:\n  {}\n", stripped));
        }
    }

    out.push_str("===========================================\n\n");
    out
}

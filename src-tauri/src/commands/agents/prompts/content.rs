// src-tauri/src/commands/agents/prompts/content.rs
//
// Prompt directives and command instructions for Content, Articles, and Blog domain.

/// Content domain module prompt.
pub fn content_domain_prompt() -> &'static str {
    "=== CONTENT & BLOG MODULE ===\n\
     - Create marketing articles and announcements using `blog_post_create`.\n\
     =============================\n\n"
}

/// Commands directory list for content domain.
pub fn content_commands_directory() -> &'static str {
    "- `/draft-post`: Draft a marketing blog post\n"
}


// src-tauri/src/commands/agents/tools/content.rs
// Content Domain Tools: Multi-hub CMS publishing, collections, ordering, and rich TipTap/Docs HTML support.
//
// HARD RULE: touches active profile's UserDB only (&TursoConn). Zero Central DB calls.
// Never performs physical DELETE FROM — deletes always soft-archive (`archived = 1`).

use super::ToolCtx;
use crate::db::turso::TursoConn;
use crate::turso_params;
use serde_json::{json, Value};
use uuid::Uuid;

struct CanonicalCmsHub {
    id: &'static str,
    slug: &'static str,
    title: &'static str,
    description: &'static str,
    category_id: &'static str,
}

const CANONICAL_CMS_HUBS: &[CanonicalCmsHub] = &[
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000032", slug: "docs", title: "Docs", description: "Documentation and Support", category_id: "cat_32" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000035", slug: "blog", title: "Blog", description: "Read the latest blog", category_id: "cat_35" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000036", slug: "guides", title: "Guides", description: "Share guides to your subscribers", category_id: "cat_36" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000037", slug: "notes", title: "Notes", description: "Share Notes with audience", category_id: "cat_37" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000020", slug: "n", title: "Newsletter", description: "Newsletter subscriptions", category_id: "cat_20" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000038", slug: "skills", title: "Skills", description: "Highlight your Skills", category_id: "cat_38" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000039", slug: "prompt", title: "Prompt", description: "Share AI Prompts", category_id: "cat_39" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000040", slug: "compare", title: "Compare", description: "Compare options", category_id: "cat_40" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000041", slug: "alternative", title: "Alternative", description: "List alternatives", category_id: "cat_41" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000002", slug: "tools", title: "Tools", description: "Tools and Resources", category_id: "cat_2" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000051", slug: "ai-tools", title: "AI Tools", description: "AI tools and software", category_id: "cat_51" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000046", slug: "videos", title: "Videos", description: "Video content and library", category_id: "cat_46" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000048", slug: "podcast", title: "Podcast", description: "Podcast episodes and shows", category_id: "cat_48" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000045", slug: "posts", title: "Posts", description: "Short posts and updates", category_id: "cat_45" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000052", slug: "changelog", title: "Changelog", description: "Product updates and release notes", category_id: "cat_52" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000053", slug: "use-cases", title: "Use Cases", description: "Real-world use cases and workflows", category_id: "cat_53" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000054", slug: "solutions", title: "Solutions", description: "Industry and role-based solutions", category_id: "cat_54" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000034", slug: "forms", title: "Forms", description: "Fill the form", category_id: "cat_34" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000027", slug: "listing", title: "Listing", description: "Real estate or item listings", category_id: "cat_27" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000030", slug: "booking", title: "Booking", description: "Schedule appointments", category_id: "cat_30" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000021", slug: "sponsorship", title: "Sponsorship", description: "Sponsorship opportunities", category_id: "cat_21" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000022", slug: "meetings", title: "Meetings", description: "Schedule meetings", category_id: "cat_22" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000042", slug: "community", title: "Community", description: "Join our community", category_id: "cat_42" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000047", slug: "page", title: "Pages", description: "Custom pages", category_id: "cat_47" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000006", slug: "shop", title: "Shop", description: "Shop List", category_id: "cat_6" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000005", slug: "store", title: "Store", description: "Store List", category_id: "cat_5" },
];

/// Hardcoded fallback lookup mapping a CMS `id`, `slug`, `title`, `category_id`, or alias
/// to `(id, slug, title)`. User-created custom hubs are resolved first from the `cms` table.
pub fn canonical_cms_by_id_or_slug(needle: &str) -> Option<(&'static str, &'static str, &'static str)> {
    let trimmed = needle.trim();
    if trimmed.is_empty() {
        return None;
    }
    if let Some(hub) = CANONICAL_CMS_HUBS.iter().find(|c| {
        c.id.eq_ignore_ascii_case(trimmed)
            || c.slug.eq_ignore_ascii_case(trimmed)
            || c.title.eq_ignore_ascii_case(trimmed)
            || c.category_id.eq_ignore_ascii_case(trimmed)
    }) {
        return Some((hub.id, hub.slug, hub.title));
    }
    let normalized = normalize_content_type_alias(trimmed);
    CANONICAL_CMS_HUBS
        .iter()
        .find(|c| c.slug.eq_ignore_ascii_case(&normalized))
        .map(|hub| (hub.id, hub.slug, hub.title))
}

#[derive(Debug, Clone)]
pub struct ResolvedCmsHub {
    pub cms_id: String,
    pub slug: String,
    pub title: String,
    pub category_id: String,
}

#[derive(Debug, Clone)]
pub struct ResolvedCollection {
    pub id: String,
    pub title: String,
    pub slug: String,
}

pub fn normalize_content_type_alias(raw: &str) -> String {
    let normalized = raw.trim().to_lowercase();
    match normalized.as_str() {
        "" | "blog" | "post" | "article" | "articles" | "blog-post" | "blog_post" => "blog".to_string(),
        "doc" | "docs" | "documentation" | "help" | "help-center" | "help_center" | "kb" | "knowledge-base" => "docs".to_string(),
        "guide" | "guides" | "tutorial" | "tutorials" | "howto" | "how-to" | "walkthrough" | "playbook" => "guides".to_string(),
        "note" | "notes" | "til" | "memo" => "notes".to_string(),
        "changelog" | "changelogs" | "release-notes" => "changelog".to_string(),
        "use-case" | "use-cases" | "use_cases" | "usecases" => "use-cases".to_string(),
        "solution" | "solutions" => "solutions".to_string(),
        "n" | "newsletter" | "newsletters" | "digest" | "issue" => "n".to_string(),
        "skill" | "skills" => "skills".to_string(),
        "prompt" | "prompts" => "prompt".to_string(),
        "compare" | "comparison" | "comparisons" | "vs" => "compare".to_string(),
        "alternative" | "alternatives" => "alternative".to_string(),
        "tool" | "tools" | "resource" | "resources" => "tools".to_string(),
        "ai-tool" | "ai-tools" | "aitool" | "aitools" => "ai-tools".to_string(),
        "video" | "videos" => "videos".to_string(),
        "podcast" | "podcasts" | "episode" | "episodes" => "podcast".to_string(),
        "short-post" | "short-posts" | "posts" | "micro" => "posts".to_string(),
        "form" | "forms" => "forms".to_string(),
        "listing" | "listings" => "listing".to_string(),
        "booking" | "bookings" => "booking".to_string(),
        "sponsorship" | "sponsorships" => "sponsorship".to_string(),
        "meeting" | "meetings" => "meetings".to_string(),
        "community" => "community".to_string(),
        "page" | "pages" => "page".to_string(),
        other => other.to_string(),
    }
}

pub fn slugify_clean(input: &str) -> String {
    let raw: String = input
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let joined = raw
        .split('-')
        .filter(|s| !s.is_empty())
        .collect::<Vec<&str>>()
        .join("-");
    if joined.len() > 80 {
        joined[..80].trim_end_matches('-').to_string()
    } else {
        joined
    }
}

fn escape_basic_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

/// Ensures stored article HTML is clean HTML:
/// - Preserves any intentional HTML markup as-is (trimmed)
/// - Converts plain text (with zero HTML tags) into clean `<p>...</p>` paragraphs
pub fn ensure_html_body(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let lower = trimmed.to_lowercase();
    let looks_like_html = [
        "<p", "<h2", "<h3", "<h4", "<h1", "<div", "<ul", "<ol", "<pre",
        "<blockquote", "<table", "<img", "<video", "<iframe", "<hr",
    ]
    .iter()
    .any(|tag| lower.contains(tag));

    if looks_like_html {
        return trimmed.to_string();
    }

    trimmed
        .split("\n\n")
        .map(str::trim)
        .filter(|block| !block.is_empty())
        .map(|block| format!("<p>{}</p>", escape_basic_html(block).replace('\n', "<br />")))
        .collect::<Vec<_>>()
        .join("\n")
}

/// Computes `(word_count, reading_time_mins)` after stripping HTML tags.
pub fn compute_word_count_and_read_time(html: &str) -> (i64, i64) {
    let mut text = String::with_capacity(html.len());
    let mut in_tag = false;
    for ch in html.chars() {
        match ch {
            '<' => {
                in_tag = true;
                text.push(' ');
            }
            '>' => {
                in_tag = false;
                text.push(' ');
            }
            _ if !in_tag => text.push(ch),
            _ => {}
        }
    }
    let decoded = text
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'");
    let words = decoded.split_whitespace().count() as i64;
    if words == 0 {
        (0, 0)
    } else {
        (words, std::cmp::max(1, (words + 199) / 200))
    }
}

/// Normalizes `additional_details` into a JSON array of `{"key": ..., "value": ...}` strings.
pub fn normalize_additional_details(raw: Option<&Value>) -> String {
    let mut items: Vec<Value> = Vec::new();
    let push_entry = |k: String, v: String, out: &mut Vec<Value>| {
        let kk = k.trim().to_string();
        let vv = v.trim().to_string();
        if !kk.is_empty() || !vv.is_empty() {
            out.push(json!({ "key": kk, "value": vv }));
        }
    };

    let parse_arr = |arr: &[Value], out: &mut Vec<Value>| {
        for el in arr {
            if let Some(obj) = el.as_object() {
                let k = obj
                    .get("key")
                    .or_else(|| obj.get("label"))
                    .or_else(|| obj.get("name"))
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .to_string();
                let v = match obj.get("value") {
                    Some(Value::String(s)) => s.clone(),
                    Some(Value::Number(n)) => n.to_string(),
                    Some(Value::Bool(b)) => b.to_string(),
                    _ => String::new(),
                };
                push_entry(k, v, out);
            }
        }
    };

    if let Some(val) = raw {
        match val {
            Value::Array(arr) => parse_arr(arr, &mut items),
            Value::Object(map) => {
                for (k, v) in map {
                    let vs = match v {
                        Value::String(s) => s.clone(),
                        Value::Number(n) => n.to_string(),
                        Value::Bool(b) => b.to_string(),
                        _ => v.to_string(),
                    };
                    push_entry(k.clone(), vs, &mut items);
                }
            }
            Value::String(s) => {
                if let Ok(parsed) = serde_json::from_str::<Value>(s.trim()) {
                    return normalize_additional_details(Some(&parsed));
                }
            }
            _ => {}
        }
    }

    serde_json::to_string(&items).unwrap_or_else(|_| "[]".to_string())
}

/// Normalizes `faqs` input (JSON array, object, or stringified JSON) for storage in `content.faqs`.
fn normalize_faqs_json(raw: Option<&Value>) -> String {
    match raw {
        Some(Value::String(s)) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                "{}".to_string()
            } else if serde_json::from_str::<Value>(trimmed).is_ok() {
                trimmed.to_string()
            } else {
                "{}".to_string()
            }
        }
        Some(v @ (Value::Array(_) | Value::Object(_))) => {
            serde_json::to_string(v).unwrap_or_else(|_| "{}".to_string())
        }
        _ => "{}".to_string(),
    }
}

/// Look up an existing collection row by ID, slug, or title (optionally scoped to a hub category).
async fn find_existing_collection(
    conn: &TursoConn,
    profile_id: &str,
    needle: &str,
    category_id: Option<&str>,
    cms_slug: Option<&str>,
) -> Result<ResolvedCollection, String> {
    let trimmed = needle.trim();
    if trimmed.is_empty() {
        return Err("Collection ID, slug, or title cannot be empty".into());
    }
    let mut rows = conn
        .query(
            "SELECT id, title, slug
             FROM collections
             WHERE (profile_id = ?1 OR profile_id IS NULL)
               AND (id = ?2 OR LOWER(slug) = LOWER(?2) OR LOWER(title) = LOWER(?2))
               AND (?3 IS NULL OR category_id = ?3 OR LOWER(COALESCE(category_slug, '')) = LOWER(COALESCE(?4, '')))
             ORDER BY
               CASE WHEN id = ?2 THEN 0 WHEN LOWER(slug) = LOWER(?2) THEN 1 ELSE 2 END,
               CASE WHEN profile_id = ?1 THEN 0 ELSE 1 END
             LIMIT 1",
            turso_params![profile_id, trimmed, category_id, cms_slug],
        )
        .await
        .map_err(|e| format!("Failed looking up collection '{}': {e}", trimmed))?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        return Ok(ResolvedCollection {
            id: row.get(0).unwrap_or_default(),
            title: row.get(1).unwrap_or_default(),
            slug: row.get(2).unwrap_or_default(),
        });
    }

    Err(format!("Collection '{}' not found for this profile", trimmed))
}

fn parse_boolish_flag(val: Option<&Value>) -> Option<i64> {
    let v = val?;
    if let Some(b) = v.as_bool() {
        return Some(if b { 1 } else { 0 });
    }
    if let Some(n) = v.as_i64() {
        return Some(if n != 0 { 1 } else { 0 });
    }
    if let Some(s) = v.as_str() {
        let l = s.trim().to_lowercase();
        return match l.as_str() {
            "true" | "1" | "yes" | "publish" | "published" | "live" => Some(1),
            "false" | "0" | "no" | "draft" | "unpublished" => Some(0),
            _ => None,
        };
    }
    None
}

fn parse_published_from_args(args: &Value, default_val: i64) -> i64 {
    if let Some(p) = parse_boolish_flag(args.get("published")) {
        return p;
    }
    if let Some(p) = parse_boolish_flag(args.get("status")) {
        return p;
    }
    default_val
}

fn optional_trimmed_string(args: &Value, keys: &[&str]) -> Option<String> {
    for key in keys {
        if let Some(s) = args.get(*key).and_then(Value::as_str) {
            let trimmed = s.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn build_public_url_hint(cms_slug: &str, slug: &str, collection_slug: Option<&str>) -> String {
    if cms_slug == "docs" || cms_slug == "guides" {
        let col = collection_slug
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("general");
        format!("/{}/{}/{}", cms_slug, col, slug)
    } else {
        format!("/{}/{}", cms_slug, slug)
    }
}

async fn query_cms_hub_row(
    conn: &TursoConn,
    profile_id: &str,
    needle: &str,
) -> Result<Option<ResolvedCmsHub>, String> {
    let mut rows = conn
        .query(
            "SELECT id, slug, title, COALESCE(category_id, ''), profile_id
             FROM cms
             WHERE (profile_id = ?1 OR profile_id IS NULL)
               AND (LOWER(id) = LOWER(?2) OR LOWER(slug) = LOWER(?2) OR LOWER(title) = LOWER(?2) OR LOWER(category_id) = LOWER(?2))
             ORDER BY CASE WHEN profile_id = ?1 THEN 0 ELSE 1 END
             LIMIT 1",
            turso_params![profile_id, needle],
        )
        .await
        .map_err(|e| format!("Failed querying CMS hubs: {e}"))?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).unwrap_or_default();
        let slug: String = row.get(1).unwrap_or_default();
        let title: String = row.get(2).unwrap_or_default();
        let mut category_id: String = row.get(3).unwrap_or_default();
        let row_profile: Option<String> = row.get::<Option<String>>(4).unwrap_or(None);

        if row_profile.is_none() && !id.is_empty() {
            let _ = conn
                .execute(
                    "UPDATE cms SET profile_id = ?1 WHERE id = ?2 AND profile_id IS NULL",
                    turso_params![profile_id, id.clone()],
                )
                .await;
        }

        if category_id.is_empty() {
            if let Some(canonical) = CANONICAL_CMS_HUBS
                .iter()
                .find(|c| c.slug.eq_ignore_ascii_case(&slug) || c.id.eq_ignore_ascii_case(&id))
            {
                category_id = canonical.category_id.to_string();
            }
        }

        return Ok(Some(ResolvedCmsHub {
            cms_id: id,
            slug,
            title,
            category_id,
        }));
    }

    Ok(None)
}

/// Resolves the target CMS hub for a given `content_type` / `cms_slug`.
/// Queries active profile's `cms` table first, claiming/seeding canonical hubs as needed so
/// desktop CMS dashboards (`cms_id`) and public web routes (`category_id` & `cms_id`) both work.
pub async fn resolve_cms_hub(
    conn: &TursoConn,
    profile_id: &str,
    requested_type: Option<&str>,
) -> Result<ResolvedCmsHub, String> {
    let raw = requested_type.unwrap_or("blog").trim();
    let normalized = normalize_content_type_alias(raw);

    if let Some(found) = query_cms_hub_row(conn, profile_id, &normalized).await? {
        return Ok(found);
    }
    if !raw.is_empty() && raw != normalized {
        if let Some(found) = query_cms_hub_row(conn, profile_id, raw).await? {
            return Ok(found);
        }
    }

    if let Some(canonical) = CANONICAL_CMS_HUBS.iter().find(|c| {
        c.slug.eq_ignore_ascii_case(&normalized)
            || c.id.eq_ignore_ascii_case(&normalized)
            || c.title.eq_ignore_ascii_case(&normalized)
            || c.category_id.eq_ignore_ascii_case(&normalized)
    }) {
        let _ = conn
            .execute(
                "INSERT OR IGNORE INTO cms (id, profile_id, title, slug, description, category_id)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                turso_params![
                    canonical.id,
                    profile_id,
                    canonical.title,
                    canonical.slug,
                    canonical.description,
                    canonical.category_id
                ],
            )
            .await;

        if let Some(found) = query_cms_hub_row(conn, profile_id, canonical.slug).await? {
            return Ok(found);
        }

        return Ok(ResolvedCmsHub {
            cms_id: canonical.id.to_string(),
            slug: canonical.slug.to_string(),
            title: canonical.title.to_string(),
            category_id: canonical.category_id.to_string(),
        });
    }

    Err(format!(
        "Unknown content_type '{}'. Supported types include: blog, docs, guides, notes, n (newsletter), skills, prompt, compare, alternative, tools, ai-tools, videos, podcast, posts, changelog, use-cases, solutions",
        raw
    ))
}

async fn ensure_unique_content_slug(
    conn: &TursoConn,
    profile_id: &str,
    category_id: &str,
    base_slug: &str,
    exclude_id: Option<&str>,
) -> Result<String, String> {
    let clean_base = {
        let s = slugify_clean(base_slug);
        if s.is_empty() {
            format!("item-{}", &Uuid::new_v4().to_string().replace('-', "")[..6])
        } else {
            s
        }
    };

    let mut candidate = clean_base.clone();
    for attempt in 1..=25u32 {
        let mut rows = conn
            .query(
                "SELECT id FROM content
                 WHERE profile_id = ?1 AND category_id = ?2 AND slug = ?3
                   AND (?4 IS NULL OR id != ?4)
                 LIMIT 1",
                turso_params![profile_id, category_id, candidate.clone(), exclude_id],
            )
            .await
            .map_err(|e| format!("Failed checking content slug uniqueness: {e}"))?;

        if rows.next().await.map_err(|e| e.to_string())?.is_none() {
            return Ok(candidate);
        }
        candidate = format!("{}-{}", clean_base, attempt + 1);
    }

    Ok(format!(
        "{}-{}",
        clean_base,
        &Uuid::new_v4().to_string().replace('-', "")[..6]
    ))
}

async fn ensure_unique_collection_slug(
    conn: &TursoConn,
    profile_id: &str,
    base_slug: &str,
    cms_slug: &str,
    exclude_id: Option<&str>,
) -> Result<String, String> {
    let clean_base = {
        let s = slugify_clean(base_slug);
        if s.is_empty() {
            format!("collection-{}", &Uuid::new_v4().to_string().replace('-', "")[..5])
        } else {
            s
        }
    };

    let mut candidate = clean_base.clone();
    for attempt in 1..=25u32 {
        let mut rows = conn
            .query(
                "SELECT id FROM collections
                 WHERE (profile_id = ?1 OR profile_id IS NULL) AND slug = ?2
                   AND (?3 IS NULL OR id != ?3)
                 LIMIT 1",
                turso_params![profile_id, candidate.clone(), exclude_id],
            )
            .await
            .map_err(|e| format!("Failed checking collection slug uniqueness: {e}"))?;

        if rows.next().await.map_err(|e| e.to_string())?.is_none() {
            return Ok(candidate);
        }
        candidate = if attempt == 1 && !cms_slug.is_empty() && !clean_base.ends_with(cms_slug) {
            format!("{}-{}", clean_base, cms_slug)
        } else {
            format!("{}-{}", clean_base, attempt + 1)
        };
    }

    Ok(format!(
        "{}-{}",
        clean_base,
        &Uuid::new_v4().to_string().replace('-', "")[..5]
    ))
}

/// Resolves an existing collection scoped cleanly to the same CMS category,
/// or creates a new profile collection when a human collection name is provided.
async fn resolve_or_create_collection(
    conn: &TursoConn,
    profile_id: &str,
    category_id: &str,
    cms_slug: &str,
    collection_arg: &str,
    parent_id: Option<&str>,
    collection_order: Option<i64>,
) -> Result<ResolvedCollection, String> {
    let trimmed = collection_arg.trim();
    if trimmed.is_empty() {
        return Err("Collection name or ID cannot be empty".into());
    }

    let mut rows = conn
        .query(
            "SELECT id, title, slug, parent_id
             FROM collections
             WHERE (profile_id = ?1 OR profile_id IS NULL)
               AND COALESCE(archived, 0) = 0
               AND COALESCE(is_active, 1) = 1
               AND (id = ?2 OR LOWER(slug) = LOWER(?2) OR LOWER(title) = LOWER(?2))
               AND (category_id = ?3 OR LOWER(COALESCE(category_slug, '')) = LOWER(?4) OR (category_id IS NULL AND category_slug IS NULL))
             ORDER BY
               CASE WHEN category_id = ?3 THEN 0 WHEN LOWER(COALESCE(category_slug, '')) = LOWER(?4) THEN 1 ELSE 2 END,
               CASE WHEN profile_id = ?1 THEN 0 ELSE 1 END
             LIMIT 1",
            turso_params![profile_id, trimmed, category_id, cms_slug],
        )
        .await
        .map_err(|e| format!("Failed resolving collection '{}': {e}", trimmed))?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let col_id: String = row.get(0).unwrap_or_default();
        let existing_parent: Option<String> = row.get(3).unwrap_or(None);
        if let Some(pid) = parent_id {
            if !pid.is_empty() && existing_parent.as_deref().unwrap_or("").is_empty() && pid != col_id {
                let _ = conn.execute(
                    "UPDATE collections SET parent_id = ?1 WHERE id = ?2",
                    turso_params![pid, col_id.clone()],
                ).await;
            }
        }
        if let Some(ord) = collection_order {
            let _ = conn.execute(
                "UPDATE collections SET order_index = ?1, sort_order = ?1 WHERE id = ?2",
                turso_params![ord, col_id.clone()],
            ).await;
        }
        return Ok(ResolvedCollection {
            id: col_id,
            title: row.get(1).unwrap_or_default(),
            slug: row.get(2).unwrap_or_default(),
        });
    }

    // If caller passed a raw collection ID that doesn't exist, don't synthesize an ugly ID-titled collection
    if trimmed.starts_with("col_") && !trimmed.contains(' ') {
        return Err(format!("Collection with ID '{}' not found for hub '{}'", trimmed, cms_slug));
    }

    let new_id = format!("col_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let unique_slug = ensure_unique_collection_slug(conn, profile_id, trimmed, cms_slug, None).await?;
    let ord = collection_order.unwrap_or(0);

    conn.execute(
        "INSERT INTO collections
           (id, profile_id, parent_id, title, slug, category_id, category_slug, is_active, archived, sort_order, order_index)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, 0, ?8, ?8)",
        turso_params![
            new_id.clone(),
            profile_id,
            parent_id,
            trimmed,
            unique_slug.clone(),
            category_id,
            cms_slug,
            ord
        ],
    )
    .await
    .map_err(|e| format!("Failed creating collection '{}': {e}", trimmed))?;

    Ok(ResolvedCollection {
        id: new_id,
        title: trimmed.to_string(),
        slug: unique_slug,
    })
}

/// Create or publish rich HTML content into any BusinessKit CMS hub (`blog`, `docs`, `guides`,
/// `notes`, `n`, `compare`, `alternative`, `prompt`, `skills`, `tools`, `podcast`, `videos`, etc.).
pub async fn blog_post_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    super::helpers::run_idempotent_write(ctx, "blog_post_create", &args, || {
        blog_post_create_impl(args.clone(), ctx)
    })
    .await
}

async fn blog_post_create_impl(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let title = args
        .get("title")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: title")?;

    let raw_body = args
        .get("body_html")
        .or_else(|| args.get("html"))
        .or_else(|| args.get("content"))
        .or_else(|| args.get("body_or_brief"))
        .or_else(|| args.get("body"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: body_html (or body_or_brief)")?;

    let requested_type = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type", "hub"]);
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let hub = resolve_cms_hub(conn, profile_id, requested_type.as_deref()).await?;

    let body_html = ensure_html_body(raw_body);
    let (word_count, reading_time_mins) = compute_word_count_and_read_time(&body_html);

    let requested_slug = optional_trimmed_string(&args, &["slug"]).unwrap_or_else(|| title.to_string());
    let clean_slug = ensure_unique_content_slug(conn, profile_id, &hub.category_id, &requested_slug, None).await?;

    let parent_order = args
        .get("parent_collection_order")
        .or_else(|| args.get("collection_parent_order"))
        .and_then(Value::as_i64);
    let parent_arg = optional_trimmed_string(&args, &["collection_parent", "parent_collection", "parent_id"]);
    let resolved_parent_id = if let Some(ref p_arg) = parent_arg {
        let p_col = resolve_or_create_collection(conn, profile_id, &hub.category_id, &hub.slug, p_arg, None, parent_order).await?;
        Some(p_col.id)
    } else {
        None
    };

    let col_order = args
        .get("collection_order")
        .or_else(|| args.get("collection_order_index"))
        .and_then(Value::as_i64);
    let collection_arg = optional_trimmed_string(&args, &["collection", "collection_id"]);
    let resolved_col = if let Some(ref c_arg) = collection_arg {
        Some(resolve_or_create_collection(conn, profile_id, &hub.category_id, &hub.slug, c_arg, resolved_parent_id.as_deref(), col_order).await?)
    } else {
        None
    };

    let post_id = format!("post_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let published = parse_published_from_args(&args, 0);
    let hidden = parse_boolish_flag(args.get("hidden")).unwrap_or(0);
    let hide_author = parse_boolish_flag(args.get("hide_author")).unwrap_or(0);

    let order_index = args
        .get("order_index")
        .or_else(|| args.get("order"))
        .and_then(Value::as_i64)
        .unwrap_or(0);

    let subtitle = optional_trimmed_string(&args, &["subtitle"]);
    let excerpt = optional_trimmed_string(&args, &["excerpt", "description"]);
    let ai_summary = optional_trimmed_string(&args, &["ai_summary"]);
    let hero_image_url = optional_trimmed_string(&args, &["hero_image_url"]);
    let media_id = optional_trimmed_string(&args, &["media_id"]);
    let cta_button_text = optional_trimmed_string(&args, &["cta_button_text"]);
    let cta_button_url = optional_trimmed_string(&args, &["cta_button_url"]);
    let additional_details = normalize_additional_details(args.get("additional_details"));
    let faqs = normalize_faqs_json(args.get("faqs").or_else(|| args.get("faq")));
    let seo_title = optional_trimmed_string(&args, &["seo_title"]);
    let seo_description = optional_trimmed_string(&args, &["seo_description", "description"]);
    let seo_keywords = optional_trimmed_string(&args, &["seo_keywords"]);
    let date = optional_trimmed_string(&args, &["date"]);

    let collection_id = resolved_col.as_ref().map(|c| c.id.clone());

    conn.execute(
        "INSERT INTO content
           (id, cms_id, category_id, collection_id, profile_id, user_id, updated_by, media_id,
            slug, title, subtitle, excerpt, content, hero_image_url, cta_button_text, cta_button_url,
            additional_details, sections, hide_default_sections, published, hidden, archived,
            hide_author, faqs, ai_summary, seo_title, seo_description, seo_keywords, date,
            word_count, reading_time_mins, order_index, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7,
                 ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15,
                 ?16, '[]', 0, ?17, ?18, 0,
                 ?19, ?20, ?21, ?22, ?23, ?24, ?25,
                 ?26, ?27, ?28, strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'))",
        turso_params![
            post_id.clone(),
            hub.cms_id.clone(),
            hub.category_id.clone(),
            collection_id.clone(),
            profile_id,
            ctx.agent_user_id.clone(),
            media_id,
            clean_slug.clone(),
            title,
            subtitle.clone(),
            excerpt,
            body_html,
            hero_image_url,
            cta_button_text,
            cta_button_url,
            additional_details,
            published,
            hidden,
            hide_author,
            faqs,
            ai_summary,
            seo_title,
            seo_description,
            seo_keywords,
            date.clone(),
            word_count,
            reading_time_mins,
            order_index
        ],
    )
    .await
    .map_err(|e| format!("Failed creating content entry: {e}"))?;

    let public_url_hint = build_public_url_hint(
        &hub.slug,
        &clean_slug,
        resolved_col.as_ref().map(|c| c.slug.as_str()),
    );

    Ok(json!({
        "id": post_id,
        "post_id": post_id,
        "cms_id": hub.cms_id,
        "cms_slug": hub.slug,
        "category_id": hub.category_id,
        "collection_id": collection_id,
        "collection_title": resolved_col.as_ref().map(|c| c.title.clone()),
        "collection_slug": resolved_col.as_ref().map(|c| c.slug.clone()),
        "title": title,
        "subtitle": subtitle,
        "slug": clean_slug,
        "status": if published == 1 { "published" } else { "draft" },
        "order_index": order_index,
        "date": date,
        "word_count": word_count,
        "reading_time_mins": reading_time_mins,
        "public_url_hint": public_url_hint
    }))
}

/// List content items for the active profile with pagination, filters, collections, and CMS hubs.
pub async fn content_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let filter_type = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type", "hub"]);
    let filter_col_arg = optional_trimmed_string(&args, &["collection", "collection_id", "collection_slug"]);
    let search_arg = optional_trimmed_string(&args, &["search", "query", "q"]);
    let published_only = parse_boolish_flag(args.get("published_only")).unwrap_or(0) == 1;
    let include_archived = parse_boolish_flag(args.get("include_archived")).unwrap_or(0) == 1;
    let limit = args
        .get("limit")
        .and_then(Value::as_i64)
        .unwrap_or(50)
        .clamp(1, 500);
    let offset = args
        .get("offset")
        .and_then(Value::as_i64)
        .unwrap_or(0)
        .max(0);

    let resolved_hub = if let Some(ref ft) = filter_type {
        Some(resolve_cms_hub(conn, profile_id, Some(ft)).await?)
    } else {
        None
    };

    let (filter_cms_id, filter_cat_id) = match &resolved_hub {
        Some(h) => (Some(h.cms_id.clone()), Some(h.category_id.clone())),
        None => (None, None),
    };

    let resolved_col_id = if let Some(ref c_arg) = filter_col_arg {
        let col = find_existing_collection(
            conn,
            profile_id,
            c_arg,
            filter_cat_id.as_deref(),
            resolved_hub.as_ref().map(|h| h.slug.as_str()),
        )
        .await?;
        Some(col.id)
    } else {
        None
    };

    let search_like = search_arg.as_ref().map(|s| format!("%{}%", s.to_lowercase()));
    let pub_flag = if published_only { 1i64 } else { 0i64 };
    let arch_flag = if include_archived { 1i64 } else { 0i64 };

    let mut count_rows = conn
        .query(
            "SELECT COUNT(*)
             FROM content a
             WHERE a.profile_id = ?1
               AND (?2 = 1 OR COALESCE(a.archived, 0) = 0)
               AND (?3 IS NULL OR a.cms_id = ?3 OR a.category_id = ?4)
               AND (?5 = 0 OR a.published = 1)
               AND (?6 IS NULL OR a.collection_id = ?6)
               AND (?7 IS NULL OR LOWER(a.title) LIKE ?7 OR LOWER(a.slug) LIKE ?7 OR LOWER(COALESCE(a.excerpt, '')) LIKE ?7 OR LOWER(COALESCE(a.seo_description, '')) LIKE ?7)",
            turso_params![
                profile_id,
                arch_flag,
                filter_cms_id.clone(),
                filter_cat_id.clone(),
                pub_flag,
                resolved_col_id.clone(),
                search_like.clone()
            ],
        )
        .await
        .map_err(|e| format!("Failed counting content: {e}"))?;
    let total: i64 = match count_rows.next().await.map_err(|e| e.to_string())? {
        Some(r) => r.get(0).unwrap_or(0),
        None => 0,
    };

    let mut rows = conn
        .query(
            "SELECT a.id, a.title, a.slug, a.subtitle, a.excerpt, a.seo_title, a.seo_description,
                    a.ai_summary, a.published, a.hidden, COALESCE(a.archived, 0), a.word_count,
                    a.reading_time_mins, a.cms_id, a.category_id, a.collection_id, a.date,
                    a.created_at, a.updated_at, h.slug, c.title, c.slug, COALESCE(a.order_index, 0)
             FROM content a
             LEFT JOIN cms h ON h.id = a.cms_id
             LEFT JOIN collections c ON c.id = a.collection_id
             WHERE a.profile_id = ?1
               AND (?2 = 1 OR COALESCE(a.archived, 0) = 0)
               AND (?3 IS NULL OR a.cms_id = ?3 OR a.category_id = ?4)
               AND (?5 = 0 OR a.published = 1)
               AND (?6 IS NULL OR a.collection_id = ?6)
               AND (?7 IS NULL OR LOWER(a.title) LIKE ?7 OR LOWER(a.slug) LIKE ?7 OR LOWER(COALESCE(a.excerpt, '')) LIKE ?7 OR LOWER(COALESCE(a.seo_description, '')) LIKE ?7)
             ORDER BY COALESCE(a.order_index, 0) ASC, a.created_at ASC, a.title ASC
             LIMIT ?8 OFFSET ?9",
            turso_params![
                profile_id,
                arch_flag,
                filter_cms_id,
                filter_cat_id.clone(),
                pub_flag,
                resolved_col_id,
                search_like,
                limit,
                offset
            ],
        )
        .await
        .map_err(|e| format!("Failed listing content: {e}"))?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).unwrap_or_default();
        let title: String = row.get(1).unwrap_or_default();
        let slug: String = row.get(2).unwrap_or_default();
        let subtitle: Option<String> = row.get(3).unwrap_or(None);
        let excerpt: Option<String> = row.get(4).unwrap_or(None);
        let seo_title: Option<String> = row.get(5).unwrap_or(None);
        let seo_description: Option<String> = row.get(6).unwrap_or(None);
        let ai_summary: Option<String> = row.get(7).unwrap_or(None);
        let published: i64 = row.get(8).unwrap_or(0);
        let hidden: i64 = row.get(9).unwrap_or(0);
        let archived: i64 = row.get(10).unwrap_or(0);
        let word_count: Option<i64> = row.get(11).unwrap_or(None);
        let reading_time_mins: Option<i64> = row.get(12).unwrap_or(None);
        let cms_id: Option<String> = row.get(13).unwrap_or(None);
        let category_id: Option<String> = row.get(14).unwrap_or(None);
        let collection_id: Option<String> = row.get(15).unwrap_or(None);
        let date: Option<String> = row.get(16).unwrap_or(None);
        let created_at: String = row.get(17).unwrap_or_default();
        let updated_at: String = row.get(18).unwrap_or_default();
        let cms_slug: Option<String> = row.get(19).unwrap_or(None);
        let collection_title: Option<String> = row.get(20).unwrap_or(None);
        let collection_slug: Option<String> = row.get(21).unwrap_or(None);
        let order_index: i64 = row.get(22).unwrap_or(0);

        let description = seo_description
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .or_else(|| excerpt.clone());

        let effective_hub_slug = cms_slug.clone().unwrap_or_else(|| "blog".to_string());
        items.push(json!({
            "id": id,
            "title": title,
            "slug": slug,
            "subtitle": subtitle,
            "description": description,
            "excerpt": excerpt,
            "seo_title": seo_title,
            "seo_description": seo_description,
            "ai_summary": ai_summary,
            "cms_slug": cms_slug,
            "cms_id": cms_id,
            "category_id": category_id,
            "collection_id": collection_id,
            "collection_title": collection_title,
            "collection_slug": collection_slug,
            "status": if published == 1 { "published" } else { "draft" },
            "archived": archived == 1,
            "order_index": order_index,
            "hidden": hidden == 1,
            "word_count": word_count,
            "reading_time_mins": reading_time_mins,
            "date": date,
            "created_at": created_at,
            "updated_at": updated_at,
            "public_url_hint": build_public_url_hint(&effective_hub_slug, &slug, collection_slug.as_deref())
        }));
    }

    let mut col_rows = conn
        .query(
            "SELECT id, title, slug, category_id, category_slug, parent_id, COALESCE(order_index, sort_order, 0)
             FROM collections
             WHERE (profile_id = ?1 OR profile_id IS NULL)
               AND COALESCE(archived, 0) = 0
               AND COALESCE(is_active, 1) = 1
               AND (?2 IS NULL OR category_id = ?2 OR LOWER(COALESCE(category_slug, '')) = LOWER(?3))
             ORDER BY COALESCE(order_index, sort_order, 0) ASC, title ASC
             LIMIT 500",
            turso_params![
                profile_id,
                filter_cat_id,
                resolved_hub.as_ref().map(|h| h.slug.clone())
            ],
        )
        .await
        .map_err(|e| format!("Failed listing collections: {e}"))?;

    let mut collections = Vec::new();
    while let Some(row) = col_rows.next().await.map_err(|e| e.to_string())? {
        collections.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "title": row.get::<String>(1).unwrap_or_default(),
            "slug": row.get::<String>(2).unwrap_or_default(),
            "category_id": row.get::<Option<String>>(3).unwrap_or(None),
            "category_slug": row.get::<Option<String>>(4).unwrap_or(None),
            "parent_id": row.get::<Option<String>>(5).unwrap_or(None),
            "order_index": row.get::<i64>(6).unwrap_or(0),
            "sort_order": row.get::<i64>(6).unwrap_or(0),
        }));
    }

    let returned = items.len() as i64;
    let has_more = offset + returned < total;
    let next_offset = if has_more { Some(offset + returned) } else { None };

    Ok(json!({
        "total": total,
        "count": items.len(),
        "limit": limit,
        "offset": offset,
        "has_more": has_more,
        "next_offset": next_offset,
        "filtered_content_type": resolved_hub.as_ref().map(|h| h.slug.clone()),
        "items": items,
        "collections": collections,
        "supported_content_types": [
            "blog", "docs", "guides", "notes", "n", "compare", "alternative",
            "prompt", "skills", "tools", "ai-tools", "videos", "podcast", "posts",
            "changelog", "use-cases", "solutions"
        ]
    }))
}

async fn find_content_row_id_and_hub(
    conn: &TursoConn,
    profile_id: &str,
    target: &str,
    content_type_hint: Option<&str>,
    include_archived: bool,
) -> Result<(String, String, String, Option<String>), String> {
    let hint_hub = if let Some(ct) = content_type_hint.filter(|s| !s.trim().is_empty()) {
        Some(resolve_cms_hub(conn, profile_id, Some(ct)).await?)
    } else {
        None
    };

    let (hint_cms_id, hint_cat_id) = match &hint_hub {
        Some(h) => (Some(h.cms_id.clone()), Some(h.category_id.clone())),
        None => (None, None),
    };

    let mut rows = conn
        .query(
            "SELECT a.id, COALESCE(a.category_id, ''), COALESCE(h.slug, ''), a.collection_id
             FROM content a
             LEFT JOIN cms h ON h.id = a.cms_id
             WHERE a.profile_id = ?1
               AND (?5 = 1 OR COALESCE(a.archived, 0) = 0)
               AND (a.id = ?2 OR LOWER(a.slug) = LOWER(?2))
               AND (?3 IS NULL OR a.cms_id = ?3 OR a.category_id = ?4)
             ORDER BY CASE WHEN a.id = ?2 THEN 0 ELSE 1 END, a.updated_at DESC
             LIMIT 1",
            turso_params![profile_id, target, hint_cms_id, hint_cat_id, if include_archived { 1i64 } else { 0i64 }],
        )
        .await
        .map_err(|e| format!("Failed looking up content '{}': {e}", target))?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).unwrap_or_default();
        let cat_id: String = row.get(1).unwrap_or_default();
        let hub_slug: String = row.get(2).unwrap_or_default();
        let col_id: Option<String> = row.get(3).unwrap_or(None);
        return Ok((id, cat_id, hub_slug, col_id));
    }

    Err(format!("Content entry '{}' not found for this profile", target))
}

/// Fetch a single content entry with full HTML body and metadata by ID or slug.
pub async fn content_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let target = optional_trimmed_string(&args, &["content_id_or_slug", "id", "slug", "post_id"])
        .ok_or("Missing required field: content_id_or_slug")?;

    let content_type_hint = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type"]);
    let include_archived = parse_boolish_flag(args.get("include_archived")).unwrap_or(0) == 1;
    let (resolved_id, _, _, _) =
        find_content_row_id_and_hub(ctx.user_db, &ctx.profile_id, &target, content_type_hint.as_deref(), include_archived).await?;

    let mut rows = ctx
        .user_db
        .query(
            "SELECT a.id, a.cms_id, a.category_id, a.collection_id, a.slug, a.title, a.subtitle,
                    a.excerpt, a.content, a.hero_image_url, a.media_id,
                    a.cta_button_text, a.cta_button_url, a.additional_details, a.faqs,
                    a.ai_summary, a.seo_title, a.seo_description, a.seo_keywords, a.date,
                    a.published, a.hidden, COALESCE(a.archived, 0), a.hide_author, a.word_count, a.reading_time_mins,
                    a.created_at, a.updated_at, h.slug, c.title, c.slug, COALESCE(a.order_index, 0)
             FROM content a
             LEFT JOIN cms h ON h.id = a.cms_id
             LEFT JOIN collections c ON c.id = a.collection_id
             WHERE a.id = ?1 AND a.profile_id = ?2
             LIMIT 1",
            turso_params![resolved_id, ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| format!("Failed fetching content: {e}"))?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Content entry '{}' not found", target))?;

    let id: String = row.get(0).unwrap_or_default();
    let cms_id: Option<String> = row.get(1).unwrap_or(None);
    let category_id: Option<String> = row.get(2).unwrap_or(None);
    let collection_id: Option<String> = row.get(3).unwrap_or(None);
    let slug: String = row.get(4).unwrap_or_default();
    let title: String = row.get(5).unwrap_or_default();
    let subtitle: Option<String> = row.get(6).unwrap_or(None);
    let excerpt: Option<String> = row.get(7).unwrap_or(None);
    let content_html: Option<String> = row.get(8).unwrap_or(None);
    let hero_image_url: Option<String> = row.get(9).unwrap_or(None);
    let media_id: Option<String> = row.get(10).unwrap_or(None);
    let cta_button_text: Option<String> = row.get(11).unwrap_or(None);
    let cta_button_url: Option<String> = row.get(12).unwrap_or(None);
    let additional_details_raw: String = row.get(13).unwrap_or_else(|_| "[]".to_string());
    let faqs_raw: String = row.get(14).unwrap_or_else(|_| "{}".to_string());
    let ai_summary: Option<String> = row.get(15).unwrap_or(None);
    let seo_title: Option<String> = row.get(16).unwrap_or(None);
    let seo_description: Option<String> = row.get(17).unwrap_or(None);
    let seo_keywords: Option<String> = row.get(18).unwrap_or(None);
    let date: Option<String> = row.get(19).unwrap_or(None);
    let published: i64 = row.get(20).unwrap_or(0);
    let hidden: i64 = row.get(21).unwrap_or(0);
    let archived: i64 = row.get(22).unwrap_or(0);
    let hide_author: i64 = row.get(23).unwrap_or(0);
    let word_count: Option<i64> = row.get(24).unwrap_or(None);
    let reading_time_mins: Option<i64> = row.get(25).unwrap_or(None);
    let created_at: String = row.get(26).unwrap_or_default();
    let updated_at: String = row.get(27).unwrap_or_default();
    let cms_slug: Option<String> = row.get(28).unwrap_or(None);
    let collection_title: Option<String> = row.get(29).unwrap_or(None);
    let collection_slug: Option<String> = row.get(30).unwrap_or(None);
    let order_index: i64 = row.get(31).unwrap_or(0);

    let additional_details: Value = serde_json::from_str(&additional_details_raw).unwrap_or_else(|_| json!([]));
    let faqs: Value = serde_json::from_str(&faqs_raw).unwrap_or_else(|_| json!({}));
    let description = seo_description
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .or_else(|| excerpt.clone());
    let eff_hub_slug = cms_slug.clone().unwrap_or_else(|| "blog".to_string());

    Ok(json!({
        "id": id,
        "cms_id": cms_id,
        "cms_slug": cms_slug,
        "category_id": category_id,
        "collection_id": collection_id,
        "collection_title": collection_title,
        "collection_slug": collection_slug,
        "slug": slug,
        "title": title,
        "subtitle": subtitle,
        "description": description,
        "excerpt": excerpt,
        "content": content_html,
        "hero_image_url": hero_image_url,
        "media_id": media_id,
        "cta_button_text": cta_button_text,
        "cta_button_url": cta_button_url,
        "additional_details": additional_details,
        "faqs": faqs,
        "ai_summary": ai_summary,
        "seo_title": seo_title,
        "seo_description": seo_description,
        "seo_keywords": seo_keywords,
        "date": date,
        "status": if published == 1 { "published" } else { "draft" },
        "published": published == 1,
        "archived": archived == 1,
        "order_index": order_index,
        "hidden": hidden == 1,
        "hide_author": hide_author == 1,
        "word_count": word_count,
        "reading_time_mins": reading_time_mins,
        "created_at": created_at,
        "updated_at": updated_at,
        "public_url_hint": build_public_url_hint(&eff_hub_slug, &slug, collection_slug.as_deref())
    }))
}

/// Update an existing content entry's HTML body, title, slug, collection, hub, status, ordering, or metadata.
pub async fn content_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let target = optional_trimmed_string(&args, &["content_id_or_slug", "id", "slug", "post_id"])
        .ok_or("Missing required field: content_id_or_slug")?;

    let lookup_hint = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type"]);
    let allow_archived_lookup = args.get("archived").is_some()
        || parse_boolish_flag(args.get("include_archived")).unwrap_or(0) == 1;
    let (existing_id, existing_cat_id, existing_hub_slug, _) =
        find_content_row_id_and_hub(ctx.user_db, &ctx.profile_id, &target, lookup_hint.as_deref(), allow_archived_lookup).await?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let move_type = optional_trimmed_string(&args, &["move_to_content_type", "target_content_type", "move_to_cms_slug", "move_to_cms_id"]);
    let target_hub = if let Some(ref mt) = move_type {
        Some(resolve_cms_hub(conn, profile_id, Some(mt)).await?)
    } else {
        None
    };

    let eff_cat_id = target_hub
        .as_ref()
        .map(|h| h.category_id.clone())
        .unwrap_or_else(|| {
            if existing_cat_id.is_empty() {
                "cat_35".to_string()
            } else {
                existing_cat_id.clone()
            }
        });
    let eff_hub_slug = target_hub
        .as_ref()
        .map(|h| h.slug.clone())
        .unwrap_or_else(|| {
            if existing_hub_slug.is_empty() {
                "blog".to_string()
            } else {
                existing_hub_slug.clone()
            }
        });

    let new_title = optional_trimmed_string(&args, &["title"]);
    let new_subtitle = optional_trimmed_string(&args, &["subtitle"]);
    let new_slug = match optional_trimmed_string(&args, &["slug"]) {
        Some(s) => Some(ensure_unique_content_slug(conn, profile_id, &eff_cat_id, &s, Some(&existing_id)).await?),
        None => None,
    };

    let raw_new_body = optional_trimmed_string(&args, &["body_html", "content", "body_or_brief", "body"]);
    let (new_body_html, new_word_count, new_read_time) = match raw_new_body {
        Some(b) => {
            let html = ensure_html_body(&b);
            let (wc, rt) = compute_word_count_and_read_time(&html);
            (Some(html), Some(wc), Some(rt))
        }
        None => (None, None, None),
    };

    let new_parent_order = args
        .get("parent_collection_order")
        .or_else(|| args.get("collection_parent_order"))
        .and_then(Value::as_i64);
    let new_parent_arg = optional_trimmed_string(&args, &["collection_parent", "parent_collection", "parent_id"]);
    let new_resolved_parent_id = if let Some(ref p_arg) = new_parent_arg {
        let p_col = resolve_or_create_collection(conn, profile_id, &eff_cat_id, &eff_hub_slug, p_arg, None, new_parent_order).await?;
        Some(p_col.id)
    } else {
        None
    };

    let new_col_order = args
        .get("collection_order")
        .or_else(|| args.get("collection_order_index"))
        .and_then(Value::as_i64);
    let new_col = if let Some(c_arg) = optional_trimmed_string(&args, &["collection", "collection_id"]) {
        Some(resolve_or_create_collection(conn, profile_id, &eff_cat_id, &eff_hub_slug, &c_arg, new_resolved_parent_id.as_deref(), new_col_order).await?)
    } else {
        None
    };

    let new_order_index = args
        .get("order_index")
        .or_else(|| args.get("order"))
        .and_then(Value::as_i64);

    let new_published = parse_boolish_flag(args.get("published"))
        .or_else(|| parse_boolish_flag(args.get("status")));
    let new_hidden = parse_boolish_flag(args.get("hidden"));
    let new_hide_author = parse_boolish_flag(args.get("hide_author"));
    let new_archived = parse_boolish_flag(args.get("archived"));

    let new_excerpt = optional_trimmed_string(&args, &["excerpt", "description"]);
    let new_ai_summary = optional_trimmed_string(&args, &["ai_summary"]);
    let new_hero = optional_trimmed_string(&args, &["hero_image_url"]);
    let new_media = optional_trimmed_string(&args, &["media_id"]);
    let new_cta_text = optional_trimmed_string(&args, &["cta_button_text"]);
    let new_cta_url = optional_trimmed_string(&args, &["cta_button_url"]);
    let new_details = args
        .get("additional_details")
        .map(|v| normalize_additional_details(Some(v)));
    let new_faqs = args
        .get("faqs")
        .or_else(|| args.get("faq"))
        .map(|v| normalize_faqs_json(Some(v)));
    let new_seo_title = optional_trimmed_string(&args, &["seo_title"]);
    let new_seo_desc = optional_trimmed_string(&args, &["seo_description", "description"]);
    let new_seo_kw = optional_trimmed_string(&args, &["seo_keywords"]);
    let new_date = optional_trimmed_string(&args, &["date"]);

    conn.execute(
        "UPDATE content SET
           updated_by         = ?1,
           cms_id             = COALESCE(?2, cms_id),
           category_id        = COALESCE(?3, category_id),
           collection_id      = COALESCE(?4, collection_id),
           title              = COALESCE(?5, title),
           subtitle           = COALESCE(?6, subtitle),
           slug               = COALESCE(?7, slug),
           content            = COALESCE(?8, content),
           word_count         = COALESCE(?9, word_count),
           reading_time_mins  = COALESCE(?10, reading_time_mins),
           excerpt            = COALESCE(?11, excerpt),
           ai_summary         = COALESCE(?12, ai_summary),
           hero_image_url     = COALESCE(?13, hero_image_url),
           media_id           = COALESCE(?14, media_id),
           cta_button_text    = COALESCE(?15, cta_button_text),
           cta_button_url     = COALESCE(?16, cta_button_url),
           additional_details = COALESCE(?17, additional_details),
           faqs               = COALESCE(?18, faqs),
           seo_title          = COALESCE(?19, seo_title),
           seo_description    = COALESCE(?20, seo_description),
           seo_keywords       = COALESCE(?21, seo_keywords),
           date               = COALESCE(?22, date),
           published          = COALESCE(?23, published),
           hidden             = COALESCE(?24, hidden),
           hide_author        = COALESCE(?25, hide_author),
           archived           = COALESCE(?26, archived),
           archived_at        = CASE WHEN ?26 = 1 THEN strftime('%s','now') WHEN ?26 = 0 THEN NULL ELSE archived_at END,
           order_index        = COALESCE(?27, order_index),
           content_version    = COALESCE(content_version, 1) + 1,
           updated_at         = strftime('%Y-%m-%dT%H:%M:%SZ','now')
         WHERE id = ?28 AND profile_id = ?29",
        turso_params![
            ctx.agent_user_id.clone(),
            target_hub.as_ref().map(|h| h.cms_id.clone()),
            target_hub.as_ref().map(|h| h.category_id.clone()),
            new_col.as_ref().map(|c| c.id.clone()),
            new_title,
            new_subtitle,
            new_slug,
            new_body_html,
            new_word_count,
            new_read_time,
            new_excerpt,
            new_ai_summary,
            new_hero,
            new_media,
            new_cta_text,
            new_cta_url,
            new_details,
            new_faqs,
            new_seo_title,
            new_seo_desc,
            new_seo_kw,
            new_date,
            new_published,
            new_hidden,
            new_hide_author,
            new_archived,
            new_order_index,
            existing_id.clone(),
            profile_id
        ],
    )
    .await
    .map_err(|e| format!("Failed updating content entry: {e}"))?;

    let updated = content_get(
        json!({ "content_id_or_slug": existing_id, "include_archived": true }),
        ctx,
    )
    .await?;
    Ok(json!({
        "updated": true,
        "id": updated.get("id"),
        "post_id": updated.get("id"),
        "cms_slug": updated.get("cms_slug"),
        "collection_id": updated.get("collection_id"),
        "collection_title": updated.get("collection_title"),
        "title": updated.get("title"),
        "subtitle": updated.get("subtitle"),
        "slug": updated.get("slug"),
        "status": updated.get("status"),
        "archived": updated.get("archived"),
        "order_index": updated.get("order_index"),
        "word_count": updated.get("word_count"),
        "reading_time_mins": updated.get("reading_time_mins"),
        "public_url_hint": updated.get("public_url_hint")
    }))
}

/// Soft-archive one or more content entries (`archived = 1`, `published = 0`) scoped to the active profile.
/// Never performs physical DELETE FROM so user content created or edited by agents stays safely recoverable.
pub async fn content_delete(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let lookup_hint = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type"]);

    let mut targets: Vec<String> = Vec::new();
    if let Some(single) = optional_trimmed_string(&args, &["content_id_or_slug", "id", "slug", "post_id"]) {
        targets.push(single);
    }
    if let Some(arr) = args.get("content_ids").and_then(Value::as_array) {
        for item in arr {
            if let Some(s) = item.as_str().map(str::trim).filter(|s| !s.is_empty()) {
                if !targets.iter().any(|existing| existing == s) {
                    targets.push(s.to_string());
                }
            }
        }
    }
    if targets.is_empty() {
        return Err("Missing required field: content_id_or_slug or content_ids".into());
    }

    let mut archived_ids: Vec<String> = Vec::with_capacity(targets.len());
    for target in targets {
        let (resolved_id, _, _, _) =
            find_content_row_id_and_hub(conn, profile_id, &target, lookup_hint.as_deref(), true).await?;

        conn.execute(
            "UPDATE content
             SET archived = 1,
                 published = 0,
                 archived_at = COALESCE(archived_at, strftime('%s','now')),
                 updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now'),
                 updated_by = ?1
             WHERE id = ?2 AND profile_id = ?3",
            turso_params![ctx.agent_user_id.clone(), resolved_id.clone(), profile_id],
        )
        .await
        .map_err(|e| format!("Failed archiving content '{}': {e}", resolved_id))?;

        archived_ids.push(resolved_id);
    }

    Ok(json!({
        "deleted": true,
        "archived": true,
        "count": archived_ids.len(),
        "ids": archived_ids
    }))
}

/// Bulk-reorder content entries (and optionally move them between collections).
pub async fn content_reorder(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let lookup_hint = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type"]);

    let items = args
        .get("items")
        .or_else(|| args.get("orders"))
        .and_then(Value::as_array)
        .filter(|arr| !arr.is_empty())
        .ok_or("Missing required non-empty array: items")?;

    let mut updated = Vec::with_capacity(items.len());
    for entry in items {
        let target = entry
            .get("content_id_or_slug")
            .or_else(|| entry.get("id"))
            .or_else(|| entry.get("slug"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or("Each reorder item must include content_id_or_slug, id, or slug")?;

        let order_index = entry
            .get("order_index")
            .or_else(|| entry.get("order"))
            .and_then(Value::as_i64)
            .ok_or_else(|| format!("Missing integer order_index for '{}'", target))?;

        let (resolved_id, cat_id, hub_slug, _) =
            find_content_row_id_and_hub(conn, profile_id, target, lookup_hint.as_deref(), true).await?;

        let next_col_id = if let Some(col_arg) = entry
            .get("collection")
            .or_else(|| entry.get("collection_id"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            let col = find_existing_collection(
                conn,
                profile_id,
                col_arg,
                if cat_id.is_empty() { None } else { Some(cat_id.as_str()) },
                if hub_slug.is_empty() { None } else { Some(hub_slug.as_str()) },
            )
            .await?;
            Some(col.id)
        } else {
            None
        };

        conn.execute(
            "UPDATE content
             SET order_index = ?1,
                 collection_id = COALESCE(?2, collection_id),
                 updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now'),
                 updated_by = ?3
             WHERE id = ?4 AND profile_id = ?5",
            turso_params![order_index, next_col_id.clone(), ctx.agent_user_id.clone(), resolved_id.clone(), profile_id],
        )
        .await
        .map_err(|e| format!("Failed reordering '{}': {e}", resolved_id))?;

        updated.push(json!({
            "id": resolved_id,
            "order_index": order_index,
            "collection_id": next_col_id
        }));
    }

    Ok(json!({
        "reordered": true,
        "updated_count": updated.len(),
        "items": updated
    }))
}

/// List all collections for the active profile with hierarchy, order_index, and item counts.
pub async fn collection_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let filter_type = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type", "hub"]);
    let parent_filter = optional_trimmed_string(&args, &["parent_id", "parent"]);
    let include_archived = parse_boolish_flag(args.get("include_archived")).unwrap_or(0) == 1;
    let limit = args.get("limit").and_then(Value::as_i64).unwrap_or(200).clamp(1, 500);
    let offset = args.get("offset").and_then(Value::as_i64).unwrap_or(0).max(0);

    let resolved_hub = if let Some(ref ft) = filter_type {
        Some(resolve_cms_hub(conn, profile_id, Some(ft)).await?)
    } else {
        None
    };

    let resolved_parent_id = if let Some(ref pf) = parent_filter {
        let p = find_existing_collection(
            conn,
            profile_id,
            pf,
            resolved_hub.as_ref().map(|h| h.category_id.as_str()),
            resolved_hub.as_ref().map(|h| h.slug.as_str()),
        )
        .await?;
        Some(p.id)
    } else {
        None
    };

    let mut rows = conn
        .query(
            "SELECT c.id, c.profile_id, c.parent_id, c.title, c.slug, c.description, c.icon,
                    c.category_id, c.category_slug, COALESCE(c.order_index, c.sort_order, 0) AS ord,
                    c.sort_order, COALESCE(c.archived, 0),
                    (SELECT COUNT(*) FROM content a WHERE a.collection_id = c.id AND a.profile_id = ?1 AND COALESCE(a.archived, 0) = 0) AS item_count
             FROM collections c
             WHERE (c.profile_id = ?1 OR c.profile_id IS NULL)
               AND (?2 = 1 OR COALESCE(c.archived, 0) = 0)
               AND (?3 IS NULL OR c.category_id = ?3 OR LOWER(COALESCE(c.category_slug, '')) = LOWER(?4))
               AND (?5 IS NULL OR c.parent_id = ?5)
             ORDER BY COALESCE(c.parent_id, '') ASC, ord ASC, c.title ASC
             LIMIT ?6 OFFSET ?7",
            turso_params![
                profile_id,
                if include_archived { 1i64 } else { 0i64 },
                resolved_hub.as_ref().map(|h| h.category_id.clone()),
                resolved_hub.as_ref().map(|h| h.slug.clone()),
                resolved_parent_id,
                limit,
                offset
            ],
        )
        .await
        .map_err(|e| format!("Failed listing collections: {e}"))?;

    let mut collections = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        collections.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "profile_id": row.get::<Option<String>>(1).unwrap_or(None),
            "parent_id": row.get::<Option<String>>(2).unwrap_or(None),
            "title": row.get::<String>(3).unwrap_or_default(),
            "slug": row.get::<String>(4).unwrap_or_default(),
            "description": row.get::<Option<String>>(5).unwrap_or(None),
            "icon": row.get::<Option<String>>(6).unwrap_or(None),
            "category_id": row.get::<Option<String>>(7).unwrap_or(None),
            "category_slug": row.get::<Option<String>>(8).unwrap_or(None),
            "order_index": row.get::<i64>(9).unwrap_or(0),
            "sort_order": row.get::<i64>(10).unwrap_or(0),
            "archived": row.get::<i64>(11).unwrap_or(0) == 1,
            "item_count": row.get::<i64>(12).unwrap_or(0),
        }));
    }

    Ok(json!({
        "count": collections.len(),
        "filtered_content_type": resolved_hub.as_ref().map(|h| h.slug.clone()),
        "collections": collections
    }))
}

/// Create a new collection (or subcollection) for a CMS hub with explicit `order_index`.
pub async fn collection_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let title = optional_trimmed_string(&args, &["title", "name"])
        .ok_or("Missing required field: title")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let requested_type = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "category_id", "type", "hub"])
        .unwrap_or_else(|| "docs".to_string());
    let hub = resolve_cms_hub(conn, profile_id, Some(&requested_type)).await?;

    let parent_id = if let Some(p_arg) = optional_trimmed_string(&args, &["parent_id", "parent", "collection_parent"]) {
        let p = find_existing_collection(conn, profile_id, &p_arg, Some(&hub.category_id), Some(&hub.slug)).await?;
        Some(p.id)
    } else {
        None
    };

    let requested_slug = optional_trimmed_string(&args, &["slug"]).unwrap_or_else(|| title.clone());
    let unique_slug = ensure_unique_collection_slug(conn, profile_id, &requested_slug, &hub.slug, None).await?;
    let description = optional_trimmed_string(&args, &["description"]);
    let icon = optional_trimmed_string(&args, &["icon"]);
    let order_index = args.get("order_index").or_else(|| args.get("order")).or_else(|| args.get("sort_order")).and_then(Value::as_i64).unwrap_or(0);
    let col_id = format!("col_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);

    conn.execute(
        "INSERT INTO collections
           (id, profile_id, parent_id, title, slug, description, icon, sort_order, order_index,
            category_id, category_slug, is_active, archived, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, ?9, ?10, 1, 0, strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'))",
        turso_params![
            col_id.clone(),
            profile_id,
            parent_id.clone(),
            title.clone(),
            unique_slug.clone(),
            description.clone(),
            icon.clone(),
            order_index,
            hub.category_id.clone(),
            hub.slug.clone()
        ],
    )
    .await
    .map_err(|e| format!("Failed creating collection '{}': {e}", title))?;

    Ok(json!({
        "created": true,
        "id": col_id,
        "parent_id": parent_id,
        "title": title,
        "slug": unique_slug,
        "description": description,
        "icon": icon,
        "category_id": hub.category_id,
        "category_slug": hub.slug,
        "order_index": order_index,
        "sort_order": order_index
    }))
}

/// Update an existing collection's title, slug, parent_id, order_index, description, icon, or archive flag.
pub async fn collection_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let target = optional_trimmed_string(&args, &["collection_id_or_slug", "id", "slug", "collection"])
        .ok_or("Missing required field: collection_id_or_slug")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let hint_hub = match optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "category_id", "type"]) {
        Some(ref ct) => Some(resolve_cms_hub(conn, profile_id, Some(ct)).await?),
        None => None,
    };

    let existing = find_existing_collection(
        conn,
        profile_id,
        &target,
        hint_hub.as_ref().map(|h| h.category_id.as_str()),
        hint_hub.as_ref().map(|h| h.slug.as_str()),
    )
    .await?;

    let new_title = optional_trimmed_string(&args, &["title", "name"]);
    let hub_slug_hint = hint_hub.as_ref().map(|h| h.slug.as_str()).unwrap_or("");
    let new_slug = match optional_trimmed_string(&args, &["slug"]) {
        Some(s) => Some(ensure_unique_collection_slug(conn, profile_id, &s, hub_slug_hint, Some(&existing.id)).await?),
        None => None,
    };
    let new_description = optional_trimmed_string(&args, &["description"]);
    let new_icon = optional_trimmed_string(&args, &["icon"]);
    let new_ord = args
        .get("order_index")
        .or_else(|| args.get("order"))
        .or_else(|| args.get("sort_order"))
        .and_then(Value::as_i64);
    let new_archived = parse_boolish_flag(args.get("archived"));

    // Determine parent change: null / "" clears parent_id to make it a root collection.
    let clear_parent = matches!(args.get("parent_id").or_else(|| args.get("parent")), Some(Value::Null))
        || args
            .get("parent_id")
            .or_else(|| args.get("parent"))
            .and_then(Value::as_str)
            .map(|s| s.trim().is_empty())
            .unwrap_or(false);

    let new_parent_id = if clear_parent {
        None
    } else if let Some(p_arg) = optional_trimmed_string(&args, &["parent_id", "parent", "collection_parent"]) {
        let p = find_existing_collection(
            conn,
            profile_id,
            &p_arg,
            hint_hub.as_ref().map(|h| h.category_id.as_str()),
            hint_hub.as_ref().map(|h| h.slug.as_str()),
        )
        .await?;
        if p.id == existing.id {
            return Err("A collection cannot be its own parent".into());
        }
        Some(p.id)
    } else {
        None
    };

    conn.execute(
        "UPDATE collections SET
           profile_id    = ?1,
           parent_id     = CASE WHEN ?2 = 1 THEN NULL ELSE COALESCE(?3, parent_id) END,
           title         = COALESCE(?4, title),
           slug          = COALESCE(?5, slug),
           description   = COALESCE(?6, description),
           icon          = COALESCE(?7, icon),
           category_id   = COALESCE(?8, category_id),
           category_slug = COALESCE(?9, category_slug),
           order_index   = COALESCE(?10, order_index),
           sort_order    = COALESCE(?10, sort_order),
           archived      = COALESCE(?11, archived),
           is_active     = CASE WHEN ?11 = 1 THEN 0 WHEN ?11 = 0 THEN 1 ELSE is_active END,
           archived_at   = CASE WHEN ?11 = 1 THEN strftime('%s','now') WHEN ?11 = 0 THEN NULL ELSE archived_at END,
           content_version = COALESCE(content_version, 1) + 1,
           updated_at    = strftime('%Y-%m-%dT%H:%M:%SZ','now')
         WHERE id = ?12 AND (profile_id = ?1 OR profile_id IS NULL)",
        turso_params![
            profile_id,
            if clear_parent { 1i64 } else { 0i64 },
            new_parent_id,
            new_title,
            new_slug,
            new_description,
            new_icon,
            hint_hub.as_ref().map(|h| h.category_id.clone()),
            hint_hub.as_ref().map(|h| h.slug.clone()),
            new_ord,
            new_archived,
            existing.id.clone()
        ],
    )
    .await
    .map_err(|e| format!("Failed updating collection '{}': {e}", existing.id))?;

    let mut rows = conn
        .query(
            "SELECT id, parent_id, title, slug, description, icon, category_id, category_slug, COALESCE(order_index, sort_order, 0), sort_order, COALESCE(archived, 0)
             FROM collections WHERE id = ?1 LIMIT 1",
            turso_params![existing.id],
        )
        .await
        .map_err(|e| e.to_string())?;
    let row = rows.next().await.map_err(|e| e.to_string())?.ok_or("Collection updated but failed to reload")?;

    Ok(json!({
        "updated": true,
        "id": row.get::<String>(0).unwrap_or_default(),
        "parent_id": row.get::<Option<String>>(1).unwrap_or(None),
        "title": row.get::<String>(2).unwrap_or_default(),
        "slug": row.get::<String>(3).unwrap_or_default(),
        "description": row.get::<Option<String>>(4).unwrap_or(None),
        "icon": row.get::<Option<String>>(5).unwrap_or(None),
        "category_id": row.get::<Option<String>>(6).unwrap_or(None),
        "category_slug": row.get::<Option<String>>(7).unwrap_or(None),
        "order_index": row.get::<i64>(8).unwrap_or(0),
        "sort_order": row.get::<i64>(9).unwrap_or(0),
        "archived": row.get::<i64>(10).unwrap_or(0) == 1
    }))
}

/// Bulk-reorder collections (`order_index` and `sort_order`), optionally updating `parent_id`.
pub async fn collection_reorder(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let hint_hub = match optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "category_id", "type"]) {
        Some(ref ct) => Some(resolve_cms_hub(conn, profile_id, Some(ct)).await?),
        None => None,
    };

    let orders = args
        .get("orders")
        .or_else(|| args.get("items"))
        .and_then(Value::as_array)
        .filter(|arr| !arr.is_empty())
        .ok_or("Missing required non-empty array: orders")?;

    let mut updated = Vec::with_capacity(orders.len());
    for entry in orders {
        let target = entry
            .get("collection_id_or_slug")
            .or_else(|| entry.get("id"))
            .or_else(|| entry.get("slug"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or("Each reorder entry must include collection_id_or_slug, id, or slug")?;

        let order_index = entry
            .get("order_index")
            .or_else(|| entry.get("order"))
            .or_else(|| entry.get("sort_order"))
            .and_then(Value::as_i64)
            .ok_or_else(|| format!("Missing integer order_index for collection '{}'", target))?;

        let col = find_existing_collection(
            conn,
            profile_id,
            target,
            hint_hub.as_ref().map(|h| h.category_id.as_str()),
            hint_hub.as_ref().map(|h| h.slug.as_str()),
        )
        .await?;

        let parent_id = if let Some(p_arg) = entry.get("parent_id").or_else(|| entry.get("parent")).and_then(Value::as_str).map(str::trim).filter(|s| !s.is_empty()) {
            let p = find_existing_collection(
                conn,
                profile_id,
                p_arg,
                hint_hub.as_ref().map(|h| h.category_id.as_str()),
                hint_hub.as_ref().map(|h| h.slug.as_str()),
            )
            .await?;
            Some(p.id)
        } else {
            None
        };

        conn.execute(
            "UPDATE collections
             SET profile_id = ?1,
                 order_index = ?2,
                 sort_order = ?2,
                 parent_id = COALESCE(?3, parent_id),
                 updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
             WHERE id = ?4 AND (profile_id = ?1 OR profile_id IS NULL)",
            turso_params![profile_id, order_index, parent_id.clone(), col.id.clone()],
        )
        .await
        .map_err(|e| format!("Failed reordering collection '{}': {e}", col.id))?;

        updated.push(json!({
            "id": col.id,
            "order_index": order_index,
            "sort_order": order_index,
            "parent_id": parent_id
        }));
    }

    Ok(json!({
        "reordered": true,
        "updated_count": updated.len(),
        "orders": updated
    }))
}

/// Soft-archive a collection (`archived = 1`, `is_active = 0`), optionally reassigning its items/subcollections first.
/// Never performs physical DELETE FROM so collection structure and assignments remain safely recoverable.
pub async fn collection_delete(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let target = optional_trimmed_string(&args, &["collection_id_or_slug", "id", "slug", "collection"])
        .ok_or("Missing required field: collection_id_or_slug")?;

    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;
    let force = parse_boolish_flag(args.get("force")).unwrap_or(0) == 1;
    let hint_hub = match optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "category_id", "type"]) {
        Some(ref ct) => Some(resolve_cms_hub(conn, profile_id, Some(ct)).await?),
        None => None,
    };

    let col = find_existing_collection(
        conn,
        profile_id,
        &target,
        hint_hub.as_ref().map(|h| h.category_id.as_str()),
        hint_hub.as_ref().map(|h| h.slug.as_str()),
    )
    .await?;

    let reassign_id = if let Some(r_arg) = optional_trimmed_string(&args, &["reassign_to"]) {
        let r_col = find_existing_collection(
            conn,
            profile_id,
            &r_arg,
            hint_hub.as_ref().map(|h| h.category_id.as_str()),
            hint_hub.as_ref().map(|h| h.slug.as_str()),
        )
        .await?;
        if r_col.id == col.id {
            return Err("reassign_to cannot point to the collection being archived".into());
        }
        Some(r_col.id)
    } else {
        None
    };

    let mut content_cnt_rows = conn
        .query(
            "SELECT COUNT(*) FROM content WHERE collection_id = ?1 AND profile_id = ?2 AND COALESCE(archived, 0) = 0",
            turso_params![col.id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    let content_count: i64 = content_cnt_rows.next().await.map_err(|e| e.to_string())?.map(|r| r.get(0).unwrap_or(0)).unwrap_or(0);

    let mut child_cnt_rows = conn
        .query(
            "SELECT COUNT(*) FROM collections WHERE parent_id = ?1 AND (profile_id = ?2 OR profile_id IS NULL) AND COALESCE(archived, 0) = 0",
            turso_params![col.id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    let child_count: i64 = child_cnt_rows.next().await.map_err(|e| e.to_string())?.map(|r| r.get(0).unwrap_or(0)).unwrap_or(0);

    if (content_count > 0 || child_count > 0) && reassign_id.is_none() && !force {
        return Err(format!(
            "Collection '{}' still contains {} content item(s) and {} subcollection(s). Pass reassign_to or force: true to archive it.",
            col.title, content_count, child_count
        ));
    }

    if let Some(ref next_id) = reassign_id {
        conn.execute(
            "UPDATE content SET collection_id = ?1, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE collection_id = ?2 AND profile_id = ?3",
            turso_params![next_id.clone(), col.id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE collections SET parent_id = ?1, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE parent_id = ?2 AND (profile_id = ?3 OR profile_id IS NULL)",
            turso_params![next_id.clone(), col.id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    } else if force {
        conn.execute(
            "UPDATE content SET collection_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE collection_id = ?1 AND profile_id = ?2",
            turso_params![col.id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
        conn.execute(
            "UPDATE collections SET parent_id = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE parent_id = ?1 AND (profile_id = ?2 OR profile_id IS NULL)",
            turso_params![col.id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    conn.execute(
        "UPDATE collections
         SET profile_id = ?1,
             archived = 1,
             is_active = 0,
             archived_at = COALESCE(archived_at, strftime('%s','now')),
             updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now')
         WHERE id = ?2 AND (profile_id = ?1 OR profile_id IS NULL)",
        turso_params![profile_id, col.id.clone()],
    )
    .await
    .map_err(|e| format!("Failed archiving collection '{}': {e}", col.id))?;

    Ok(json!({
        "deleted": true,
        "archived": true,
        "id": col.id,
        "title": col.title,
        "reassigned_to": reassign_id,
        "affected_content": content_count,
        "affected_children": child_count
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_content_type_alias() {
        assert_eq!(normalize_content_type_alias(""), "blog");
        assert_eq!(normalize_content_type_alias("Post"), "blog");
        assert_eq!(normalize_content_type_alias("documentation"), "docs");
        assert_eq!(normalize_content_type_alias("KB"), "docs");
        assert_eq!(normalize_content_type_alias("tutorial"), "guides");
        assert_eq!(normalize_content_type_alias("Newsletter"), "n");
        assert_eq!(normalize_content_type_alias("changelog"), "changelog");
        assert_eq!(normalize_content_type_alias("release-notes"), "changelog");
        assert_eq!(normalize_content_type_alias("use_cases"), "use-cases");
        assert_eq!(normalize_content_type_alias("solution"), "solutions");
        assert_eq!(normalize_content_type_alias("comparison"), "compare");
        assert_eq!(normalize_content_type_alias("alternatives"), "alternative");
        assert_eq!(normalize_content_type_alias("Prompts"), "prompt");
        assert_eq!(normalize_content_type_alias("episodes"), "podcast");
    }

    #[test]
    fn test_slugify_clean() {
        assert_eq!(slugify_clean("Set up .worktreeinclude & Git!"), "set-up-worktreeinclude-git");
        assert_eq!(slugify_clean("  Hello   World  "), "hello-world");
    }

    #[test]
    fn test_compute_word_count_and_read_time() {
        let html = "<h2>Setup Guide</h2><p>Run <code>npm install</code> now.</p><pre data-filename=\"env\"><code>PORT=3000</code></pre>";
        let (words, mins) = compute_word_count_and_read_time(html);
        assert_eq!(words, 7);
        assert_eq!(mins, 1);
        assert_eq!(compute_word_count_and_read_time(""), (0, 0));
    }

    #[test]
    fn test_ensure_html_body_preserves_html_and_wraps_plain_text() {
        let rich = "<p>Hello <code>world</code></p>";
        assert_eq!(ensure_html_body(rich), rich);

        let plain = "First paragraph.\n\nSecond paragraph.";
        assert_eq!(
            ensure_html_body(plain),
            "<p>First paragraph.</p>\n<p>Second paragraph.</p>"
        );
    }

    #[test]
    fn test_normalize_additional_details() {
        let arr = json!([{ "label": "Level", "value": "Beginner" }, { "key": "Version", "value": "2.0" }]);
        let out = normalize_additional_details(Some(&arr));
        let parsed: Value = serde_json::from_str(&out).unwrap();
        assert_eq!(parsed[0]["key"], "Level");
        assert_eq!(parsed[0]["value"], "Beginner");
        assert_eq!(parsed[1]["key"], "Version");

        let obj = json!({ "Duration": "15 mins" });
        let out2 = normalize_additional_details(Some(&obj));
        let parsed2: Value = serde_json::from_str(&out2).unwrap();
        assert_eq!(parsed2[0]["key"], "Duration");
        assert_eq!(parsed2[0]["value"], "15 mins");
    }

    #[test]
    fn test_canonical_cms_by_id_or_slug() {
        let by_id = canonical_cms_by_id_or_slug("cc55cc55-0001-4000-8000-000000000032").unwrap();
        assert_eq!(by_id.1, "docs");
        assert_eq!(by_id.2, "Docs");

        let by_slug = canonical_cms_by_id_or_slug("guides").unwrap();
        assert_eq!(by_slug.0, "cc55cc55-0001-4000-8000-000000000036");
        assert_eq!(by_slug.1, "guides");

        let by_alias = canonical_cms_by_id_or_slug("Newsletter").unwrap();
        assert_eq!(by_alias.0, "cc55cc55-0001-4000-8000-000000000020");
        assert_eq!(by_alias.1, "n");
    }

    #[test]
    fn test_normalize_faqs_json() {
        let arr = json!([{ "q": "Question?", "a": "Answer." }]);
        assert_eq!(normalize_faqs_json(Some(&arr)), r#"[{"a":"Answer.","q":"Question?"}]"#);
        assert_eq!(normalize_faqs_json(Some(&json!("not-json"))), "{}");
        assert_eq!(normalize_faqs_json(None), "{}");
    }
}

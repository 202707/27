// src-tauri/src/commands/agents/tools/content.rs
// Content Domain Tools: Multi-hub CMS publishing, collections, and rich TipTap/Docs HTML support.
//
// HARD RULE: touches active profile's UserDB only (&TursoConn). Zero Central DB calls.
// Never performs physical DELETE FROM.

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
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000018", slug: "courses", title: "Courses", description: "Educational courses", category_id: "cat_18" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000019", slug: "downloads", title: "Downloads", description: "Digital downloads", category_id: "cat_19" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000008", slug: "events", title: "Events", description: "Upcoming events", category_id: "cat_8" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000024", slug: "webinars", title: "Webinars", description: "Host webinars", category_id: "cat_24" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000025", slug: "services", title: "Services", description: "Offer professional services", category_id: "cat_25" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000045", slug: "posts", title: "Posts", description: "Short posts and updates", category_id: "cat_45" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000031", slug: "jobs", title: "Jobs", description: "Jobs Listing for hiring", category_id: "cat_31" },
    CanonicalCmsHub { id: "cc55cc55-0001-4000-8000-000000000001", slug: "links", title: "Links", description: "General links and bookmarks", category_id: "cat_1" },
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
        "note" | "notes" | "til" | "changelog" | "memo" => "notes".to_string(),
        "n" | "newsletter" | "newsletters" | "digest" | "issue" => "n".to_string(),
        "skill" | "skills" => "skills".to_string(),
        "prompt" | "prompts" => "prompt".to_string(),
        "compare" | "comparison" | "comparisons" | "vs" => "compare".to_string(),
        "alternative" | "alternatives" => "alternative".to_string(),
        "tool" | "tools" | "resource" | "resources" => "tools".to_string(),
        "ai-tool" | "ai-tools" | "aitool" | "aitools" => "ai-tools".to_string(),
        "video" | "videos" => "videos".to_string(),
        "podcast" | "podcasts" | "episode" | "episodes" => "podcast".to_string(),
        "course" | "courses" => "courses".to_string(),
        "download" | "downloads" => "downloads".to_string(),
        "event" | "events" => "events".to_string(),
        "webinar" | "webinars" => "webinars".to_string(),
        "service" | "services" => "services".to_string(),
        "short-post" | "short-posts" | "posts" | "micro" => "posts".to_string(),
        "job" | "jobs" => "jobs".to_string(),
        "link" | "links" => "links".to_string(),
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
        "Unknown content_type '{}'. Supported types include: blog, docs, guides, notes, n (newsletter), skills, prompt, compare, alternative, tools, ai-tools, videos, podcast, courses, downloads, events, webinars, services, posts, jobs, links",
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
                 LIMIT 1",
                turso_params![profile_id, candidate.clone()],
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
    let unique_slug = ensure_unique_collection_slug(conn, profile_id, trimmed, cms_slug).await?;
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
    let title = args
        .get("title")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: title")?;

    let raw_body = args
        .get("body_html")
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

    let excerpt = optional_trimmed_string(&args, &["excerpt"]);
    let ai_summary = optional_trimmed_string(&args, &["ai_summary"]);
    let hero_image_url = optional_trimmed_string(&args, &["hero_image_url"]);
    let media_id = optional_trimmed_string(&args, &["media_id"]);
    let cta_button_text = optional_trimmed_string(&args, &["cta_button_text"]);
    let cta_button_url = optional_trimmed_string(&args, &["cta_button_url"]);
    let additional_details = normalize_additional_details(args.get("additional_details"));
    let seo_title = optional_trimmed_string(&args, &["seo_title"]);
    let seo_description = optional_trimmed_string(&args, &["seo_description"]);
    let seo_keywords = optional_trimmed_string(&args, &["seo_keywords"]);

    let collection_id = resolved_col.as_ref().map(|c| c.id.clone());

    conn.execute(
        "INSERT INTO content
           (id, cms_id, category_id, collection_id, profile_id, user_id, updated_by, media_id,
            slug, title, excerpt, content, hero_image_url, cta_button_text, cta_button_url,
            additional_details, sections, hide_default_sections, published, hidden, archived,
            hide_author, ai_summary, seo_title, seo_description, seo_keywords,
            word_count, reading_time_mins, order_index, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, ?7,
                 ?8, ?9, ?10, ?11, ?12, ?13, ?14,
                 ?15, '[]', 0, ?16, ?17, 0,
                 ?18, ?19, ?20, ?21, ?22,
                 ?23, ?24, ?25, strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'))",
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
            excerpt,
            body_html,
            hero_image_url,
            cta_button_text,
            cta_button_url,
            additional_details,
            published,
            hidden,
            hide_author,
            ai_summary,
            seo_title,
            seo_description,
            seo_keywords,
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
        "post_id": post_id,
        "cms_id": hub.cms_id,
        "cms_slug": hub.slug,
        "category_id": hub.category_id,
        "collection_id": collection_id,
        "collection_title": resolved_col.as_ref().map(|c| c.title.clone()),
        "collection_slug": resolved_col.as_ref().map(|c| c.slug.clone()),
        "title": title,
        "slug": clean_slug,
        "status": if published == 1 { "published" } else { "draft" },
        "order_index": order_index,
        "word_count": word_count,
        "reading_time_mins": reading_time_mins,
        "public_url_hint": public_url_hint
    }))
}

/// List content items for the active profile, along with available collections and CMS hubs.
pub async fn content_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let conn = ctx.user_db;
    let profile_id = &ctx.profile_id;

    let filter_type = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type", "hub"]);
    let published_only = parse_boolish_flag(args.get("published_only")).unwrap_or(0) == 1;
    let limit = args
        .get("limit")
        .and_then(Value::as_i64)
        .unwrap_or(30)
        .clamp(1, 100);

    let resolved_hub = if let Some(ref ft) = filter_type {
        Some(resolve_cms_hub(conn, profile_id, Some(ft)).await?)
    } else {
        None
    };

    let (filter_cms_id, filter_cat_id) = match &resolved_hub {
        Some(h) => (Some(h.cms_id.clone()), Some(h.category_id.clone())),
        None => (None, None),
    };

    let mut rows = conn
        .query(
            "SELECT a.id, a.title, a.slug, a.excerpt, a.published, a.hidden, a.word_count,
                    a.reading_time_mins, a.cms_id, a.category_id, a.collection_id, a.updated_at,
                    h.slug, c.title, c.slug, COALESCE(a.order_index, 0)
             FROM content a
             LEFT JOIN cms h ON h.id = a.cms_id
             LEFT JOIN collections c ON c.id = a.collection_id
             WHERE a.profile_id = ?1
               AND COALESCE(a.archived, 0) = 0
               AND (?2 IS NULL OR a.cms_id = ?2 OR a.category_id = ?3)
               AND (?4 = 0 OR a.published = 1)
             ORDER BY COALESCE(a.order_index, 0) ASC, a.created_at ASC, a.title ASC
             LIMIT ?5",
            turso_params![
                profile_id,
                filter_cms_id,
                filter_cat_id.clone(),
                if published_only { 1i64 } else { 0i64 },
                limit
            ],
        )
        .await
        .map_err(|e| format!("Failed listing content: {e}"))?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).unwrap_or_default();
        let title: String = row.get(1).unwrap_or_default();
        let slug: String = row.get(2).unwrap_or_default();
        let excerpt: Option<String> = row.get(3).unwrap_or(None);
        let published: i64 = row.get(4).unwrap_or(0);
        let hidden: i64 = row.get(5).unwrap_or(0);
        let word_count: Option<i64> = row.get(6).unwrap_or(None);
        let reading_time_mins: Option<i64> = row.get(7).unwrap_or(None);
        let cms_id: Option<String> = row.get(8).unwrap_or(None);
        let category_id: Option<String> = row.get(9).unwrap_or(None);
        let collection_id: Option<String> = row.get(10).unwrap_or(None);
        let updated_at: String = row.get(11).unwrap_or_default();
        let cms_slug: Option<String> = row.get(12).unwrap_or(None);
        let collection_title: Option<String> = row.get(13).unwrap_or(None);
        let collection_slug: Option<String> = row.get(14).unwrap_or(None);
        let order_index: i64 = row.get(15).unwrap_or(0);

        let effective_hub_slug = cms_slug.clone().unwrap_or_else(|| "blog".to_string());
        items.push(json!({
            "id": id,
            "title": title,
            "slug": slug,
            "cms_slug": cms_slug,
            "cms_id": cms_id,
            "category_id": category_id,
            "collection_id": collection_id,
            "collection_title": collection_title,
            "collection_slug": collection_slug,
            "excerpt": excerpt,
            "status": if published == 1 { "published" } else { "draft" },
            "order_index": order_index,
            "hidden": hidden == 1,
            "word_count": word_count,
            "reading_time_mins": reading_time_mins,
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
             LIMIT 100",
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
        }));
    }

    Ok(json!({
        "count": items.len(),
        "filtered_content_type": resolved_hub.as_ref().map(|h| h.slug.clone()),
        "items": items,
        "collections": collections,
        "supported_content_types": [
            "blog", "docs", "guides", "notes", "n", "compare", "alternative",
            "prompt", "skills", "tools", "ai-tools", "videos", "podcast",
            "courses", "downloads", "events", "webinars", "services", "posts"
        ]
    }))
}

async fn find_content_row_id_and_hub(
    conn: &TursoConn,
    profile_id: &str,
    target: &str,
    content_type_hint: Option<&str>,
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
               AND COALESCE(a.archived, 0) = 0
               AND (a.id = ?2 OR LOWER(a.slug) = LOWER(?2))
               AND (?3 IS NULL OR a.cms_id = ?3 OR a.category_id = ?4)
             ORDER BY CASE WHEN a.id = ?2 THEN 0 ELSE 1 END, a.updated_at DESC
             LIMIT 1",
            turso_params![profile_id, target, hint_cms_id, hint_cat_id],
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
    let (resolved_id, _, _, _) =
        find_content_row_id_and_hub(ctx.user_db, &ctx.profile_id, &target, content_type_hint.as_deref()).await?;

    let mut rows = ctx
        .user_db
        .query(
            "SELECT a.id, a.cms_id, a.category_id, a.collection_id, a.slug, a.title,
                    a.excerpt, a.content, a.hero_image_url, a.media_id,
                    a.cta_button_text, a.cta_button_url, a.additional_details,
                    a.ai_summary, a.seo_title, a.seo_description, a.seo_keywords,
                    a.published, a.hidden, a.hide_author, a.word_count, a.reading_time_mins,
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
    let excerpt: Option<String> = row.get(6).unwrap_or(None);
    let content_html: Option<String> = row.get(7).unwrap_or(None);
    let hero_image_url: Option<String> = row.get(8).unwrap_or(None);
    let media_id: Option<String> = row.get(9).unwrap_or(None);
    let cta_button_text: Option<String> = row.get(10).unwrap_or(None);
    let cta_button_url: Option<String> = row.get(11).unwrap_or(None);
    let additional_details_raw: String = row.get(12).unwrap_or_else(|_| "[]".to_string());
    let ai_summary: Option<String> = row.get(13).unwrap_or(None);
    let seo_title: Option<String> = row.get(14).unwrap_or(None);
    let seo_description: Option<String> = row.get(15).unwrap_or(None);
    let seo_keywords: Option<String> = row.get(16).unwrap_or(None);
    let published: i64 = row.get(17).unwrap_or(0);
    let hidden: i64 = row.get(18).unwrap_or(0);
    let hide_author: i64 = row.get(19).unwrap_or(0);
    let word_count: Option<i64> = row.get(20).unwrap_or(None);
    let reading_time_mins: Option<i64> = row.get(21).unwrap_or(None);
    let created_at: String = row.get(22).unwrap_or_default();
    let updated_at: String = row.get(23).unwrap_or_default();
    let cms_slug: Option<String> = row.get(24).unwrap_or(None);
    let collection_title: Option<String> = row.get(25).unwrap_or(None);
    let collection_slug: Option<String> = row.get(26).unwrap_or(None);
    let order_index: i64 = row.get(27).unwrap_or(0);

    let additional_details: Value = serde_json::from_str(&additional_details_raw).unwrap_or_else(|_| json!([]));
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
        "excerpt": excerpt,
        "content": content_html,
        "hero_image_url": hero_image_url,
        "media_id": media_id,
        "cta_button_text": cta_button_text,
        "cta_button_url": cta_button_url,
        "additional_details": additional_details,
        "ai_summary": ai_summary,
        "seo_title": seo_title,
        "seo_description": seo_description,
        "seo_keywords": seo_keywords,
        "status": if published == 1 { "published" } else { "draft" },
        "published": published == 1,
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

/// Update an existing content entry's HTML body, title, slug, collection, hub, status, or metadata.
pub async fn content_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let target = optional_trimmed_string(&args, &["content_id_or_slug", "id", "slug", "post_id"])
        .ok_or("Missing required field: content_id_or_slug")?;

    let lookup_hint = optional_trimmed_string(&args, &["content_type", "cms_slug", "cms_id", "type"]);
    let (existing_id, existing_cat_id, existing_hub_slug, _) =
        find_content_row_id_and_hub(ctx.user_db, &ctx.profile_id, &target, lookup_hint.as_deref()).await?;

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

    let new_excerpt = optional_trimmed_string(&args, &["excerpt"]);
    let new_ai_summary = optional_trimmed_string(&args, &["ai_summary"]);
    let new_hero = optional_trimmed_string(&args, &["hero_image_url"]);
    let new_media = optional_trimmed_string(&args, &["media_id"]);
    let new_cta_text = optional_trimmed_string(&args, &["cta_button_text"]);
    let new_cta_url = optional_trimmed_string(&args, &["cta_button_url"]);
    let new_details = args
        .get("additional_details")
        .map(|v| normalize_additional_details(Some(v)));
    let new_seo_title = optional_trimmed_string(&args, &["seo_title"]);
    let new_seo_desc = optional_trimmed_string(&args, &["seo_description"]);
    let new_seo_kw = optional_trimmed_string(&args, &["seo_keywords"]);

    conn.execute(
        "UPDATE content SET
           updated_by         = ?1,
           cms_id             = COALESCE(?2, cms_id),
           category_id        = COALESCE(?3, category_id),
           collection_id      = COALESCE(?4, collection_id),
           title              = COALESCE(?5, title),
           slug               = COALESCE(?6, slug),
           content            = COALESCE(?7, content),
           word_count         = COALESCE(?8, word_count),
           reading_time_mins  = COALESCE(?9, reading_time_mins),
           excerpt            = COALESCE(?10, excerpt),
           ai_summary         = COALESCE(?11, ai_summary),
           hero_image_url     = COALESCE(?12, hero_image_url),
           media_id           = COALESCE(?13, media_id),
           cta_button_text    = COALESCE(?14, cta_button_text),
           cta_button_url     = COALESCE(?15, cta_button_url),
           additional_details = COALESCE(?16, additional_details),
           seo_title          = COALESCE(?17, seo_title),
           seo_description    = COALESCE(?18, seo_description),
           seo_keywords       = COALESCE(?19, seo_keywords),
           published          = COALESCE(?20, published),
           hidden             = COALESCE(?21, hidden),
           hide_author        = COALESCE(?22, hide_author),
           order_index        = COALESCE(?23, order_index),
           updated_at         = strftime('%Y-%m-%dT%H:%M:%SZ','now')
         WHERE id = ?24 AND profile_id = ?25",
        turso_params![
            ctx.agent_user_id.clone(),
            target_hub.as_ref().map(|h| h.cms_id.clone()),
            target_hub.as_ref().map(|h| h.category_id.clone()),
            new_col.as_ref().map(|c| c.id.clone()),
            new_title,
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
            new_seo_title,
            new_seo_desc,
            new_seo_kw,
            new_published,
            new_hidden,
            new_hide_author,
            new_order_index,
            existing_id.clone(),
            profile_id
        ],
    )
    .await
    .map_err(|e| format!("Failed updating content entry: {e}"))?;

    let updated = content_get(json!({ "content_id_or_slug": existing_id }), ctx).await?;
    Ok(json!({
        "updated": true,
        "post_id": updated.get("id"),
        "cms_slug": updated.get("cms_slug"),
        "collection_title": updated.get("collection_title"),
        "title": updated.get("title"),
        "slug": updated.get("slug"),
        "status": updated.get("status"),
        "word_count": updated.get("word_count"),
        "reading_time_mins": updated.get("reading_time_mins"),
        "public_url_hint": updated.get("public_url_hint")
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
        assert_eq!(normalize_content_type_alias("changelog"), "notes");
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
}

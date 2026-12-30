// src-tauri/src/commands/agents/tools/pages.rs
// Agent tool implementations for the "pages" domain (Website / Pages management).

use super::ToolCtx;
use serde_json::{json, Value};
use uuid::Uuid;

/// Helper: Normalize sections input into a standard SectionBlock array.
/// Supports JSON array of section objects, a single section object, or a JSON string.
/// Falls back to content_markdown wrapped in a text section block if sections is empty.
pub fn parse_and_normalize_sections(
    raw_val: Option<&Value>,
    content_fallback: &str,
) -> (String, usize, Vec<String>) {
    let mut parsed_list: Vec<Value> = Vec::new();

    if let Some(val) = raw_val {
        if let Some(arr) = val.as_array() {
            parsed_list = arr.clone();
        } else if let Some(s) = val.as_str() {
            if let Ok(Value::Array(arr)) = serde_json::from_str::<Value>(s) {
                parsed_list = arr;
            } else if let Ok(Value::Object(map)) = serde_json::from_str::<Value>(s) {
                parsed_list = vec![Value::Object(map)];
            }
        } else if val.is_object() {
            parsed_list = vec![val.clone()];
        }
    }

    if parsed_list.is_empty() && !content_fallback.trim().is_empty() {
        parsed_list.push(json!({
            "id": format!("sec_{}", Uuid::new_v4().simple()),
            "type": "text",
            "enabled": true,
            "order": 0,
            "data": {
                "text": content_fallback.trim()
            }
        }));
    }

    let mut section_types = Vec::new();
    let mut normalized = Vec::new();

    for (idx, mut item) in parsed_list.into_iter().enumerate() {
        if let Some(obj) = item.as_object_mut() {
            let id = obj
                .get("id")
                .and_then(Value::as_str)
                .map(String::from)
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| format!("sec_{}", Uuid::new_v4().simple()));
            obj.insert("id".to_string(), json!(id));

            let sec_type = obj
                .get("type")
                .and_then(Value::as_str)
                .map(String::from)
                .unwrap_or_else(|| "text".to_string());
            section_types.push(sec_type.clone());
            obj.insert("type".to_string(), json!(sec_type));

            if !obj.contains_key("enabled") {
                obj.insert("enabled".to_string(), json!(true));
            }

            if !obj.contains_key("order") {
                obj.insert("order".to_string(), json!(idx as i64));
            }

            if !obj.contains_key("data") {
                obj.insert("data".to_string(), json!({}));
            }

            normalized.push(Value::Object(obj.clone()));
        }
    }

    let count = normalized.len();
    let json_str = serde_json::to_string(&normalized).unwrap_or_else(|_| "[]".to_string());
    (json_str, count, section_types)
}

/// Helper: Normalize optional FAQ input into a JSON array string.
pub fn parse_faq_json(raw_val: Option<&Value>) -> String {
    if let Some(val) = raw_val {
        if let Some(arr) = val.as_array() {
            return serde_json::to_string(arr).unwrap_or_else(|_| "[]".to_string());
        } else if let Some(s) = val.as_str() {
            if let Ok(Value::Array(arr)) = serde_json::from_str::<Value>(s) {
                return serde_json::to_string(&arr).unwrap_or_else(|_| "[]".to_string());
            }
        }
    }
    "[]".to_string()
}

/// Draft or create a new website page with rich visual sections.
pub async fn page_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    super::helpers::run_idempotent_write(ctx, "page_create", &args, || {
        page_create_impl(args.clone(), ctx)
    })
    .await
}

async fn page_create_impl(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let title = args
        .get("title")
        .and_then(Value::as_str)
        .ok_or_else(|| "Missing required parameter: title".to_string())?
        .trim();

    if title.is_empty() {
        return Err("Title cannot be empty".to_string());
    }

    let default_slug = title
        .to_lowercase()
        .replace(|c: char| !c.is_alphanumeric() && c != ' ' && c != '-', "")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join("-");

    let slug = args
        .get("slug")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or(default_slug);

    let excerpt = args
        .get("excerpt")
        .and_then(Value::as_str)
        .map(|s| s.to_string());

    let published = args
        .get("published")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let content_markdown = args
        .get("content")
        .or_else(|| args.get("body"))
        .or_else(|| args.get("content_markdown"))
        .and_then(Value::as_str)
        .unwrap_or("");

    let (sections_json, section_count, section_types) =
        parse_and_normalize_sections(args.get("sections"), content_markdown);

    let faq_json = parse_faq_json(args.get("faq"));

    let seo_title = args.get("seo_title").and_then(Value::as_str).map(String::from);
    let seo_description = args.get("seo_description").and_then(Value::as_str).map(String::from);
    let seo_og_image = args.get("seo_og_image").and_then(Value::as_str).map(String::from);

    let id = format!("page_{}", Uuid::new_v4().simple());
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;

    ctx.user_db
        .execute(
            "INSERT INTO pages
               (id, profile_id, user_id, updated_by, slug, title, excerpt, sections, faq,
                published, nav_active, menu_active, footer_active,
                seo_title, seo_description, seo_og_image,
                created_at, updated_at)
             VALUES (?1, ?2, ?3, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 1, 1, 1, ?10, ?11, ?12, ?13, ?13)",
            crate::turso_params![
                id.clone(),
                ctx.profile_id.clone(),
                ctx.agent_user_id.clone(),
                slug.clone(),
                title.to_string(),
                excerpt,
                sections_json,
                faq_json,
                if published { 1 } else { 0 },
                seo_title,
                seo_description,
                seo_og_image,
                now
            ],
        )
        .await
        .map_err(|e| format!("Failed to create page: {e}"))?;

    Ok(json!({
        "success": true,
        "page": {
            "id": id,
            "title": title,
            "slug": slug,
            "published": published,
            "section_count": section_count,
            "section_types": section_types,
            "url": format!("/dashboard/pages/{}", id)
        },
        "message": format!(
            "Website page '{}' created successfully with {} section(s) (slug: /{})",
            title, section_count, slug
        )
    }))
}

/// Fetch a website page and all its visual sections by page ID or slug.
pub async fn page_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let target = args
        .get("page_id_or_slug")
        .or_else(|| args.get("id"))
        .or_else(|| args.get("slug"))
        .and_then(Value::as_str)
        .ok_or_else(|| "Missing required parameter: page_id_or_slug".to_string())?
        .trim();

    if target.is_empty() {
        return Err("Parameter page_id_or_slug cannot be empty".to_string());
    }

    let query = "SELECT id, profile_id, slug, title, excerpt, sections, faq, published,
                        nav_active, menu_active, footer_active, seo_title, seo_description,
                        seo_og_image, created_at, updated_at
                 FROM pages
                 WHERE profile_id = ?1 AND (id = ?2 OR slug = ?2)
                 LIMIT 1";

    let mut rows = ctx
        .user_db
        .query(query, crate::turso_params![ctx.profile_id.clone(), target])
        .await
        .map_err(|e| format!("Failed to fetch page '{target}': {e}"))?;

    let row = rows
        .next()
        .await
        .map_err(|e| format!("Database error: {e}"))?
        .ok_or_else(|| format!("Page with id or slug '{target}' not found"))?;

    let id: String = row.get(0).unwrap_or_default();
    let profile_id: String = row.get(1).unwrap_or_default();
    let slug: String = row.get(2).unwrap_or_default();
    let title: String = row.get(3).unwrap_or_default();
    let excerpt: Option<String> = row.get(4).ok();
    let sections_raw: String = row.get(5).unwrap_or_else(|_| "[]".to_string());
    let faq_raw: String = row.get(6).unwrap_or_else(|_| "[]".to_string());
    let published: i64 = row.get(7).unwrap_or(0);
    let nav_active: i64 = row.get(8).unwrap_or(1);
    let menu_active: i64 = row.get(9).unwrap_or(1);
    let footer_active: i64 = row.get(10).unwrap_or(1);
    let seo_title: Option<String> = row.get(11).ok();
    let seo_description: Option<String> = row.get(12).ok();
    let seo_og_image: Option<String> = row.get(13).ok();
    let created_at: i64 = row.get(14).unwrap_or(0);
    let updated_at: i64 = row.get(15).unwrap_or(0);

    let sections: Value = serde_json::from_str(&sections_raw).unwrap_or_else(|_| json!([]));
    let faq: Value = serde_json::from_str(&faq_raw).unwrap_or_else(|_| json!([]));
    let section_count = sections.as_array().map(|a| a.len()).unwrap_or(0);

    Ok(json!({
        "success": true,
        "page": {
            "id": id,
            "profile_id": profile_id,
            "slug": slug,
            "title": title,
            "excerpt": excerpt,
            "sections": sections,
            "faq": faq,
            "section_count": section_count,
            "published": published != 0,
            "nav_active": nav_active != 0,
            "menu_active": menu_active != 0,
            "footer_active": footer_active != 0,
            "seo_title": seo_title,
            "seo_description": seo_description,
            "seo_og_image": seo_og_image,
            "created_at": created_at,
            "updated_at": updated_at,
            "url": format!("/dashboard/pages/{}", id)
        }
    }))
}

/// Update an existing website page's visual sections, metadata, or status.
pub async fn page_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let target = args
        .get("page_id_or_slug")
        .or_else(|| args.get("id"))
        .or_else(|| args.get("slug"))
        .and_then(Value::as_str)
        .ok_or_else(|| "Missing required parameter: page_id_or_slug".to_string())?
        .trim();

    if target.is_empty() {
        return Err("Parameter page_id_or_slug cannot be empty".to_string());
    }

    // Verify page exists
    let check_query = "SELECT id, slug, title FROM pages WHERE profile_id = ?1 AND (id = ?2 OR slug = ?2) LIMIT 1";
    let mut rows = ctx
        .user_db
        .query(check_query, crate::turso_params![ctx.profile_id.clone(), target])
        .await
        .map_err(|e| format!("Failed to lookup page '{target}': {e}"))?;

    let row = rows
        .next()
        .await
        .map_err(|e| format!("Database error: {e}"))?
        .ok_or_else(|| format!("Page with id or slug '{target}' not found"))?;

    let page_id: String = row.get(0).unwrap_or_default();
    let current_slug: String = row.get(1).unwrap_or_default();
    let current_title: String = row.get(2).unwrap_or_default();

    let mut updates = Vec::new();
    let mut params: Vec<crate::db::turso::TursoParam> = Vec::new();

    let mut final_title = current_title;
    if let Some(title) = args.get("title").and_then(Value::as_str) {
        if !title.trim().is_empty() {
            final_title = title.trim().to_string();
            updates.push(format!("title = ?{}", params.len() + 1));
            params.push(final_title.clone().into());
        }
    }

    let mut final_slug = current_slug;
    if let Some(slug) = args.get("slug").and_then(Value::as_str) {
        if !slug.trim().is_empty() {
            final_slug = slug.trim().to_string();
            updates.push(format!("slug = ?{}", params.len() + 1));
            params.push(final_slug.clone().into());
        }
    }

    if let Some(excerpt) = args.get("excerpt").and_then(Value::as_str) {
        updates.push(format!("excerpt = ?{}", params.len() + 1));
        params.push(excerpt.to_string().into());
    }

    let mut section_count_opt = None;
    let mut section_types_opt = None;
    if args.get("sections").is_some()
        || args.get("content").is_some()
        || args.get("body").is_some()
        || args.get("content_markdown").is_some()
    {
        let content_fb = args
            .get("content")
            .or_else(|| args.get("body"))
            .or_else(|| args.get("content_markdown"))
            .and_then(Value::as_str)
            .unwrap_or("");
        let (sec_json, count, types) =
            parse_and_normalize_sections(args.get("sections"), content_fb);
        updates.push(format!("sections = ?{}", params.len() + 1));
        params.push(sec_json.into());
        section_count_opt = Some(count);
        section_types_opt = Some(types);
    }

    if let Some(faq_val) = args.get("faq") {
        let faq_json = parse_faq_json(Some(faq_val));
        updates.push(format!("faq = ?{}", params.len() + 1));
        params.push(faq_json.into());
    }

    if let Some(published) = args.get("published").and_then(Value::as_bool) {
        updates.push(format!("published = ?{}", params.len() + 1));
        params.push((if published { 1i64 } else { 0i64 }).into());
    }

    if let Some(st) = args.get("seo_title").and_then(Value::as_str) {
        updates.push(format!("seo_title = ?{}", params.len() + 1));
        params.push(st.to_string().into());
    }
    if let Some(sd) = args.get("seo_description").and_then(Value::as_str) {
        updates.push(format!("seo_description = ?{}", params.len() + 1));
        params.push(sd.to_string().into());
    }
    if let Some(so) = args.get("seo_og_image").and_then(Value::as_str) {
        updates.push(format!("seo_og_image = ?{}", params.len() + 1));
        params.push(so.to_string().into());
    }

    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;

    updates.push("content_version = COALESCE(content_version, 1) + 1".to_string());
    updates.push(format!("updated_at = ?{}", params.len() + 1));
    params.push(now.into());
    updates.push(format!("updated_by = ?{}", params.len() + 1));
    params.push(ctx.agent_user_id.clone().into());

    let sql = format!(
        "UPDATE pages SET {} WHERE profile_id = ?{} AND id = ?{}",
        updates.join(", "),
        params.len() + 1,
        params.len() + 2
    );
    params.push(ctx.profile_id.clone().into());
    params.push(page_id.clone().into());

    ctx.user_db
        .execute(&sql, params)
        .await
        .map_err(|e| format!("Failed to update page: {e}"))?;

    Ok(json!({
        "success": true,
        "page": {
            "id": page_id,
            "title": final_title,
            "slug": final_slug,
            "section_count": section_count_opt,
            "section_types": section_types_opt,
            "url": format!("/dashboard/pages/{}", page_id)
        },
        "message": format!("Website page '{}' updated successfully", final_title)
    }))
}

/// Publish or unpublish a website page.
pub async fn page_publish(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let target = args
        .get("page_id_or_slug")
        .or_else(|| args.get("id"))
        .or_else(|| args.get("slug"))
        .and_then(Value::as_str)
        .ok_or_else(|| "Missing required parameter: page_id_or_slug".to_string())?
        .trim();

    let publish_state = args
        .get("published")
        .or_else(|| args.get("publish"))
        .and_then(Value::as_bool)
        .unwrap_or(true);

    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;

    let affected = ctx
        .user_db
        .execute(
            "UPDATE pages
             SET published = ?1, updated_at = ?2, updated_by = ?3
             WHERE profile_id = ?4 AND (id = ?5 OR slug = ?5)",
            crate::turso_params![
                if publish_state { 1 } else { 0 },
                now,
                ctx.agent_user_id.clone(),
                ctx.profile_id.clone(),
                target
            ],
        )
        .await
        .map_err(|e| format!("Failed to update page status: {e}"))?;

    if affected == 0 {
        return Err(format!("Page with id or slug '{target}' not found"));
    }

    Ok(json!({
        "success": true,
        "target": target,
        "published": publish_state,
        "message": format!(
            "Page '{}' is now {}",
            target,
            if publish_state { "published" } else { "draft" }
        )
    }))
}

/// List website pages for the profile.
pub async fn page_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let published_only = args
        .get("published_only")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let query = if published_only {
        "SELECT id, title, slug, excerpt, published, sections, updated_at
         FROM pages
         WHERE profile_id = ?1 AND published = 1
         ORDER BY updated_at DESC LIMIT 50"
    } else {
        "SELECT id, title, slug, excerpt, published, sections, updated_at
         FROM pages
         WHERE profile_id = ?1
         ORDER BY updated_at DESC LIMIT 50"
    };

    let mut rows = ctx
        .user_db
        .query(query, crate::turso_params![ctx.profile_id.clone()])
        .await
        .map_err(|e| format!("Failed to query pages: {e}"))?;

    let mut pages = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let id: String = row.get(0).unwrap_or_default();
        let title: String = row.get(1).unwrap_or_default();
        let slug: String = row.get(2).unwrap_or_default();
        let excerpt: Option<String> = row.get(3).ok();
        let pub_val: i64 = row.get(4).unwrap_or(0);
        let sections_raw: String = row.get(5).unwrap_or_else(|_| "[]".to_string());
        let updated_at: i64 = row.get(6).unwrap_or(0);

        let section_count = serde_json::from_str::<Vec<Value>>(&sections_raw)
            .map(|v| v.len())
            .unwrap_or(0);

        pages.push(json!({
            "id": id,
            "title": title,
            "slug": slug,
            "excerpt": excerpt,
            "published": pub_val != 0,
            "section_count": section_count,
            "updated_at": updated_at
        }));
    }

    Ok(json!({
        "total": pages.len(),
        "pages": pages
    }))
}

/// Helper: Extracts a SectionEditor schema array from HTML data-field attributes,
/// or normalizes provided schema args.
pub fn extract_or_normalize_schema(args: &Value, html: &str) -> String {
    // 1. If explicit schema provided by user/agent:
    if let Some(s) = args.get("schema") {
        if let Some(arr) = s.as_array() {
            if !arr.is_empty() {
                return serde_json::to_string(arr).unwrap_or_else(|_| "[]".to_string());
            }
        } else if let Some(str_val) = s.as_str() {
            if let Ok(val) = serde_json::from_str::<Value>(str_val) {
                if let Some(arr) = val.as_array() {
                    if !arr.is_empty() {
                        return str_val.to_string();
                    }
                }
            }
        }
    }

    // 2. Auto-derive schema from HTML data-field attributes
    let mut fields: Vec<Value> = Vec::new();
    let mut seen = std::collections::HashSet::new();

    let scan_delimiters = [("data-field=\"", '"'), ("data-field='", '\'')];

    for (prefix, quote_char) in scan_delimiters {
        for part in html.split(prefix).skip(1) {
            if let Some(end_quote) = part.find(quote_char) {
                let field_name = part[..end_quote].trim();
                // Ensure valid identifier name
                if !field_name.is_empty()
                    && !seen.contains(field_name)
                    && field_name.chars().all(|c| c.is_alphanumeric() || c == '_' || c == '-')
                {
                    seen.insert(field_name.to_string());

                    let lower = field_name.to_lowercase();
                    let field_type = if lower.contains("desc")
                        || lower.contains("subtitle")
                        || lower.contains("text")
                        || lower.contains("content")
                    {
                        "textarea"
                    } else if lower.contains("color") || lower.contains("bg") {
                        "text"
                    } else if lower.contains("image") || lower.contains("icon") || lower.contains("url") {
                        "text"
                    } else {
                        "text"
                    };

                    let mut label = String::new();
                    let mut prev_is_lower = false;
                    for ch in field_name.chars() {
                        if ch.is_uppercase() && prev_is_lower {
                            label.push(' ');
                        }
                        if label.is_empty() {
                            label.push(ch.to_ascii_uppercase());
                        } else if ch == '_' || ch == '-' {
                            label.push(' ');
                        } else {
                            label.push(ch);
                        }
                        prev_is_lower = ch.is_lowercase();
                    }

                    fields.push(json!({
                        "name": field_name,
                        "label": label,
                        "type": field_type
                    }));
                }
            }
        }
    }

    // Always ensure background color and text color fields exist
    let has_bg = fields.iter().any(|f| f["name"] == "bgColor" || f["name"] == "backgroundColor");
    let has_text = fields.iter().any(|f| f["name"] == "textColor" || f["name"] == "color");
    if !has_bg {
        fields.push(json!({
            "name": "bgColor",
            "label": "Background Color",
            "type": "color"
        }));
    }
    if !has_text {
        fields.push(json!({
            "name": "textColor",
            "label": "Text Color",
            "type": "color"
        }));
    }

    // Auto-inject URL link field for any button fields that don't have a paired URL field
    let mut btn_url_fields = Vec::new();
    for f in &fields {
        let name = f["name"].as_str().unwrap_or("");
        let lower = name.to_lowercase();
        if (lower.contains("btn") || lower.contains("button"))
            && !lower.ends_with("url")
            && !lower.ends_with("link")
        {
            let url_name = format!("{name}Url");
            if !fields.iter().any(|x| x["name"] == url_name) {
                let base_label = f["label"].as_str().unwrap_or(name);
                let label = format!("{base_label} Link (URL)");
                btn_url_fields.push(json!({
                    "name": url_name,
                    "label": label,
                    "type": "url"
                }));
            }
        }
    }
    fields.extend(btn_url_fields);

    serde_json::to_string(&fields).unwrap_or_else(|_| "[]".to_string())
}

/// Create a new custom HTML/CSS/JS component stored in user_components.
/// Can be included in any page section via `{ "type": "custom", "component_id": "comp_..." }`.
pub async fn component_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let name = args
        .get("name")
        .and_then(Value::as_str)
        .ok_or_else(|| "Missing required parameter: name".to_string())?
        .trim();

    if name.is_empty() {
        return Err("Parameter name cannot be empty".to_string());
    }

    let html = args
        .get("html")
        .and_then(Value::as_str)
        .ok_or_else(|| "Missing required parameter: html".to_string())?
        .trim();

    if html.is_empty() {
        return Err("Parameter html cannot be empty".to_string());
    }

    let css = args.get("css").and_then(Value::as_str).unwrap_or("");
    let js = args.get("js").and_then(Value::as_str).unwrap_or("");
    let ts = args.get("ts").and_then(Value::as_str).unwrap_or("");
    let raw_collection = args
        .get("collection")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim();
    let raw_type = args
        .get("type")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim();

    // Smart collection and type normalization matching Visual Builder SectionPickerModal categories
    let (collection, comp_type) = if !raw_collection.is_empty() {
        let norm_col = match raw_collection.to_lowercase().as_str() {
            "hero" => "Hero",
            "navigation" | "nav" | "header" => "Navigation",
            "content" => "Content",
            "conversion" | "pricing" | "commercial" => "Conversion",
            "lead capture" | "lead_capture" | "leadcapture" | "leads" | "optin" => "Lead Capture",
            "social proof" | "social_proof" | "testimonials" => "Social Proof",
            "showcase" => "Showcase",
            "footer" => "Footer",
            "education" | "curriculum" => "Education",
            _ => raw_collection,
        };
        (norm_col.to_string(), if !raw_type.is_empty() { raw_type.to_string() } else { norm_col.to_lowercase() })
    } else {
        // Infer from name or raw_type
        let name_lower = name.to_lowercase();
        let type_lower = raw_type.to_lowercase();
        if name_lower.contains("hero") || type_lower.contains("hero") {
            ("Hero".to_string(), "hero".to_string())
        } else if name_lower.contains("nav") || name_lower.contains("header") || type_lower.contains("nav") {
            ("Navigation".to_string(), "sc_navbar".to_string())
        } else if name_lower.contains("footer") || type_lower.contains("footer") {
            ("Footer".to_string(), "sc_footer".to_string())
        } else if name_lower.contains("vault")
            || name_lower.contains("drop")
            || name_lower.contains("lead")
            || name_lower.contains("optin")
            || type_lower.contains("skill_drop")
            || type_lower.contains("drops_showcase")
            || type_lower.contains("chat_drop")
            || type_lower.contains("resource_vault")
        {
            ("Lead Capture".to_string(), if !raw_type.is_empty() { raw_type.to_string() } else { "skill_drop".to_string() })
        } else if name_lower.contains("price") || name_lower.contains("pricing") || type_lower.contains("pricing") {
            ("Conversion".to_string(), "pricing".to_string())
        } else if name_lower.contains("testimonial") || name_lower.contains("review") {
            ("Social Proof".to_string(), "testimonials".to_string())
        } else if name_lower.contains("faq") || name_lower.contains("question") {
            ("Content".to_string(), "faq".to_string())
        } else if name_lower.contains("showcase") || name_lower.contains("feature") {
            ("Showcase".to_string(), "features".to_string())
        } else {
            ("Custom".to_string(), "custom".to_string())
        }
    };

    let is_global = if args.get("is_global").and_then(Value::as_bool).unwrap_or(false)
        || args.get("is_global").and_then(Value::as_i64).unwrap_or(0) == 1
    {
        1i64
    } else {
        0i64
    };

    let id = format!("comp_{}", Uuid::new_v4().simple());
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64;

    let schema_json = extract_or_normalize_schema(&args, html);
    let backing_form = super::forms::ensure_backing_form_for_component(ctx, name, html, &args).await?;
    let html_to_save = backing_form
        .as_ref()
        .map(|b| b.wired_html.as_str())
        .unwrap_or(html);

    let insert_res = ctx.user_db
        .execute(
            "INSERT INTO user_components
               (id, profile_id, name, thumbnail_url, html, css, js, ts, schema, source, type, collection, is_primary, is_global, created_at)
             VALUES (?1, ?2, ?3, NULL, ?4, ?5, ?6, ?7, ?8, 'agent', ?9, ?10, 0, ?11, ?12)",
            crate::turso_params![
                id.clone(),
                ctx.profile_id.clone(),
                name.to_string(),
                html_to_save.to_string(),
                css.to_string(),
                js.to_string(),
                ts.to_string(),
                schema_json.clone(),
                comp_type.to_string(),
                collection.to_string(),
                is_global,
                now
            ],
        )
        .await;

    if let Err(e) = insert_res {
        let err_str = e.to_string();
        if err_str.contains("no column named is_global") {
            let _ = ctx
                .user_db
                .execute("ALTER TABLE user_components ADD COLUMN is_global INTEGER DEFAULT 0", crate::turso_params![])
                .await;

            ctx.user_db
                .execute(
                    "INSERT INTO user_components
                       (id, profile_id, name, thumbnail_url, html, css, js, ts, schema, source, type, collection, is_primary, is_global, created_at)
                     VALUES (?1, ?2, ?3, NULL, ?4, ?5, ?6, ?7, ?8, 'agent', ?9, ?10, 0, ?11, ?12)",
                    crate::turso_params![
                        id.clone(),
                        ctx.profile_id.clone(),
                        name.to_string(),
                        html_to_save.to_string(),
                        css.to_string(),
                        js.to_string(),
                        ts.to_string(),
                        schema_json.clone(),
                        comp_type.to_string(),
                        collection.to_string(),
                        is_global,
                        now
                    ],
                )
                .await
                .map_err(|e2| format!("Failed to create custom component: {e2}"))?;
        } else if err_str.contains("no column named ts") {
            // Self-heal: Try adding column ts; if fails, fall back to insert without ts column
            let _ = ctx
                .user_db
                .execute("ALTER TABLE user_components ADD COLUMN ts TEXT", crate::turso_params![])
                .await;

            ctx.user_db
                .execute(
                    "INSERT INTO user_components
                       (id, profile_id, name, thumbnail_url, html, css, js, schema, source, type, collection, is_primary, created_at)
                     VALUES (?1, ?2, ?3, NULL, ?4, ?5, ?6, ?7, 'agent', ?8, ?9, 0, ?10)",
                    crate::turso_params![
                        id.clone(),
                        ctx.profile_id.clone(),
                        name.to_string(),
                        html_to_save.to_string(),
                        css.to_string(),
                        js.to_string(),
                        schema_json.clone(),
                        comp_type.to_string(),
                        collection.to_string(),
                        now
                    ],
                )
                .await
                .map_err(|e2| format!("Failed to create custom component: {e2}"))?;
        } else {
            return Err(format!("Failed to create custom component: {err_str}"));
        }
    }

    let mut resp = json!({
        "success": true,
        "component": {
            "id": id.clone(),
            "name": name,
            "collection": collection,
            "is_global": is_global,
            "section_reference": {
                "type": "custom",
                "component_id": id.clone()
            }
        },
        "message": format!(
            "Custom component '{}' created successfully with ID '{}'. Add to a page with {{'type': 'custom', 'component_id': '{}'}}.",
            name, id, id
        )
    });
    if let Some(bf) = backing_form {
        resp["form"] = json!({
            "id": bf.form_id,
            "slug": bf.slug,
            "published": bf.published,
            "question_count": bf.question_count,
            "auto_created": bf.auto_created,
            "submit_endpoint": format!("/api/forms/{}/submit", bf.slug),
        });
    }
    Ok(resp)
}

/// List custom components stored in user_components for the active profile.
pub async fn component_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let collection_filter = args.get("collection").and_then(Value::as_str).map(|s| s.trim());

    let (query, params) = if let Some(coll) = collection_filter {
        (
            "SELECT id, name, collection, type, source, COALESCE(is_global, 0), created_at FROM user_components WHERE profile_id = ?1 AND collection = ?2 ORDER BY created_at DESC LIMIT 50",
            crate::turso_params![ctx.profile_id.clone(), coll.to_string()],
        )
    } else {
        (
            "SELECT id, name, collection, type, source, COALESCE(is_global, 0), created_at FROM user_components WHERE profile_id = ?1 ORDER BY created_at DESC LIMIT 50",
            crate::turso_params![ctx.profile_id.clone()],
        )
    };

    let query_res = ctx.user_db.query(query, params).await;
    let mut rows = match query_res {
        Ok(r) => r,
        Err(_) => {
            let (fb_query, fb_params) = if let Some(coll) = collection_filter {
                (
                    "SELECT id, name, collection, type, source, 0, created_at FROM user_components WHERE profile_id = ?1 AND collection = ?2 ORDER BY created_at DESC LIMIT 50",
                    crate::turso_params![ctx.profile_id.clone(), coll.to_string()],
                )
            } else {
                (
                    "SELECT id, name, collection, type, source, 0, created_at FROM user_components WHERE profile_id = ?1 ORDER BY created_at DESC LIMIT 50",
                    crate::turso_params![ctx.profile_id.clone()],
                )
            };
            ctx.user_db
                .query(fb_query, fb_params)
                .await
                .map_err(|e| format!("Failed to list custom components: {e}"))?
        }
    };

    let mut components = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let id: String = row.get(0).unwrap_or_default();
        let name: String = row.get(1).unwrap_or_default();
        let collection: String = row.get(2).unwrap_or_else(|_| "Custom".to_string());
        let comp_type: String = row.get(3).unwrap_or_else(|_| "custom".to_string());
        let source: String = row.get(4).unwrap_or_else(|_| "manual".to_string());
        let is_global: i64 = row.get(5).unwrap_or(0);
        let created_at: i64 = row.get(6).unwrap_or(0);

        components.push(json!({
            "id": id,
            "name": name,
            "collection": collection,
            "type": comp_type,
            "source": source,
            "is_global": is_global,
            "created_at": created_at
        }));
    }

    Ok(json!({
        "total": components.len(),
        "components": components
    }))
}

/// Fetch a custom component by its ID with full HTML, CSS, and JS.
pub async fn component_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let component_id = args
        .get("component_id")
        .or_else(|| args.get("id"))
        .and_then(Value::as_str)
        .ok_or_else(|| "Missing required parameter: component_id".to_string())?
        .trim();

    if component_id.is_empty() {
        return Err("Parameter component_id cannot be empty".to_string());
    }

    let query_res = ctx
        .user_db
        .query(
            "SELECT id, name, html, css, js, schema, collection, type, source, COALESCE(is_global, 0), created_at FROM user_components WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
            crate::turso_params![ctx.profile_id.clone(), component_id.to_string()],
        )
        .await;

    let mut rows = match query_res {
        Ok(r) => r,
        Err(_) => ctx
            .user_db
            .query(
                "SELECT id, name, html, css, js, schema, collection, type, source, 0, created_at FROM user_components WHERE profile_id = ?1 AND id = ?2 LIMIT 1",
                crate::turso_params![ctx.profile_id.clone(), component_id.to_string()],
            )
            .await
            .map_err(|e| format!("Failed to fetch custom component '{component_id}': {e}"))?,
    };

    let row = rows
        .next()
        .await
        .map_err(|e| format!("Database error: {e}"))?
        .ok_or_else(|| format!("Custom component with ID '{component_id}' not found"))?;

    let id: String = row.get(0).unwrap_or_default();
    let name: String = row.get(1).unwrap_or_default();
    let html: String = row.get(2).unwrap_or_default();
    let css: Option<String> = row.get(3).ok();
    let js: Option<String> = row.get(4).ok();
    let schema: Option<String> = row.get(5).ok();
    let collection: String = row.get(6).unwrap_or_else(|_| "Custom".to_string());
    let comp_type: String = row.get(7).unwrap_or_else(|_| "custom".to_string());
    let source: String = row.get(8).unwrap_or_else(|_| "manual".to_string());
    let is_global: i64 = row.get(9).unwrap_or(0);
    let created_at: i64 = row.get(10).unwrap_or(0);

    Ok(json!({
        "component": {
            "id": id,
            "name": name,
            "html": html,
            "css": css.unwrap_or_default(),
            "js": js.unwrap_or_default(),
            "schema": schema.unwrap_or_else(|| "[]".to_string()),
            "collection": collection,
            "type": comp_type,
            "source": source,
            "is_global": is_global,
            "created_at": created_at
        }
    }))
}

/// Canonical sections catalog embedded directly from the shared frontend JSON at compile-time.
/// Single source of truth shared between src/components/pagex and Rust.
const SECTIONS_CATALOG_RAW: &str = include_str!("../../../../../src/components/pagex/sections-catalog.json");

/// Resolve a category query or alias into canonical catalog categories.
pub fn resolve_canonical_categories(query: &str) -> Vec<&'static str> {
    let q = query.trim().to_lowercase();
    match q.as_str() {
        "hero" | "banner" | "intro" | "landing_hero" => vec!["Hero"],
        "navigation" | "nav" | "navbar" | "header" | "menu" => vec!["Navigation"],
        "features" | "feature" | "use_cases" | "use-cases" | "usecases" | "services" | "benefits" => vec!["Features"],
        "showcase" | "workspace" | "under_the_hood" | "split" | "demo" | "product" => vec!["Showcase"],
        "conversion" | "commercial" | "pricing" | "price" | "plans" | "cta" | "call to action" | "sales" | "buy" => vec!["Conversion"],
        "lead capture" | "lead_capture" | "leadcapture" | "leads" | "lead" | "optin" | "gated" | "drops" | "vault" | "skill_drop" | "drops_showcase" | "chat_drop" | "resource_vault" => vec!["Lead Capture"],
        "content" | "faq" | "faqs" | "questions" | "about" | "text" | "rich_text" | "copy" | "misc" => vec!["Content"],
        "social proof" | "social_proof" | "socialproof" | "testimonials" | "testimonial" | "reviews" | "review" | "ratings" | "trust" => vec!["Social Proof"],
        "footer" | "bottom" => vec!["Footer"],
        "education" | "curriculum" | "course" | "syllabus" | "modules" => vec!["Education"],
        _ => vec![],
    }
}

/// Tool: Look up JSON schema and sample data for any native page section type,
/// filter by theme (e.g. 'superconsole', 'classic', 'nike', 'tesla'), category,
/// or list available sections and themes with AI selection guidance.
/// Reads directly from the single source of truth `src/components/pagex/sections-catalog.json`.
pub async fn page_get_section_schema(params: Value, _ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let catalog: Value = serde_json::from_str(SECTIONS_CATALOG_RAW)
        .map_err(|e| format!("Corrupt sections catalog JSON: {e}"))?;

    let sections = catalog
        .get("sections")
        .and_then(Value::as_array)
        .ok_or_else(|| "Sections catalog missing 'sections' array".to_string())?;

    let themes_list = catalog.get("themes").and_then(Value::as_array);

    // Support section_types as an array: ["sc_hero", "hero_section"]
    // OR types as an array: ["sc_hero", "hero_section"]
    // OR section_type as a string (either single "sc_hero" or comma-separated "sc_hero, hero_section")
    let mut requested_types: Vec<String> = Vec::new();
    if let Some(arr) = params.get("section_types").or_else(|| params.get("types")).and_then(Value::as_array) {
        for v in arr {
            if let Some(s) = v.as_str() {
                let t = s.trim().to_lowercase();
                if !t.is_empty() && !requested_types.contains(&t) {
                    requested_types.push(t);
                }
            }
        }
    } else if let Some(s) = params.get("section_type").and_then(Value::as_str) {
        for part in s.split(',') {
            let t = part.trim().to_lowercase();
            if !t.is_empty() && !requested_types.contains(&t) {
                requested_types.push(t);
            }
        }
    }

    let theme_filter = params
        .get("theme")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_lowercase();

    let category_filter = params
        .get("category")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_lowercase();

    let limit = params
        .get("limit")
        .and_then(Value::as_u64)
        .map(|n| n as usize);

    // 0. Themes Catalog Discovery (e.g. section_type: "themes" or theme: "list")
    if requested_types.iter().any(|t| t == "themes") || theme_filter == "list" || theme_filter == "all" {
        return Ok(json!({
            "available_themes": themes_list.cloned().unwrap_or_default(),
            "usage": "To fetch all section blocks tailored to a specific theme, call page_get_section_schema with theme (e.g. 'superconsole', 'classic', 'nike', 'tesla')."
        }));
    }

    // 1. Explicit Category Filter requested (CATEGORY IS PRIMARY)
    if !category_filter.is_empty() {
        if category_filter == "list" || category_filter == "all" {
            return Ok(json!({
                "categories": [
                    { "name": "Hero", "description": "Hero banners, main headlines, intro sections", "sections": ["sc_hero", "hero_section"] },
                    { "name": "Navigation", "description": "Top navigation header with brand and links", "sections": ["sc_navbar"] },
                    { "name": "Features", "description": "Feature highlights, interactive tabs, capability grids", "sections": ["sc_use_cases"] },
                    { "name": "Showcase", "description": "Split product previews, architecture, live terminals", "sections": ["sc_workspace", "sc_under_the_hood"] },
                    { "name": "Conversion", "description": "Pricing tiers, subscription plans, CTA banners", "sections": ["pricing", "cta_section"] },
                    { "name": "Lead Capture", "description": "Interactive drop gates, chat drops, and 1-email resource vaults", "sections": ["skill_drop", "drops_showcase", "chat_drop", "resource_vault"] },
                    { "name": "Content", "description": "FAQ accordions, about company, rich text articles", "sections": ["faq", "about_section", "text"] },
                    { "name": "Social Proof", "description": "Customer testimonials, reviews, trust badges", "sections": ["testimonials"] },
                    { "name": "Footer", "description": "Site footer, copyright, legal links, status indicator", "sections": ["sc_footer"] },
                    { "name": "Education", "description": "Curriculum, course modules, lesson plans", "sections": ["curriculum"] },
                ],
                "guidance": "MANDATORY: When designing any custom component, first inspect the matching category via page_get_section_schema(category: '<Category>') to learn layout, typography, CSS variables, and data-fields."
            }));
        }

        let matched_categories = resolve_canonical_categories(&category_filter);
        let mut matches: Vec<Value> = sections
            .iter()
            .filter(|sec| {
                let sec_cat = sec.get("category").and_then(Value::as_str).unwrap_or("");
                if !matched_categories.is_empty() {
                    matched_categories.iter().any(|c| c.eq_ignore_ascii_case(sec_cat))
                } else {
                    sec_cat.to_lowercase().contains(&category_filter)
                        || sec.get("type").and_then(Value::as_str).map(|t| t.to_lowercase() == category_filter).unwrap_or(false)
                }
            })
            .map(|sec| {
                json!({
                    "type": sec.get("type").unwrap_or(&Value::Null),
                    "name": sec.get("name").unwrap_or(&Value::Null),
                    "theme": sec.get("theme").unwrap_or(&Value::Null),
                    "category": sec.get("category").unwrap_or(&Value::Null),
                    "description": sec.get("description").unwrap_or(&Value::Null),
                    "ai_summary": sec.get("ai_summary").unwrap_or(&Value::Null),
                    "when_to_use": sec.get("when_to_use").unwrap_or(&Value::Null),
                    "schema": sec.get("schema").unwrap_or(&Value::Null),
                    "sample_data": sec.get("default_data").unwrap_or(&Value::Null),
                    "reference_html": sec.get("reference_html").unwrap_or(&Value::Null),
                    "reference_css": sec.get("reference_css").unwrap_or(&Value::Null),
                })
            })
            .collect();

        if let Some(l) = limit {
            matches.truncate(l);
        }

        let canonical_name = if !matched_categories.is_empty() {
            matched_categories[0]
        } else {
            &category_filter
        };

        return Ok(json!({
            "category": canonical_name,
            "filter": format!("category: {}", category_filter),
            "count": matches.len(),
            "sections": matches,
            "guidance": "MANDATORY: Learn layout structure, typography scale, responsive breakpoints, and CSS variables from these matching category blueprints before building custom components."
        }));
    }

    // 2. Multiple Specific Section Types Requested (e.g. section_types: ["sc_hero", "hero_section"])
    if requested_types.len() > 1 {
        let mut matches: Vec<Value> = Vec::new();
        for req in &requested_types {
            for sec in sections {
                let matches_type = sec
                    .get("type")
                    .and_then(Value::as_str)
                    .map(|t| t.to_lowercase() == *req)
                    .unwrap_or(false);

                let matches_alias = sec
                    .get("aliases")
                    .and_then(Value::as_array)
                    .map(|arr| {
                        arr.iter().any(|a| {
                            a.as_str()
                                .map(|s| s.to_lowercase() == *req)
                                .unwrap_or(false)
                        })
                    })
                    .unwrap_or(false);

                if matches_type || matches_alias {
                    matches.push(json!({
                        "type": sec.get("type").unwrap_or(&Value::Null),
                        "name": sec.get("name").unwrap_or(&Value::Null),
                        "theme": sec.get("theme").unwrap_or(&Value::Null),
                        "category": sec.get("category").unwrap_or(&Value::Null),
                        "description": sec.get("description").unwrap_or(&Value::Null),
                        "ai_summary": sec.get("ai_summary").unwrap_or(&Value::Null),
                        "when_to_use": sec.get("when_to_use").unwrap_or(&Value::Null),
                        "schema": sec.get("schema").unwrap_or(&Value::Null),
                        "sample_data": sec.get("default_data").unwrap_or(&Value::Null),
                        "reference_html": sec.get("reference_html").unwrap_or(&Value::Null),
                        "reference_css": sec.get("reference_css").unwrap_or(&Value::Null),
                    }));
                    break;
                }
            }
        }

        if let Some(l) = limit {
            matches.truncate(l);
        }

        return Ok(json!({
            "requested_types": requested_types,
            "count": matches.len(),
            "sections": matches,
            "guidance": "Compare the reference blueprints to craft your bespoke custom component."
        }));
    }

    // 3. Single Specific Section Type Requested (e.g. section_type: "sc_hero" or "hero")
    if requested_types.len() == 1 {
        let single_type = &requested_types[0];
        if single_type != "list" && single_type != "all" {
            // First: Check if single_type is a category word (e.g. "hero", "showcase", "features", "conversion", "social proof")
            let canonical_cats = resolve_canonical_categories(single_type);
            let is_category_word = matches!(
                single_type.as_str(),
                "hero" | "content" | "features" | "showcase" | "conversion" | "commercial" | "lead capture" | "lead_capture" | "leads" | "social proof" | "social_proof" | "footer" | "navigation" | "education"
            );

            if is_category_word && !canonical_cats.is_empty() {
                let category_matches: Vec<Value> = sections
                    .iter()
                    .filter(|sec| {
                        sec.get("category")
                            .and_then(Value::as_str)
                            .map(|c| canonical_cats.iter().any(|cat| cat.eq_ignore_ascii_case(c)))
                            .unwrap_or(false)
                    })
                    .map(|sec| {
                        json!({
                            "type": sec.get("type").unwrap_or(&Value::Null),
                            "name": sec.get("name").unwrap_or(&Value::Null),
                            "theme": sec.get("theme").unwrap_or(&Value::Null),
                            "category": sec.get("category").unwrap_or(&Value::Null),
                            "description": sec.get("description").unwrap_or(&Value::Null),
                            "ai_summary": sec.get("ai_summary").unwrap_or(&Value::Null),
                            "when_to_use": sec.get("when_to_use").unwrap_or(&Value::Null),
                            "schema": sec.get("schema").unwrap_or(&Value::Null),
                            "sample_data": sec.get("default_data").unwrap_or(&Value::Null),
                            "reference_html": sec.get("reference_html").unwrap_or(&Value::Null),
                            "reference_css": sec.get("reference_css").unwrap_or(&Value::Null),
                        })
                    })
                    .collect();

                if !category_matches.is_empty() {
                    let mut res = category_matches;
                    if let Some(l) = limit {
                        res.truncate(l);
                    }
                    return Ok(json!({
                        "query": single_type,
                        "category": canonical_cats[0],
                        "category_matches": res.len(),
                        "sections": res,
                        "guidance": "Compare reference blueprints and 'when_to_use' to choose or craft the best section."
                    }));
                }
            }

            // Second: Check exact type or alias match
            for sec in sections {
                let matches_type = sec
                    .get("type")
                    .and_then(Value::as_str)
                    .map(|t| t.to_lowercase() == *single_type)
                    .unwrap_or(false);

                let matches_alias = sec
                    .get("aliases")
                    .and_then(Value::as_array)
                    .map(|arr| {
                        arr.iter().any(|a| {
                            a.as_str()
                                .map(|s| s.to_lowercase() == *single_type)
                                .unwrap_or(false)
                        })
                    })
                    .unwrap_or(false);

                if matches_type || matches_alias {
                    let sec_cat = sec.get("category").and_then(Value::as_str).unwrap_or("Custom");
                    return Ok(json!({
                        "type": sec.get("type").unwrap_or(&Value::Null),
                        "name": sec.get("name").unwrap_or(&Value::Null),
                        "theme": sec.get("theme").unwrap_or(&Value::Null),
                        "category": sec.get("category").unwrap_or(&Value::Null),
                        "description": sec.get("description").unwrap_or(&Value::Null),
                        "ai_summary": sec.get("ai_summary").unwrap_or(&Value::Null),
                        "when_to_use": sec.get("when_to_use").unwrap_or(&Value::Null),
                        "schema": sec.get("schema").unwrap_or(&Value::Null),
                        "sample_data": sec.get("default_data").unwrap_or(&Value::Null),
                        "reference_html": sec.get("reference_html").unwrap_or(&Value::Null),
                        "reference_css": sec.get("reference_css").unwrap_or(&Value::Null),
                        "rules": sec.get("rules").unwrap_or(&Value::Null),
                        "category_guidance": format!("To inspect all native blueprints in the '{sec_cat}' category, call page_get_section_schema(category: '{sec_cat}')")
                    }));
                }
            }

            // Third: Check category shorthand substring
            let category_matches: Vec<Value> = sections
                .iter()
                .filter(|sec| {
                    sec.get("category")
                        .and_then(Value::as_str)
                        .map(|c| c.to_lowercase().contains(single_type))
                        .unwrap_or(false)
                })
                .map(|sec| {
                    json!({
                        "type": sec.get("type").unwrap_or(&Value::Null),
                        "name": sec.get("name").unwrap_or(&Value::Null),
                        "theme": sec.get("theme").unwrap_or(&Value::Null),
                        "category": sec.get("category").unwrap_or(&Value::Null),
                        "description": sec.get("description").unwrap_or(&Value::Null),
                        "ai_summary": sec.get("ai_summary").unwrap_or(&Value::Null),
                        "when_to_use": sec.get("when_to_use").unwrap_or(&Value::Null),
                        "schema": sec.get("schema").unwrap_or(&Value::Null),
                        "sample_data": sec.get("default_data").unwrap_or(&Value::Null),
                        "reference_html": sec.get("reference_html").unwrap_or(&Value::Null),
                        "reference_css": sec.get("reference_css").unwrap_or(&Value::Null),
                    })
                })
                .collect();

            if !category_matches.is_empty() {
                let mut res = category_matches;
                if let Some(l) = limit {
                    res.truncate(l);
                }
                return Ok(json!({
                    "query": single_type,
                    "category_matches": res.len(),
                    "sections": res,
                    "guidance": "Compare reference blueprints and 'when_to_use' to choose or craft the best section."
                }));
            }
        }
    }

    // 4. Explicit Theme Filter requested (e.g. theme: "superconsole" or theme: "nike")
    if !theme_filter.is_empty() {
        let mut matches: Vec<Value> = sections
            .iter()
            .filter(|sec| {
                sec.get("theme")
                    .and_then(Value::as_str)
                    .map(|t| t.to_lowercase() == theme_filter)
                    .unwrap_or(false)
            })
            .map(|sec| {
                json!({
                    "type": sec.get("type").unwrap_or(&Value::Null),
                    "name": sec.get("name").unwrap_or(&Value::Null),
                    "theme": sec.get("theme").unwrap_or(&Value::Null),
                    "category": sec.get("category").unwrap_or(&Value::Null),
                    "description": sec.get("description").unwrap_or(&Value::Null),
                    "ai_summary": sec.get("ai_summary").unwrap_or(&Value::Null),
                    "when_to_use": sec.get("when_to_use").unwrap_or(&Value::Null),
                    "schema": sec.get("schema").unwrap_or(&Value::Null),
                    "sample_data": sec.get("default_data").unwrap_or(&Value::Null),
                    "reference_html": sec.get("reference_html").unwrap_or(&Value::Null),
                    "reference_css": sec.get("reference_css").unwrap_or(&Value::Null),
                })
            })
            .collect();

        if let Some(l) = limit {
            matches.truncate(l);
        }

        return Ok(json!({
            "filter": format!("theme: {}", theme_filter),
            "count": matches.len(),
            "sections": matches,
            "guidance": "Assemble landing page using sections from this theme to ensure unified visual aesthetics."
        }));
    }

    // 5. Default: Return lightweight catalog list with AI summaries & when_to_use (NO heavy HTML/CSS dumps)
    let mut list: Vec<Value> = sections
        .iter()
        .map(|sec| {
            json!({
                "type": sec.get("type").unwrap_or(&Value::Null),
                "name": sec.get("name").unwrap_or(&Value::Null),
                "theme": sec.get("theme").unwrap_or(&Value::Null),
                "category": sec.get("category").unwrap_or(&Value::Null),
                "description": sec.get("description").unwrap_or(&Value::Null),
                "ai_summary": sec.get("ai_summary").unwrap_or(&Value::Null),
                "when_to_use": sec.get("when_to_use").unwrap_or(&Value::Null),
            })
        })
        .collect();

    let total = list.len();
    let effective_limit = limit.unwrap_or(12);
    list.truncate(effective_limit);

    Ok(json!({
        "catalog_summary": "BusinessKit native visual sections catalog (single source of truth from pagex).",
        "returned_sections": list.len(),
        "total_available": total,
        "available_sections": list,
        "usage": "To inspect the exact code blueprint, schema, and HTML/CSS for specific sections, call page_get_section_schema with section_type (e.g. 'sc_hero'), section_types (e.g. ['sc_hero', 'hero_section']), or category (e.g. 'hero')."
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_and_normalize_sections_from_array() {
        let input = json!([
            {
                "type": "sc_hero",
                "data": {
                    "title": "Welcome to SuperConsole",
                    "badge_pill": "v2.0"
                }
            },
            {
                "id": "sec_custom_1",
                "type": "sc_right",
                "enabled": false,
                "order": 5,
                "data": {
                    "title": "Workspace Isolation"
                }
            }
        ]);

        let (json_str, count, types) = parse_and_normalize_sections(Some(&input), "");
        assert_eq!(count, 2);
        assert_eq!(types, vec!["sc_hero", "sc_right"]);

        let parsed: Vec<Value> = serde_json::from_str(&json_str).expect("Valid JSON");
        assert_eq!(parsed.len(), 2);

        // First item auto-assigned id and defaults
        assert!(parsed[0]["id"].as_str().unwrap().starts_with("sec_"));
        assert_eq!(parsed[0]["type"], "sc_hero");
        assert_eq!(parsed[0]["enabled"], true);
        assert_eq!(parsed[0]["order"], 0);
        assert_eq!(parsed[0]["data"]["badge_pill"], "v2.0");

        // Second item preserved provided id, enabled, order
        assert_eq!(parsed[1]["id"], "sec_custom_1");
        assert_eq!(parsed[1]["type"], "sc_right");
        assert_eq!(parsed[1]["enabled"], false);
        assert_eq!(parsed[1]["order"], 5);
    }

    #[test]
    fn test_parse_and_normalize_sections_from_json_string() {
        let raw_str = r#"[{"type":"pricing","data":{"plans":[]}}]"#;
        let val = Value::String(raw_str.to_string());

        let (json_str, count, types) = parse_and_normalize_sections(Some(&val), "");
        assert_eq!(count, 1);
        assert_eq!(types, vec!["pricing"]);

        let parsed: Vec<Value> = serde_json::from_str(&json_str).unwrap();
        assert_eq!(parsed[0]["type"], "pricing");
        assert!(parsed[0]["id"].as_str().unwrap().starts_with("sec_"));
    }

    #[test]
    fn test_parse_and_normalize_sections_fallback_markdown() {
        let markdown = "# Hello World\nThis is content.";
        let (json_str, count, types) = parse_and_normalize_sections(None, markdown);
        assert_eq!(count, 1);
        assert_eq!(types, vec!["text"]);

        let parsed: Vec<Value> = serde_json::from_str(&json_str).unwrap();
        assert_eq!(parsed[0]["type"], "text");
        assert_eq!(parsed[0]["data"]["text"], markdown);
        assert_eq!(parsed[0]["order"], 0);
        assert_eq!(parsed[0]["enabled"], true);
    }

    #[test]
    fn test_parse_and_normalize_sections_empty() {
        let (json_str, count, types) = parse_and_normalize_sections(None, "");
        assert_eq!(count, 0);
        assert!(types.is_empty());
        assert_eq!(json_str, "[]");
    }

    #[test]
    fn test_parse_faq_json_array_and_string() {
        let faq_arr = json!([{"question": "What is it?", "answer": "It is an agent tool."}]);
        let serialized = parse_faq_json(Some(&faq_arr));
        assert!(serialized.contains("What is it?"));

        let faq_str = Value::String(r#"[{"question": "Q2", "answer": "A2"}]"#.to_string());
        let serialized_str = parse_faq_json(Some(&faq_str));
        assert!(serialized_str.contains("Q2"));

        assert_eq!(parse_faq_json(None), "[]");
    }

    #[tokio::test]
    async fn test_page_get_section_schema_from_embedded_catalog() {
        let conn = crate::db::turso::TursoConn::new("libsql://mock", "mock");
        let ctx = ToolCtx {
            user_db: &conn,
            profile_id: "test".to_string(),
            agent_user_id: "agent_1".to_string(),
            agent_name: "test_agent".to_string(),
            media_attachment_id: None,
            media_attachment_url: None,
        };

        // 1. Catalog list (no section_type, with limit: 10)
        let list_res = page_get_section_schema(json!({ "limit": 10 }), &ctx).await.unwrap();
        assert!(list_res.get("available_sections").is_some());
        let returned = list_res["returned_sections"].as_u64().unwrap();
        assert_eq!(returned, 10);
        let total = list_res["total_available"].as_u64().unwrap();
        assert!(total >= 10);
        // Verify AI summary and when_to_use exist in catalog entries
        let first = &list_res["available_sections"][0];
        assert!(first.get("ai_summary").is_some());
        assert!(first.get("when_to_use").is_some());

        // 2. Fetch specific section by exact type (sc_hero)
        let hero_res = page_get_section_schema(json!({ "section_type": "sc_hero" }), &ctx).await.unwrap();
        assert_eq!(hero_res["type"], "sc_hero");
        assert!(hero_res.get("sample_data").is_some());
        assert!(hero_res.get("schema").is_some());
        assert!(hero_res.get("ai_summary").is_some());
        assert!(hero_res.get("when_to_use").is_some());
        assert!(hero_res.get("reference_html").is_some());
        assert!(hero_res.get("reference_css").is_some());

        // 3. Fetch specific section by alias
        let navbar_res = page_get_section_schema(json!({ "section_type": "navbar" }), &ctx).await.unwrap();
        assert_eq!(navbar_res["type"], "sc_navbar");
        assert_eq!(navbar_res["category"], "Navigation");

        // 4. Fetch by category filter (category: "Hero") -> should return both sc_hero and hero_section
        let hero_cat_res = page_get_section_schema(json!({ "category": "hero" }), &ctx).await.unwrap();
        assert!(hero_cat_res.get("sections").is_some());
        let hero_count = hero_cat_res["count"].as_u64().unwrap();
        assert!(hero_count >= 2);
        let hero_types: Vec<&str> = hero_cat_res["sections"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|s| s["type"].as_str())
            .collect();
        assert!(hero_types.contains(&"sc_hero"));
        assert!(hero_types.contains(&"hero_section"));

        // 5. Discover Themes
        let themes_res = page_get_section_schema(json!({ "section_type": "themes" }), &ctx).await.unwrap();
        let themes = themes_res["available_themes"].as_array().unwrap();
        let theme_ids: Vec<&str> = themes.iter().filter_map(|t| t["id"].as_str()).collect();
        assert!(theme_ids.contains(&"superconsole"));
        assert!(theme_ids.contains(&"classic"));
        assert!(theme_ids.contains(&"nike"));
        assert!(theme_ids.contains(&"tesla"));
        assert!(themes[0].get("colors").is_some());
        assert!(themes[0].get("css_variables").is_some());

        // 6. Fetch sections filtered by theme (theme: "superconsole")
        let sc_theme_res = page_get_section_schema(json!({ "theme": "superconsole" }), &ctx).await.unwrap();
        let sc_sections = sc_theme_res["sections"].as_array().unwrap();
        assert!(sc_sections.len() >= 6);
        for sec in sc_sections {
            assert_eq!(sec["theme"], "superconsole");
            assert!(sec.get("reference_html").is_some());
            assert!(sec.get("reference_css").is_some());
        }

        // 7. Verify all native sections have reference blueprints
        for st in &["sc_workspace", "sc_under_the_hood", "about_section", "curriculum", "text", "sc_footer"] {
            let res = page_get_section_schema(json!({ "section_type": st }), &ctx).await.unwrap();
            assert_eq!(res["type"], *st);
            let html = res["reference_html"].as_str().unwrap();
            let css = res["reference_css"].as_str().unwrap();
            assert!(!html.is_empty(), "reference_html missing for {}", st);
            assert!(!css.is_empty(), "reference_css missing for {}", st);
        }

        // 8. Multi-type array request: section_types: ["sc_hero", "hero_section"]
        let multi_arr_res = page_get_section_schema(json!({ "section_types": ["sc_hero", "hero_section"] }), &ctx).await.unwrap();
        assert_eq!(multi_arr_res["count"], 2);
        let multi_sections = multi_arr_res["sections"].as_array().unwrap();
        assert_eq!(multi_sections.len(), 2);
        assert_eq!(multi_sections[0]["type"], "sc_hero");
        assert_eq!(multi_sections[1]["type"], "hero_section");
        assert!(multi_sections[0].get("reference_html").is_some());
        assert!(multi_sections[1].get("reference_html").is_some());

        // 9. Comma-separated request: section_type: "sc_hero, hero_section"
        let comma_res = page_get_section_schema(json!({ "section_type": "sc_hero, hero_section" }), &ctx).await.unwrap();
        assert_eq!(comma_res["count"], 2);

        // 10. Category shorthand via section_type (e.g. section_type: "showcase")
        let cat_short_res = page_get_section_schema(json!({ "section_type": "showcase" }), &ctx).await.unwrap();
        assert_eq!(cat_short_res["category_matches"], 2);

        // 11. Verify default browse list does NOT include heavy reference code (stays fast & lightweight)
        let browse_res = page_get_section_schema(json!({ "limit": 5 }), &ctx).await.unwrap();
        let avail = browse_res["available_sections"].as_array().unwrap();
        for item in avail {
            assert!(item.get("reference_html").is_none(), "default list must not dump heavy reference_html");
            assert!(item.get("reference_css").is_none(), "default list must not dump heavy reference_css");
            assert!(item.get("ai_summary").is_some());
        }

        // 12. Category-First Inspection: Content and Conversion category alias resolution
        let content_res = page_get_section_schema(json!({ "category": "content" }), &ctx).await.unwrap();
        assert_eq!(content_res["category"], "Content");
        assert_eq!(content_res["count"], 3); // faq, about_section, text

        let faq_alias_res = page_get_section_schema(json!({ "category": "faq" }), &ctx).await.unwrap();
        assert_eq!(faq_alias_res["category"], "Content");
        assert_eq!(faq_alias_res["count"], 3);

        let conv_res = page_get_section_schema(json!({ "category": "conversion" }), &ctx).await.unwrap();
        assert_eq!(conv_res["category"], "Conversion");
        assert_eq!(conv_res["count"], 2); // pricing, cta_section

        let pricing_alias_res = page_get_section_schema(json!({ "category": "pricing" }), &ctx).await.unwrap();
        assert_eq!(pricing_alias_res["category"], "Conversion");
        assert_eq!(pricing_alias_res["count"], 2);

        // 13. Category list discovery
        let cat_list_res = page_get_section_schema(json!({ "category": "list" }), &ctx).await.unwrap();
        assert!(cat_list_res.get("categories").is_some());
        let cats = cat_list_res["categories"].as_array().unwrap();
        assert!(cats.len() >= 10);
        let cat_names: Vec<&str> = cats.iter().filter_map(|c| c["name"].as_str()).collect();
        assert!(cat_names.contains(&"Lead Capture"));

        // 14. Lead Capture category & section lookups (skill_drop, drops_showcase, chat_drop, resource_vault)
        let lead_res = page_get_section_schema(json!({ "category": "lead capture" }), &ctx).await.unwrap();
        assert_eq!(lead_res["category"], "Lead Capture");
        assert_eq!(lead_res["count"], 4);
        let lead_types: Vec<&str> = lead_res["sections"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|s| s["type"].as_str())
            .collect();
        for expected in &["skill_drop", "drops_showcase", "chat_drop", "resource_vault"] {
            assert!(lead_types.contains(expected), "Missing Lead Capture section: {}", expected);
            let single = page_get_section_schema(json!({ "section_type": expected }), &ctx).await.unwrap();
            assert_eq!(single["type"], *expected);
            assert_eq!(single["category"], "Lead Capture");
            assert!(single["schema"].as_array().map(|a| !a.is_empty()).unwrap_or(false));
        }

        // Alias lookup for Lead Capture sections
        let vault_alias = page_get_section_schema(json!({ "section_type": "vault" }), &ctx).await.unwrap();
        assert_eq!(vault_alias["type"], "resource_vault");
        let full_alias = page_get_section_schema(json!({ "section_type": "skill_drop_full" }), &ctx).await.unwrap();
        assert_eq!(full_alias["type"], "drops_showcase");
    }

    #[test]
    fn test_parse_and_normalize_lead_capture_sections() {
        let input = json!([
            {
                "type": "skill_drop",
                "data": { "title": "Unlock my AI drops", "collectEmail": "required", "drops": [] }
            },
            {
                "type": "drops_showcase",
                "data": { "title": "Creator Drops Directory", "drops": [] }
            },
            {
                "type": "chat_drop",
                "data": { "brandTitle": "My Chat Drop", "resources": [{ "slug": "test-drop", "message": "Here it is" }] }
            },
            {
                "type": "resource_vault",
                "data": { "title": "Resource Vault", "listLayout": "2col", "resources": [] }
            }
        ]);
        let (json_str, count, types) = parse_and_normalize_sections(Some(&input), "");
        assert_eq!(count, 4);
        assert_eq!(types, vec!["skill_drop", "drops_showcase", "chat_drop", "resource_vault"]);
        let parsed: Vec<Value> = serde_json::from_str(&json_str).unwrap();
        assert_eq!(parsed.len(), 4);
        assert_eq!(parsed[2]["data"]["resources"][0]["slug"], "test-drop");
        assert_eq!(parsed[3]["data"]["listLayout"], "2col");
    }

    #[test]
    fn test_extract_or_normalize_schema_from_html() {
        let html = r#"<div class="comp-hero"><span data-field="tagline">LIMITED</span><h1 data-field="title">Peak</h1><p data-field="subtitle">Experience</p><button data-field="ctaButton">Shop</button></div>"#;
        let schema_json = extract_or_normalize_schema(&json!({}), html);
        let parsed: Vec<Value> = serde_json::from_str(&schema_json).unwrap();
        assert_eq!(parsed.len(), 7);
        assert_eq!(parsed[0]["name"], "tagline");
        assert_eq!(parsed[0]["label"], "Tagline");
        assert_eq!(parsed[1]["name"], "title");
        assert_eq!(parsed[2]["name"], "subtitle");
        assert_eq!(parsed[2]["type"], "textarea");
        assert_eq!(parsed[3]["name"], "ctaButton");
        assert_eq!(parsed[3]["label"], "Cta Button");
        assert_eq!(parsed[4]["name"], "bgColor");
        assert_eq!(parsed[4]["type"], "color");
        assert_eq!(parsed[5]["name"], "textColor");
        assert_eq!(parsed[5]["type"], "color");
        assert_eq!(parsed[6]["name"], "ctaButtonUrl");
        assert_eq!(parsed[6]["type"], "url");
    }
}

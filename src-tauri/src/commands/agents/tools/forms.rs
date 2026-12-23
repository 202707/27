// src-tauri/src/commands/agents/tools/forms.rs
//
// WHAT:  Transport-agnostic Forms agent tools for BusinessKit (in-app chat, MCP stdio, headless CLI).
// HOW:   Every handler accepts `args: Value` and `ctx: &ToolCtx<'_>` (UserDB `&TursoConn` only, scoped by profile_id).
//        Covers form creation/editing, question schema updates, submission inspection, rich per-question & funnel
//        analytics (`form_get_summary`), and lead promotion from form submissions into `crm_contacts` (`form_submission_to_crm`).
//        Note: `submissions` has an append-only SQLite trigger (`trg_submissions_no_delete`), so no tool deletes submissions.
// FLOW:  tools/mod.rs -> forms::* -> TursoConn (UserDB, scoped by profile_id).
//        Keep in 1:1 parity with businesskit-agent/src/tools/forms.ts.

use super::ToolCtx;
use crate::db::turso::{TursoConn, TursoParam};
use crate::turso_params;
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, HashMap};
use uuid::Uuid;

fn now_ts() -> i64 {
    chrono::Utc::now().timestamp()
}

fn new_id(prefix: &str) -> String {
    format!(
        "{}_{}",
        prefix,
        &Uuid::new_v4().to_string().replace('-', "")[..12]
    )
}

fn slugify(input: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for ch in input.trim().to_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
    }
    let trimmed = out.trim_matches('-').to_string();
    if trimmed.is_empty() {
        format!("form-{}", &Uuid::new_v4().to_string().replace('-', "")[..6])
    } else {
        trimmed
    }
}

fn parse_json_opt(raw: Option<&str>) -> Value {
    let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return Value::Null;
    };
    serde_json::from_str::<Value>(s).unwrap_or_else(|_| Value::String(s.to_string()))
}

fn value_to_display_strings(val: &Value) -> Vec<String> {
    match val {
        Value::Null => vec![],
        Value::Bool(b) => vec![if *b { "Yes".to_string() } else { "No".to_string() }],
        Value::Number(n) => vec![n.to_string()],
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty() {
                vec![]
            } else {
                vec![t.to_string()]
            }
        }
        Value::Array(arr) => arr
            .iter()
            .flat_map(value_to_display_strings)
            .filter(|s| !s.is_empty())
            .collect(),
        Value::Object(map) => {
            if let Some(v) = map.get("label").or_else(|| map.get("value")) {
                value_to_display_strings(v)
            } else {
                vec![serde_json::to_string(val).unwrap_or_default()]
            }
        }
    }
}

#[derive(Clone, Debug)]
struct FormRow {
    id: String,
    title: String,
    slug: String,
    description: Option<String>,
    published: i64,
    hidden: i64,
    archived: i64,
    layout: Option<String>,
    email_notification: i64,
    accepting_responses: i64,
    thank_you_settings: Option<String>,
    created_at: Option<i64>,
    updated_at: Option<i64>,
}

async fn resolve_form(
    conn: &TursoConn,
    profile_id: &str,
    form_ref: &str,
) -> Result<FormRow, String> {
    let r = form_ref.trim();
    if r.is_empty() {
        return Err("Missing required field: form_id".to_string());
    }
    let mut rows = conn
        .query(
            "SELECT id, title, slug, description, COALESCE(published, 0), COALESCE(hidden, 0), \
             COALESCE(archived, 0), layout, COALESCE(email_notification, 1), COALESCE(accepting_responses, 1), \
             thank_you_settings, created_at, updated_at \
             FROM forms WHERE profile_id = ?1 AND (id = ?2 OR LOWER(slug) = LOWER(?2)) LIMIT 1",
            turso_params![profile_id, r],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Form not found for identifier: {r}"))?;

    Ok(FormRow {
        id: row.get(0).unwrap_or_default(),
        title: row.get(1).unwrap_or_default(),
        slug: row.get(2).unwrap_or_default(),
        description: row.get(3).unwrap_or(None),
        published: row.get(4).unwrap_or(0),
        hidden: row.get(5).unwrap_or(0),
        archived: row.get(6).unwrap_or(0),
        layout: row.get(7).unwrap_or(None),
        email_notification: row.get(8).unwrap_or(1),
        accepting_responses: row.get(9).unwrap_or(1),
        thank_you_settings: row.get(10).unwrap_or(None),
        created_at: row.get(11).unwrap_or(None),
        updated_at: row.get(12).unwrap_or(None),
    })
}

async fn ensure_unique_slug(
    conn: &TursoConn,
    profile_id: &str,
    base_slug: &str,
    exclude_form_id: Option<&str>,
) -> Result<String, String> {
    let clean = slugify(base_slug);
    let mut candidate = clean.clone();
    for attempt in 0..20 {
        let mut rows = if let Some(excl) = exclude_form_id {
            conn.query(
                "SELECT id FROM forms WHERE profile_id = ?1 AND LOWER(slug) = LOWER(?2) AND id != ?3 LIMIT 1",
                turso_params![profile_id, candidate.clone(), excl],
            )
            .await
            .map_err(|e| e.to_string())?
        } else {
            conn.query(
                "SELECT id FROM forms WHERE profile_id = ?1 AND LOWER(slug) = LOWER(?2) LIMIT 1",
                turso_params![profile_id, candidate.clone()],
            )
            .await
            .map_err(|e| e.to_string())?
        };
        if rows.next().await.map_err(|e| e.to_string())?.is_none() {
            return Ok(candidate);
        }
        candidate = format!("{}-{}", clean, attempt + 2);
    }
    Ok(format!("{}-{}", clean, &Uuid::new_v4().to_string()[..4]))
}

#[derive(Clone, Debug)]
struct QuestionRow {
    id: String,
    qtype: String,
    title: String,
    label: Option<String>,
    description: Option<String>,
    position: i64,
    options: Option<String>,
    required: i64,
    settings: Option<String>,
    placeholder: Option<String>,
    button_text: Option<String>,
}

async fn load_questions(conn: &TursoConn, form_id: &str) -> Result<Vec<QuestionRow>, String> {
    let mut rows = conn
        .query(
            "SELECT id, type, title, label, description, COALESCE(position, 0), options, \
             COALESCE(required, 0), settings, placeholder, button_text \
             FROM questions WHERE form_id = ?1 ORDER BY position ASC, id ASC",
            turso_params![form_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        out.push(QuestionRow {
            id: row.get(0).unwrap_or_default(),
            qtype: row.get(1).unwrap_or_else(|_| "text".to_string()),
            title: row.get(2).unwrap_or_default(),
            label: row.get(3).unwrap_or(None),
            description: row.get(4).unwrap_or(None),
            position: row.get(5).unwrap_or(0),
            options: row.get(6).unwrap_or(None),
            required: row.get(7).unwrap_or(0),
            settings: row.get(8).unwrap_or(None),
            placeholder: row.get(9).unwrap_or(None),
            button_text: row.get(10).unwrap_or(None),
        });
    }
    Ok(out)
}

async fn insert_questions_for_form(
    conn: &TursoConn,
    form_id: &str,
    questions: &[Value],
) -> Result<usize, String> {
    for (idx, q) in questions.iter().enumerate() {
        let obj = q.as_object().ok_or("Each question must be an object")?;
        let title = obj
            .get("title")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .ok_or_else(|| format!("Question at index {idx} is missing a non-empty title"))?;

        let qid = obj
            .get("id")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| new_id("q"));

        let qtype = obj
            .get("type")
            .or_else(|| obj.get("question_type"))
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("short_text");

        let label = obj
            .get("label")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        let description = obj
            .get("description")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        let required: i64 = if obj
            .get("required")
            .and_then(Value::as_bool)
            .unwrap_or(false)
        {
            1
        } else {
            0
        };
        let options_str = obj.get("options").map(|v| {
            if let Some(s) = v.as_str() {
                s.to_string()
            } else {
                v.to_string()
            }
        });
        let settings_str = obj.get("settings").map(|v| {
            if let Some(s) = v.as_str() {
                s.to_string()
            } else {
                v.to_string()
            }
        });
        let placeholder = obj
            .get("placeholder")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        let button_text = obj
            .get("button_text")
            .and_then(Value::as_str)
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let pos = obj
            .get("position")
            .and_then(Value::as_i64)
            .unwrap_or(idx as i64);

        conn.execute(
            "INSERT INTO questions \
             (id, form_id, type, title, label, description, position, options, required, settings, placeholder, button_text) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
            turso_params![
                qid,
                form_id,
                qtype,
                title,
                label,
                description,
                pos,
                options_str,
                required,
                settings_str,
                placeholder,
                button_text
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
    }
    Ok(questions.len())
}

fn label_answers(answers_val: &Value, questions: &[QuestionRow]) -> Vec<Value> {
    let mut by_id: HashMap<&str, &QuestionRow> = HashMap::new();
    for q in questions {
        by_id.insert(q.id.as_str(), q);
    }

    let Some(ans_obj) = answers_val.as_object() else {
        return vec![];
    };

    let mut labeled = Vec::new();
    // Emit ordered by question position first
    let mut seen = std::collections::HashSet::new();
    for q in questions {
        if let Some(v) = ans_obj.get(&q.id) {
            seen.insert(q.id.as_str());
            labeled.push(json!({
                "question_id": q.id,
                "title": q.title,
                "type": q.qtype,
                "answer": v,
            }));
        }
    }
    // Include any extra/legacy answer keys not matched in questions table
    for (k, v) in ans_obj {
        if !seen.contains(k.as_str()) {
            let meta = by_id.get(k.as_str());
            labeled.push(json!({
                "question_id": k,
                "title": meta.map(|m| m.title.as_str()).unwrap_or(k.as_str()),
                "type": meta.map(|m| m.qtype.as_str()).unwrap_or("unknown"),
                "answer": v,
            }));
        }
    }
    labeled
}

// ── Shared Auto-Form Provisioning for `component_create` ───────────────────────

pub(crate) struct ComponentBackingForm {
    pub wired_html: String,
    pub form_id: String,
    pub slug: String,
    pub published: bool,
    pub question_count: usize,
    pub auto_created: bool,
}

fn extract_html_attr(tag: &str, attr: &str) -> Option<String> {
    let lower = tag.to_lowercase();
    let needle = format!("{attr}=");
    let mut search_from = 0usize;
    while let Some(rel) = lower[search_from..].find(&needle) {
        let idx = search_from + rel;
        let prev_ok = idx == 0
            || lower
                .as_bytes()
                .get(idx - 1)
                .map_or(true, |b| b.is_ascii_whitespace());
        if !prev_ok {
            search_from = idx + needle.len();
            continue;
        }
        let val_start = idx + needle.len();
        let rest = &tag[val_start..];
        let trimmed = rest.trim_start();
        if let Some(after_q) = trimmed.strip_prefix('"') {
            if let Some(end) = after_q.find('"') {
                return Some(after_q[..end].trim().to_string());
            }
        } else if let Some(after_q) = trimmed.strip_prefix('\'') {
            if let Some(end) = after_q.find('\'') {
                return Some(after_q[..end].trim().to_string());
            }
        } else {
            let token: String = trimmed
                .chars()
                .take_while(|c| !c.is_whitespace() && *c != '>' && *c != '/')
                .collect();
            if !token.is_empty() {
                return Some(token);
            }
        }
        return None;
    }
    None
}

fn has_html_bool_attr(tag: &str, attr: &str) -> bool {
    let lower = tag.to_lowercase();
    lower
        .split(|c: char| !c.is_ascii_alphanumeric() && c != '-' && c != '_')
        .any(|tok| tok == attr)
}

fn humanize_field_name(raw: &str) -> String {
    let cleaned = raw
        .replace(['_', '-'], " ")
        .trim()
        .to_string();
    if cleaned.is_empty() {
        return "Response".to_string();
    }
    cleaned
        .split_whitespace()
        .map(|w| {
            let mut chars = w.chars();
            match chars.next() {
                Some(first) => format!("{}{}", first.to_uppercase(), chars.as_str()),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn extract_questions_from_form_html(html: &str) -> (bool, Vec<Value>) {
    let lower = html.to_lowercase();
    let has_form_tag = lower.contains("<form");
    let mut questions: Vec<Value> = Vec::new();
    let mut seen_keys = std::collections::HashSet::new();
    let mut pos = 0usize;

    while let Some(lt_rel) = lower[pos..].find('<') {
        let lt = pos + lt_rel;
        let Some(gt_rel) = lower[lt..].find('>') else {
            break;
        };
        let gt = lt + gt_rel;
        let tag = &html[lt..=gt];
        let tag_lower = &lower[lt..=gt];

        let tag_kind = if tag_lower.starts_with("<input")
            && tag_lower.as_bytes().get(6).map_or(false, |b| b.is_ascii_whitespace() || *b == b'/')
        {
            Some("input")
        } else if tag_lower.starts_with("<textarea")
            && tag_lower.as_bytes().get(9).map_or(false, |b| b.is_ascii_whitespace() || *b == b'>')
        {
            Some("textarea")
        } else if tag_lower.starts_with("<select")
            && tag_lower.as_bytes().get(7).map_or(false, |b| b.is_ascii_whitespace() || *b == b'>')
        {
            Some("select")
        } else {
            None
        };

        if let Some(kind) = tag_kind {
            let raw_type = extract_html_attr(tag, "type")
                .unwrap_or_default()
                .to_lowercase();
            if kind == "input"
                && matches!(raw_type.as_str(), "hidden" | "submit" | "button" | "reset" | "image")
            {
                pos = gt + 1;
                continue;
            }

            let raw_key = extract_html_attr(tag, "name")
                .or_else(|| extract_html_attr(tag, "data-field"))
                .or_else(|| extract_html_attr(tag, "id"))
                .or_else(|| extract_html_attr(tag, "placeholder"))
                .unwrap_or_else(|| format!("field_{}", questions.len() + 1));

            let dedupe_key = raw_key.to_lowercase();
            if raw_type == "radio" && seen_keys.contains(&dedupe_key) {
                pos = gt + 1;
                continue;
            }
            seen_keys.insert(dedupe_key);

            let qtype = if kind == "textarea" {
                "long_text"
            } else if kind == "select" {
                "dropdown"
            } else {
                match raw_type.as_str() {
                    "email" => "email",
                    "url" => "url",
                    "tel" => "phone",
                    "number" | "range" => "number",
                    "date" | "datetime-local" => "date",
                    "radio" => "single_select",
                    "checkbox" => "checkbox",
                    _ => "short_text",
                }
            };

            let placeholder = extract_html_attr(tag, "placeholder");
            let title = if let Some(ref ph) = placeholder {
                if !ph.trim().is_empty() && raw_key.starts_with("field_") {
                    ph.trim().to_string()
                } else {
                    humanize_field_name(&raw_key)
                }
            } else {
                humanize_field_name(&raw_key)
            };

            let required = has_html_bool_attr(tag, "required");
            questions.push(json!({
                "title": title,
                "label": raw_key,
                "type": qtype,
                "required": required,
                "placeholder": placeholder,
            }));
        }

        pos = gt + 1;
    }

    (has_form_tag && !questions.is_empty(), questions)
}

fn wire_form_html(html: &str, form_id: &str, slug: &str) -> String {
    let lower = html.to_lowercase();
    let Some(start) = lower.find("<form") else {
        return html.to_string();
    };
    let Some(end_rel) = lower[start..].find('>') else {
        return html.to_string();
    };
    let end = start + end_rel;
    let orig_tag = &html[start..=end];

    let mut new_tag = orig_tag[..orig_tag.len() - 1].to_string();
    if !orig_tag.to_lowercase().contains("data-bk-form-id") {
        new_tag.push_str(&format!(" data-bk-form-id=\"{form_id}\""));
    }
    if !orig_tag.to_lowercase().contains("data-bk-form-slug") {
        new_tag.push_str(&format!(" data-bk-form-slug=\"{slug}\""));
    }
    let existing_action = extract_html_attr(orig_tag, "action").unwrap_or_default();
    if existing_action.is_empty() || existing_action == "#" {
        if let Some(pos_a) = orig_tag.to_lowercase().find("action=") {
            let _ = pos_a;
            // Keep clean: append canonical action when missing; replace trivial `action="#"` or `action=""`
            new_tag = new_tag
                .replace("action=\"#\"", &format!("action=\"/api/forms/{slug}/submit\""))
                .replace("action='#'", &format!("action=\"/api/forms/{slug}/submit\""))
                .replace("action=\"\"", &format!("action=\"/api/forms/{slug}/submit\""))
                .replace("action=''", &format!("action=\"/api/forms/{slug}/submit\""));
        } else {
            new_tag.push_str(&format!(" action=\"/api/forms/{slug}/submit\""));
        }
    }
    if extract_html_attr(orig_tag, "method").is_none() {
        new_tag.push_str(" method=\"POST\"");
    }
    new_tag.push('>');

    format!("{}{}{}", &html[..start], new_tag, &html[end + 1..])
}

/// Auto-create (or bind) a native `forms` + `questions` record when `component_create` creates
/// a submission-taking component, wiring `data-bk-form-*` and `/api/forms/<slug>/submit` into HTML.
pub(crate) async fn ensure_backing_form_for_component(
    ctx: &ToolCtx<'_>,
    component_name: &str,
    html: &str,
    args: &Value,
) -> Result<Option<ComponentBackingForm>, String> {
    if let Some(existing_ref) = args
        .get("form_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        let form = resolve_form(ctx.user_db, &ctx.profile_id, existing_ref).await?;
        let questions = load_questions(ctx.user_db, &form.id).await?;
        let wired_html = wire_form_html(html, &form.id, &form.slug);
        return Ok(Some(ComponentBackingForm {
            wired_html,
            form_id: form.id,
            slug: form.slug,
            published: form.published == 1,
            question_count: questions.len(),
            auto_created: false,
        }));
    }

    let auto_create = args
        .get("auto_create_form")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    if !auto_create {
        return Ok(None);
    }

    let explicit_questions = args.get("form_questions").and_then(Value::as_array);
    let (is_html_form, extracted_questions) = extract_questions_from_form_html(html);

    let has_explicit = explicit_questions.map_or(false, |q| !q.is_empty());
    if !has_explicit && !is_html_form {
        return Ok(None);
    }

    let questions_to_insert: Vec<Value> = if let Some(q_arr) = explicit_questions.filter(|q| !q.is_empty()) {
        q_arr.clone()
    } else if !extracted_questions.is_empty() {
        extracted_questions
    } else {
        vec![json!({ "title": "Email", "label": "email", "type": "email", "required": true })]
    };

    let form_title = args
        .get("form_title")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(component_name);

    let desired_slug = args
        .get("form_slug")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(form_title);
    let slug = ensure_unique_slug(ctx.user_db, &ctx.profile_id, desired_slug, None).await?;
    let published: i64 = if args
        .get("form_published")
        .and_then(Value::as_bool)
        .unwrap_or(true)
    {
        1
    } else {
        0
    };

    let form_id = new_id("form");
    let now = now_ts();
    let ty_settings = json!({
        "title": "Thank you!",
        "message": "Your submission has been received.",
    })
    .to_string();

    ctx.user_db
        .execute(
            "INSERT INTO forms \
             (id, profile_id, title, slug, description, published, accepting_responses, \
              email_notification, layout, thank_you_settings, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, 1, 'classic', ?7, ?8, ?8)",
            turso_params![
                form_id.clone(),
                ctx.profile_id.clone(),
                form_title,
                slug.clone(),
                format!("Native submission form backing component '{component_name}'"),
                published,
                ty_settings,
                now
            ],
        )
        .await
        .map_err(|e| format!("Failed to auto-create backing form for component: {e}"))?;

    let question_count = insert_questions_for_form(ctx.user_db, &form_id, &questions_to_insert).await?;
    let wired_html = wire_form_html(html, &form_id, &slug);

    Ok(Some(ComponentBackingForm {
        wired_html,
        form_id,
        slug,
        published: published == 1,
        question_count,
        auto_created: true,
    }))
}

// ── 1. form_list ─────────────────────────────────────────────────────────────

pub async fn form_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let include_archived = args
        .get("include_archived")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let published_opt = args.get("published").and_then(Value::as_bool);
    let search_opt = args
        .get("search")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let limit = args
        .get("limit")
        .and_then(Value::as_i64)
        .unwrap_or(50)
        .clamp(1, 200);

    let mut conditions = vec!["f.profile_id = ?1".to_string()];
    let mut params: Vec<TursoParam> = vec![ctx.profile_id.clone().into()];
    let mut idx = 2usize;

    if !include_archived {
        conditions.push("COALESCE(f.archived, 0) = 0".to_string());
    }
    if let Some(pub_flag) = published_opt {
        conditions.push(format!("COALESCE(f.published, 0) = ?{idx}"));
        params.push((if pub_flag { 1i64 } else { 0i64 }).into());
        idx += 1;
    }
    if let Some(q) = search_opt {
        let like = format!("%{q}%");
        conditions.push(format!(
            "(LOWER(f.title) LIKE LOWER(?{idx}) OR LOWER(f.slug) LIKE LOWER(?{idx}) OR LOWER(COALESCE(f.description,'')) LIKE LOWER(?{idx}))"
        ));
        params.push(like.into());
        idx += 1;
    }

    params.push(limit.into());

    let sql = format!(
        "SELECT f.id, f.title, f.slug, f.description, COALESCE(f.published, 0), \
         COALESCE(f.accepting_responses, 1), COALESCE(f.hidden, 0), COALESCE(f.archived, 0), \
         f.layout, f.created_at, f.updated_at, \
         (SELECT COUNT(*) FROM questions q WHERE q.form_id = f.id) AS question_count, \
         (SELECT COUNT(*) FROM submissions s WHERE s.form_id = f.id) AS submission_count, \
         COALESCE(a.views, 0), COALESCE(a.starts, 0), COALESCE(a.submissions, 0) \
         FROM forms f \
         LEFT JOIN form_analytics a ON a.form_id = f.id \
         WHERE {} \
         ORDER BY COALESCE(f.updated_at, f.created_at, 0) DESC \
         LIMIT ?{}",
        conditions.join(" AND "),
        idx
    );

    let mut rows = ctx.user_db.query(&sql, params).await.map_err(|e| e.to_string())?;
    let mut forms = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let sub_count: i64 = row.get(12).unwrap_or(0);
        let analytics_subs: i64 = row.get(15).unwrap_or(0);
        forms.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "title": row.get::<String>(1).unwrap_or_default(),
            "slug": row.get::<String>(2).unwrap_or_default(),
            "description": row.get::<Option<String>>(3).unwrap_or(None),
            "published": row.get::<i64>(4).unwrap_or(0) == 1,
            "accepting_responses": row.get::<i64>(5).unwrap_or(1) == 1,
            "hidden": row.get::<i64>(6).unwrap_or(0) == 1,
            "archived": row.get::<i64>(7).unwrap_or(0) == 1,
            "layout": row.get::<Option<String>>(8).unwrap_or(None).unwrap_or_else(|| "classic".to_string()),
            "created_at": row.get::<Option<i64>>(9).unwrap_or(None),
            "updated_at": row.get::<Option<i64>>(10).unwrap_or(None),
            "question_count": row.get::<i64>(11).unwrap_or(0),
            "submission_count": sub_count.max(analytics_subs),
            "views": row.get::<i64>(13).unwrap_or(0),
            "starts": row.get::<i64>(14).unwrap_or(0),
        }));
    }

    Ok(json!({
        "forms": forms,
        "total": forms.len(),
        "active_profile": ctx.profile_id,
    }))
}

// ── 2. form_get ──────────────────────────────────────────────────────────────

pub async fn form_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let form_ref = args
        .get("form_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: form_id")?;
    let include_recent = args
        .get("include_recent_submissions")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let form = resolve_form(ctx.user_db, &ctx.profile_id, form_ref).await?;
    let questions = load_questions(ctx.user_db, &form.id).await?;

    let q_json: Vec<Value> = questions
        .iter()
        .map(|q| {
            json!({
                "id": q.id,
                "type": q.qtype,
                "title": q.title,
                "label": q.label,
                "description": q.description,
                "position": q.position,
                "required": q.required == 1,
                "options": parse_json_opt(q.options.as_deref()),
                "settings": parse_json_opt(q.settings.as_deref()),
                "placeholder": q.placeholder,
                "button_text": q.button_text,
            })
        })
        .collect();

    let mut a_rows = ctx
        .user_db
        .query(
            "SELECT COALESCE(views, 0), COALESCE(visits, 0), COALESCE(starts, 0), \
             COALESCE(partials, 0), COALESCE(submissions, 0), avg_completion_ms \
             FROM form_analytics WHERE form_id = ?1 LIMIT 1",
            turso_params![form.id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut analytics = json!({
        "views": 0,
        "visits": 0,
        "starts": 0,
        "partials": 0,
        "submissions": 0,
        "avg_completion_ms": Value::Null,
    });
    if let Some(arow) = a_rows.next().await.map_err(|e| e.to_string())? {
        analytics = json!({
            "views": arow.get::<i64>(0).unwrap_or(0),
            "visits": arow.get::<i64>(1).unwrap_or(0),
            "starts": arow.get::<i64>(2).unwrap_or(0),
            "partials": arow.get::<i64>(3).unwrap_or(0),
            "submissions": arow.get::<i64>(4).unwrap_or(0),
            "avg_completion_ms": arow.get::<Option<i64>>(5).unwrap_or(None),
        });
    }

    let mut res = json!({
        "form": {
            "id": form.id,
            "title": form.title,
            "slug": form.slug,
            "description": form.description,
            "published": form.published == 1,
            "hidden": form.hidden == 1,
            "archived": form.archived == 1,
            "layout": form.layout.unwrap_or_else(|| "classic".to_string()),
            "email_notification": form.email_notification == 1,
            "accepting_responses": form.accepting_responses == 1,
            "thank_you_settings": parse_json_opt(form.thank_you_settings.as_deref()),
            "created_at": form.created_at,
            "updated_at": form.updated_at,
        },
        "questions": q_json,
        "question_count": q_json.len(),
        "analytics": analytics,
    });

    if include_recent {
        let mut s_rows = ctx
            .user_db
            .query(
                "SELECT id, answers, status, submitted_at, created_at, duration_ms \
                 FROM submissions WHERE form_id = ?1 ORDER BY COALESCE(submitted_at, created_at, 0) DESC LIMIT 5",
                turso_params![form.id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        let mut recent = Vec::new();
        while let Some(srow) = s_rows.next().await.map_err(|e| e.to_string())? {
            let ans_raw: Option<String> = srow.get(1).unwrap_or(None);
            let ans_val = parse_json_opt(ans_raw.as_deref());
            recent.push(json!({
                "id": srow.get::<String>(0).unwrap_or_default(),
                "status": srow.get::<String>(2).unwrap_or_else(|_| "completed".to_string()),
                "submitted_at": srow.get::<Option<i64>>(3).unwrap_or(None),
                "created_at": srow.get::<Option<i64>>(4).unwrap_or(None),
                "duration_ms": srow.get::<Option<i64>>(5).unwrap_or(None),
                "qa_pairs": label_answers(&ans_val, &questions),
            }));
        }
        res["recent_submissions"] = Value::Array(recent);
    }

    Ok(res)
}

// ── 3. form_create ───────────────────────────────────────────────────────────

pub async fn form_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let title = args
        .get("title")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: title")?;

    let desired_slug = args
        .get("slug")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(title);
    let slug = ensure_unique_slug(ctx.user_db, &ctx.profile_id, desired_slug, None).await?;

    let description = args
        .get("description")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let published: i64 = if args
        .get("published")
        .and_then(Value::as_bool)
        .unwrap_or(false)
    {
        1
    } else {
        0
    };
    let accepting: i64 = if args
        .get("accepting_responses")
        .and_then(Value::as_bool)
        .unwrap_or(true)
    {
        1
    } else {
        0
    };
    let email_notification: i64 = if args
        .get("email_notification")
        .and_then(Value::as_bool)
        .unwrap_or(true)
    {
        1
    } else {
        0
    };
    let layout = args
        .get("layout")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("classic");

    let ty_title = args
        .get("thank_you_title")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let ty_message = args
        .get("thank_you_message")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let thank_you_settings = if ty_title.is_some() || ty_message.is_some() {
        Some(
            json!({
                "title": ty_title.unwrap_or("Thank you!"),
                "message": ty_message.unwrap_or("Your response has been recorded."),
            })
            .to_string(),
        )
    } else {
        None
    };

    let form_id = new_id("form");
    let now = now_ts();

    ctx.user_db
        .execute(
            "INSERT INTO forms \
             (id, profile_id, title, slug, description, published, accepting_responses, \
              email_notification, layout, thank_you_settings, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)",
            turso_params![
                form_id.clone(),
                ctx.profile_id.clone(),
                title,
                slug.clone(),
                description,
                published,
                accepting,
                email_notification,
                layout,
                thank_you_settings,
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    let question_count = if let Some(q_arr) = args.get("questions").and_then(Value::as_array) {
        insert_questions_for_form(ctx.user_db, &form_id, q_arr).await?
    } else {
        0
    };

    Ok(json!({
        "form_id": form_id,
        "title": title,
        "slug": slug,
        "published": published == 1,
        "accepting_responses": accepting == 1,
        "question_count": question_count,
        "status": "created",
    }))
}

// ── 4. form_update ───────────────────────────────────────────────────────────

pub async fn form_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let form_ref = args
        .get("form_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: form_id")?;

    let form = resolve_form(ctx.user_db, &ctx.profile_id, form_ref).await?;
    let mut updates: Vec<String> = Vec::new();
    let mut updated_fields: Vec<String> = Vec::new();
    let mut params: Vec<TursoParam> = Vec::new();
    let mut idx = 1usize;
    let mut final_slug = form.slug.clone();

    if let Some(title) = args
        .get("title")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        updates.push(format!("title = ?{idx}"));
        params.push(title.to_string().into());
        updated_fields.push("title".to_string());
        idx += 1;
    }

    if let Some(slug_req) = args
        .get("slug")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        let uniq =
            ensure_unique_slug(ctx.user_db, &ctx.profile_id, slug_req, Some(&form.id)).await?;
        final_slug = uniq.clone();
        updates.push(format!("slug = ?{idx}"));
        params.push(uniq.into());
        updated_fields.push("slug".to_string());
        idx += 1;
    }

    if let Some(desc) = args.get("description").and_then(Value::as_str) {
        updates.push(format!("description = ?{idx}"));
        params.push(desc.trim().to_string().into());
        updated_fields.push("description".to_string());
        idx += 1;
    }

    if let Some(layout) = args
        .get("layout")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        updates.push(format!("layout = ?{idx}"));
        params.push(layout.to_string().into());
        updated_fields.push("layout".to_string());
        idx += 1;
    }

    for (key, col) in [
        ("published", "published"),
        ("accepting_responses", "accepting_responses"),
        ("hidden", "hidden"),
        ("email_notification", "email_notification"),
    ] {
        if let Some(b) = args.get(key).and_then(Value::as_bool) {
            updates.push(format!("{col} = ?{idx}"));
            params.push((if b { 1i64 } else { 0i64 }).into());
            updated_fields.push(key.to_string());
            idx += 1;
        }
    }

    if let Some(arch) = args.get("archived").and_then(Value::as_bool) {
        updates.push(format!("archived = ?{idx}"));
        params.push((if arch { 1i64 } else { 0i64 }).into());
        idx += 1;
        updates.push(format!("archived_at = ?{idx}"));
        if arch {
            params.push(now_ts().into());
        } else {
            params.push(TursoParam::Null);
        }
        updated_fields.push("archived".to_string());
        idx += 1;
    }

    if let Some(tys) = args.get("thank_you_settings") {
        let s = if let Some(raw) = tys.as_str() {
            raw.to_string()
        } else {
            tys.to_string()
        };
        updates.push(format!("thank_you_settings = ?{idx}"));
        params.push(s.into());
        updated_fields.push("thank_you_settings".to_string());
        idx += 1;
    }

    let now = now_ts();
    updates.push(format!("updated_at = ?{idx}"));
    params.push(now.into());
    idx += 1;

    params.push(form.id.clone().into());
    params.push(ctx.profile_id.clone().into());

    if !updated_fields.is_empty() || args.get("questions").is_some() {
        let sql = format!(
            "UPDATE forms SET {} WHERE id = ?{} AND profile_id = ?{}",
            updates.join(", "),
            idx,
            idx + 1
        );
        ctx.user_db
            .execute(&sql, params)
            .await
            .map_err(|e| e.to_string())?;
    }

    let question_count = if let Some(q_arr) = args.get("questions").and_then(Value::as_array) {
        ctx.user_db
            .execute(
                "DELETE FROM questions WHERE form_id = ?1",
                turso_params![form.id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        updated_fields.push("questions".to_string());
        insert_questions_for_form(ctx.user_db, &form.id, q_arr).await?
    } else {
        load_questions(ctx.user_db, &form.id).await?.len()
    };

    Ok(json!({
        "form_id": form.id,
        "slug": final_slug,
        "updated_fields": updated_fields,
        "question_count": question_count,
        "status": if updated_fields.is_empty() { "no_changes" } else { "updated" },
    }))
}

// ── 5. form_list_submissions ─────────────────────────────────────────────────

pub async fn form_list_submissions(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let form_ref = args
        .get("form_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: form_id")?;
    let status_opt = args
        .get("status")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty() && *s != "all");
    let search_opt = args
        .get("search")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let since_days = args.get("since_days").and_then(Value::as_i64);
    let limit = args
        .get("limit")
        .and_then(Value::as_i64)
        .unwrap_or(50)
        .clamp(1, 200);
    let offset = args.get("offset").and_then(Value::as_i64).unwrap_or(0).max(0);

    let form = resolve_form(ctx.user_db, &ctx.profile_id, form_ref).await?;
    let questions = load_questions(ctx.user_db, &form.id).await?;

    let mut conds = vec!["form_id = ?1".to_string()];
    let mut idx = 2usize;

    if status_opt.is_some() {
        conds.push(format!("LOWER(COALESCE(status, 'completed')) = LOWER(?{idx})"));
        idx += 1;
    }
    let cutoff_opt = since_days.filter(|d| *d > 0).map(|days| now_ts() - days * 86_400);
    if cutoff_opt.is_some() {
        conds.push(format!("COALESCE(submitted_at, created_at, 0) >= ?{idx}"));
        idx += 1;
    }
    let like_opt = search_opt.map(|q| format!("%{q}%"));
    if like_opt.is_some() {
        conds.push(format!(
            "(LOWER(COALESCE(answers, '')) LIKE LOWER(?{idx}) OR LOWER(COALESCE(country, '')) LIKE LOWER(?{idx}) OR LOWER(COALESCE(utm_source, '')) LIKE LOWER(?{idx}))"
        ));
        idx += 1;
    }

    let build_base_params = || -> Vec<TursoParam> {
        let mut p: Vec<TursoParam> = vec![form.id.clone().into()];
        if let Some(st) = status_opt {
            p.push(st.to_string().into());
        }
        if let Some(cutoff) = cutoff_opt {
            p.push(cutoff.into());
        }
        if let Some(ref like) = like_opt {
            p.push(like.clone().into());
        }
        p
    };

    let where_clause = conds.join(" AND ");
    let count_sql = format!("SELECT COUNT(*) FROM submissions WHERE {where_clause}");
    let mut count_rows = ctx
        .user_db
        .query(&count_sql, build_base_params())
        .await
        .map_err(|e| e.to_string())?;
    let total_matching: i64 = if let Some(crow) = count_rows.next().await.map_err(|e| e.to_string())? {
        crow.get(0).unwrap_or(0)
    } else {
        0
    };

    let mut params = build_base_params();
    params.push(limit.into());
    params.push(offset.into());
    let data_sql = format!(
        "SELECT id, answers, COALESCE(status, 'completed'), device, country, utm_source, \
         submitted_at, created_at, duration_ms \
         FROM submissions WHERE {where_clause} \
         ORDER BY COALESCE(submitted_at, created_at, 0) DESC \
         LIMIT ?{idx} OFFSET ?{}",
        idx + 1
    );

    let mut rows = ctx
        .user_db
        .query(&data_sql, params)
        .await
        .map_err(|e| e.to_string())?;

    let mut submissions = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let ans_raw: Option<String> = row.get(1).unwrap_or(None);
        let ans_val = parse_json_opt(ans_raw.as_deref());
        submissions.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "status": row.get::<String>(2).unwrap_or_else(|_| "completed".to_string()),
            "device": row.get::<Option<String>>(3).unwrap_or(None),
            "country": row.get::<Option<String>>(4).unwrap_or(None),
            "utm_source": row.get::<Option<String>>(5).unwrap_or(None),
            "submitted_at": row.get::<Option<i64>>(6).unwrap_or(None),
            "created_at": row.get::<Option<i64>>(7).unwrap_or(None),
            "duration_ms": row.get::<Option<i64>>(8).unwrap_or(None),
            "answers": ans_val,
            "qa_pairs": label_answers(&ans_val, &questions),
        }));
    }

    Ok(json!({
        "form": {
            "id": form.id,
            "title": form.title,
            "slug": form.slug,
        },
        "submissions": submissions,
        "returned": submissions.len(),
        "total": total_matching,
        "limit": limit,
        "offset": offset,
    }))
}

// ── 6. form_get_submission ───────────────────────────────────────────────────

pub async fn form_get_submission(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let sub_id = args
        .get("submission_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: submission_id")?;

    let mut rows = ctx
        .user_db
        .query(
            "SELECT s.id, s.form_id, s.answers, s.last_question_index, COALESCE(s.status, 'completed'), \
             s.device, s.os, s.browser, s.referrer, s.city, s.country, s.timezone, \
             s.utm_source, s.utm_medium, s.utm_campaign, s.started_at, s.submitted_at, s.duration_ms, s.created_at, \
             f.title, f.slug \
             FROM submissions s \
             JOIN forms f ON f.id = s.form_id \
             WHERE s.id = ?1 AND f.profile_id = ?2 LIMIT 1",
            turso_params![sub_id, ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Submission not found: {sub_id}"))?;

    let form_id: String = row.get(1).unwrap_or_default();
    let ans_raw: Option<String> = row.get(2).unwrap_or(None);
    let ans_val = parse_json_opt(ans_raw.as_deref());
    let questions = load_questions(ctx.user_db, &form_id).await?;

    Ok(json!({
        "submission": {
            "id": row.get::<String>(0).unwrap_or_default(),
            "form_id": form_id,
            "status": row.get::<String>(4).unwrap_or_else(|_| "completed".to_string()),
            "last_question_index": row.get::<Option<i64>>(3).unwrap_or(None),
            "device": row.get::<Option<String>>(5).unwrap_or(None),
            "os": row.get::<Option<String>>(6).unwrap_or(None),
            "browser": row.get::<Option<String>>(7).unwrap_or(None),
            "referrer": row.get::<Option<String>>(8).unwrap_or(None),
            "city": row.get::<Option<String>>(9).unwrap_or(None),
            "country": row.get::<Option<String>>(10).unwrap_or(None),
            "timezone": row.get::<Option<String>>(11).unwrap_or(None),
            "utm_source": row.get::<Option<String>>(12).unwrap_or(None),
            "utm_medium": row.get::<Option<String>>(13).unwrap_or(None),
            "utm_campaign": row.get::<Option<String>>(14).unwrap_or(None),
            "started_at": row.get::<Option<i64>>(15).unwrap_or(None),
            "submitted_at": row.get::<Option<i64>>(16).unwrap_or(None),
            "duration_ms": row.get::<Option<i64>>(17).unwrap_or(None),
            "created_at": row.get::<Option<i64>>(18).unwrap_or(None),
            "answers": ans_val,
            "qa_pairs": label_answers(&ans_val, &questions),
        },
        "form": {
            "id": row.get::<String>(1).unwrap_or_default(),
            "title": row.get::<String>(19).unwrap_or_default(),
            "slug": row.get::<String>(20).unwrap_or_default(),
        }
    }))
}

// ── 7. form_get_summary ──────────────────────────────────────────────────────

pub async fn form_get_summary(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let form_ref = args
        .get("form_id")
        .and_then(Value::as_str)
        .ok_or("Missing required field: form_id")?;
    let since_days = args.get("since_days").and_then(Value::as_i64);
    let sample_limit = args
        .get("sample_limit")
        .and_then(Value::as_i64)
        .unwrap_or(10)
        .clamp(1, 50) as usize;

    let form = resolve_form(ctx.user_db, &ctx.profile_id, form_ref).await?;
    let questions = load_questions(ctx.user_db, &form.id).await?;

    // Pull pre-aggregated funnel metrics from form_analytics
    let mut a_rows = ctx
        .user_db
        .query(
            "SELECT COALESCE(views, 0), COALESCE(visits, 0), COALESCE(starts, 0), \
             COALESCE(partials, 0), COALESCE(submissions, 0), avg_completion_ms \
             FROM form_analytics WHERE form_id = ?1 LIMIT 1",
            turso_params![form.id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (views, visits, starts, analytics_partials, analytics_subs, analytics_avg_ms) =
        if let Some(arow) = a_rows.next().await.map_err(|e| e.to_string())? {
            (
                arow.get::<i64>(0).unwrap_or(0),
                arow.get::<i64>(1).unwrap_or(0),
                arow.get::<i64>(2).unwrap_or(0),
                arow.get::<i64>(3).unwrap_or(0),
                arow.get::<i64>(4).unwrap_or(0),
                arow.get::<Option<i64>>(5).unwrap_or(None),
            )
        } else {
            (0, 0, 0, 0, 0, None)
        };

    // Pull raw submissions (optionally filtered by since_days) to compute live per-question + segment rollups
    let mut sub_params: Vec<TursoParam> = vec![form.id.clone().into()];
    let since_clause = if let Some(days) = since_days.filter(|d| *d > 0) {
        let cutoff = now_ts() - days * 86_400;
        sub_params.push(cutoff.into());
        " AND COALESCE(submitted_at, created_at, 0) >= ?2"
    } else {
        ""
    };
    let sub_sql = format!(
        "SELECT answers, COALESCE(status, 'completed'), device, country, utm_source, referrer, \
         duration_ms, COALESCE(submitted_at, created_at, 0) \
         FROM submissions WHERE form_id = ?1{since_clause} \
         ORDER BY COALESCE(submitted_at, created_at, 0) DESC"
    );
    let mut s_rows = ctx
        .user_db
        .query(&sub_sql, sub_params)
        .await
        .map_err(|e| e.to_string())?;

    let now = now_ts();
    let cutoff_7d = now - 7 * 86_400;
    let cutoff_30d = now - 30 * 86_400;

    let mut total_rows = 0i64;
    let mut completed_count = 0i64;
    let mut partial_count = 0i64;
    let mut recent_7d = 0i64;
    let mut recent_30d = 0i64;
    let mut dur_sum = 0i64;
    let mut dur_cnt = 0i64;

    let mut by_device: BTreeMap<String, i64> = BTreeMap::new();
    let mut by_country: BTreeMap<String, i64> = BTreeMap::new();
    let mut by_utm: BTreeMap<String, i64> = BTreeMap::new();
    let mut by_referrer: BTreeMap<String, i64> = BTreeMap::new();
    let mut parsed_answers: Vec<Map<String, Value>> = Vec::new();

    while let Some(srow) = s_rows.next().await.map_err(|e| e.to_string())? {
        total_rows += 1;
        let status: String = srow.get(1).unwrap_or_else(|_| "completed".to_string());
        if status.eq_ignore_ascii_case("partial") {
            partial_count += 1;
        } else {
            completed_count += 1;
        }

        let ts: i64 = srow.get(7).unwrap_or(0);
        if ts >= cutoff_7d {
            recent_7d += 1;
        }
        if ts >= cutoff_30d {
            recent_30d += 1;
        }
        if let Ok(Some(d_ms)) = srow.get::<Option<i64>>(6) {
            if d_ms > 0 {
                dur_sum += d_ms;
                dur_cnt += 1;
            }
        }

        if let Ok(Some(dev)) = srow.get::<Option<String>>(2) {
            if !dev.trim().is_empty() {
                *by_device.entry(dev).or_insert(0) += 1;
            }
        }
        if let Ok(Some(c)) = srow.get::<Option<String>>(3) {
            if !c.trim().is_empty() {
                *by_country.entry(c).or_insert(0) += 1;
            }
        }
        if let Ok(Some(u)) = srow.get::<Option<String>>(4) {
            if !u.trim().is_empty() {
                *by_utm.entry(u).or_insert(0) += 1;
            }
        }
        if let Ok(Some(r)) = srow.get::<Option<String>>(5) {
            if !r.trim().is_empty() {
                *by_referrer.entry(r).or_insert(0) += 1;
            }
        }

        let ans_raw: Option<String> = srow.get(0).unwrap_or(None);
        if let Value::Object(map) = parse_json_opt(ans_raw.as_deref()) {
            parsed_answers.push(map);
        }
    }

    let effective_completed = completed_count.max(if since_days.is_none() { analytics_subs } else { 0 });
    let effective_partials = partial_count.max(if since_days.is_none() { analytics_partials } else { 0 });
    let avg_ms = if dur_cnt > 0 {
        Some(dur_sum / dur_cnt)
    } else {
        analytics_avg_ms
    };

    let start_rate_pct = if views > 0 {
        ((starts as f64 / views as f64) * 1000.0).round() / 10.0
    } else {
        0.0
    };
    let completion_rate_pct = if starts > 0 {
        ((effective_completed as f64 / starts as f64) * 1000.0).round() / 10.0
    } else if views > 0 {
        ((effective_completed as f64 / views as f64) * 1000.0).round() / 10.0
    } else {
        0.0
    };

    // Per-question breakdown
    let mut question_summaries = Vec::new();
    for q in &questions {
        let qt = q.qtype.to_lowercase();
        let mut response_count = 0i64;
        let mut values: Vec<Value> = Vec::new();
        for ans_map in &parsed_answers {
            if let Some(v) = ans_map.get(&q.id) {
                if !v.is_null() && v.as_str().map_or(true, |s| !s.trim().is_empty()) {
                    if !v.as_array().map_or(false, |a| a.is_empty()) {
                        response_count += 1;
                        values.push(v.clone());
                    }
                }
            }
        }

        let is_numeric = matches!(qt.as_str(), "rating" | "nps" | "number" | "scale");
        let is_choice = matches!(
            qt.as_str(),
            "multiple_choice" | "single_select" | "multi_select" | "dropdown" | "checkbox" | "yes_no" | "select" | "radio"
        );

        let mut q_summary = json!({
            "question_id": q.id,
            "title": q.title,
            "type": q.qtype,
            "response_count": response_count,
            "response_rate_pct": if total_rows > 0 {
                ((response_count as f64 / total_rows as f64) * 1000.0).round() / 10.0
            } else {
                0.0
            },
        });

        if is_numeric {
            let mut nums: Vec<f64> = Vec::new();
            let mut dist: BTreeMap<String, i64> = BTreeMap::new();
            let (mut promoters, mut detractors, mut passives) = (0i64, 0i64, 0i64);
            for v in &values {
                let n_opt = v.as_f64().or_else(|| v.as_str().and_then(|s| s.trim().parse::<f64>().ok()));
                if let Some(n) = n_opt {
                    nums.push(n);
                    let key = if (n.fract()).abs() < f64::EPSILON {
                        format!("{}", n as i64)
                    } else {
                        format!("{n:.1}")
                    };
                    *dist.entry(key).or_insert(0) += 1;
                    if qt == "nps" {
                        if n >= 9.0 {
                            promoters += 1;
                        } else if n >= 7.0 {
                            passives += 1;
                        } else {
                            detractors += 1;
                        }
                    }
                }
            }
            if !nums.is_empty() {
                let sum: f64 = nums.iter().sum();
                let avg = ((sum / nums.len() as f64) * 100.0).round() / 100.0;
                let min_v = nums.iter().cloned().fold(f64::INFINITY, f64::min);
                let max_v = nums.iter().cloned().fold(f64::NEG_INFINITY, f64::max);
                q_summary["avg"] = json!(avg);
                q_summary["min"] = json!(min_v);
                q_summary["max"] = json!(max_v);
                q_summary["distribution"] = json!(dist);
                if qt == "nps" {
                    let nps_score = (((promoters - detractors) as f64 / nums.len() as f64) * 100.0).round();
                    q_summary["nps"] = json!({
                        "score": nps_score,
                        "promoters": promoters,
                        "passives": passives,
                        "detractors": detractors,
                    });
                }
            }
        } else if is_choice {
            let mut counts: BTreeMap<String, i64> = BTreeMap::new();
            for v in &values {
                for s in value_to_display_strings(v) {
                    *counts.entry(s).or_insert(0) += 1;
                }
            }
            let breakdown: Vec<Value> = counts
                .into_iter()
                .map(|(opt, cnt)| {
                    let pct = if response_count > 0 {
                        ((cnt as f64 / response_count as f64) * 1000.0).round() / 10.0
                    } else {
                        0.0
                    };
                    json!({ "option": opt, "count": cnt, "percentage": pct })
                })
                .collect();
            q_summary["choices"] = Value::Array(breakdown);
        } else {
            let samples: Vec<Value> = values
                .iter()
                .take(sample_limit)
                .map(|v| Value::String(value_to_display_strings(v).join(", ")))
                .collect();
            q_summary["sample_responses"] = Value::Array(samples);
        }

        question_summaries.push(q_summary);
    }

    Ok(json!({
        "form": {
            "id": form.id,
            "title": form.title,
            "slug": form.slug,
            "published": form.published == 1,
            "accepting_responses": form.accepting_responses == 1,
        },
        "since_days": since_days,
        "overview": {
            "views": views,
            "visits": visits,
            "starts": starts,
            "completed_submissions": effective_completed,
            "partial_submissions": effective_partials,
            "total_submissions_in_window": total_rows,
            "recent_7d": recent_7d,
            "recent_30d": recent_30d,
            "start_rate_pct": start_rate_pct,
            "completion_rate_pct": completion_rate_pct,
            "avg_completion_ms": avg_ms,
        },
        "segments": {
            "by_device": by_device,
            "by_country": by_country,
            "by_utm_source": by_utm,
            "by_referrer": by_referrer,
        },
        "questions": question_summaries,
    }))
}

// ── 8. form_submission_to_crm ────────────────────────────────────────────────

pub async fn form_submission_to_crm(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let sub_id = args
        .get("submission_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or("Missing required field: submission_id")?;

    let status = args
        .get("status")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("lead");
    let extra_notes = args
        .get("notes")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let req_tags: Vec<String> = args
        .get("tags")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(Value::as_str)
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect()
        })
        .unwrap_or_default();

    let mut rows = ctx
        .user_db
        .query(
            "SELECT s.id, s.form_id, s.answers, f.title, f.slug \
             FROM submissions s \
             JOIN forms f ON f.id = s.form_id \
             WHERE s.id = ?1 AND f.profile_id = ?2 LIMIT 1",
            turso_params![sub_id, ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Submission not found: {sub_id}"))?;

    let form_id: String = row.get(1).unwrap_or_default();
    let ans_raw: Option<String> = row.get(2).unwrap_or(None);
    let form_title: String = row.get(3).unwrap_or_default();
    let form_slug: String = row.get(4).unwrap_or_default();

    let ans_val = parse_json_opt(ans_raw.as_deref());
    let questions = load_questions(ctx.user_db, &form_id).await?;
    let qa_pairs = label_answers(&ans_val, &questions);

    let mut email: Option<String> = None;
    let mut name: Option<String> = None;
    let mut phone: Option<String> = None;
    let mut company: Option<String> = None;
    let mut job_title: Option<String> = None;
    let mut website: Option<String> = None;
    let mut summary_lines: Vec<String> = Vec::new();

    for item in &qa_pairs {
        let qtitle = item
            .get("title")
            .and_then(Value::as_str)
            .unwrap_or("");
        let qtype = item
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or("");
        let display = item
            .get("answer")
            .map(value_to_display_strings)
            .unwrap_or_default()
            .join(", ");
        if display.is_empty() {
            continue;
        }
        summary_lines.push(format!("- {qtitle}: {display}"));

        let lt = qtitle.to_lowercase();
        let ltype = qtype.to_lowercase();
        if email.is_none() && (ltype == "email" || lt.contains("email") || (display.contains('@') && display.contains('.'))) {
            email = Some(display.to_lowercase());
        } else if name.is_none() && (lt.contains("full name") || lt == "name" || lt.contains("your name")) {
            name = Some(display.clone());
        } else if phone.is_none() && (ltype == "phone" || lt.contains("phone") || lt.contains("whatsapp")) {
            phone = Some(display.clone());
        } else if company.is_none() && (lt.contains("company") || lt.contains("organization") || lt.contains("startup") || lt.contains("university") || lt.contains("school")) {
            company = Some(display.clone());
        } else if job_title.is_none() && (lt.contains("role") || lt.contains("title") || lt.contains("position")) {
            job_title = Some(display.clone());
        } else if website.is_none() && (ltype == "url" || lt.contains("website") || lt.contains("github") || lt.contains("linkedin") || lt.contains("url")) {
            website = Some(display.clone());
        }
    }

    if name.is_none() {
        name = email
            .as_deref()
            .and_then(|em| em.split('@').next())
            .map(str::to_string)
            .or_else(|| Some(format!("Form Respondent ({form_slug})")));
    }
    let resolved_name = name.unwrap_or_else(|| "Form Respondent".to_string());

    let parts: Vec<&str> = resolved_name.split_whitespace().collect();
    let first_name = parts.first().copied().unwrap_or(&resolved_name).to_string();
    let last_name: Option<String> = if parts.len() > 1 {
        Some(parts[1..].join(" "))
    } else {
        None
    };

    let mut all_tags: Vec<String> = vec![format!("form:{form_slug}")];
    for t in req_tags {
        if !all_tags.iter().any(|x| x.eq_ignore_ascii_case(&t)) {
            all_tags.push(t);
        }
    }

    let note_body = {
        let mut lines = vec![format!("Form submission ({form_title} / #{sub_id}):")];
        lines.extend(summary_lines);
        if let Some(ex) = extra_notes {
            lines.push(format!("Agent note: {ex}"));
        }
        lines.join("\n")
    };
    let capped_note: String = note_body.chars().take(1000).collect();

    // Check existing contact by email
    let existing = if let Some(ref em) = email {
        let mut c_rows = ctx
            .user_db
            .query(
                "SELECT id, tags FROM crm_contacts WHERE profile_id = ?1 AND archived = 0 AND LOWER(email) = LOWER(?2) LIMIT 1",
                turso_params![ctx.profile_id.clone(), em.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(crow) = c_rows.next().await.map_err(|e| e.to_string())? {
            let cid: String = crow.get(0).unwrap_or_default();
            let raw_tags: Option<String> = crow.get(1).unwrap_or(None);
            Some((cid, raw_tags))
        } else {
            None
        }
    } else {
        None
    };

    let (contact_id, crm_status) = if let Some((cid, raw_tags)) = existing {
        let mut merged_tags: Vec<String> = raw_tags
            .as_deref()
            .and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
            .unwrap_or_default();
        for t in &all_tags {
            if !merged_tags.iter().any(|x| x.eq_ignore_ascii_case(t)) {
                merged_tags.push(t.clone());
            }
        }
        ctx.user_db
            .execute(
                "UPDATE crm_contacts SET tags = ?1, last_activity_at = strftime('%s','now'), updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
                turso_params![
                    serde_json::to_string(&merged_tags).unwrap_or_else(|_| "[]".to_string()),
                    cid.clone(),
                    ctx.profile_id.clone()
                ],
            )
            .await
            .map_err(|e| e.to_string())?;
        (cid, "updated_existing")
    } else {
        let cid = new_id("ct");
        ctx.user_db
            .execute(
                "INSERT INTO crm_contacts \
                 (id, profile_id, first_name, last_name, email, phone, company, job_title, website, notes, tags, \
                  status, outreach_status, source, created_at, updated_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 'new', ?13, strftime('%s','now'), strftime('%s','now'))",
                turso_params![
                    cid.clone(),
                    ctx.profile_id.clone(),
                    first_name,
                    last_name,
                    email.clone(),
                    phone.clone(),
                    company.clone(),
                    job_title.clone(),
                    website.clone(),
                    capped_note.clone(),
                    serde_json::to_string(&all_tags).unwrap_or_else(|_| "[]".to_string()),
                    status,
                    format!("form:{form_slug}")
                ],
            )
            .await
            .map_err(|e| e.to_string())?;
        (cid, "created")
    };

    // Log timeline activity (idempotent per submission)
    let act_id = new_id("act");
    let now = now_ts();
    let meta = json!({
        "author": "agent",
        "form_id": form_id,
        "form_slug": form_slug,
        "submission_id": sub_id,
    })
    .to_string();

    ctx.user_db
        .execute(
            "INSERT OR IGNORE INTO crm_activities \
             (id, profile_id, contact_id, type, direction, sender, subject, body, metadata, \
              approval_status, occurred_at, created_at, idempotency_key) \
             VALUES (?1, ?2, ?3, 'note', 'inbound', 'agent', ?4, ?5, ?6, 'auto_sent', ?7, ?7, ?8)",
            turso_params![
                act_id,
                ctx.profile_id.clone(),
                contact_id.clone(),
                format!("Submitted form: {form_title}"),
                capped_note,
                meta,
                now,
                format!("form_sub_{sub_id}")
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "contact_id": contact_id,
        "submission_id": sub_id,
        "form_id": form_id,
        "form_slug": form_slug,
        "name": resolved_name,
        "email": email,
        "tags": all_tags,
        "crm_status": crm_status,
        "activity_logged": true,
    }))
}

#[cfg(test)]
mod tests {
    use crate::commands::agents::prompts::build_system_prompt_with_command;
    use crate::commands::agents::tools::{self, ToolCtx};
    use crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server;
    use crate::db::provision::provision_core_schema_on_conn;
    use crate::db::schema::{crm as crm_schema, forms as forms_schema};
    use crate::db::user::UserDb;
    use serde_json::json;

    #[tokio::test]
    async fn test_e2e_forms_tools_prompts_and_crm_sync_against_real_schema() {
        let srv = start_sqlite_pipeline_server();
        let url = format!("http://127.0.0.1:{}", srv.port);
        let user_db = UserDb::connect(&url, "test").await.unwrap();
        let conn = user_db.conn().unwrap();

        provision_core_schema_on_conn(&conn).await.unwrap();
        for sql in forms_schema::SCHEMA_SQL {
            conn.execute(sql, crate::turso_params![]).await.unwrap();
        }
        for sql in crm_schema::SCHEMA_SQL {
            conn.execute(sql, crate::turso_params![]).await.unwrap();
        }

        // Mark `forms` and `crm` as installed for profile `p_forms_e2e`
        conn.execute(
            "INSERT INTO profile_apps (id, profile_id, installed) VALUES ('apps-forms', 'p_forms_e2e', '[\"forms\",\"crm\"]')",
            crate::turso_params![],
        )
        .await
        .unwrap();

        let ctx = ToolCtx {
            user_db: &conn,
            profile_id: "p_forms_e2e".to_string(),
            agent_user_id: "forms_agent".to_string(),
            agent_name: "Forms Specialist".to_string(),
            media_attachment_id: None,
            media_attachment_url: None,
        };

        // 1. Prompt & slash-command resolution check
        let prompt = build_system_prompt_with_command(&conn, "p_forms_e2e", Some("all"), Some("/form-analytics"), None).await;
        assert!(prompt.contains("=== FORMS & SUBMISSIONS MODULE ==="));
        assert!(prompt.contains("/form-analytics"));
        assert!(prompt.contains("=== ACTIVE COMMAND DIRECTIVE: /form-analytics ==="));

        let fast_tools = tools::tools_for_slash_command("/create-form new waitlist").expect("/create-form must resolve");
        assert!(fast_tools.iter().any(|t| t.name == "form_create"));

        // 2. form_create with ordered questions
        let created = tools::execute(
            "form_create",
            json!({
                "title": "Developer OSS Waitlist",
                "slug": "oss-waitlist",
                "published": true,
                "thank_you_title": "Received",
                "thank_you_message": "Thanks!",
                "questions": [
                    { "id": "q_name", "title": "Full Name", "type": "short_text", "required": true },
                    { "id": "q_email", "title": "Work Email", "type": "email", "required": true },
                    { "id": "q_role", "title": "Role", "type": "single_select", "options": ["Founder", "Engineer", "Designer"] },
                    { "id": "q_nps", "title": "Likelihood to recommend", "type": "nps" }
                ]
            }),
            &ctx,
        )
        .await
        .expect("form_create failed");
        let form_id = created["form_id"].as_str().unwrap().to_string();
        assert_eq!(created["slug"], "oss-waitlist");
        assert_eq!(created["question_count"], 4);

        // 3. Seed real analytics views/starts and submissions against real SQLite triggers
        conn.execute(
            "INSERT OR IGNORE INTO form_analytics (id, form_id, views, visits, starts, partials, submissions) VALUES ('fa_1', ?1, 100, 80, 50, 0, 0)",
            crate::turso_params![form_id.clone()],
        )
        .await
        .unwrap();
        conn.execute(
            "UPDATE form_analytics SET views = 100, visits = 80, starts = 50 WHERE form_id = ?1",
            crate::turso_params![form_id.clone()],
        )
        .await
        .unwrap();

        let now = super::now_ts();
        conn.execute(
            "INSERT INTO submissions (id, form_id, answers, status, device, country, utm_source, submitted_at, duration_ms, created_at) VALUES (?1, ?2, ?3, 'completed', 'desktop', 'US', 'github', ?4, 30000, ?4)",
            crate::turso_params![
                "sub_1",
                form_id.clone(),
                json!({ "q_name": "Ada Lovelace", "q_email": "ada@example.org", "q_role": "Engineer", "q_nps": 10 }).to_string(),
                now - 100
            ],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO submissions (id, form_id, answers, status, device, country, utm_source, submitted_at, duration_ms, created_at) VALUES (?1, ?2, ?3, 'completed', 'mobile', 'IN', 'x', ?4, 50000, ?4)",
            crate::turso_params![
                "sub_2",
                form_id.clone(),
                json!({ "q_name": "Linus Torvalds", "q_email": "linus@example.org", "q_role": "Founder", "q_nps": 8 }).to_string(),
                now - 50
            ],
        )
        .await
        .unwrap();

        // 4. form_list & form_get
        let listed = tools::execute("form_list", json!({ "published": true }), &ctx)
            .await
            .unwrap();
        assert_eq!(listed["total"], 1);
        assert_eq!(listed["forms"][0]["submission_count"], 2);

        let fetched = tools::execute(
            "form_get",
            json!({ "form_id": "oss-waitlist", "include_recent_submissions": true }),
            &ctx,
        )
        .await
        .unwrap();
        assert_eq!(fetched["question_count"], 4);
        assert_eq!(fetched["recent_submissions"].as_array().unwrap().len(), 2);

        // 5. form_list_submissions & form_get_submission
        let subs = tools::execute(
            "form_list_submissions",
            json!({ "form_id": "oss-waitlist", "search": "Ada" }),
            &ctx,
        )
        .await
        .unwrap();
        assert_eq!(subs["total"], 1);
        assert_eq!(subs["submissions"][0]["id"], "sub_1");

        let single_sub = tools::execute("form_get_submission", json!({ "submission_id": "sub_1" }), &ctx)
            .await
            .unwrap();
        assert_eq!(single_sub["submission"]["qa_pairs"].as_array().unwrap().len(), 4);

        // 6. form_get_summary (funnel + segments + NPS)
        let summary = tools::execute("form_get_summary", json!({ "form_id": form_id.clone() }), &ctx)
            .await
            .unwrap();
        assert_eq!(summary["overview"]["views"], 100);
        assert_eq!(summary["overview"]["starts"], 50);
        assert_eq!(summary["overview"]["completed_submissions"], 2);
        assert_eq!(summary["overview"]["start_rate_pct"], 50.0);
        assert_eq!(summary["overview"]["completion_rate_pct"], 4.0);
        assert_eq!(summary["overview"]["avg_completion_ms"], 40000);
        assert_eq!(summary["segments"]["by_device"]["desktop"], 1);
        assert_eq!(summary["segments"]["by_utm_source"]["github"], 1);
        let nps_q = summary["questions"]
            .as_array()
            .unwrap()
            .iter()
            .find(|q| q["question_id"] == "q_nps")
            .unwrap();
        assert_eq!(nps_q["avg"], 9.0);
        assert_eq!(nps_q["nps"]["score"], 50.0);

        // 7. form_submission_to_crm (create + idempotent dedupe)
        let crm1 = tools::execute(
            "form_submission_to_crm",
            json!({ "submission_id": "sub_1", "tags": ["oss-contributor"] }),
            &ctx,
        )
        .await
        .unwrap();
        assert_eq!(crm1["crm_status"], "created");
        assert_eq!(crm1["email"], "ada@example.org");
        assert_eq!(crm1["activity_logged"], true);

        let crm2 = tools::execute(
            "form_submission_to_crm",
            json!({ "submission_id": "sub_1", "tags": ["reviewed"] }),
            &ctx,
        )
        .await
        .unwrap();
        assert_eq!(crm2["crm_status"], "updated_existing");
        assert_eq!(crm2["contact_id"], crm1["contact_id"]);

        // 8. form_update (metadata + replace questions)
        let updated = tools::execute(
            "form_update",
            json!({
                "form_id": form_id.clone(),
                "accepting_responses": false,
                "questions": [
                    { "id": "q_name", "title": "Full Name", "type": "short_text", "required": true },
                    { "id": "q_email", "title": "Email", "type": "email", "required": true }
                ]
            }),
            &ctx,
        )
        .await
        .unwrap();
        assert_eq!(updated["status"], "updated");
        assert_eq!(updated["question_count"], 2);

        // 9. component_create auto-provisions native form + questions BEFORE saving component HTML
        for sql in crate::db::schema::pages::SCHEMA_SQL {
            conn.execute(sql, crate::turso_params![]).await.unwrap();
        }
        let comp_res = tools::execute(
            "component_create",
            json!({
                "name": "Early Access Waitlist Card",
                "collection": "Lead Capture",
                "html": "<section class=\"comp-waitlist\"><h2 contenteditable=\"true\" data-field=\"title\">Join Waitlist</h2><form><input name=\"full_name\" type=\"text\" required /><input name=\"work_email\" type=\"email\" required /><textarea name=\"notes\"></textarea><button type=\"submit\">Request Access</button></form></section>"
            }),
            &ctx,
        )
        .await
        .expect("component_create with <form> should auto-create form");

        assert_eq!(comp_res["success"], true);
        assert_eq!(comp_res["form"]["auto_created"], true);
        assert_eq!(comp_res["form"]["published"], true);
        assert_eq!(comp_res["form"]["question_count"], 3);
        let auto_form_id = comp_res["form"]["id"].as_str().unwrap().to_string();
        let auto_slug = comp_res["form"]["slug"].as_str().unwrap().to_string();
        assert_eq!(comp_res["form"]["submit_endpoint"], format!("/api/forms/{auto_slug}/submit"));

        let comp_id = comp_res["component"]["id"].as_str().unwrap().to_string();
        let fetched_comp = tools::execute("component_get", json!({ "component_id": comp_id }), &ctx)
            .await
            .unwrap();
        let saved_html = fetched_comp["component"]["html"].as_str().unwrap();
        assert!(saved_html.contains(&format!("data-bk-form-id=\"{auto_form_id}\"")));
        assert!(saved_html.contains(&format!("data-bk-form-slug=\"{auto_slug}\"")));
        assert!(saved_html.contains(&format!("action=\"/api/forms/{auto_slug}/submit\"")));

        let fetched_form = tools::execute("form_get", json!({ "form_id": auto_form_id }), &ctx)
            .await
            .unwrap();
        assert_eq!(fetched_form["questions"].as_array().unwrap().len(), 3);
        assert_eq!(fetched_form["questions"][1]["type"], "email");
        assert_eq!(fetched_form["questions"][2]["type"], "long_text");
    }
}

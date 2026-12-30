// src-tauri/src/commands/agents/tools/artifacts.rs
//
// Agent tools for the "artifacts" domain:
//   artifact_list, artifact_get, artifact_create, artifact_edit,
//   artifact_publish (approval-gated via agent_tasks), artifact_unpublish, artifact_render.

use super::ToolCtx;
use crate::commands::artifacts::{
    artifact_from_row, contains_external_script_src, ensure_artifacts_schema,
    get_artifact_internal, normalize_artifact_type, publish_artifact_internal,
    render_artifact_video_internal, slugify_artifact, validate_artifact_content,
    ARTIFACT_SELECT_COLS,
};
use crate::db::turso::TursoConn;
use serde_json::{json, Value};
use uuid::Uuid;

fn contains_gsap(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    lower.contains("gsap") || lower.contains("addgsaptween") || lower.contains("scrolltrigger")
}

fn validate_agent_artifact_html(
    artifact_type: &str,
    html: &str,
    css: Option<&str>,
    js: Option<&str>,
) -> Result<(), String> {
    validate_artifact_content(artifact_type, html, css, js)?;
    if contains_external_script_src(html) {
        return Err(
            "External <script src=\"...\"> tags are not permitted in artifacts.".to_string(),
        );
    }
    if contains_gsap(html) || js.map_or(false, contains_gsap) {
        return Err(
            "GSAP is not permitted in artifacts. Use CSS animations or the Web Animations API."
                .to_string(),
        );
    }
    Ok(())
}

/// Applies `{ old_str, new_str }` edits all-or-nothing: every `old_str` must match exactly once.
pub fn apply_exact_edits(source: &str, edits: &[(String, String)]) -> Result<String, String> {
    if edits.is_empty() {
        return Err("edits array must contain at least one { old_str, new_str } item".to_string());
    }
    let mut buf = source.to_string();
    for (idx, (old_str, new_str)) in edits.iter().enumerate() {
        if old_str.is_empty() {
            return Err(format!("Edit #{idx}: old_str cannot be empty"));
        }
        let matches: Vec<_> = buf.match_indices(old_str).collect();
        if matches.is_empty() {
            return Err(format!(
                "Edit #{idx}: old_str not found in artifact HTML (all edits aborted; no changes saved)"
            ));
        }
        if matches.len() > 1 {
            return Err(format!(
                "Edit #{idx}: old_str matched {} times (must match exactly once; all edits aborted)",
                matches.len()
            ));
        }
        let pos = matches[0].0;
        buf.replace_range(pos..pos + old_str.len(), new_str);
    }
    Ok(buf)
}

pub async fn artifact_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    ensure_artifacts_schema(ctx.user_db).await?;
    let raw_type = args
        .get("type")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case("all"));
    let type_filter = match raw_type {
        Some(t) => Some(normalize_artifact_type(t)?),
        None => None,
    };
    let domain_filter = args
        .get("domain")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_ascii_lowercase());
    let cms_id_filter = args
        .get("cms_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let is_published_filter = args.get("is_published").and_then(|v| {
        if let Some(n) = v.as_i64() {
            Some(if n != 0 { 1 } else { 0 })
        } else {
            v.as_bool().map(|b| if b { 1 } else { 0 })
        }
    });
    let include_archived = args
        .get("include_archived")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let limit = args
        .get("limit")
        .and_then(Value::as_i64)
        .unwrap_or(50)
        .clamp(1, 200);

    let mut sql = String::from(
        "SELECT id, COALESCE(user_id, 'owner'), updated_by, name, description, type, domain, cms_id, cms_slug, COALESCE(metadata, '{}'),
                source, source_id, source_type, collection, agent_id, session_id, rev, slug,
                COALESCE(is_published, 0), COALESCE(is_posted, 0), COALESCE(is_archived, 0), export_url, updated_at, created_at
         FROM artifacts WHERE profile_id = ?1",
    );
    let mut params: Vec<crate::db::turso::TursoParam> =
        vec![crate::db::turso::TursoParam::Text(ctx.profile_id.clone())];
    let mut idx = 2;

    if !include_archived {
        sql.push_str(" AND COALESCE(is_archived, 0) = 0");
    }
    if let Some(tf) = type_filter {
        sql.push_str(&format!(" AND type = ?{idx}"));
        params.push(crate::db::turso::TursoParam::Text(tf));
        idx += 1;
    }
    if let Some(dom) = domain_filter {
        sql.push_str(&format!(" AND domain = ?{idx}"));
        params.push(crate::db::turso::TursoParam::Text(dom));
        idx += 1;
    }
    if let Some(cid) = cms_id_filter {
        sql.push_str(&format!(" AND cms_id = ?{idx}"));
        params.push(crate::db::turso::TursoParam::Text(cid));
        idx += 1;
    }
    if let Some(pub_flag) = is_published_filter {
        sql.push_str(&format!(" AND COALESCE(is_published, 0) = ?{idx}"));
        params.push(crate::db::turso::TursoParam::Integer(pub_flag));
        idx += 1;
    }
    sql.push_str(&format!(" ORDER BY updated_at DESC LIMIT ?{idx}"));
    params.push(crate::db::turso::TursoParam::Integer(limit));

    let mut rows = ctx.user_db.query(&sql, params).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let meta_str = row.get::<String>(9).unwrap_or_else(|_| "{}".into());
        let meta_val: Value = serde_json::from_str(&meta_str).unwrap_or_else(|_| json!({}));
        items.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "user_id": row.get::<String>(1).unwrap_or_else(|_| "owner".into()),
            "updated_by": row.get::<Option<String>>(2).unwrap_or(None),
            "name": row.get::<String>(3).unwrap_or_default(),
            "description": row.get::<Option<String>>(4).unwrap_or(None),
            "type": row.get::<String>(5).unwrap_or_default(),
            "domain": row.get::<Option<String>>(6).unwrap_or(None),
            "cms_id": row.get::<Option<String>>(7).unwrap_or(None),
            "cms_slug": row.get::<Option<String>>(8).unwrap_or(None),
            "metadata": meta_val,
            "source": row.get::<String>(10).unwrap_or_else(|_| "manual".into()),
            "source_id": row.get::<Option<String>>(11).unwrap_or(None),
            "source_type": row.get::<Option<String>>(12).unwrap_or(None),
            "collection": row.get::<String>(13).unwrap_or_else(|_| "Artifacts".into()),
            "agent_id": row.get::<Option<String>>(14).unwrap_or(None),
            "session_id": row.get::<Option<String>>(15).unwrap_or(None),
            "rev": row.get::<i64>(16).unwrap_or(1),
            "slug": row.get::<Option<String>>(17).unwrap_or(None),
            "is_published": row.get::<i64>(18).unwrap_or(0),
            "is_posted": row.get::<i64>(19).unwrap_or(0),
            "is_archived": row.get::<i64>(20).unwrap_or(0),
            "export_url": row.get::<Option<String>>(21).unwrap_or(None),
            "updated_at": row.get::<i64>(22).unwrap_or(0),
            "created_at": row.get::<i64>(23).unwrap_or(0),
        }));
    }

    Ok(json!({ "count": items.len(), "artifacts": items }))
}

pub async fn artifact_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id_or_slug = args
        .get("id")
        .or_else(|| args.get("slug"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "id or slug is required".to_string())?;

    let row = get_artifact_internal(ctx.user_db, &ctx.profile_id, id_or_slug).await?;
    Ok(serde_json::to_value(row).map_err(|e| e.to_string())?)
}

fn value_to_metadata_json(val: Option<&Value>) -> String {
    match val {
        Some(Value::String(s)) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                "{}".to_string()
            } else {
                trimmed.to_string()
            }
        }
        Some(v @ Value::Object(_)) => v.to_string(),
        _ => "{}".to_string(),
    }
}

pub async fn artifact_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    ensure_artifacts_schema(ctx.user_db).await?;
    let name = args
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "name is required".to_string())?;
    let raw_type = args
        .get("type")
        .and_then(Value::as_str)
        .ok_or_else(|| "type is required (slides, report, video, carousel)".to_string())?;
    let art_type = normalize_artifact_type(raw_type)?;
    let html = args
        .get("html")
        .and_then(Value::as_str)
        .ok_or_else(|| "html is required".to_string())?;
    let css = args.get("css").and_then(Value::as_str);
    let js = args.get("js").and_then(Value::as_str);
    let description = args
        .get("description")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let domain = args
        .get("domain")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_ascii_lowercase());
    let cms_id = args
        .get("cms_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let cms_slug = args
        .get("cms_slug")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let metadata = value_to_metadata_json(args.get("metadata"));
    let source_id = args
        .get("source_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let source_type = args
        .get("source_type")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let agent_id = args
        .get("agent_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let user_id = args
        .get("user_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("owner")
        .to_string();
    let updated_by = args
        .get("updated_by")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .or_else(|| agent_id.clone())
        .unwrap_or_else(|| "agent".to_string());
    let session_id = args.get("session_id").and_then(Value::as_str).map(String::from);
    let collection = args
        .get("collection")
        .and_then(Value::as_str)
        .unwrap_or("Artifacts")
        .to_string();
    let slug = args
        .get("slug")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(slugify_artifact);

    validate_agent_artifact_html(&art_type, html, css, js)?;

    let id = format!("art_{}", Uuid::new_v4().simple());
    ctx.user_db
        .execute(
            "INSERT INTO artifacts
             (id, profile_id, user_id, updated_by, name, description, type, domain, cms_id, cms_slug,
              html, css, js, schema, metadata, source, source_id, source_type,
              collection, agent_id, session_id, rev, slug, is_published, is_archived, created_at, updated_at)
             VALUES
             (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10,
              ?11, ?12, ?13, '[]', ?14, 'agent', ?15, ?16,
              ?17, ?18, ?19, 1, ?20, 0, 0, strftime('%s','now'), strftime('%s','now'))",
            crate::turso_params![
                id.clone(),
                ctx.profile_id.clone(),
                user_id,
                updated_by,
                name.to_string(),
                description,
                art_type.clone(),
                domain,
                cms_id,
                cms_slug,
                html.to_string(),
                css.map(String::from),
                js.map(String::from),
                metadata,
                source_id,
                source_type,
                collection,
                agent_id,
                session_id,
                slug
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    let created = get_artifact_internal(ctx.user_db, &ctx.profile_id, &id).await?;
    Ok(json!({
        "ok": true,
        "id": created.id,
        "user_id": created.user_id,
        "updated_by": created.updated_by,
        "name": created.name,
        "description": created.description,
        "type": created.r#type,
        "domain": created.domain,
        "cms_id": created.cms_id,
        "cms_slug": created.cms_slug,
        "source": created.source,
        "rev": created.rev,
        "slug": created.slug,
        "is_published": created.is_published,
        "edit_route": format!("/dashboard/artifacts/edit/?id={}", created.id),
    }))
}

pub async fn artifact_edit(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "id is required".to_string())?;
    let base_rev = args
        .get("base_rev")
        .and_then(Value::as_i64)
        .ok_or_else(|| "base_rev is required".to_string())?;
    let raw_edits = args
        .get("edits")
        .and_then(Value::as_array)
        .ok_or_else(|| "edits array of { old_str, new_str } is required".to_string())?;

    let mut edits = Vec::with_capacity(raw_edits.len());
    for (idx, item) in raw_edits.iter().enumerate() {
        let old_str = item
            .get("old_str")
            .and_then(Value::as_str)
            .ok_or_else(|| format!("Edit #{idx}: old_str string is required"))?
            .to_string();
        let new_str = item
            .get("new_str")
            .and_then(Value::as_str)
            .ok_or_else(|| format!("Edit #{idx}: new_str string is required"))?
            .to_string();
        edits.push((old_str, new_str));
    }

    let current = get_artifact_internal(ctx.user_db, &ctx.profile_id, id).await?;
    if current.rev != base_rev {
        return Ok(json!({
            "ok": false,
            "conflict": true,
            "error": format!("Revision conflict: expected base_rev={}, current rev={}", base_rev, current.rev),
            "current": current
        }));
    }

    let next_html = apply_exact_edits(&current.html, &edits)?;
    validate_agent_artifact_html(
        &current.r#type,
        &next_html,
        current.css.as_deref(),
        current.js.as_deref(),
    )?;

    let next_name = args
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(&current.name)
        .to_string();
    let next_description = match args.get("description") {
        Some(Value::String(s)) => Some(s.trim().to_string()).filter(|v| !v.is_empty()),
        Some(Value::Null) => None,
        _ => current.description.clone(),
    };
    let next_domain = match args.get("domain") {
        Some(Value::String(s)) => {
            Some(s.trim().to_ascii_lowercase()).filter(|v| !v.is_empty())
        }
        Some(Value::Null) => None,
        _ => current.domain.clone(),
    };
    let next_cms_id = match args.get("cms_id") {
        Some(Value::String(s)) => Some(s.trim().to_string()).filter(|v| !v.is_empty()),
        Some(Value::Null) => None,
        _ => current.cms_id.clone(),
    };
    let next_cms_slug = match args.get("cms_slug") {
        Some(Value::String(s)) => Some(s.trim().to_string()).filter(|v| !v.is_empty()),
        Some(Value::Null) => None,
        _ => current.cms_slug.clone(),
    };
    let next_metadata = if args.get("metadata").is_some() {
        value_to_metadata_json(args.get("metadata"))
    } else {
        current.metadata.clone()
    };
    let next_updated_by = args
        .get("updated_by")
        .or_else(|| args.get("agent_id"))
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or_else(|| "agent".to_string());

    // Agent writes copy html into prev_html first; atomic rev guard prevents clobbering concurrent user edits.
    let updated = ctx
        .user_db
        .execute(
            "UPDATE artifacts
             SET prev_html = html, html = ?1, name = ?2, description = ?3, domain = ?4, cms_id = ?5, cms_slug = ?6, metadata = ?7, updated_by = ?8, export_url = NULL, rev = rev + 1, updated_at = strftime('%s','now')
             WHERE id = ?9 AND profile_id = ?10 AND rev = ?11",
            crate::turso_params![
                next_html,
                next_name,
                next_description,
                next_domain,
                next_cms_id,
                next_cms_slug,
                next_metadata,
                next_updated_by,
                current.id.clone(),
                ctx.profile_id.clone(),
                base_rev
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    if updated == 0 {
        let latest = get_artifact_internal(ctx.user_db, &ctx.profile_id, &current.id).await?;
        return Ok(json!({
            "ok": false,
            "conflict": true,
            "error": format!("Revision conflict: artifact updated concurrently to rev={}", latest.rev),
            "current": latest
        }));
    }

    let latest = get_artifact_internal(ctx.user_db, &ctx.profile_id, &current.id).await?;
    Ok(json!({
        "ok": true,
        "conflict": false,
        "id": latest.id,
        "name": latest.name,
        "type": latest.r#type,
        "rev": latest.rev,
        "edits_applied": edits.len(),
        "updated_at": latest.updated_at,
    }))
}

pub async fn artifact_publish(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "id is required".to_string())?;
    let slug = args
        .get("slug")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(slugify_artifact);
    let reason = args
        .get("reason")
        .and_then(Value::as_str)
        .unwrap_or("Agent requested public share link for artifact")
        .to_string();

    let current = get_artifact_internal(ctx.user_db, &ctx.profile_id, id).await?;
    if current.r#type == "video"
        && current
            .export_url
            .as_deref()
            .map(str::trim)
            .unwrap_or("")
            .is_empty()
    {
        return Err(
            "Video artifact must be rendered (artifact_render) to an export_url before publishing."
                .to_string(),
        );
    }

    let idem_key = format!("artifact_publish:{}", current.id);
    let mut existing = ctx
        .user_db
        .query(
            "SELECT id FROM agent_tasks WHERE profile_id = ?1 AND idempotency_key = ?2 AND status = 'awaiting_approval' LIMIT 1",
            crate::turso_params![ctx.profile_id.clone(), idem_key.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Ok(Some(row)) = existing.next().await {
        let existing_id: String = row.get(0).unwrap_or_default();
        return Ok(json!({
            "approval_id": existing_id,
            "status": "awaiting_approval",
            "action": "artifact_publish",
            "artifact_id": current.id,
            "title": format!("Publish artifact '{}'", current.name),
            "deduped": true
        }));
    }

    let task_id = format!("apr_{}", Uuid::new_v4().simple());
    let target_slug = slug
        .clone()
        .or_else(|| current.slug.clone())
        .unwrap_or_else(|| slugify_artifact(&current.name));

    let (content_version, snapshot_json, request_sha256) =
        crate::commands::agents::approval_audit::build_artifact_snapshot_from_db(
            ctx.user_db,
            &ctx.profile_id,
            &current.id,
            Some(&target_slug),
        )
        .await?;
    let req_actor = crate::commands::agents::approval_audit::ApprovalActor::system(&ctx.agent_name);
    let request_history_id = crate::commands::agents::approval_audit::record_approval_event(
        ctx.user_db,
        &ctx.profile_id,
        "artifact_publish",
        Some(&task_id),
        "artifacts",
        &current.id,
        "requested",
        &req_actor,
        content_version,
        &request_sha256,
        &snapshot_json,
        Some(&reason),
        "agent",
    )
    .await?;

    let payload = json!({
        "tool": "artifact_publish",
        "args": {
            "id": current.id,
            "slug": target_slug,
        },
        "reason": reason,
        "sources": [format!("artifacts:{}", current.id)],
        "content_version": content_version,
        "request_sha256": request_sha256,
        "request_history_id": request_history_id,
    });
    let title = format!("Publish {} '{}'", current.r#type, current.name);

    ctx.user_db
        .execute(
            "INSERT INTO agent_tasks
             (id, agent_id, profile_id, title, input, status, task_type, source_id, idempotency_key, created_at, updated_at)
             VALUES (?1, 'artifacts', ?2, ?3, ?4, 'awaiting_approval', 'artifact_publish', ?5, ?6, strftime('%s','now'), strftime('%s','now'))",
            crate::turso_params![
                task_id.clone(),
                ctx.profile_id.clone(),
                title.clone(),
                payload.to_string(),
                current.id.clone(),
                idem_key
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "approval_id": task_id,
        "status": "awaiting_approval",
        "action": "artifact_publish",
        "artifact_id": current.id,
        "slug": target_slug,
        "title": title,
        "reason": reason,
        "message": "Publish request queued for human approval in Notifications."
    }))
}

pub async fn artifact_unpublish(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "id is required".to_string())?;
    let current = get_artifact_internal(ctx.user_db, &ctx.profile_id, id).await?;

    ctx.user_db
        .execute(
            "UPDATE artifacts SET is_published = 0, updated_at = strftime('%s','now') WHERE id = ?1 AND profile_id = ?2",
            crate::turso_params![current.id.clone(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "ok": true,
        "id": current.id,
        "is_published": 0
    }))
}

pub async fn artifact_render(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "id is required".to_string())?;
    let res = render_artifact_video_internal(ctx.user_db, &ctx.profile_id, id, None).await?;
    Ok(json!({
        "ok": true,
        "id": res.artifact.id,
        "export_url": res.artifact.export_url,
        "local_path": res.local_path,
        "r2_uploaded": res.r2_uploaded,
        "warning": res.warning,
    }))
}

pub async fn artifact_list_media(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let file_type = args
        .get("file_type")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| !s.is_empty() && s != "all");
    let search = args
        .get("search")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| format!("%{}%", s.to_ascii_lowercase()));
    let limit = args
        .get("limit")
        .and_then(Value::as_i64)
        .unwrap_or(30)
        .clamp(1, 100);

    let mut sql = String::from(
        "SELECT id, COALESCE(name, ''), COALESCE(filename, ''), COALESCE(url, ''), local_url,
                COALESCE(file_type, 'image'), mime_type, width, height, alt_text, thumbnail_url,
                COALESCE(storage_provider, 'r2'), created_at
         FROM media WHERE profile_id = ?1",
    );
    let mut params: Vec<crate::db::turso::TursoParam> =
        vec![crate::db::turso::TursoParam::Text(ctx.profile_id.clone())];
    let mut idx = 2;

    if let Some(ft) = file_type.as_deref() {
        if ft == "audio" {
            sql.push_str(
                " AND (LOWER(COALESCE(file_type, '')) = 'audio' OR LOWER(COALESCE(mime_type, '')) LIKE 'audio/%')",
            );
        } else {
            sql.push_str(&format!(" AND LOWER(COALESCE(file_type, '')) = ?{idx}"));
            params.push(crate::db::turso::TursoParam::Text(ft.to_string()));
            idx += 1;
        }
    }

    if let Some(pat) = search {
        sql.push_str(&format!(
            " AND (LOWER(COALESCE(name, '')) LIKE ?{idx} OR LOWER(COALESCE(filename, '')) LIKE ?{idx} OR LOWER(COALESCE(alt_text, '')) LIKE ?{idx})"
        ));
        params.push(crate::db::turso::TursoParam::Text(pat));
        idx += 1;
    }

    sql.push_str(&format!(" ORDER BY created_at DESC LIMIT ?{idx}"));
    params.push(crate::db::turso::TursoParam::Integer(limit));

    let mut rows = match ctx.user_db.query(&sql, params).await {
        Ok(r) => r,
        Err(e) => {
            if e.to_string().to_ascii_lowercase().contains("no such table") {
                return Ok(json!({ "count": 0, "media": [] }));
            }
            return Err(e.to_string());
        }
    };

    let mut items = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let url = row.get::<String>(3).unwrap_or_default();
        let local_url: Option<String> = row.get(4).ok();
        let usable_url = if !url.trim().is_empty() && !url.trim_start().to_ascii_lowercase().starts_with("data:") {
            Some(url)
        } else {
            local_url
                .clone()
                .filter(|u| !u.trim().is_empty() && !u.trim_start().to_ascii_lowercase().starts_with("data:"))
        };
        let Some(final_url) = usable_url else {
            continue;
        };
        items.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "name": row.get::<String>(1).unwrap_or_default(),
            "filename": row.get::<String>(2).unwrap_or_default(),
            "url": final_url,
            "file_type": row.get::<String>(5).unwrap_or_else(|_| "image".into()),
            "mime_type": row.get::<Option<String>>(6).unwrap_or(None),
            "width": row.get::<Option<i64>>(7).unwrap_or(None),
            "height": row.get::<Option<i64>>(8).unwrap_or(None),
            "alt_text": row.get::<Option<String>>(9).unwrap_or(None),
            "thumbnail_url": row.get::<Option<String>>(10).unwrap_or(None),
            "storage_provider": row.get::<String>(11).unwrap_or_else(|_| "r2".into()),
            "created_at": row.get::<i64>(12).unwrap_or(0),
        }));
    }

    Ok(json!({ "count": items.len(), "media": items }))
}

/// Resolves an approval-gated `artifact_publish` task in `agent_tasks`.
pub async fn resolve_artifact_approval_internal(
    conn: &TursoConn,
    profile_id: &str,
    approval_id: &str,
    approve: bool,
    reason: Option<String>,
) -> Result<Value, String> {
    let default_actor = crate::commands::agents::approval_audit::ApprovalActor::system("local");
    resolve_artifact_approval_internal_with_actor(conn, profile_id, approval_id, approve, reason, &default_actor).await
}

pub async fn resolve_artifact_approval_internal_with_actor(
    conn: &TursoConn,
    profile_id: &str,
    approval_id: &str,
    approve: bool,
    reason: Option<String>,
    actor: &crate::commands::agents::approval_audit::ApprovalActor,
) -> Result<Value, String> {
    let mut rows = conn
        .query(
            "SELECT id, input FROM agent_tasks
             WHERE id = ?1 AND profile_id = ?2 AND agent_id = 'artifacts' AND status = 'awaiting_approval' LIMIT 1",
            crate::turso_params![approval_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let Some(r) = rows.next().await.map_err(|e| e.to_string())? else {
        return Err("Artifact approval item not found".to_string());
    };

    let input_str: String = r
        .get::<Option<String>>(1)
        .unwrap_or(None)
        .unwrap_or_else(|| "{}".to_string());
    let parsed: Value = serde_json::from_str(&input_str).unwrap_or_else(|_| json!({}));
    let args = parsed.get("args").cloned().unwrap_or_else(|| json!({}));
    let expected_sha = parsed.get("request_sha256").and_then(Value::as_str);

    if approve {
        let art_id = args
            .get("id")
            .and_then(Value::as_str)
            .ok_or_else(|| "Missing artifact id in approval payload".to_string())?;
        let slug = args.get("slug").and_then(Value::as_str);

        let (content_ver, snap_json, cur_sha) =
            crate::commands::agents::approval_audit::build_artifact_snapshot_from_db(
                conn, profile_id, art_id, slug,
            )
            .await?;
        crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
            conn,
            profile_id,
            "artifact_publish",
            Some(approval_id),
            "artifacts",
            art_id,
            expected_sha,
            content_ver,
            &cur_sha,
            &snap_json,
            actor,
            "approve",
            "desktop",
        )
        .await?;

        let _ = crate::commands::agents::approval_audit::record_approval_event(
            conn,
            profile_id,
            "artifact_publish",
            Some(approval_id),
            "artifacts",
            art_id,
            "approved",
            actor,
            content_ver,
            &cur_sha,
            &snap_json,
            None,
            "desktop",
        )
        .await;

        let published = publish_artifact_internal(conn, profile_id, art_id, slug).await?;
        let _ = crate::commands::agents::approval_audit::record_approval_event(
            conn,
            profile_id,
            "artifact_publish",
            Some(approval_id),
            "artifacts",
            art_id,
            "executed",
            actor,
            content_ver,
            &cur_sha,
            &snap_json,
            None,
            "desktop",
        )
        .await;
        let out = json!({
            "id": published.id,
            "slug": published.slug,
            "is_published": published.is_published,
            "published_at": published.published_at,
            "approved_by": actor.display_label(),
            "content_version": content_ver,
        });
        conn.execute(
            "UPDATE agent_tasks SET status = 'approved', output = ?1, is_read = 1, completed_at = strftime('%s','now'), updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
            crate::turso_params![out.to_string(), approval_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
        Ok(json!({ "status": "approved", "result": out }))
    } else {
        let err_msg = reason.unwrap_or_else(|| "Rejected by human".to_string());
        if let Some(art_id) = args.get("id").and_then(Value::as_str) {
            let slug = args.get("slug").and_then(Value::as_str);
            let (ver, snap, sha) = crate::commands::agents::approval_audit::build_artifact_snapshot_from_db(
                conn, profile_id, art_id, slug,
            )
            .await
            .unwrap_or_else(|_| (1, input_str.clone(), crate::commands::agents::approval_audit::sha256_str_hex(&input_str)));
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                "artifact_publish",
                Some(approval_id),
                "artifacts",
                art_id,
                "rejected",
                actor,
                ver,
                &sha,
                &snap,
                Some(&err_msg),
                "desktop",
            )
            .await;
        }
        conn.execute(
            "UPDATE agent_tasks SET status = 'rejected', error = ?1, is_read = 1, completed_at = strftime('%s','now'), updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
            crate::turso_params![err_msg, approval_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
        Ok(json!({ "status": "rejected" }))
    }
}

/// Fetches a single artifact row directly (helper for tests).
#[allow(dead_code)]
pub async fn fetch_artifact_row(
    conn: &TursoConn,
    profile_id: &str,
    id: &str,
) -> Result<crate::commands::artifacts::ArtifactRow, String> {
    let sql = format!(
        "SELECT {ARTIFACT_SELECT_COLS} FROM artifacts WHERE id = ?1 AND profile_id = ?2 LIMIT 1"
    );
    let mut rows = conn
        .query(&sql, crate::turso_params![id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Artifact not found".to_string())?;
    artifact_from_row(&row)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_apply_exact_edits_all_or_nothing() {
        let html = "<h1>Hello</h1><p>Sales: $100</p>";
        let ok = apply_exact_edits(
            html,
            &[("Sales: $100".into(), "Sales: $250".into())],
        )
        .unwrap();
        assert_eq!(ok, "<h1>Hello</h1><p>Sales: $250</p>");

        // Duplicate match must fail
        let dup_html = "<p>Item</p><p>Item</p>";
        let err_dup = apply_exact_edits(
            dup_html,
            &[("<p>Item</p>".into(), "<p>Updated</p>".into())],
        );
        assert!(err_dup.is_err());

        // Second edit failing aborts all edits
        let err_partial = apply_exact_edits(
            html,
            &[
                ("<h1>Hello</h1>".into(), "<h1>World</h1>".into()),
                ("MISSING".into(), "X".into()),
            ],
        );
        assert!(err_partial.is_err());
    }

    #[test]
    fn test_validate_agent_artifact_rejects_gsap_and_external_scripts() {
        assert!(validate_agent_artifact_html(
            "video",
            r#"<div data-composition-id="c1"><script>gsap.to('.x', {x:10})</script></div>"#,
            None,
            None
        )
        .is_err());

        assert!(validate_agent_artifact_html(
            "report",
            r#"<html><head><script src="https://cdn.example.com/chart.js"></script></head><body></body></html>"#,
            None,
            None
        )
        .is_err());
    }

    #[tokio::test]
    async fn test_e2e_artifacts_tools_lifecycle_approvals_media_and_prompt() {
        use crate::commands::agents::prompts::build_system_prompt_with_command;
        use crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server;
        use crate::db::provision::get_core_schema_sql;

        let srv = start_sqlite_pipeline_server();
        let conn = TursoConn::new(&format!("http://127.0.0.1:{}", srv.port), "test");
        for stmt in get_core_schema_sql() {
            let _ = conn.execute(stmt, crate::turso_params![]).await;
        }
        ensure_artifacts_schema(&conn).await.unwrap();

        let ctx = ToolCtx {
            user_db: &conn,
            profile_id: "prof_art_e2e".to_string(),
            agent_user_id: "agent_1".to_string(),
            agent_name: "Copilot".to_string(),
            media_attachment_id: None,
            media_attachment_url: None,
        };

        // 1. Seed Media Library items + verify artifact_list_media excludes data: URIs
        conn.execute(
            "INSERT INTO media (id, profile_id, filename, name, file_type, media_type, url, mime_type, alt_text)
             VALUES ('m_img', 'prof_art_e2e', 'logo.png', 'Brand Logo', 'image', 'image', 'https://cdn.example.com/logo.png', 'image/png', 'Logo'),
                    ('m_aud', 'prof_art_e2e', 'bgm.mp3', 'Theme Audio', 'other', 'other', 'https://cdn.example.com/bgm.mp3', 'audio/mpeg', 'BGM'),
                    ('m_bad', 'prof_art_e2e', 'inline.png', 'Bad', 'image', 'image', 'data:image/png;base64,AAAA', 'image/png', 'Bad')",
            crate::turso_params![],
        )
        .await
        .unwrap();

        let media_all = artifact_list_media(json!({ "file_type": "all" }), &ctx).await.unwrap();
        assert_eq!(media_all["count"], 2);
        let media_audio = artifact_list_media(json!({ "file_type": "audio" }), &ctx).await.unwrap();
        assert_eq!(media_audio["count"], 1);
        assert_eq!(media_audio["media"][0]["url"], "https://cdn.example.com/bgm.mp3");

        // 2. Create report + carousel + unrendered video
        let report_html = r#"<!DOCTYPE html><html><head><style>.report-shell{width:100%;}</style></head><body><main class="report-shell"><section class="report-section" data-section-title="Overview"><h1 data-comment="Tighten title">Sales Summary</h1><p>Total: $12,000</p></section></main></body></html>"#;
        let created = artifact_create(
            json!({
                "name": "Q4 Report",
                "type": "report",
                "domain": "Shop",
                "html": report_html
            }),
            &ctx,
        )
        .await
        .unwrap();
        let art_id = created["id"].as_str().unwrap().to_string();
        assert_eq!(created["domain"], "shop");
        assert_eq!(created["rev"], 1);

        // 3. Edit with optimistic concurrency & lowercase domain normalization
        let edited = artifact_edit(
            json!({
                "id": art_id,
                "base_rev": 1,
                "domain": "CRM",
                "edits": [{ "old_str": "Total: $12,000", "new_str": "Total: $15,500" }]
            }),
            &ctx,
        )
        .await
        .unwrap();
        assert_eq!(edited["ok"], true);
        assert_eq!(edited["rev"], 2);

        let stale = artifact_edit(
            json!({
                "id": art_id,
                "base_rev": 1,
                "edits": [{ "old_str": "Total: $15,500", "new_str": "Total: $99,999" }]
            }),
            &ctx,
        )
        .await
        .unwrap();
        assert_eq!(stale["ok"], false);
        assert_eq!(stale["conflict"], true);

        let listed = artifact_list(json!({ "type": "report", "domain": "crm" }), &ctx)
            .await
            .unwrap();
        assert_eq!(listed["count"], 1);

        // 4. Approval-gated publish strips data-comment and sets is_published=1, then unpublish sets 0
        let pub_req = artifact_publish(json!({ "id": art_id, "slug": "q4-report" }), &ctx)
            .await
            .unwrap();
        assert_eq!(pub_req["status"], "awaiting_approval");
        let approval_id = pub_req["approval_id"].as_str().unwrap();

        let approved = resolve_artifact_approval_internal(&conn, "prof_art_e2e", approval_id, true, None)
            .await
            .unwrap();
        assert_eq!(approved["status"], "approved");
        let row = fetch_artifact_row(&conn, "prof_art_e2e", &art_id).await.unwrap();
        assert_eq!(row.is_published, 1);
        assert!(row.published_html.as_deref().unwrap_or("").contains("Total: $15,500"));
        assert!(!row.published_html.as_deref().unwrap_or("").contains("data-comment"));

        let unpub = artifact_unpublish(json!({ "id": art_id }), &ctx).await.unwrap();
        assert_eq!(unpub["is_published"], 0);

        // 5. Video cannot publish until rendered (export_url set)
        let vid = artifact_create(
            json!({
                "name": "Promo Video",
                "type": "video",
                "html": r#"<div data-composition-id="main" data-start="0" data-duration="5" data-width="1280" data-height="720"><div class="clip" data-start="0" data-duration="5" data-track-index="0">Hello</div></div>"#
            }),
            &ctx,
        )
        .await
        .unwrap();
        let vid_id = vid["id"].as_str().unwrap();
        assert!(artifact_publish(json!({ "id": vid_id }), &ctx).await.is_err());

        // 6. Native chat system prompt includes Artifacts contracts & skeletons even in domain="all"
        let prompt_all = build_system_prompt_with_command(&conn, "prof_art_e2e", Some("all"), Some("make a 10s video"), None).await;
        assert!(prompt_all.contains("ARTIFACTS STUDIO MODULE"));
        assert!(prompt_all.contains("data-composition-id"));
        assert!(prompt_all.contains("artifact_list_media"));
        assert!(prompt_all.contains("report-shell"));
    }
}

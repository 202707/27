// src-tauri/src/commands/agents/tools/agents.rs
//
// Agent tools for managing user bots (`is_bot = 1`), custom slash commands,
// and inspecting Agent spend, token usage, and model/bot cost analytics.
// All operations target UserDB strictly scoped by `ctx.profile_id`.

use serde_json::{json, Value};
use std::collections::HashSet;
use uuid::Uuid;

use super::ToolCtx;
use crate::commands::agents::analytics::aggregate_agent_analytics;
use crate::commands::agents::automations::normalize_approval_mode;
use crate::commands::agents::bots::{
    ensure_unique_bot_slug, normalize_bot_slug, validate_bot_memory,
};
use crate::commands::agents::commands::{
    complete_cms_triple, ensure_agent_commands_cms_columns, ensure_builtin_commands,
    load_profile_cms_triples,
};
use crate::commands::agents::tasks::ensure_agents_bot_schema;

fn gen_prefixed_id(prefix: &str) -> String {
    format!(
        "{}_{}",
        prefix,
        &Uuid::new_v4().to_string().replace('-', "")[..12]
    )
}

fn validate_tool_names(raw: &[String]) -> Result<Vec<String>, String> {
    let valid_names: HashSet<&'static str> = super::registry().into_iter().map(|t| t.name).collect();
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    for item in raw {
        let t = item.trim();
        if t.is_empty() {
            continue;
        }
        if !valid_names.contains(t) && t != "bot_send_message" {
            return Err(format!(
                "Unknown tool '{t}'. Call system_get_capabilities to list valid tool names."
            ));
        }
        if seen.insert(t.to_string()) {
            out.push(t.to_string());
        }
    }
    Ok(out)
}

fn parse_string_array_arg(val: Option<&Value>) -> Result<Vec<String>, String> {
    match val {
        None | Some(Value::Null) => Ok(Vec::new()),
        Some(Value::Array(arr)) => Ok(arr
            .iter()
            .filter_map(|v| v.as_str().map(|s| s.trim().to_string()))
            .filter(|s| !s.is_empty())
            .collect()),
        Some(Value::String(s)) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                return Ok(Vec::new());
            }
            if trimmed.starts_with('[') {
                serde_json::from_str::<Vec<String>>(trimmed)
                    .map_err(|e| format!("Invalid JSON array: {e}"))
            } else {
                Ok(trimmed
                    .split(',')
                    .map(|p| p.trim().to_string())
                    .filter(|p| !p.is_empty())
                    .collect())
            }
        }
        Some(_) => Err("Expected an array of strings".into()),
    }
}

fn normalize_slash_input(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("slash cannot be empty".into());
    }
    let with_prefix = if trimmed.starts_with('/') {
        trimmed.to_string()
    } else {
        format!("/{trimmed}")
    };
    if with_prefix.len() < 2 || with_prefix.chars().any(char::is_whitespace) {
        return Err("slash must start with '/' and contain no spaces (e.g. '/weekly-audit')".into());
    }
    Ok(with_prefix.to_lowercase())
}

fn format_bot_json(row: &crate::db::turso::TursoRow) -> Result<Value, String> {
    let tools_raw: String = row.get(9).unwrap_or_else(|_| "[]".into());
    let allowed_tools: Vec<String> = serde_json::from_str(&tools_raw).unwrap_or_default();
    Ok(json!({
        "id": row.get::<String>(0).map_err(|e| e.to_string())?,
        "slug": row.get::<Option<String>>(1).unwrap_or(None),
        "name": row.get::<String>(2).map_err(|e| e.to_string())?,
        "role": row.get::<Option<String>>(3).unwrap_or(None),
        "description": row.get::<Option<String>>(4).unwrap_or(None),
        "domain": row.get::<String>(5).unwrap_or_else(|_| "all".into()),
        "provider": row.get::<String>(6).unwrap_or_else(|_| "openrouter".into()),
        "model": row.get::<String>(7).unwrap_or_else(|_| "gpt-4o".into()),
        "approval_mode": row.get::<String>(8).unwrap_or_else(|_| "ask".into()),
        "allowed_tools": allowed_tools,
        "system_prompt": row.get::<Option<String>>(10).unwrap_or(None),
        "user_prompt": row.get::<Option<String>>(11).unwrap_or(None),
        "trigger_type": row.get::<String>(12).unwrap_or_else(|_| "manual".into()),
        "schedule_cron": row.get::<Option<String>>(13).unwrap_or(None),
        "schedule_tz": row.get::<String>(14).unwrap_or_else(|_| "UTC".into()),
        "is_active": row.get::<i64>(15).unwrap_or(1) == 1,
        "is_published": row.get::<i64>(16).unwrap_or(0) == 1,
        "memory": row.get::<Option<String>>(17).unwrap_or(None),
        "total_runs": row.get::<i64>(18).unwrap_or(0),
        "total_tokens": row.get::<i64>(19).unwrap_or(0),
        "total_cost": row.get::<f64>(20).unwrap_or(0.0),
        "last_run_at": row.get::<Option<i64>>(21).unwrap_or(None),
        "created_at": row.get::<i64>(22).unwrap_or(0),
        "updated_at": row.get::<i64>(23).unwrap_or(0),
    }))
}

const BOT_SELECT_COLS: &str = "id, slug, name, role, description, domain, provider, model, approval_mode, allowed_tools, system_prompt, user_prompt, trigger_type, schedule_cron, schedule_tz, is_active, is_published, memory, total_runs, total_tokens, total_cost, last_run_at, created_at, updated_at";

async fn fetch_bot_by_id_or_slug(
    ctx: &ToolCtx<'_>,
    id_or_slug: &str,
) -> Result<Option<Value>, String> {
    let needle = id_or_slug.trim().trim_start_matches('@');
    if needle.is_empty() {
        return Ok(None);
    }
    let sql = format!(
        "SELECT {BOT_SELECT_COLS} FROM agents \
         WHERE profile_id = ?1 AND COALESCE(is_bot, 0) = 1 AND is_archived = 0 \
           AND (id = ?2 OR LOWER(slug) = LOWER(?2)) \
         LIMIT 1"
    );
    let mut rows = ctx
        .user_db
        .query(&sql, crate::turso_params![ctx.profile_id.clone(), needle.to_string()])
        .await
        .map_err(|e| e.to_string())?;
    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        Ok(Some(format_bot_json(&row)?))
    } else {
        Ok(None)
    }
}

/// List custom bots (`is_bot = 1`) configured for this workspace.
pub async fn agent_bot_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    ensure_agents_bot_schema(ctx.user_db).await;

    let include_paused = args
        .get("include_paused")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let inc_paused_i = if include_paused { 1i64 } else { 0i64 };
    let domain_filter = args
        .get("domain")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|d| !d.is_empty() && !d.eq_ignore_ascii_case("all"))
        .map(|d| d.to_lowercase())
        .unwrap_or_default();
    let limit = args
        .get("limit")
        .and_then(Value::as_i64)
        .unwrap_or(50)
        .clamp(1, 100);

    let sql = format!(
        "SELECT {BOT_SELECT_COLS} FROM agents \
         WHERE profile_id = ?1 AND COALESCE(is_bot, 0) = 1 AND is_archived = 0 \
           AND (?2 = 1 OR is_active = 1) \
           AND (?3 = '' OR LOWER(domain) = ?3) \
         ORDER BY is_active DESC, updated_at DESC, name ASC \
         LIMIT ?4"
    );

    let mut rows = ctx
        .user_db
        .query(
            &sql,
            crate::turso_params![ctx.profile_id.clone(), inc_paused_i, domain_filter, limit],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut bots = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        bots.push(format_bot_json(&row)?);
    }

    Ok(json!({
        "bots": bots,
        "total": bots.len(),
    }))
}

fn approval_strictness_rank(mode: &str) -> u8 {
    match mode.trim().to_ascii_lowercase().as_str() {
        "always_ask" => 2,
        "ask" => 1,
        _ => 0,
    }
}

fn effective_caller_bot_id(ctx: &ToolCtx<'_>, explicit_caller: Option<&str>) -> Option<String> {
    explicit_caller
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .or_else(|| {
            std::env::var("BIZKIT_BOT_ID")
                .ok()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
        })
        .or_else(|| {
            let uid = ctx.agent_user_id.trim();
            if uid.starts_with("bot_") {
                Some(uid.to_string())
            } else {
                None
            }
        })
}

/// Create a custom AI bot (`is_bot = 1`) for the user in UserDB.
pub async fn agent_bot_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    agent_bot_create_with_caller(args, ctx, None).await
}

/// Computes a bot's effective allowed tool names under least-privilege rules:
/// non-empty `allowed_tools` stays explicit (excluding `profile_switch`); empty `[]` scopes strictly
/// to `domain` (non-system) plus read-only `system` tools only.
fn effective_bot_allowed_tool_set(domain: &str, allowed_tools: &[String]) -> HashSet<String> {
    if !allowed_tools.is_empty() {
        return allowed_tools
            .iter()
            .filter(|t| t.as_str() != "profile_switch")
            .cloned()
            .collect();
    }
    super::registry()
        .into_iter()
        .filter(|t| {
            crate::commands::agents::bots::is_tool_allowed_by_bot_empty_list(
                t.name, t.domain, domain,
            )
        })
        .map(|t| t.name.to_string())
        .collect()
}

fn is_forbidden_bot_grant_tool(tool_name: &str) -> bool {
    matches!(
        tool_name.trim(),
        "system_repair_db" | "system_deploy_site" | "profile_switch"
    )
}

pub async fn agent_bot_create_with_caller(
    args: Value,
    ctx: &ToolCtx<'_>,
    caller_bot_id_opt: Option<&str>,
) -> Result<Value, String> {
    ensure_agents_bot_schema(ctx.user_db).await;

    let caller_bot = if let Some(cid) = effective_caller_bot_id(ctx, caller_bot_id_opt) {
        crate::commands::agents::bots::resolve_bot_for_chat(ctx.user_db, &ctx.profile_id, &cid).await?
    } else {
        None
    };

    let name = args
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Bot name is required".to_string())?;

    let memory = args
        .get("memory")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    if let Some(m) = memory {
        validate_bot_memory(m)?;
    }

    let raw_tools = parse_string_array_arg(args.get("allowed_tools"))?;
    let validated_tools = validate_tool_names(&raw_tools)?;
    if let Some(ref cbot) = caller_bot {
        if validated_tools.is_empty() {
            return Err(
                "Privilege restriction: bots calling agent_bot_create must specify an explicit non-empty allowed_tools list (subset of creator bot's allowed_tools)."
                    .into(),
            );
        }
        let caller_tools: Vec<String> = serde_json::from_str(&cbot.allowed_tools).unwrap_or_default();
        let caller_set = effective_bot_allowed_tool_set(&cbot.domain, &caller_tools);
        for t in &validated_tools {
            if is_forbidden_bot_grant_tool(t) {
                return Err(format!(
                    "Privilege restriction: bots cannot grant '{t}' (requires explicit human grant or forbidden for bots)."
                ));
            }
            if !caller_set.contains(t.as_str()) {
                return Err(format!(
                    "Privilege restriction: allowed_tools '{t}' is not in creating bot's allowed_tools"
                ));
            }
        }
    }
    let allowed_tools_json = serde_json::to_string(&validated_tools).map_err(|e| e.to_string())?;

    let base_slug = normalize_bot_slug(args.get("slug").and_then(Value::as_str), name);
    let slug = ensure_unique_bot_slug(ctx.user_db, &ctx.profile_id, &base_slug, None).await;

    let domain = args
        .get("domain")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("all")
        .to_lowercase();
    let role = args
        .get("role")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let description = args
        .get("description")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let provider = args
        .get("provider")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("openrouter");
    let model = args
        .get("model")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("gpt-4o");
    let system_prompt = args
        .get("system_prompt")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let user_prompt = args
        .get("user_prompt")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let approval_mode = normalize_approval_mode(args.get("approval_mode").and_then(Value::as_str));
    if caller_bot.is_some() && approval_mode == "auto" {
        return Err("Privilege restriction: bots cannot create a bot with approval_mode = 'auto'".into());
    }

    let trigger_raw = args
        .get("trigger_type")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_lowercase())
        .unwrap_or_else(|| "manual".to_string());
    let trigger_type = if trigger_raw == "cron" || trigger_raw == "schedule" {
        "cron"
    } else {
        "manual"
    };
    let schedule_cron = args
        .get("schedule_cron")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    if trigger_type == "cron" && schedule_cron.is_none() {
        return Err("schedule_cron is required when trigger_type is 'cron'".into());
    }
    let schedule_tz = args
        .get("schedule_tz")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("UTC");

    let mode = {
        let p = provider.to_ascii_lowercase();
        if p.starts_with("cli:") || p.starts_with("cli_") {
            "cli"
        } else {
            "chat"
        }
    };
    let is_active = if caller_bot.is_some() {
        // Bot-created bots always start inactive until a human activates them in the app.
        false
    } else {
        args.get("is_active")
            .and_then(Value::as_bool)
            .unwrap_or(trigger_type != "cron")
    };

    let id = gen_prefixed_id("bot");
    let now = chrono::Utc::now().timestamp();

    ctx.user_db
        .execute(
            "INSERT INTO agents ( \
                id, profile_id, name, description, role, domain, mode, provider, model, \
                system_prompt, user_prompt, allowed_tools, approval_mode, \
                trigger_type, schedule_cron, schedule_tz, is_active, is_published, is_archived, is_bot, \
                memory, slug, created_at, updated_at \
            ) VALUES ( \
                ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, \
                ?10, ?11, ?12, ?13, \
                ?14, ?15, ?16, ?17, 0, 0, 1, \
                ?18, ?19, ?20, ?20 \
            )",
            crate::turso_params![
                id.clone(),
                ctx.profile_id.clone(),
                name.to_string(),
                description.map(String::from),
                role.map(String::from),
                domain,
                mode.to_string(),
                provider.to_string(),
                model.to_string(),
                system_prompt.map(String::from),
                user_prompt.map(String::from),
                allowed_tools_json,
                approval_mode,
                trigger_type.to_string(),
                schedule_cron.map(String::from),
                schedule_tz.to_string(),
                if is_active { 1i64 } else { 0i64 },
                memory.map(String::from),
                slug,
                now,
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    let bot = fetch_bot_by_id_or_slug(ctx, &id)
        .await?
        .ok_or_else(|| "Bot was created but could not be reloaded".to_string())?;

    Ok(json!({
        "created": true,
        "bot": bot,
    }))
}

/// Update an existing custom AI bot (`is_bot = 1`) by ID or `@slug`.
pub async fn agent_bot_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    agent_bot_update_with_caller(args, ctx, None).await
}

pub async fn agent_bot_update_with_caller(
    args: Value,
    ctx: &ToolCtx<'_>,
    caller_bot_id_opt: Option<&str>,
) -> Result<Value, String> {
    ensure_agents_bot_schema(ctx.user_db).await;

    let caller_bot = if let Some(cid) = effective_caller_bot_id(ctx, caller_bot_id_opt) {
        crate::commands::agents::bots::resolve_bot_for_chat(ctx.user_db, &ctx.profile_id, &cid).await?
    } else {
        None
    };

    let id_or_slug = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Bot id or slug is required".to_string())?;

    let existing = fetch_bot_by_id_or_slug(ctx, id_or_slug)
        .await?
        .ok_or_else(|| format!("Bot '{id_or_slug}' not found"))?;
    let bot_id = existing["id"].as_str().unwrap_or(id_or_slug).to_string();

    let clear_memory = args
        .get("clear_memory")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let next_memory: Option<String> = if clear_memory {
        None
    } else if let Some(m) = args.get("memory").and_then(Value::as_str) {
        let t = m.trim();
        if t.is_empty() {
            None
        } else {
            validate_bot_memory(t)?;
            Some(t.to_string())
        }
    } else {
        existing["memory"].as_str().map(String::from)
    };

    let next_name = args
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or_else(|| existing["name"].as_str().unwrap_or("Bot").to_string());

    let next_slug = if args.get("slug").is_some() || args.get("name").is_some() {
        let base = normalize_bot_slug(
            args.get("slug")
                .and_then(Value::as_str)
                .or_else(|| existing["slug"].as_str()),
            &next_name,
        );
        ensure_unique_bot_slug(ctx.user_db, &ctx.profile_id, &base, Some(&bot_id)).await
    } else {
        existing["slug"]
            .as_str()
            .map(String::from)
            .unwrap_or_else(|| normalize_bot_slug(None, &next_name))
    };

    let next_allowed_tools: String = if args.get("allowed_tools").is_some() {
        let parsed = parse_string_array_arg(args.get("allowed_tools"))?;
        let validated = validate_tool_names(&parsed)?;
        if let Some(ref cbot) = caller_bot {
            if validated.is_empty() {
                return Err("Privilege restriction: bots cannot set empty/unrestricted allowed_tools".into());
            }
            let existing_tools: Vec<String> = existing["allowed_tools"]
                .as_array()
                .map(|a| a.iter().filter_map(|v| v.as_str().map(String::from)).collect())
                .unwrap_or_default();
            let existing_domain = existing["domain"].as_str().unwrap_or("all");
            let ex_set = effective_bot_allowed_tool_set(existing_domain, &existing_tools);
            for t in &validated {
                if is_forbidden_bot_grant_tool(t) {
                    return Err(format!(
                        "Privilege restriction: bots cannot grant '{t}'."
                    ));
                }
                if !ex_set.contains(t.as_str()) {
                    return Err(format!("Privilege restriction: bots cannot widen allowed_tools with '{t}'"));
                }
            }
            let caller_tools: Vec<String> = serde_json::from_str(&cbot.allowed_tools).unwrap_or_default();
            let c_set = effective_bot_allowed_tool_set(&cbot.domain, &caller_tools);
            for t in &validated {
                if !c_set.contains(t.as_str()) {
                    return Err(format!("Privilege restriction: tool '{t}' exceeds caller bot's allowed_tools"));
                }
            }
        }
        serde_json::to_string(&validated).map_err(|e| e.to_string())?
    } else {
        serde_json::to_string(&existing["allowed_tools"]).unwrap_or_else(|_| "[]".into())
    };

    let next_role = args
        .get("role")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .or_else(|| existing["role"].as_str().map(String::from));
    let next_description = args
        .get("description")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .or_else(|| existing["description"].as_str().map(String::from));
    let next_domain = args
        .get("domain")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| existing["domain"].as_str().unwrap_or("all").to_string());
    let next_provider = args
        .get("provider")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or_else(|| {
            existing["provider"]
                .as_str()
                .unwrap_or("openrouter")
                .to_string()
        });
    let next_model = args
        .get("model")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or_else(|| existing["model"].as_str().unwrap_or("gpt-4o").to_string());
    let next_system_prompt = args
        .get("system_prompt")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .or_else(|| existing["system_prompt"].as_str().map(String::from));
    let next_user_prompt = args
        .get("user_prompt")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .or_else(|| existing["user_prompt"].as_str().map(String::from));
    let existing_approval = existing["approval_mode"].as_str().unwrap_or("ask");
    let next_approval = args
        .get("approval_mode")
        .and_then(Value::as_str)
        .map(|s| normalize_approval_mode(Some(s)))
        .unwrap_or_else(|| existing_approval.to_string());
    if caller_bot.is_some() && args.get("approval_mode").is_some() {
        if next_approval == "auto"
            || approval_strictness_rank(&next_approval) < approval_strictness_rank(existing_approval)
        {
            return Err(
                "Privilege restriction: bots cannot loosen approval_mode or set approval_mode = 'auto'".into(),
            );
        }
    }
    let next_trigger = args
        .get("trigger_type")
        .and_then(Value::as_str)
        .map(|s| {
            let t = s.trim().to_lowercase();
            if t == "cron" || t == "schedule" {
                "cron".to_string()
            } else {
                "manual".to_string()
            }
        })
        .unwrap_or_else(|| {
            existing["trigger_type"]
                .as_str()
                .unwrap_or("manual")
                .to_string()
        });
    let next_cron = args
        .get("schedule_cron")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .or_else(|| existing["schedule_cron"].as_str().map(String::from));
    if next_trigger == "cron" && next_cron.as_deref().unwrap_or("").is_empty() {
        return Err("schedule_cron is required when trigger_type is 'cron'".into());
    }
    let next_tz = args
        .get("schedule_tz")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .or_else(|| existing["schedule_tz"].as_str().map(String::from))
        .unwrap_or_else(|| "UTC".to_string());
    let existing_active = existing["is_active"].as_bool().unwrap_or(true);
    let next_active = args
        .get("is_active")
        .and_then(Value::as_bool)
        .unwrap_or(existing_active);
    if caller_bot.is_some() && !existing_active && next_active {
        return Err("Privilege restriction: bots cannot activate inactive bots; human activation is required".into());
    }
    let next_mode = {
        let p = next_provider.to_ascii_lowercase();
        if p.starts_with("cli:") || p.starts_with("cli_") {
            "cli".to_string()
        } else {
            "chat".to_string()
        }
    };
    let now = chrono::Utc::now().timestamp();

    ctx.user_db
        .execute(
            "UPDATE agents SET \
                name = ?1, slug = ?2, description = ?3, role = ?4, domain = ?5, mode = ?6, \
                provider = ?7, model = ?8, system_prompt = ?9, user_prompt = ?10, \
                allowed_tools = ?11, approval_mode = ?12, memory = ?13, \
                trigger_type = ?14, schedule_cron = ?15, schedule_tz = ?16, is_active = ?17, \
                updated_at = ?18 \
             WHERE id = ?19 AND profile_id = ?20 AND COALESCE(is_bot, 0) = 1",
            crate::turso_params![
                next_name,
                next_slug,
                next_description,
                next_role,
                next_domain,
                next_mode,
                next_provider,
                next_model,
                next_system_prompt,
                next_user_prompt,
                next_allowed_tools,
                next_approval,
                next_memory,
                next_trigger,
                next_cron,
                next_tz,
                if next_active { 1i64 } else { 0i64 },
                now,
                bot_id.clone(),
                ctx.profile_id.clone(),
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    let bot = fetch_bot_by_id_or_slug(ctx, &bot_id)
        .await?
        .ok_or_else(|| "Updated bot could not be reloaded".to_string())?;

    Ok(json!({
        "updated": true,
        "bot": bot,
    }))
}

/// List built-in and custom slash commands for the active workspace.
pub async fn agent_command_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    ensure_builtin_commands(ctx.user_db, &ctx.profile_id).await?;

    let domain_filter = args
        .get("domain")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_lowercase())
        .unwrap_or_else(|| "all".into());
    let custom_only = args
        .get("custom_only")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let mut rows = ctx
        .user_db
        .query(
            "SELECT id, profile_id, name, slash, description, prompt_template, domain_tags, cms_id, cms_slug, required_tools, is_builtin, created_at, updated_at \
             FROM agent_commands \
             WHERE (profile_id = ?1 OR is_builtin = 1) \
             ORDER BY is_builtin ASC, name ASC",
            crate::turso_params![ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut commands = Vec::new();
    let mut custom_count = 0usize;
    let mut builtin_count = 0usize;

    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let is_builtin = row.get::<i64>(10).unwrap_or(0) == 1;
        if custom_only && is_builtin {
            continue;
        }
        let tags_raw: String = row.get(6).unwrap_or_else(|_| "[]".into());
        let domain_tags: Vec<String> = serde_json::from_str(&tags_raw).unwrap_or_default();
        if !domain_filter.is_empty()
            && domain_filter != "all"
            && !domain_tags
                .iter()
                .any(|t| t.eq_ignore_ascii_case(&domain_filter) || t.eq_ignore_ascii_case("all"))
        {
            continue;
        }
        let tools_raw: String = row.get(9).unwrap_or_else(|_| "[]".into());
        let required_tools: Vec<String> = serde_json::from_str(&tools_raw).unwrap_or_default();

        if is_builtin {
            builtin_count += 1;
        } else {
            custom_count += 1;
        }

        commands.push(json!({
            "id": row.get::<String>(0).map_err(|e| e.to_string())?,
            "name": row.get::<String>(2).map_err(|e| e.to_string())?,
            "slash": row.get::<String>(3).map_err(|e| e.to_string())?,
            "description": row.get::<Option<String>>(4).unwrap_or(None),
            "prompt_template": row.get::<Option<String>>(5).unwrap_or(None),
            "domain_tags": domain_tags,
            "cms_id": row.get::<Option<String>>(7).unwrap_or(None),
            "cms_slug": row.get::<Option<String>>(8).unwrap_or(None),
            "required_tools": required_tools,
            "is_builtin": is_builtin,
            "created_at": row.get::<i64>(11).unwrap_or(0),
            "updated_at": row.get::<i64>(12).unwrap_or(0),
        }));
    }

    Ok(json!({
        "commands": commands,
        "total": commands.len(),
        "custom_count": custom_count,
        "builtin_count": builtin_count,
    }))
}

fn resolve_default_tools_for_tags(domain_tags: &[String]) -> Vec<String> {
    let mut resolved = Vec::new();
    for tag in domain_tags {
        for tool in super::registry_for_domain(Some(tag.as_str())) {
            let name = tool.name.to_string();
            if !resolved.contains(&name) {
                resolved.push(name);
            }
        }
    }
    if resolved.is_empty() {
        resolved.push("system_get_capabilities".to_string());
    }
    resolved
}

/// Create a custom `/slash` command for the user.
pub async fn agent_command_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    ensure_agent_commands_cms_columns(ctx.user_db).await;

    let name = args
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Command name is required".to_string())?;
    let slash_raw = args
        .get("slash")
        .and_then(Value::as_str)
        .ok_or_else(|| "slash is required".to_string())?;
    let slash = normalize_slash_input(slash_raw)?;

    // Ensure slash does not collide with an existing command
    let mut dup_rows = ctx
        .user_db
        .query(
            "SELECT id, is_builtin FROM agent_commands WHERE (profile_id = ?1 OR is_builtin = 1) AND LOWER(slash) = LOWER(?2) LIMIT 1",
            crate::turso_params![ctx.profile_id.clone(), slash.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Some(row) = dup_rows.next().await.map_err(|e| e.to_string())? {
        let ex_id: String = row.get(0).unwrap_or_default();
        return Err(format!(
            "Slash command '{slash}' already exists (id: {ex_id}). Choose a different slash trigger or update the existing custom command."
        ));
    }

    let mut domain_tags = parse_string_array_arg(args.get("domain_tags"))?;
    if domain_tags.is_empty() {
        domain_tags.push("all".to_string());
    } else {
        domain_tags = domain_tags.into_iter().map(|t| t.to_lowercase()).collect();
    }

    let raw_tools = parse_string_array_arg(args.get("required_tools"))?;
    let required_tools = if raw_tools.is_empty() {
        resolve_default_tools_for_tags(&domain_tags)
    } else {
        validate_tool_names(&raw_tools)?
    };

    let cms_id_arg = args.get("cms_id").and_then(Value::as_str);
    let cms_slug_arg = args.get("cms_slug").and_then(Value::as_str);
    let is_content_cmd = domain_tags
        .iter()
        .any(|t| t.eq_ignore_ascii_case("content") || t.eq_ignore_ascii_case("all"));
    let (resolved_cms_id, resolved_cms_slug) =
        if is_content_cmd && (cms_id_arg.is_some() || cms_slug_arg.is_some()) {
            let live_cms = load_profile_cms_triples(ctx.user_db, &ctx.profile_id).await;
            let (cid, cslug, _) = complete_cms_triple(&live_cms, cms_id_arg, cms_slug_arg);
            (cid, cslug)
        } else {
            (None, None)
        };

    let description = args
        .get("description")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);
    let prompt_template = args
        .get("prompt_template")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);

    let id = gen_prefixed_id("cmd");
    let tags_json = serde_json::to_string(&domain_tags).map_err(|e| e.to_string())?;
    let tools_json = serde_json::to_string(&required_tools).map_err(|e| e.to_string())?;
    let now = chrono::Utc::now().timestamp();

    ctx.user_db
        .execute(
            "INSERT INTO agent_commands \
             (id, profile_id, name, slash, description, prompt_template, domain_tags, cms_id, cms_slug, required_tools, is_builtin, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 0, ?11, ?11)",
            crate::turso_params![
                id.clone(),
                ctx.profile_id.clone(),
                name.to_string(),
                slash.clone(),
                description.clone(),
                prompt_template.clone(),
                tags_json,
                resolved_cms_id.clone(),
                resolved_cms_slug.clone(),
                tools_json,
                now,
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "created": true,
        "command": {
            "id": id,
            "name": name,
            "slash": slash,
            "description": description,
            "prompt_template": prompt_template,
            "domain_tags": domain_tags,
            "cms_id": resolved_cms_id,
            "cms_slug": resolved_cms_slug,
            "required_tools": required_tools,
            "is_builtin": false,
            "created_at": now,
            "updated_at": now,
        }
    }))
}

/// Update a user-created custom slash command (built-in commands are protected).
pub async fn agent_command_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    ensure_agent_commands_cms_columns(ctx.user_db).await;

    let needle = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Command id or slash is required".to_string())?;
    let slash_needle = if needle.starts_with('/') {
        needle.to_string()
    } else {
        format!("/{needle}")
    };

    let mut rows = ctx
        .user_db
        .query(
            "SELECT id, name, slash, description, prompt_template, domain_tags, cms_id, cms_slug, required_tools, is_builtin, created_at \
             FROM agent_commands \
             WHERE (profile_id = ?1 OR is_builtin = 1) AND (id = ?2 OR LOWER(slash) = LOWER(?3)) \
             LIMIT 1",
            crate::turso_params![ctx.profile_id.clone(), needle.to_string(), slash_needle],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Command '{needle}' not found"))?;

    let is_builtin = row.get::<i64>(9).unwrap_or(0) == 1;
    if is_builtin {
        return Err(
            "Built-in commands cannot be modified; use agent_command_create to create a custom command."
                .into(),
        );
    }

    let cmd_id: String = row.get(0).map_err(|e| e.to_string())?;
    let cur_name: String = row.get(1).unwrap_or_default();
    let cur_slash: String = row.get(2).unwrap_or_default();
    let cur_desc: Option<String> = row.get(3).unwrap_or(None);
    let cur_prompt: Option<String> = row.get(4).unwrap_or(None);
    let cur_tags: Vec<String> =
        serde_json::from_str(&row.get::<String>(5).unwrap_or_else(|_| "[]".into()))
            .unwrap_or_default();
    let cur_cms_id: Option<String> = row.get(6).unwrap_or(None);
    let cur_cms_slug: Option<String> = row.get(7).unwrap_or(None);
    let cur_tools: Vec<String> =
        serde_json::from_str(&row.get::<String>(8).unwrap_or_else(|_| "[]".into()))
            .unwrap_or_default();
    let created_at: i64 = row.get(10).unwrap_or(0);

    let next_name = args
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or(cur_name);

    let next_slash = if let Some(s) = args.get("slash").and_then(Value::as_str) {
        let norm = normalize_slash_input(s)?;
        if !norm.eq_ignore_ascii_case(&cur_slash) {
            let mut dup = ctx
                .user_db
                .query(
                    "SELECT id FROM agent_commands WHERE (profile_id = ?1 OR is_builtin = 1) AND LOWER(slash) = LOWER(?2) AND id != ?3 LIMIT 1",
                    crate::turso_params![ctx.profile_id.clone(), norm.clone(), cmd_id.clone()],
                )
                .await
                .map_err(|e| e.to_string())?;
            if dup.next().await.map_err(|e| e.to_string())?.is_some() {
                return Err(format!("Slash command '{norm}' is already in use."));
            }
        }
        norm
    } else {
        cur_slash
    };

    let next_desc = args
        .get("description")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .or(cur_desc);
    let next_prompt = args
        .get("prompt_template")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .or(cur_prompt);

    let tags_changed = args.get("domain_tags").is_some();
    let next_tags = if tags_changed {
        let mut t = parse_string_array_arg(args.get("domain_tags"))?;
        if t.is_empty() {
            t.push("all".to_string());
        } else {
            t = t.into_iter().map(|v| v.to_lowercase()).collect();
        }
        t
    } else {
        cur_tags
    };

    let next_tools = if args.get("required_tools").is_some() {
        let parsed = parse_string_array_arg(args.get("required_tools"))?;
        if parsed.is_empty() {
            resolve_default_tools_for_tags(&next_tags)
        } else {
            validate_tool_names(&parsed)?
        }
    } else if tags_changed {
        resolve_default_tools_for_tags(&next_tags)
    } else {
        cur_tools
    };

    let is_content_cmd = next_tags
        .iter()
        .any(|t| t.eq_ignore_ascii_case("content") || t.eq_ignore_ascii_case("all"));
    let (next_cms_id, next_cms_slug) = if !is_content_cmd {
        (None, None)
    } else if args.get("cms_id").is_some() || args.get("cms_slug").is_some() {
        let live_cms = load_profile_cms_triples(ctx.user_db, &ctx.profile_id).await;
        let (cid, cslug, _) = complete_cms_triple(
            &live_cms,
            args.get("cms_id").and_then(Value::as_str),
            args.get("cms_slug").and_then(Value::as_str),
        );
        (cid, cslug)
    } else {
        (cur_cms_id, cur_cms_slug)
    };

    let tags_json = serde_json::to_string(&next_tags).map_err(|e| e.to_string())?;
    let tools_json = serde_json::to_string(&next_tools).map_err(|e| e.to_string())?;
    let now = chrono::Utc::now().timestamp();

    ctx.user_db
        .execute(
            "UPDATE agent_commands SET \
                name = ?1, slash = ?2, description = ?3, prompt_template = ?4, \
                domain_tags = ?5, cms_id = ?6, cms_slug = ?7, required_tools = ?8, updated_at = ?9 \
             WHERE id = ?10 AND profile_id = ?11 AND is_builtin = 0",
            crate::turso_params![
                next_name.clone(),
                next_slash.clone(),
                next_desc.clone(),
                next_prompt.clone(),
                tags_json,
                next_cms_id.clone(),
                next_cms_slug.clone(),
                tools_json,
                now,
                cmd_id.clone(),
                ctx.profile_id.clone(),
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "updated": true,
        "command": {
            "id": cmd_id,
            "name": next_name,
            "slash": next_slash,
            "description": next_desc,
            "prompt_template": next_prompt,
            "domain_tags": next_tags,
            "cms_id": next_cms_id,
            "cms_slug": next_cms_slug,
            "required_tools": next_tools,
            "is_builtin": false,
            "created_at": created_at,
            "updated_at": now,
        }
    }))
}

/// Read AI Agent spend, token usage, period series, model/provider/tool breakdowns, and per-bot costs.
pub async fn agent_analytics_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let period = args
        .get("period")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_lowercase())
        .unwrap_or_else(|| "30d".to_string());
    let include_breakdowns = args
        .get("include_breakdowns")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let force_refresh = args
        .get("refresh")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    // Fetch existing pre-aggregated analytics or compute fresh snapshot if empty/requested
    let mut row_opt = if !force_refresh {
        if let Ok(mut rows) = ctx
            .user_db
            .query(
                "SELECT total_sessions, total_messages, total_user_messages, total_assistant_messages, \
                        total_tool_calls, total_prompt_tokens, total_completion_tokens, \
                        COALESCE(total_reasoning_tokens, 0), total_tokens, total_cost, \
                        sessions_7d, sessions_30d, sessions_12m, sessions_lifetime, \
                        cost_7d, cost_30d, cost_12m, cost_lifetime, \
                        tokens_7d, tokens_30d, tokens_12m, tokens_lifetime, \
                        COALESCE(tool_calls_7d, '[]'), COALESCE(tool_calls_30d, '[]'), \
                        COALESCE(tool_calls_12m, '[]'), COALESCE(tool_calls_lifetime, '{}'), \
                        model_breakdown, provider_breakdown, tool_breakdown, staff_breakdown, \
                        last_aggregated_at \
                 FROM agent_analytics WHERE profile_id = ?1 LIMIT 1",
                crate::turso_params![ctx.profile_id.clone()],
            )
            .await
        {
            if let Ok(Some(r)) = rows.next().await {
                let parse_v = |idx: i32, fallback: Value| -> Value {
                    r.get::<String>(idx)
                        .ok()
                        .and_then(|s| serde_json::from_str(&s).ok())
                        .unwrap_or(fallback)
                };
                Some(json!({
                    "total_sessions": r.get::<i64>(0).unwrap_or(0),
                    "total_messages": r.get::<i64>(1).unwrap_or(0),
                    "total_user_messages": r.get::<i64>(2).unwrap_or(0),
                    "total_assistant_messages": r.get::<i64>(3).unwrap_or(0),
                    "total_tool_calls": r.get::<i64>(4).unwrap_or(0),
                    "total_prompt_tokens": r.get::<i64>(5).unwrap_or(0),
                    "total_completion_tokens": r.get::<i64>(6).unwrap_or(0),
                    "total_reasoning_tokens": r.get::<i64>(7).unwrap_or(0),
                    "total_tokens": r.get::<i64>(8).unwrap_or(0),
                    "total_cost": r.get::<f64>(9).unwrap_or(0.0),
                    "sessions_7d": parse_v(10, json!([])),
                    "sessions_30d": parse_v(11, json!([])),
                    "sessions_12m": parse_v(12, json!([])),
                    "sessions_lifetime": parse_v(13, json!({})),
                    "cost_7d": parse_v(14, json!([])),
                    "cost_30d": parse_v(15, json!([])),
                    "cost_12m": parse_v(16, json!([])),
                    "cost_lifetime": parse_v(17, json!({})),
                    "tokens_7d": parse_v(18, json!([])),
                    "tokens_30d": parse_v(19, json!([])),
                    "tokens_12m": parse_v(20, json!([])),
                    "tokens_lifetime": parse_v(21, json!({})),
                    "tool_calls_7d": parse_v(22, json!([])),
                    "tool_calls_30d": parse_v(23, json!([])),
                    "tool_calls_12m": parse_v(24, json!([])),
                    "tool_calls_lifetime": parse_v(25, json!({})),
                    "model_breakdown": parse_v(26, json!({})),
                    "provider_breakdown": parse_v(27, json!({})),
                    "tool_breakdown": parse_v(28, json!({})),
                    "staff_breakdown": parse_v(29, json!({})),
                    "last_aggregated_at": r.get::<i64>(30).unwrap_or(0),
                }))
            } else {
                None
            }
        } else {
            None
        }
    } else {
        None
    };

    if row_opt.is_none() {
        if let Ok(agg) = aggregate_agent_analytics(ctx.user_db, &ctx.profile_id).await {
            row_opt = Some(serde_json::to_value(agg).unwrap_or_else(|_| json!({})));
        }
    }

    let analytics = row_opt.unwrap_or_else(|| json!({
        "total_sessions": 0,
        "total_messages": 0,
        "total_user_messages": 0,
        "total_assistant_messages": 0,
        "total_tool_calls": 0,
        "total_prompt_tokens": 0,
        "total_completion_tokens": 0,
        "total_reasoning_tokens": 0,
        "total_tokens": 0,
        "total_cost": 0.0,
        "last_aggregated_at": 0,
    }));

    // Per-bot cost & run stats
    ensure_agents_bot_schema(ctx.user_db).await;
    let mut bots_breakdown = Vec::new();
    if let Ok(mut bot_rows) = ctx
        .user_db
        .query(
            "SELECT id, slug, name, domain, provider, model, is_active, \
                    COALESCE(total_runs, 0), COALESCE(total_tokens, 0), COALESCE(total_cost, 0.0), last_run_at \
             FROM agents \
             WHERE profile_id = ?1 AND COALESCE(is_bot, 0) = 1 AND is_archived = 0 \
             ORDER BY COALESCE(total_cost, 0.0) DESC, COALESCE(total_tokens, 0) DESC, name ASC",
            crate::turso_params![ctx.profile_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = bot_rows.next().await {
            bots_breakdown.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "slug": r.get::<Option<String>>(1).unwrap_or(None),
                "name": r.get::<String>(2).unwrap_or_default(),
                "domain": r.get::<String>(3).unwrap_or_else(|_| "all".into()),
                "provider": r.get::<String>(4).unwrap_or_else(|_| "openrouter".into()),
                "model": r.get::<String>(5).unwrap_or_else(|_| "gpt-4o".into()),
                "is_active": r.get::<i64>(6).unwrap_or(1) == 1,
                "total_runs": r.get::<i64>(7).unwrap_or(0),
                "total_tokens": r.get::<i64>(8).unwrap_or(0),
                "total_cost": r.get::<f64>(9).unwrap_or(0.0),
                "last_run_at": r.get::<Option<i64>>(10).unwrap_or(None),
            }));
        }
    }

    // Recent sessions sorted by recent activity so agents can pinpoint cost drivers
    let mut recent_sessions = Vec::new();
    if let Ok(mut s_rows) = ctx
        .user_db
        .query(
            "SELECT id, title, model, provider, agent_id, total_tokens, total_cost, message_count, tool_call_count, updated_at \
             FROM agent_chat_sessions WHERE profile_id = ?1 \
             ORDER BY updated_at DESC LIMIT 10",
            crate::turso_params![ctx.profile_id.clone()],
        )
        .await
    {
        while let Ok(Some(r)) = s_rows.next().await {
            recent_sessions.push(json!({
                "id": r.get::<String>(0).unwrap_or_default(),
                "title": r.get::<Option<String>>(1).unwrap_or(None),
                "model": r.get::<Option<String>>(2).unwrap_or(None),
                "provider": r.get::<Option<String>>(3).unwrap_or(None),
                "agent_id": r.get::<Option<String>>(4).unwrap_or(None),
                "total_tokens": r.get::<i64>(5).unwrap_or(0),
                "total_cost": r.get::<f64>(6).unwrap_or(0.0),
                "message_count": r.get::<i64>(7).unwrap_or(0),
                "tool_call_count": r.get::<i64>(8).unwrap_or(0),
                "updated_at": r.get::<i64>(9).unwrap_or(0),
            }));
        }
    }

    let summary = json!({
        "total_cost": analytics["total_cost"],
        "total_tokens": analytics["total_tokens"],
        "total_prompt_tokens": analytics["total_prompt_tokens"],
        "total_completion_tokens": analytics["total_completion_tokens"],
        "total_reasoning_tokens": analytics["total_reasoning_tokens"],
        "total_sessions": analytics["total_sessions"],
        "total_messages": analytics["total_messages"],
        "total_user_messages": analytics["total_user_messages"],
        "total_assistant_messages": analytics["total_assistant_messages"],
        "total_tool_calls": analytics["total_tool_calls"],
        "last_aggregated_at": analytics["last_aggregated_at"],
    });

    let period_data = match period.as_str() {
        "7d" => json!({
            "cost": analytics.get("cost_7d").cloned().unwrap_or(json!([])),
            "tokens": analytics.get("tokens_7d").cloned().unwrap_or(json!([])),
            "sessions": analytics.get("sessions_7d").cloned().unwrap_or(json!([])),
            "tool_calls": analytics.get("tool_calls_7d").cloned().unwrap_or(json!([])),
        }),
        "12m" => json!({
            "cost": analytics.get("cost_12m").cloned().unwrap_or(json!([])),
            "tokens": analytics.get("tokens_12m").cloned().unwrap_or(json!([])),
            "sessions": analytics.get("sessions_12m").cloned().unwrap_or(json!([])),
            "tool_calls": analytics.get("tool_calls_12m").cloned().unwrap_or(json!([])),
        }),
        "lifetime" => json!({
            "cost": analytics.get("cost_lifetime").cloned().unwrap_or(json!({})),
            "tokens": analytics.get("tokens_lifetime").cloned().unwrap_or(json!({})),
            "sessions": analytics.get("sessions_lifetime").cloned().unwrap_or(json!({})),
            "tool_calls": analytics.get("tool_calls_lifetime").cloned().unwrap_or(json!({})),
        }),
        "all" => json!({
            "7d": {
                "cost": analytics.get("cost_7d").cloned().unwrap_or(json!([])),
                "tokens": analytics.get("tokens_7d").cloned().unwrap_or(json!([])),
                "sessions": analytics.get("sessions_7d").cloned().unwrap_or(json!([])),
                "tool_calls": analytics.get("tool_calls_7d").cloned().unwrap_or(json!([])),
            },
            "30d": {
                "cost": analytics.get("cost_30d").cloned().unwrap_or(json!([])),
                "tokens": analytics.get("tokens_30d").cloned().unwrap_or(json!([])),
                "sessions": analytics.get("sessions_30d").cloned().unwrap_or(json!([])),
                "tool_calls": analytics.get("tool_calls_30d").cloned().unwrap_or(json!([])),
            },
            "12m": {
                "cost": analytics.get("cost_12m").cloned().unwrap_or(json!([])),
                "tokens": analytics.get("tokens_12m").cloned().unwrap_or(json!([])),
                "sessions": analytics.get("sessions_12m").cloned().unwrap_or(json!([])),
                "tool_calls": analytics.get("tool_calls_12m").cloned().unwrap_or(json!([])),
            },
            "lifetime": {
                "cost": analytics.get("cost_lifetime").cloned().unwrap_or(json!({})),
                "tokens": analytics.get("tokens_lifetime").cloned().unwrap_or(json!({})),
                "sessions": analytics.get("sessions_lifetime").cloned().unwrap_or(json!({})),
                "tool_calls": analytics.get("tool_calls_lifetime").cloned().unwrap_or(json!({})),
            },
        }),
        _ => json!({
            "cost": analytics.get("cost_30d").cloned().unwrap_or(json!([])),
            "tokens": analytics.get("tokens_30d").cloned().unwrap_or(json!([])),
            "sessions": analytics.get("sessions_30d").cloned().unwrap_or(json!([])),
            "tool_calls": analytics.get("tool_calls_30d").cloned().unwrap_or(json!([])),
        }),
    };

    let mut resp = json!({
        "period": period,
        "summary": summary,
        "period_series": period_data,
        "bots": bots_breakdown,
        "recent_sessions": recent_sessions,
    });

    if include_breakdowns {
        resp["breakdowns"] = json!({
            "by_model": analytics.get("model_breakdown").cloned().unwrap_or(json!({})),
            "by_provider": analytics.get("provider_breakdown").cloned().unwrap_or(json!({})),
            "by_tool": analytics.get("tool_breakdown").cloned().unwrap_or(json!({})),
            "by_staff": analytics.get("staff_breakdown").cloned().unwrap_or(json!({})),
        });
    }

    Ok(resp)
}

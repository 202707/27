// src-tauri/src/commands/agents/tools/automations.rs
//
// MCP tools for Cloud Automations (§7b: "Build in your agent, run in BusinessKit").
// Parity with businesskit-agent/src/tools/automations.ts.
// HARD RULES:
// - Agents can draft & update ONLY inactive (`is_active = 0`) automations.
// - Agents can NEVER activate (`is_active = 1`) an automation or mint/read/rotate webhook tokens.
// - UserDB only (`&ToolCtx.user_db`); zero Central DB access inside tool handlers.

use super::ToolCtx;
use crate::commands::agents::automations::{
    normalize_approval_mode, normalize_trigger_type, resolve_profile_timezone,
    validate_flow_steps_json,
};
use serde_json::{json, Value};
use uuid::Uuid;

fn redact_trigger_config(raw: Option<String>) -> Value {
    let raw_str = raw.unwrap_or_default();
    let mut obj = serde_json::from_str::<Value>(&raw_str)
        .ok()
        .and_then(|v| v.as_object().cloned())
        .unwrap_or_default();
    if obj.remove("webhook_token_hash").is_some() {
        obj.insert("webhook_token_configured".into(), json!(true));
    }
    Value::Object(obj)
}

fn sanitize_trigger_config_input(val: Option<&Value>) -> String {
    let mut obj = match val {
        Some(Value::Object(m)) => m.clone(),
        Some(Value::String(s)) => serde_json::from_str::<Value>(s)
            .ok()
            .and_then(|v| v.as_object().cloned())
            .unwrap_or_default(),
        _ => serde_json::Map::new(),
    };
    obj.remove("webhook_token_hash");
    obj.remove("activated_at");
    Value::Object(obj).to_string()
}

pub async fn automation_list(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let active_only = args
        .get("active_only")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let sql = if active_only {
        "SELECT id, name, description, domain, mode, approval_mode, trigger_type, schedule_cron, schedule_tz, \
                trigger_config, is_active, COALESCE(is_published, 0), total_runs, total_tokens, total_cost, last_run_at, next_run_at, updated_at \
         FROM agents \
         WHERE profile_id = ?1 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 AND is_active = 1 \
           AND (flow_steps IS NOT NULL OR role = 'Automation' OR trigger_type IN ('cron','event','webhook','inbound_mail','handoff')) \
         ORDER BY updated_at DESC"
    } else {
        "SELECT id, name, description, domain, mode, approval_mode, trigger_type, schedule_cron, schedule_tz, \
                trigger_config, is_active, COALESCE(is_published, 0), total_runs, total_tokens, total_cost, last_run_at, next_run_at, updated_at \
         FROM agents \
         WHERE profile_id = ?1 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 \
           AND (flow_steps IS NOT NULL OR role = 'Automation' OR trigger_type IN ('cron','event','webhook','inbound_mail','handoff')) \
         ORDER BY updated_at DESC"
    };

    let mut rows = ctx
        .user_db
        .query(sql, crate::turso_params![ctx.profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let is_active = row.get::<i64>(10).unwrap_or(0) == 1;
        let is_published = row.get::<i64>(11).unwrap_or(0) == 1;
        list.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "name": row.get::<String>(1).unwrap_or_default(),
            "description": row.get::<Option<String>>(2).unwrap_or(None),
            "domain": row.get::<Option<String>>(3).unwrap_or(None),
            "mode": row.get::<Option<String>>(4).unwrap_or(None),
            "approval_mode": row.get::<Option<String>>(5).unwrap_or(None),
            "trigger_type": row.get::<Option<String>>(6).unwrap_or(None),
            "schedule_cron": row.get::<Option<String>>(7).unwrap_or(None),
            "schedule_tz": row.get::<Option<String>>(8).unwrap_or(None),
            "trigger_config": redact_trigger_config(row.get::<Option<String>>(9).unwrap_or(None)),
            "is_active": is_active,
            "is_published": is_published,
            "total_runs": row.get::<i64>(12).unwrap_or(0),
            "total_tokens": row.get::<i64>(13).unwrap_or(0),
            "total_cost": row.get::<f64>(14).unwrap_or(0.0),
            "last_run_at": row.get::<Option<i64>>(15).unwrap_or(None),
            "next_run_at": row.get::<Option<i64>>(16).unwrap_or(None),
            "updated_at": row.get::<i64>(17).unwrap_or(0),
        }));
    }

    Ok(json!({ "total": list.len(), "automations": list }))
}

pub async fn automation_get(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "id is required".to_string())?;

    let mut rows = ctx
        .user_db
        .query(
            "SELECT id, profile_id, name, description, role, domain, mode, approval_mode, flow_steps, \
                    trigger_type, schedule_cron, schedule_tz, trigger_config, is_active, total_runs, \
                    total_tokens, total_cost, last_run_at, next_run_at, created_at, updated_at \
             FROM agents WHERE id = ?1 AND profile_id = ?2 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 LIMIT 1",
            crate::turso_params![id.to_string(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Automation '{id}' not found"))?;

    let flow_steps_val = row
        .get::<Option<String>>(8)
        .unwrap_or(None)
        .and_then(|s| serde_json::from_str::<Value>(&s).ok());

    Ok(json!({
        "id": row.get::<String>(0).unwrap_or_default(),
        "profile_id": row.get::<String>(1).unwrap_or_default(),
        "name": row.get::<String>(2).unwrap_or_default(),
        "description": row.get::<Option<String>>(3).unwrap_or(None),
        "role": row.get::<Option<String>>(4).unwrap_or(None),
        "domain": row.get::<Option<String>>(5).unwrap_or(None),
        "mode": row.get::<Option<String>>(6).unwrap_or(None),
        "approval_mode": row.get::<Option<String>>(7).unwrap_or(None),
        "flow_steps": flow_steps_val,
        "trigger_type": row.get::<Option<String>>(9).unwrap_or(None),
        "schedule_cron": row.get::<Option<String>>(10).unwrap_or(None),
        "schedule_tz": row.get::<Option<String>>(11).unwrap_or(None),
        "trigger_config": redact_trigger_config(row.get::<Option<String>>(12).unwrap_or(None)),
        "is_active": row.get::<i64>(13).unwrap_or(0) == 1,
        "total_runs": row.get::<i64>(14).unwrap_or(0),
        "total_tokens": row.get::<i64>(15).unwrap_or(0),
        "total_cost": row.get::<f64>(16).unwrap_or(0.0),
        "last_run_at": row.get::<Option<i64>>(17).unwrap_or(None),
        "next_run_at": row.get::<Option<i64>>(18).unwrap_or(None),
        "created_at": row.get::<i64>(19).unwrap_or(0),
        "updated_at": row.get::<i64>(20).unwrap_or(0),
    }))
}

pub async fn automation_runs(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let agent_id = args
        .get("agent_id")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let limit = args
        .get("limit")
        .and_then(Value::as_i64)
        .unwrap_or(20)
        .clamp(1, 100);

    let mut rows = ctx
        .user_db
        .query(
            "SELECT id, agent_id, workflow_instance_id, title, status, task_type, output, error, \
                    tokens_in, tokens_out, cost, started_at, completed_at, created_at \
             FROM agent_tasks \
             WHERE profile_id = ?1 AND task_type IN ('automation', 'automation_approval') \
               AND (?2 IS NULL OR agent_id = ?2) \
             ORDER BY created_at DESC LIMIT ?3",
            crate::turso_params![ctx.profile_id.clone(), agent_id, limit],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut runs = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        runs.push(json!({
            "id": row.get::<String>(0).unwrap_or_default(),
            "agent_id": row.get::<String>(1).unwrap_or_default(),
            "workflow_instance_id": row.get::<Option<String>>(2).unwrap_or(None),
            "title": row.get::<String>(3).unwrap_or_default(),
            "status": row.get::<String>(4).unwrap_or_default(),
            "task_type": row.get::<Option<String>>(5).unwrap_or(None),
            "output": row.get::<Option<String>>(6).unwrap_or(None),
            "error": row.get::<Option<String>>(7).unwrap_or(None),
            "tokens_in": row.get::<Option<i64>>(8).unwrap_or(None),
            "tokens_out": row.get::<Option<i64>>(9).unwrap_or(None),
            "cost": row.get::<Option<f64>>(10).unwrap_or(None),
            "started_at": row.get::<Option<i64>>(11).unwrap_or(None),
            "completed_at": row.get::<Option<i64>>(12).unwrap_or(None),
            "created_at": row.get::<i64>(13).unwrap_or(0),
        }));
    }

    Ok(json!({ "total": runs.len(), "runs": runs }))
}

pub async fn automation_create(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let name = args
        .get("name")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "name is required".to_string())?
        .to_string();

    let flow_steps_val = args
        .get("flow_steps")
        .ok_or_else(|| "flow_steps array is required".to_string())?;
    let flow_steps_str = flow_steps_val.to_string();
    let parsed_steps = validate_flow_steps_json(&flow_steps_str)?;
    if parsed_steps.is_empty() {
        return Err("flow_steps must not be empty".into());
    }

    let trigger_type = normalize_trigger_type(args.get("trigger_type").and_then(Value::as_str));
    let approval_mode = normalize_approval_mode(args.get("approval_mode").and_then(Value::as_str));
    let tz = match args.get("schedule_tz").and_then(Value::as_str) {
        Some(s) if !s.trim().is_empty() => s.trim().to_string(),
        _ => resolve_profile_timezone(ctx.user_db, &ctx.profile_id).await,
    };
    let trigger_cfg = sanitize_trigger_config_input(args.get("trigger_config"));
    let schedule_cron = args
        .get("schedule_cron")
        .and_then(Value::as_str)
        .map(|s| s.trim().to_string());
    let description = args
        .get("description")
        .and_then(Value::as_str)
        .map(|s| s.to_string());
    let domain = args
        .get("domain")
        .and_then(Value::as_str)
        .unwrap_or("general")
        .to_string();

    if args.get("idempotency_key").is_some() {
        let mut ex_rows = ctx
            .user_db
            .query(
                "SELECT id FROM agents WHERE profile_id = ?1 AND name = ?2 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 LIMIT 1",
                crate::turso_params![ctx.profile_id.clone(), name.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(ex) = ex_rows.next().await.map_err(|e| e.to_string())? {
            return Ok(json!({
                "id": ex.get::<String>(0).unwrap_or_default(),
                "is_active": 0,
                "status": "paused_awaiting_review",
                "deduped": true,
            }));
        }
    }

    let id = format!("auto_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let now = chrono::Utc::now().timestamp();

    ctx.user_db
        .execute(
            "INSERT INTO agents \
             (id, profile_id, name, description, role, domain, mode, provider, model, allowed_tools, \
              approval_mode, max_steps, handoff_targets, flow_steps, trigger_type, schedule_cron, \
              schedule_tz, trigger_config, is_active, is_archived, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, 'Automation', ?5, 'chat', 'openrouter', 'google/gemini-3.5-flash-lite', '[]', \
                     ?6, 8, '[]', ?7, ?8, ?9, ?10, ?11, 0, 0, ?12, ?12)",
            crate::turso_params![
                id.clone(),
                ctx.profile_id.clone(),
                name.clone(),
                description,
                domain,
                approval_mode,
                flow_steps_str,
                trigger_type.clone(),
                schedule_cron,
                tz.clone(),
                trigger_cfg,
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "id": id,
        "name": name,
        "trigger_type": trigger_type,
        "schedule_tz": tz,
        "is_active": 0,
        "status": "paused_awaiting_review",
        "message": "Created paused automation. Review steps and tap Activate in BusinessKit."
    }))
}

pub async fn automation_update(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "id is required".to_string())?
        .to_string();

    let mut check_rows = ctx
        .user_db
        .query(
            "SELECT is_active FROM agents WHERE id = ?1 AND profile_id = ?2 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 LIMIT 1",
            crate::turso_params![id.clone(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let check_row = check_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Automation '{id}' not found"))?;
    if check_row.get::<i64>(0).unwrap_or(0) == 1 {
        return Err("Cannot edit an active automation. Pause it in BusinessKit first.".into());
    }

    let flow_steps_str = if let Some(fs) = args.get("flow_steps") {
        let s = fs.to_string();
        let parsed = validate_flow_steps_json(&s)?;
        if parsed.is_empty() {
            return Err("flow_steps must not be empty".into());
        }
        Some(s)
    } else {
        None
    };

    let trig_type = args
        .get("trigger_type")
        .and_then(Value::as_str)
        .map(|s| normalize_trigger_type(Some(s)));
    let approval_mode = args
        .get("approval_mode")
        .and_then(Value::as_str)
        .map(|s| normalize_approval_mode(Some(s)));
    let trig_cfg = args
        .get("trigger_config")
        .map(|v| sanitize_trigger_config_input(Some(v)));
    let name = args.get("name").and_then(Value::as_str).map(|s| s.trim().to_string());
    let description = args.get("description").and_then(Value::as_str).map(|s| s.to_string());
    let schedule_cron = args.get("schedule_cron").and_then(Value::as_str).map(|s| s.to_string());
    let schedule_tz = args.get("schedule_tz").and_then(Value::as_str).map(|s| s.to_string());

    ctx.user_db
        .execute(
            "UPDATE agents SET \
               name = COALESCE(?1, name), \
               description = COALESCE(?2, description), \
               flow_steps = COALESCE(?3, flow_steps), \
               trigger_type = COALESCE(?4, trigger_type), \
               schedule_cron = COALESCE(?5, schedule_cron), \
               schedule_tz = COALESCE(?6, schedule_tz), \
               trigger_config = COALESCE(?7, trigger_config), \
               approval_mode = COALESCE(?8, approval_mode), \
               is_active = 0, \
               is_published = 0, \
               updated_at = unixepoch() \
             WHERE id = ?9 AND profile_id = ?10 AND COALESCE(is_bot, 0) = 0 AND is_active = 0",
            crate::turso_params![
                name,
                description,
                flow_steps_str,
                trig_type,
                schedule_cron,
                schedule_tz,
                trig_cfg,
                approval_mode,
                id.clone(),
                ctx.profile_id.clone()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({ "ok": true, "id": id, "is_active": 0, "status": "paused_awaiting_review" }))
}

pub async fn automation_run_now(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let id = args
        .get("id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "id is required".to_string())?
        .to_string();

    let mut rows = ctx
        .user_db
        .query(
            "SELECT name, mode FROM agents WHERE id = ?1 AND profile_id = ?2 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 LIMIT 1",
            crate::turso_params![id.clone(), ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Automation '{id}' not found"))?;
    let name = row.get::<String>(0).unwrap_or_else(|_| "Manual Run".into());
    let mode = row.get::<Option<String>>(1).unwrap_or(None).unwrap_or_else(|| "chat".into());
    if mode == "cli" {
        return Err("CLI agents cannot run on Cloudflare Cloud Workers".into());
    }

    let one_hour_ago = chrono::Utc::now().timestamp() - 3600;
    let mut cnt_rows = ctx
        .user_db
        .query(
            "SELECT COUNT(*) FROM agent_tasks WHERE profile_id = ?1 AND agent_id = ?2 AND id LIKE 'manual-%' AND created_at >= ?3",
            crate::turso_params![ctx.profile_id.clone(), id.clone(), one_hour_ago],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Some(cnt_row) = cnt_rows.next().await.map_err(|e| e.to_string())? {
        if cnt_row.get::<i64>(0).unwrap_or(0) >= 30 {
            return Err("Rate limit reached: max 30 manual runs per hour per automation".into());
        }
    }

    let task_id = format!("manual-{}", Uuid::new_v4());
    let now = chrono::Utc::now().timestamp();
    let trigger_payload = args
        .get("trigger_payload")
        .cloned()
        .unwrap_or_else(|| json!({ "kind": "manual", "source": "mcp_run_now" }));

    ctx.user_db
        .execute(
            "INSERT INTO agent_tasks \
             (id, agent_id, profile_id, workflow_instance_id, wait_event_type, title, input, \
              status, task_type, idempotency_key, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?1, 'human-approval', ?4, ?5, 'pending', 'automation', ?1, ?6, ?6)",
            crate::turso_params![
                task_id.clone(),
                id.clone(),
                ctx.profile_id.clone(),
                name,
                trigger_payload.to_string(),
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(json!({
        "ok": true,
        "task_id": task_id,
        "agent_id": id,
        "status": "pending",
        "message": "Manual run queued in agent_tasks."
    }))
}

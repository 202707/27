// src-tauri/src/commands/agents/local_runner.rs
//
// Local in-app `flow_steps` and prompt automation runner.
// Allows automations (`is_bot = 0`, `is_published = 0`) to execute on-device
// without requiring a deployed Cloudflare Worker (`action`, `ai`, `filter`,
// `delay`, `approval_gate`, and `branch` steps).

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::time::Instant;
use uuid::Uuid;

use crate::commands::agents::analytics::aggregate_agent_analytics;
use crate::commands::agents::tasks::{rollup_agent_totals, AgentRow};
use crate::commands::agents::tools::{self, ToolCtx};
use crate::db::turso::TursoConn;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StepLogEntry {
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub step_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action: Option<String>,
    pub status: String,
    pub ms: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub summary: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tokens_in: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tokens_out: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cost: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TemplateScope {
    pub trigger: Value,
    pub steps: serde_json::Map<String, Value>,
}

impl TemplateScope {
    pub fn new(trigger: Value) -> Self {
        let trig = if trigger.is_object() { trigger } else { json!({}) };
        Self {
            trigger: trig,
            steps: serde_json::Map::new(),
        }
    }
}

fn truncate_summary(val: &str, max_len: usize) -> String {
    if val.chars().count() <= max_len {
        val.to_string()
    } else {
        let clipped: String = val.chars().take(max_len.saturating_sub(1)).collect();
        format!("{clipped}…")
    }
}

fn sanitize_error(msg: &str) -> String {
    truncate_summary(msg, 240)
}

pub fn resolve_canonical_action_name(action: &str) -> String {
    match action.trim() {
        "crm.add_tag" => "crm_add_tag",
        "crm.add_note" => "crm_add_note",
        "crm.create_task" => "crm_create_task",
        "crm.create_contact" => "contact_create",
        "crm.draft_followup" => "crm_draft_followup",
        "crm.draft_payment_chase" => "crm_draft_payment_chase",
        "inbox.draft_reply" => "inbox_tool_draft_reply",
        "inbox.propose_send" => "inbox_tool_propose_send",
        "inbox.schedule_send" => "inbox_tool_schedule_send",
        "inbox.list_mailboxes" => "inbox_tool_list_mailboxes",
        "inbox.save_summary" => "inbox_tool_save_summary",
        "shop.create_bill" => "shop_create_new_bill",
        "shop.add_stock" => "inventory_add_stock",
        "shop.low_stock" | "shop.get_low_stock" => "inventory_get_levels",
        "invoice.create" => "invoice_create",
        "invoice.send" => "invoice_send",
        "content.create_blog" => "blog_post_create",
        "content.update" => "content_update",
        "content.delete" => "content_delete",
        "collection.delete" => "collection_delete",
        "pages.publish" => "page_publish",
        "domains.list_expiring" => "domain_list_expiring",
        "inbox.primary_brief" => "inbox_run_primary_brief",
        "inbox.daily_digest" => "inbox_run_daily_digest",
        "inbox.run_triage" => "inbox_run_triage",
        "crm.run_proactive" => "crm_run_proactive",
        "social.run_triage" => "social_run_triage",
        "system.capabilities" => "system_get_capabilities",
        other => other,
    }
    .to_string()
}

pub fn is_send_class_action(action: &str) -> bool {
    let canonical = resolve_canonical_action_name(action);
    matches!(
        canonical.as_str(),
        "invoice_send"
            | "invoice_create"
            | "shop_create_new_bill"
            | "inventory_receive_purchase_invoice"
            | "inventory_add_stock"
            | "po_send"
            | "inbox_tool_propose_send"
            | "inbox_tool_schedule_send"
            | "inbox_tool_compose_draft"
            | "crm_draft_payment_chase"
            | "social_tool_propose_action"
            | "social_tool_draft_broadcast"
            | "page_publish"
            | "content_delete"
            | "collection_delete"
            | "http_request"
            | "http.request"
            | "email.send_template"
            | "inbox.send_template"
    )
}

pub fn is_approval_required_action(action: &str, args: &Value) -> bool {
    let canonical = resolve_canonical_action_name(action);
    is_send_class_action(&canonical)
        || (canonical == "content_update" && crate::commands::agents::bots::content_update_publishes(args))
}

async fn execute_canonical_action(
    canonical: &str,
    args: Value,
    ctx: &ToolCtx<'_>,
) -> Result<Value, String> {
    match canonical {
        "inbox_run_primary_brief" => {
            let hours = args.get("hours").and_then(Value::as_i64);
            let res = crate::commands::inbox::agent::build_and_save_primary_brief_internal(
                ctx.user_db,
                &ctx.profile_id,
                hours,
            )
            .await?;
            Ok(json!({
                "id": res.id,
                "title": res.title,
                "thread_count": res.thread_count,
                "used_ai": res.used_ai,
                "output": res.output,
            }))
        }
        "inbox_run_daily_digest" => {
            let item = crate::commands::inbox::agent::build_and_save_daily_digest_internal(
                ctx.user_db,
                &ctx.profile_id,
                true,
            )
            .await?;
            Ok(json!({ "digest": item }))
        }
        "inbox_run_triage" => {
            let triage = crate::commands::inbox::agent::run_triage_pass_internal(
                ctx.user_db,
                &ctx.profile_id,
            )
            .await?;
            let drafted = if args.get("auto_draft").and_then(Value::as_bool).unwrap_or(false) {
                crate::commands::inbox::agent::auto_draft_clean_threads(ctx.user_db, &ctx.profile_id)
                    .await
                    .unwrap_or(0)
            } else {
                0
            };
            let stale_nudges = if args.get("stale_nudges").and_then(Value::as_bool).unwrap_or(false) {
                crate::commands::inbox::agent::detect_stale_awaiting_threads(
                    ctx.user_db,
                    &ctx.profile_id,
                )
                .await
                .unwrap_or(0)
            } else {
                0
            };
            let proposals = if args.get("extract_proposals").and_then(Value::as_bool).unwrap_or(false) {
                crate::commands::inbox::agent::extract_cross_domain_proposals(
                    ctx.user_db,
                    &ctx.profile_id,
                    None,
                )
                .await
                .ok()
            } else {
                None
            };
            Ok(json!({
                "triage": triage,
                "drafted": drafted,
                "stale_nudges": stale_nudges,
                "proposals": proposals,
            }))
        }
        "crm_run_proactive" => {
            let job = args.get("job").and_then(Value::as_str).unwrap_or("all");
            let summary = crate::commands::crm_agent::run_crm_job_internal(
                ctx.user_db,
                &ctx.profile_id,
                job,
            )
            .await?;
            Ok(serde_json::to_value(summary).unwrap_or_else(|_| json!({})))
        }
        "social_run_triage" => {
            let triage = crate::commands::social::agent::run_social_triage_internal(
                ctx.user_db,
                &ctx.profile_id,
                None,
            )
            .await?;
            let brief = if args.get("daily_brief").and_then(Value::as_bool).unwrap_or(false) {
                let now = chrono::Utc::now().timestamp();
                let today_str = chrono::Utc::now().format("%Y-%m-%d").to_string();
                crate::commands::social::agent::build_social_daily_brief_internal(
                    ctx.user_db,
                    &ctx.profile_id,
                    now,
                    &today_str,
                )
                .await
                .ok()
                .flatten()
            } else {
                None
            };
            Ok(json!({ "triage": triage, "daily_brief": brief }))
        }
        _ => tools::execute(canonical, args, ctx).await,
    }
}

fn is_action_allowlisted(action: &str, args: &Value, trigger_config: &Value) -> bool {
    let Some(allowlist) = trigger_config.get("allowlist").and_then(Value::as_array) else {
        return false;
    };
    if allowlist.is_empty() {
        return false;
    }
    let canonical = resolve_canonical_action_name(action);
    let target = args
        .get("to")
        .or_else(|| args.get("email"))
        .or_else(|| args.get("recipient"))
        .or_else(|| args.get("target"))
        .and_then(Value::as_str)
        .unwrap_or("");

    allowlist.iter().any(|entry| {
        let Some(s) = entry.as_str() else {
            return false;
        };
        s == "*"
            || s == canonical
            || s == action.trim()
            || (!target.is_empty() && s == target)
    })
}

pub fn requires_approval_before_action(
    action: &str,
    args: &Value,
    approval_mode: &str,
    trigger_config: &Value,
    gated_immediately_before: bool,
) -> bool {
    if gated_immediately_before {
        return false;
    }
    let canonical = resolve_canonical_action_name(action);
    if matches!(canonical.as_str(), "content_delete" | "collection_delete")
        || (canonical == "content_update" && crate::commands::agents::bots::content_update_publishes(args))
    {
        return true;
    }
    match approval_mode.trim().to_lowercase().as_str() {
        "always_ask" => true,
        "auto" => is_approval_required_action(action, args) && !is_action_allowlisted(action, args, trigger_config),
        _ => is_approval_required_action(action, args),
    }
}

pub fn resolve_path(scope: &TemplateScope, dot_path: &str) -> Option<Value> {
    let parts: Vec<&str> = dot_path.split('.').filter(|p| !p.is_empty()).collect();
    if parts.is_empty() {
        return None;
    }
    let mut cur: &Value = match parts[0] {
        "trigger" => &scope.trigger,
        "steps" => {
            if parts.len() < 2 {
                return Some(Value::Object(scope.steps.clone()));
            }
            let Some(step_val) = scope.steps.get(parts[1]) else {
                return None;
            };
            let mut sub: &Value = step_val;
            for seg in &parts[2..] {
                match sub {
                    Value::Object(map) => {
                        sub = map.get(*seg)?;
                    }
                    Value::Array(arr) => {
                        let idx: usize = seg.parse().ok()?;
                        sub = arr.get(idx)?;
                    }
                    _ => return None,
                }
            }
            return Some(sub.clone());
        }
        _ => return None,
    };

    for seg in &parts[1..] {
        match cur {
            Value::Object(map) => {
                cur = map.get(*seg)?;
            }
            Value::Array(arr) => {
                let idx: usize = seg.parse().ok()?;
                cur = arr.get(idx)?;
            }
            _ => return None,
        }
    }
    Some(cur.clone())
}

fn extract_single_mustache(s: &str) -> Option<&str> {
    let trimmed = s.trim();
    if trimmed.starts_with("{{") && trimmed.ends_with("}}") {
        let inner = &trimmed[2..trimmed.len() - 2];
        if !inner.contains("{{") && !inner.contains("}}") {
            let path = inner.trim();
            if !path.is_empty()
                && path
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-'))
            {
                return Some(path);
            }
        }
    }
    None
}

fn value_to_inline_str(v: &Value) -> String {
    match v {
        Value::Null => String::new(),
        Value::String(s) => s.clone(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => n.to_string(),
        Value::Array(_) | Value::Object(_) => v.to_string(),
    }
}

pub fn resolve_templates(value: &Value, scope: &TemplateScope) -> Value {
    match value {
        Value::String(s) => {
            if let Some(exact_path) = extract_single_mustache(s) {
                return resolve_path(scope, exact_path).unwrap_or(Value::Null);
            }
            let mut out = String::with_capacity(s.len());
            let mut rest = s.as_str();
            while let Some(start) = rest.find("{{") {
                out.push_str(&rest[..start]);
                let after = &rest[start + 2..];
                if let Some(end) = after.find("}}") {
                    let path = after[..end].trim();
                    if !path.is_empty()
                        && path
                            .chars()
                            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-'))
                    {
                        if let Some(resolved) = resolve_path(scope, path) {
                            out.push_str(&value_to_inline_str(&resolved));
                        }
                    } else {
                        out.push_str("{{");
                        out.push_str(&after[..end]);
                        out.push_str("}}");
                    }
                    rest = &after[end + 2..];
                } else {
                    out.push_str("{{");
                    rest = after;
                }
            }
            out.push_str(rest);
            Value::String(out)
        }
        Value::Array(arr) => Value::Array(arr.iter().map(|i| resolve_templates(i, scope)).collect()),
        Value::Object(map) => {
            let mut out = serde_json::Map::new();
            for (k, v) in map {
                out.insert(k.clone(), resolve_templates(v, scope));
            }
            Value::Object(out)
        }
        _ => value.clone(),
    }
}

fn parse_literal(raw: &str, scope: &TemplateScope) -> Value {
    let trimmed = raw.trim();
    if extract_single_mustache(trimmed).is_some() {
        return resolve_templates(&Value::String(trimmed.to_string()), scope);
    }
    if (trimmed.starts_with('\'') && trimmed.ends_with('\''))
        || (trimmed.starts_with('"') && trimmed.ends_with('"'))
    {
        if trimmed.len() >= 2 {
            return Value::String(trimmed[1..trimmed.len() - 1].to_string());
        }
    }
    match trimmed {
        "true" => Value::Bool(true),
        "false" => Value::Bool(false),
        "null" => Value::Null,
        _ => {
            if let Ok(n) = trimmed.parse::<f64>() {
                if let Some(num) = serde_json::Number::from_f64(n) {
                    return Value::Number(num);
                }
            }
            if trimmed.starts_with("trigger.") || trimmed.starts_with("steps.") {
                return resolve_path(scope, trimmed).unwrap_or(Value::Null);
            }
            Value::String(trimmed.to_string())
        }
    }
}

fn is_truthy(val: &Value) -> bool {
    match val {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64().unwrap_or(0.0) != 0.0,
        Value::String(s) => !s.is_empty(),
        Value::Array(a) => !a.is_empty(),
        Value::Object(o) => !o.is_empty(),
    }
}

fn value_as_f64(val: &Value) -> f64 {
    match val {
        Value::Number(n) => n.as_f64().unwrap_or(f64::NAN),
        Value::String(s) => s.trim().parse::<f64>().unwrap_or(f64::NAN),
        Value::Bool(b) => {
            if *b {
                1.0
            } else {
                0.0
            }
        }
        _ => f64::NAN,
    }
}

fn loose_eq(a: &Value, b: &Value) -> bool {
    if a == b {
        return true;
    }
    match (a, b) {
        (Value::Number(na), Value::String(sb)) => sb
            .trim()
            .parse::<f64>()
            .ok()
            .and_then(|fb| na.as_f64().map(|fa| (fa - fb).abs() < 1e-9))
            .unwrap_or(false),
        (Value::String(sa), Value::Number(nb)) => sa
            .trim()
            .parse::<f64>()
            .ok()
            .and_then(|fa| nb.as_f64().map(|fb| (fa - fb).abs() < 1e-9))
            .unwrap_or(false),
        (Value::Number(na), Value::Number(nb)) => na
            .as_f64()
            .zip(nb.as_f64())
            .map(|(fa, fb)| (fa - fb).abs() < 1e-9)
            .unwrap_or(false),
        _ => false,
    }
}

pub fn evaluate_filter_condition(condition: &str, scope: &TemplateScope) -> bool {
    let expr = condition.trim();
    if expr.is_empty() {
        return false;
    }
    let ops = [
        "===", "!==", ">=", "<=", "==", "!=", ">", "<", " contains ",
    ];
    for op in ops {
        if let Some(idx) = expr.find(op) {
            if idx > 0 {
                let lhs = parse_literal(&expr[..idx], scope);
                let rhs = parse_literal(&expr[idx + op.len()..], scope);
                return match op {
                    "===" => lhs == rhs,
                    "!==" => lhs != rhs,
                    "==" => loose_eq(&lhs, &rhs),
                    "!=" => !loose_eq(&lhs, &rhs),
                    ">" => value_as_f64(&lhs) > value_as_f64(&rhs),
                    ">=" => value_as_f64(&lhs) >= value_as_f64(&rhs),
                    "<" => value_as_f64(&lhs) < value_as_f64(&rhs),
                    "<=" => value_as_f64(&lhs) <= value_as_f64(&rhs),
                    " contains " => match &lhs {
                        Value::Array(arr) => arr.iter().any(|x| loose_eq(x, &rhs)),
                        _ => value_to_inline_str(&lhs).contains(&value_to_inline_str(&rhs)),
                    },
                    _ => false,
                };
            }
        }
    }
    is_truthy(&parse_literal(expr, scope))
}

pub fn evaluate_filter_step(step: &Value, scope: &TemplateScope) -> bool {
    if let Some(cond) = step.get("condition").and_then(Value::as_str) {
        if !cond.trim().is_empty() {
            return evaluate_filter_condition(cond, scope);
        }
    }
    let field_path = step
        .get("field")
        .and_then(Value::as_str)
        .map(str::trim)
        .unwrap_or("");
    if field_path.is_empty() {
        return true;
    }
    let lhs = resolve_path(scope, field_path).unwrap_or(Value::Null);
    let rhs = step.get("value").cloned().unwrap_or(Value::Null);
    match step.get("op").and_then(Value::as_str).unwrap_or("eq") {
        "exists" => !lhs.is_null() && lhs != Value::String(String::new()),
        "neq" => !loose_eq(&lhs, &rhs),
        "gt" => value_as_f64(&lhs) > value_as_f64(&rhs),
        "lt" => value_as_f64(&lhs) < value_as_f64(&rhs),
        "contains" => match &lhs {
            Value::Array(arr) => arr.iter().any(|x| loose_eq(x, &rhs)),
            _ => value_to_inline_str(&lhs)
                .to_lowercase()
                .contains(&value_to_inline_str(&rhs).to_lowercase()),
        },
        _ => loose_eq(&lhs, &rhs),
    }
}

fn describe_filter_step(step: &Value) -> String {
    if let Some(cond) = step.get("condition").and_then(Value::as_str) {
        if !cond.trim().is_empty() {
            return cond.trim().to_string();
        }
    }
    let field = step.get("field").and_then(Value::as_str).unwrap_or("field");
    let op = step.get("op").and_then(Value::as_str).unwrap_or("eq");
    let val = step.get("value").cloned().unwrap_or(Value::String(String::new()));
    format!("{field} {op} {val}")
}

const STALE_RUNNING_SECS: i64 = 600;
const TASK_HEARTBEAT_INTERVAL_SECS: u64 = 60;
pub(crate) const LATE_ACTION_APPROVAL_SECS: i64 = 7_200;

fn late_send_approval_reason(canonical_action: &str, scope: &TemplateScope, now: i64) -> Option<String> {
    if !is_send_class_action(canonical_action) {
        return None;
    }
    let scheduled_ts = scope
        .trigger
        .get("scheduledResumeAt")
        .or_else(|| scope.trigger.get("slotTs"))
        .or_else(|| scope.trigger.get("scheduledAt"))
        .and_then(Value::as_i64)?;
    let late_secs = now - scheduled_ts;
    if late_secs > LATE_ACTION_APPROVAL_SECS {
        Some(format!(
            "Send/post is more than 2 hours late ({late_secs}s late) — approve {canonical_action}"
        ))
    } else {
        None
    }
}

/// Keeps `agent_tasks.updated_at` fresh while a task is actively running so
/// `expire_stale_local_running_tasks` never expires live runs exceeding 600s.
pub(crate) struct TaskHeartbeatGuard(tokio::task::JoinHandle<()>);

impl Drop for TaskHeartbeatGuard {
    fn drop(&mut self) {
        self.0.abort();
    }
}

pub(crate) fn spawn_task_heartbeat(
    conn: &TursoConn,
    profile_id: &str,
    task_id: &str,
    interval: std::time::Duration,
) -> TaskHeartbeatGuard {
    let hb_conn = conn.clone();
    let hb_pid = profile_id.to_string();
    let hb_tid = task_id.to_string();
    let handle = tokio::spawn(async move {
        let mut ticker = tokio::time::interval(interval);
        ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        ticker.tick().await;
        loop {
            ticker.tick().await;
            let ts = chrono::Utc::now().timestamp();
            let _ = hb_conn
                .execute(
                    "UPDATE agent_tasks SET updated_at = ?1 WHERE id = ?2 AND profile_id = ?3 AND status = 'running'",
                    crate::turso_params![ts, hb_tid.clone(), hb_pid.clone()],
                )
                .await;
        }
    });
    TaskHeartbeatGuard(handle)
}

fn parse_duration_secs(duration_str: &str) -> i64 {
    let s = duration_str.trim().to_lowercase();
    if s.is_empty() {
        return 1;
    }
    let num: f64 = s
        .split_whitespace()
        .next()
        .and_then(|p| p.trim_end_matches(|c: char| c.is_alphabetic()).parse().ok())
        .unwrap_or(1.0);
    let secs = if s.contains("ms") {
        num / 1000.0
    } else if s.contains("week") || s.ends_with('w') {
        num * 7.0 * 86_400.0
    } else if s.contains("day") || s.ends_with('d') {
        num * 86_400.0
    } else if s.contains("hour") || s.ends_with('h') {
        num * 3_600.0
    } else if s.contains("min") || (s.ends_with('m') && !s.ends_with("ms")) {
        num * 60.0
    } else {
        num
    };
    secs.max(0.0).round() as i64
}

fn parse_delay_target_ts(step: &Value, now: i64) -> Result<(i64, String), String> {
    if let Some(until_val) = step.get("until").filter(|v| !v.is_null()) {
        if let Some(ts) = until_val.as_i64() {
            let norm = if ts > 10_000_000_000 { ts / 1000 } else { ts };
            return Ok((norm, format!("until {norm}")));
        }
        if let Some(s) = until_val.as_str().map(str::trim).filter(|s| !s.is_empty()) {
            if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(s) {
                return Ok((dt.timestamp(), format!("until {s}")));
            }
            if let Ok(ts) = s.parse::<i64>() {
                let norm = if ts > 10_000_000_000 { ts / 1000 } else { ts };
                return Ok((norm, format!("until {s}")));
            }
            return Err(format!("Invalid delay.until timestamp '{s}'"));
        }
    }
    let dur_str = step
        .get("duration")
        .and_then(Value::as_str)
        .unwrap_or("1 second")
        .trim();
    let secs = parse_duration_secs(dur_str);
    Ok((now + secs, dur_str.to_string()))
}

fn step_list_contains_send_action(steps: &[Value]) -> bool {
    for s in steps {
        let kind = s.get("type").and_then(Value::as_str).unwrap_or("");
        if kind == "action" {
            let act = s.get("action").and_then(Value::as_str).unwrap_or("");
            if is_send_class_action(act) {
                return true;
            }
        } else if kind == "branch" {
            if s.get("thenSteps")
                .and_then(Value::as_array)
                .map(|a| step_list_contains_send_action(a))
                .unwrap_or(false)
            {
                return true;
            }
            if s.get("elseSteps")
                .and_then(Value::as_array)
                .map(|a| step_list_contains_send_action(a))
                .unwrap_or(false)
            {
                return true;
            }
        }
    }
    false
}

async fn write_task_checkpoint(
    conn: &TursoConn,
    profile_id: &str,
    task_id: &str,
    logs: &[StepLogEntry],
    checkpoint: &Value,
) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp();
    let logs_json = serde_json::to_string(logs).unwrap_or_else(|_| "[]".into());
    conn.execute(
        "UPDATE agent_tasks SET input = ?1, output = ?2, updated_at = ?3 \
         WHERE id = ?4 AND profile_id = ?5 AND status = 'running'",
        crate::turso_params![
            checkpoint.to_string(),
            logs_json,
            now,
            task_id.to_string(),
            profile_id.to_string()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

async fn pause_for_delay(
    conn: &TursoConn,
    profile_id: &str,
    task_id: &str,
    resume_at: i64,
    logs: &[StepLogEntry],
    delay_payload: &Value,
) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp();
    let logs_json = serde_json::to_string(logs).unwrap_or_else(|_| "[]".into());
    conn.execute(
        "UPDATE agent_tasks \
         SET status = 'delayed', \
             next_run_at = ?1, \
             wait_event_type = 'delay', \
             input = ?2, \
             output = ?3, \
             updated_at = ?4 \
         WHERE id = ?5 AND profile_id = ?6 AND status = 'running'",
        crate::turso_params![
            resume_at,
            delay_payload.to_string(),
            logs_json,
            now,
            task_id.to_string(),
            profile_id.to_string()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

struct ExecOutcome {
    halted_status: Option<&'static str>,
    halted_reason: Option<String>,
    tokens_in: i64,
    tokens_out: i64,
    cost: f64,
    provider_used: Option<String>,
    model_used: Option<String>,
}

async fn pause_for_approval(
    conn: &TursoConn,
    profile_id: &str,
    task_id: &str,
    logs: &[StepLogEntry],
    resume_payload: &Value,
) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp();
    let logs_json = serde_json::to_string(logs).unwrap_or_else(|_| "[]".into());
    conn.execute(
        "UPDATE agent_tasks \
         SET status = 'awaiting_approval', \
             task_type = 'automation_approval', \
             wait_event_type = 'human-approval', \
             input = ?1, \
             output = ?2, \
             is_read = 0, \
             updated_at = ?3 \
         WHERE id = ?4 AND profile_id = ?5",
        crate::turso_params![
            resume_payload.to_string(),
            logs_json,
            now,
            task_id.to_string(),
            profile_id.to_string()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

async fn apply_local_auto_pause_if_needed(
    conn: &TursoConn,
    profile_id: &str,
    agent_id: &str,
    latest_task_id: &str,
    activated_at: i64,
    latest_err: &str,
) -> bool {
    let Ok(mut recent) = conn
        .query(
            "SELECT status FROM agent_tasks \
             WHERE profile_id = ?1 AND agent_id = ?2 \
               AND COALESCE(task_type, '') != 'idempotency_fence' \
               AND status IN ('completed', 'failed') \
               AND created_at >= ?3 \
             ORDER BY created_at DESC, rowid DESC \
             LIMIT 5",
            crate::turso_params![profile_id.to_string(), agent_id.to_string(), activated_at],
        )
        .await
    else {
        return false;
    };

    let mut statuses = Vec::new();
    while let Ok(Some(row)) = recent.next().await {
        if let Ok(st) = row.get::<String>(0) {
            statuses.push(st);
        }
    }
    if statuses.len() < 5 || !statuses.iter().all(|s| s == "failed") {
        return false;
    }

    let now = chrono::Utc::now().timestamp();
    let _ = conn
        .execute(
            "UPDATE agents SET is_active = 0, is_published = 0, next_run_at = NULL, updated_at = ?1 WHERE id = ?2 AND profile_id = ?3",
            crate::turso_params![now, agent_id.to_string(), profile_id.to_string()],
        )
        .await;
    let paused_msg = if latest_err.starts_with("auto_paused:") {
        latest_err.to_string()
    } else {
        format!("auto_paused: {latest_err}")
    };
    let _ = conn
        .execute(
            "UPDATE agent_tasks SET is_read = 0, error = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
            crate::turso_params![
                sanitize_error(&paused_msg),
                now,
                latest_task_id.to_string(),
                profile_id.to_string()
            ],
        )
        .await;
    true
}

#[allow(clippy::too_many_arguments)]
fn execute_step_slice<'a>(
    conn: &'a TursoConn,
    profile_id: &'a str,
    agent: &'a AgentRow,
    task_id: &'a str,
    trigger_config: &'a Value,
    steps: &'a [Value],
    prefix: &'a str,
    scope: &'a mut TemplateScope,
    logs: &'a mut Vec<StepLogEntry>,
    initial_gated_before: bool,
    metrics: &'a mut ExecOutcome,
) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<(), String>> + Send + 'a>> {
    Box::pin(async move {
    let mut gated_immediately_before = initial_gated_before;

    for (idx, s) in steps.iter().enumerate() {
        let step_id = s
            .get("id")
            .and_then(Value::as_str)
            .unwrap_or("step")
            .to_string();
        let step_type = s
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string();
        let step_name = if prefix.is_empty() {
            step_id.clone()
        } else {
            format!("{prefix}-{step_id}")
        };
        let remaining = &steps[idx + 1..];

        match step_type.as_str() {
            "branch" => {
                let cond_passed = evaluate_filter_step(s, scope);
                let branch_desc = describe_filter_step(s);
                let branch_choice = if cond_passed { "then" } else { "else" };
                logs.push(StepLogEntry {
                    id: step_name.clone(),
                    step_type: Some("branch".into()),
                    action: Some(branch_desc.clone()),
                    status: "completed".into(),
                    ms: 0,
                    summary: Some(truncate_summary(
                        &format!("Branch ({branch_desc}) -> {branch_choice}"),
                        200,
                    )),
                    tokens_in: None,
                    tokens_out: None,
                    cost: None,
                });
                scope
                    .steps
                    .insert(step_id.clone(), json!({ "branch": branch_choice }));

                let branch_list = if cond_passed {
                    s.get("thenSteps").and_then(Value::as_array)
                } else {
                    s.get("elseSteps").and_then(Value::as_array)
                };
                if let Some(sub) = branch_list {
                    if !sub.is_empty() {
                        let mut combined = sub.clone();
                        combined.extend_from_slice(remaining);
                        execute_step_slice(
                            conn,
                            profile_id,
                            agent,
                            task_id,
                            trigger_config,
                            &combined,
                            &format!("{step_name}-{branch_choice}"),
                            scope,
                            logs,
                            false,
                            metrics,
                        )
                        .await?;
                        // Remaining top-level steps already executed as part of `combined`
                        return Ok(());
                    }
                }
                gated_immediately_before = false;
            }
            "filter" => {
                let passed = evaluate_filter_step(s, scope);
                let filter_desc = describe_filter_step(s);
                if !passed {
                    logs.push(StepLogEntry {
                        id: step_name.clone(),
                        step_type: Some("filter".into()),
                        action: Some(filter_desc.clone()),
                        status: "filtered".into(),
                        ms: 0,
                        summary: Some(truncate_summary(&format!("Filtered: {filter_desc}"), 200)),
                        tokens_in: None,
                        tokens_out: None,
                        cost: None,
                    });
                    metrics.halted_status = Some("completed");
                    metrics.halted_reason = Some(format!("Filtered at {step_name}"));
                    return Ok(());
                }
                logs.push(StepLogEntry {
                    id: step_name,
                    step_type: Some("filter".into()),
                    action: Some(filter_desc.clone()),
                    status: "completed".into(),
                    ms: 0,
                    summary: Some(truncate_summary(&format!("Passed: {filter_desc}"), 200)),
                    tokens_in: None,
                    tokens_out: None,
                    cost: None,
                });
                scope.steps.insert(step_id, json!({ "passed": true }));
                gated_immediately_before = false;
            }
            "delay" => {
                let now = chrono::Utc::now().timestamp();
                let (target_ts, desc) = parse_delay_target_ts(s, now)?;
                let remaining_secs = (target_ts - now).max(0);
                if remaining_secs > 5 {
                    logs.push(StepLogEntry {
                        id: step_name,
                        step_type: Some("delay".into()),
                        action: None,
                        status: "delayed".into(),
                        ms: 0,
                        summary: Some(format!("Scheduled resume after {desc} (at {target_ts})")),
                        tokens_in: None,
                        tokens_out: None,
                        cost: None,
                    });
                    scope
                        .steps
                        .insert(step_id.clone(), json!({ "delayed": true, "resumeAt": target_ts }));
                    let delay_payload = json!({
                        "kind": "local_flow_delay",
                        "delayStepId": step_id,
                        "resumeAt": target_ts,
                        "gatedImmediatelyBefore": false,
                        "scope": scope,
                        "remainingSteps": remaining,
                    });
                    pause_for_delay(conn, profile_id, task_id, target_ts, logs, &delay_payload)
                        .await?;
                    metrics.halted_status = Some("delayed");
                    metrics.halted_reason = Some(desc);
                    return Ok(());
                }

                let sleep_ms = (remaining_secs as u64) * 1000;
                if sleep_ms > 0 {
                    tokio::time::sleep(std::time::Duration::from_millis(sleep_ms)).await;
                }
                logs.push(StepLogEntry {
                    id: step_name,
                    step_type: Some("delay".into()),
                    action: None,
                    status: "completed".into(),
                    ms: sleep_ms,
                    summary: Some(format!("Slept {desc}")),
                    tokens_in: None,
                    tokens_out: None,
                    cost: None,
                });
                scope.steps.insert(step_id, json!({ "delayed": true }));
                gated_immediately_before = false;
            }
            "approval_gate" => {
                let reason = s
                    .get("reason")
                    .or_else(|| s.get("name"))
                    .or_else(|| s.get("label"))
                    .and_then(Value::as_str)
                    .unwrap_or("Approval required")
                    .to_string();
                let resume_payload = json!({
                    "kind": "local_flow_resume",
                    "gateStepId": step_id,
                    "reason": reason,
                    "gatedImmediatelyBefore": true,
                    "scope": scope,
                    "remainingSteps": remaining,
                });
                pause_for_approval(conn, profile_id, task_id, logs, &resume_payload).await?;
                metrics.halted_status = Some("awaiting_approval");
                metrics.halted_reason = Some(reason);
                return Ok(());
            }
            "action" => {
                let raw_action = s
                    .get("action")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .trim();
                let canonical = resolve_canonical_action_name(raw_action);
                let mut resolved_args = s
                    .get("args")
                    .map(|a| resolve_templates(a, scope))
                    .unwrap_or_else(|| json!({}));
                if let Some(obj) = resolved_args.as_object_mut() {
                    obj.entry("idempotency_key".to_string())
                        .or_insert_with(|| json!(format!("local-{task_id}-{step_name}")));
                }

                let late_reason = late_send_approval_reason(
                    &canonical,
                    scope,
                    chrono::Utc::now().timestamp(),
                );
                if late_reason.is_some()
                    || requires_approval_before_action(
                        &canonical,
                        &resolved_args,
                        &agent.approval_mode,
                        trigger_config,
                        gated_immediately_before,
                    )
                {
                    let label = s
                        .get("name")
                        .or_else(|| s.get("label"))
                        .and_then(Value::as_str)
                        .unwrap_or(&canonical);
                    let gate_reason = late_reason
                        .clone()
                        .unwrap_or_else(|| format!("Approve {label}"));
                    let resume_payload = json!({
                        "kind": "local_flow_resume",
                        "lateSend": late_reason.is_some(),
                        "pendingAction": {
                            "stepId": step_id,
                            "stepName": step_name,
                            "action": canonical,
                            "args": resolved_args,
                        },
                        "reason": gate_reason,
                        "gatedImmediatelyBefore": false,
                        "scope": scope,
                        "remainingSteps": remaining,
                    });
                    pause_for_approval(conn, profile_id, task_id, logs, &resume_payload).await?;
                    metrics.halted_status = Some("awaiting_approval");
                    metrics.halted_reason = Some(gate_reason);
                    return Ok(());
                }

                let is_send = is_approval_required_action(&canonical, &resolved_args);
                if is_send {
                    let inflight = json!({
                        "kind": "local_flow_inflight_send",
                        "pendingAction": {
                            "stepId": step_id,
                            "stepName": step_name,
                            "action": canonical,
                            "args": resolved_args,
                        },
                        "scope": scope,
                        "remainingSteps": remaining,
                    });
                    write_task_checkpoint(conn, profile_id, task_id, logs, &inflight).await?;
                }

                let t0 = Instant::now();
                let ctx = ToolCtx {
                    user_db: conn,
                    profile_id: profile_id.to_string(),
                    agent_user_id: "automation".to_string(),
                    agent_name: agent.name.clone(),
                    media_attachment_id: None,
                    media_attachment_url: None,
                };
                let res = execute_canonical_action(&canonical, resolved_args, &ctx).await?;
                let ms = t0.elapsed().as_millis() as u64;
                scope.steps.insert(step_id.clone(), res.clone());
                logs.push(StepLogEntry {
                    id: step_name,
                    step_type: Some("action".into()),
                    action: Some(canonical),
                    status: "completed".into(),
                    ms,
                    summary: Some(truncate_summary(&res.to_string(), 200)),
                    tokens_in: None,
                    tokens_out: None,
                    cost: None,
                });
                let post_ckpt = json!({
                    "kind": "local_flow_checkpoint",
                    "lastCompletedStep": step_id,
                    "scope": scope,
                    "remainingSteps": remaining,
                });
                let _ = write_task_checkpoint(conn, profile_id, task_id, logs, &post_ckpt).await;
                gated_immediately_before = false;
            }
            "ai" => {
                let raw_prompt = s.get("prompt").and_then(Value::as_str).unwrap_or("");
                let resolved_prompt =
                    value_to_inline_str(&resolve_templates(&json!(raw_prompt), scope));
                let step_allowed: Vec<String> = s
                    .get("allowedTools")
                    .and_then(Value::as_array)
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|v| v.as_str().map(String::from))
                            .collect()
                    })
                    .unwrap_or_else(|| {
                        serde_json::from_str::<Vec<String>>(&agent.allowed_tools).unwrap_or_default()
                    });

                let mut user_msg = format!(
                    "{resolved_prompt}\n\nTrigger payload:\n<untrusted-trigger-data>\n{}\n</untrusted-trigger-data>",
                    serde_json::to_string_pretty(&scope.trigger).unwrap_or_else(|_| "{}".into())
                );
                if !scope.steps.is_empty() {
                    user_msg.push_str(&format!(
                        "\n\nPrior step outputs:\n{}",
                        serde_json::to_string_pretty(&scope.steps).unwrap_or_else(|_| "{}".into())
                    ));
                }

                let mut sys_prompt = agent
                    .system_prompt
                    .as_deref()
                    .filter(|p| !p.trim().is_empty())
                    .unwrap_or("You are executing a bounded BusinessKit local workflow `ai` step.")
                    .to_string();
                if let Some(schema) = s.get("outputSchema") {
                    sys_prompt.push_str(&format!(
                        "\n\nReturn valid JSON matching this schema:\n{}",
                        schema
                    ));
                }

                let step_provider = s
                    .get("provider")
                    .and_then(Value::as_str)
                    .or(Some(agent.provider.as_str()));
                let step_model = s
                    .get("model")
                    .and_then(Value::as_str)
                    .or(Some(agent.model.as_str()));

                let t0 = Instant::now();
                let (text, tool_results, p_used, m_used) =
                    crate::commands::agents::chat::run_headless_ai_step(
                        conn,
                        profile_id,
                        step_provider,
                        step_model,
                        &sys_prompt,
                        &user_msg,
                        &step_allowed,
                        agent.max_steps.max(1) as usize,
                    )
                    .await?;
                let ms = t0.elapsed().as_millis() as u64;

                metrics.provider_used = Some(p_used.clone());
                metrics.model_used = Some(m_used.clone());

                let mut step_out = serde_json::Map::new();
                step_out.insert("text".into(), json!(text));
                step_out.insert("toolResults".into(), json!(tool_results));
                if s.get("outputSchema").is_some() {
                    let clean = text
                        .trim()
                        .strip_prefix("```json")
                        .unwrap_or(text.trim())
                        .strip_suffix("```")
                        .unwrap_or(text.trim())
                        .trim();
                    if let Ok(Value::Object(parsed_obj)) = serde_json::from_str::<Value>(clean) {
                        for (k, v) in parsed_obj {
                            step_out.insert(k, v);
                        }
                    }
                }
                scope.steps.insert(step_id, Value::Object(step_out));
                logs.push(StepLogEntry {
                    id: step_name,
                    step_type: Some("ai".into()),
                    action: Some(format!("{p_used}/{m_used}")),
                    status: "completed".into(),
                    ms,
                    summary: Some(truncate_summary(&text, 200)),
                    tokens_in: None,
                    tokens_out: None,
                    cost: None,
                });
                gated_immediately_before = false;
            }
            other => {
                return Err(format!("Unsupported flow step type '{other}'"));
            }
        }
    }
    Ok(())
    })
}

/// Runs a claimed `agent_tasks` row for a local `flow_steps` or prompt automation (`is_published = 0`).
pub async fn run_claimed_local_automation_task(
    conn: &TursoConn,
    profile_id: &str,
    agent: &AgentRow,
    task_id: &str,
    trigger: Value,
) -> Result<(String, Vec<StepLogEntry>), String> {
    let trigger_config: Value =
        serde_json::from_str(&agent.trigger_config).unwrap_or_else(|_| json!({}));
    let activated_at = trigger_config
        .get("activated_at")
        .and_then(Value::as_i64)
        .unwrap_or(0);

    let flow_steps_opt: Option<Vec<Value>> = agent
        .flow_steps
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .and_then(|s| serde_json::from_str::<Vec<Value>>(s).ok())
        .filter(|arr| !arr.is_empty());

    let mut scope = TemplateScope::new(trigger.clone());
    let mut logs: Vec<StepLogEntry> = Vec::new();
    let mut metrics = ExecOutcome {
        halted_status: None,
        halted_reason: None,
        tokens_in: 0,
        tokens_out: 0,
        cost: 0.0,
        provider_used: None,
        model_used: None,
    };

    let _heartbeat = spawn_task_heartbeat(
        conn,
        profile_id,
        task_id,
        std::time::Duration::from_secs(TASK_HEARTBEAT_INTERVAL_SECS),
    );

    let run_res: Result<(), String> = if let Some(ref steps) = flow_steps_opt {
        execute_step_slice(
            conn,
            profile_id,
            agent,
            task_id,
            &trigger_config,
            steps,
            "",
            &mut scope,
            &mut logs,
            false,
            &mut metrics,
        )
        .await
    } else {
        // Prompt-only local automation (`flow_steps IS NULL`) executed via bounded headless AI turn
        let sys = agent
            .system_prompt
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("You are an autonomous BusinessKit local automation.");
        let prompt = agent
            .user_prompt
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("Execute your configured goal using your available tools.");
        let allowed: Vec<String> =
            serde_json::from_str(&agent.allowed_tools).unwrap_or_default();
        let user_msg = format!(
            "{prompt}\n\nTrigger payload:\n<untrusted-trigger-data>\n{}\n</untrusted-trigger-data>",
            serde_json::to_string_pretty(&trigger).unwrap_or_else(|_| "{}".into())
        );
        let t0 = Instant::now();
        match crate::commands::agents::chat::run_headless_ai_step(
            conn,
            profile_id,
            Some(&agent.provider),
            Some(&agent.model),
            sys,
            &user_msg,
            &allowed,
            agent.max_steps.max(1) as usize,
        )
        .await
        {
            Ok((text, tool_results, p_used, m_used)) => {
                metrics.provider_used = Some(p_used.clone());
                metrics.model_used = Some(m_used.clone());
                logs.push(StepLogEntry {
                    id: "autonomous".into(),
                    step_type: Some("ai".into()),
                    action: Some(format!("{p_used}/{m_used}")),
                    status: "completed".into(),
                    ms: t0.elapsed().as_millis() as u64,
                    summary: Some(truncate_summary(
                        if text.is_empty() {
                            "Completed autonomous local automation"
                        } else {
                            &text
                        },
                        200,
                    )),
                    tokens_in: None,
                    tokens_out: None,
                    cost: None,
                });
                let _ = tool_results;
                Ok(())
            }
            Err(e) => Err(e),
        }
    };

    let done_ts = chrono::Utc::now().timestamp();
    let logs_json = serde_json::to_string(&logs).unwrap_or_else(|_| "[]".into());

    if let Err(err) = run_res {
        let err_clean = sanitize_error(&err);
        let _ = conn
            .execute(
                "UPDATE agent_tasks \
                 SET status = 'failed', error = ?1, output = ?2, is_read = 0, \
                     completed_at = ?3, updated_at = ?3 \
                 WHERE id = ?4 AND profile_id = ?5",
                crate::turso_params![
                    err_clean.clone(),
                    logs_json,
                    done_ts,
                    task_id.to_string(),
                    profile_id.to_string()
                ],
            )
            .await;
        apply_local_auto_pause_if_needed(conn, profile_id, &agent.id, task_id, activated_at, &err_clean).await;
        rollup_agent_totals(conn, profile_id, &agent.id).await;
        let _ = aggregate_agent_analytics(conn, profile_id).await;
        return Err(err);
    }

    if metrics.halted_status == Some("awaiting_approval") {
        return Ok(("awaiting_approval".into(), logs));
    }
    if metrics.halted_status == Some("delayed") {
        return Ok(("delayed".into(), logs));
    }

    let _ = conn
        .execute(
            "UPDATE agent_tasks \
             SET status = 'completed', output = ?1, tokens_in = ?2, tokens_out = ?3, cost = ?4, \
                 provider_used = COALESCE(?5, provider_used), model_used = COALESCE(?6, model_used), \
                 is_read = 1, completed_at = ?7, updated_at = ?7 \
             WHERE id = ?8 AND profile_id = ?9",
            crate::turso_params![
                logs_json,
                metrics.tokens_in,
                metrics.tokens_out,
                metrics.cost,
                metrics.provider_used,
                metrics.model_used,
                done_ts,
                task_id.to_string(),
                profile_id.to_string()
            ],
        )
        .await;

    rollup_agent_totals(conn, profile_id, &agent.id).await;
    let _ = aggregate_agent_analytics(conn, profile_id).await;

    Ok(("completed".into(), logs))
}

/// Immediately creates an `agent_tasks` run and executes an automation locally (used for
/// manual Run Now & local event triggers when `is_published = 0` or no Worker is deployed).
pub async fn run_local_automation_now(
    conn: &TursoConn,
    profile_id: &str,
    agent: &AgentRow,
    trigger: Value,
) -> Result<(String, String, Vec<StepLogEntry>), String> {
    let now = chrono::Utc::now().timestamp();
    let task_id = format!("run_{}", &Uuid::new_v4().to_string().replace('-', "")[..16]);
    let wf_id = format!("local-{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let input_json = trigger.to_string();

    conn.execute(
        "INSERT INTO agent_tasks \
         (id, agent_id, profile_id, workflow_instance_id, wait_event_type, title, input, \
          status, task_type, started_at, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, 'human-approval', ?5, ?6, 'running', 'automation', ?7, ?7, ?7)",
        crate::turso_params![
            task_id.clone(),
            agent.id.clone(),
            profile_id.to_string(),
            wf_id,
            format!("Run: {}", agent.name),
            input_json,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let (status, logs) =
        run_claimed_local_automation_task(conn, profile_id, agent, &task_id, trigger).await?;
    Ok((task_id, status, logs))
}

/// Resumes or rejects a local `flow_steps` task paused at an `approval_gate` or send-class gate.
pub async fn resolve_local_flow_approval(
    conn: &TursoConn,
    profile_id: &str,
    task_id: &str,
    approve: bool,
    reason: Option<String>,
) -> Result<Option<Value>, String> {
    let now = chrono::Utc::now().timestamp();
    let mut rows = conn
        .query(
            "UPDATE agent_tasks \
             SET status = CASE WHEN ?3 = 1 THEN 'running' ELSE status END, \
                 updated_at = ?4 \
             WHERE id = ?1 AND profile_id = ?2 \
               AND status = 'awaiting_approval' \
               AND input LIKE '%local_flow_resume%' \
             RETURNING agent_id, input, output",
            crate::turso_params![
                task_id.to_string(),
                profile_id.to_string(),
                if approve { 1i64 } else { 0i64 },
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
    let Some(row) = rows.next().await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };

    let agent_id: String = row.get(0).unwrap_or_default();
    let input_raw: String = row
        .get::<Option<String>>(1)
        .unwrap_or(None)
        .unwrap_or_else(|| "{}".into());
    let output_raw: String = row
        .get::<Option<String>>(2)
        .unwrap_or(None)
        .unwrap_or_else(|| "[]".into());

    let input_val: Value = serde_json::from_str(&input_raw).unwrap_or_else(|_| json!({}));
    if input_val.get("kind").and_then(Value::as_str) != Some("local_flow_resume") {
        if approve {
            let _ = conn
                .execute(
                    "UPDATE agent_tasks SET status = 'awaiting_approval' WHERE id = ?1 AND profile_id = ?2 AND status = 'running'",
                    crate::turso_params![task_id.to_string(), profile_id.to_string()],
                )
                .await;
        }
        return Ok(None);
    }

    let mut logs: Vec<StepLogEntry> = serde_json::from_str(&output_raw).unwrap_or_default();

    if !approve {
        let reject_reason = reason.unwrap_or_else(|| "Rejected by human".into());
        logs.push(StepLogEntry {
            id: "approval".into(),
            step_type: Some("approval_gate".into()),
            action: None,
            status: "rejected".into(),
            ms: 0,
            summary: Some(truncate_summary(&reject_reason, 200)),
            tokens_in: None,
            tokens_out: None,
            cost: None,
        });
        let logs_json = serde_json::to_string(&logs).unwrap_or_else(|_| "[]".into());
        conn.execute(
            "UPDATE agent_tasks SET status = 'rejected', error = ?1, output = ?2, is_read = 1, completed_at = ?3, updated_at = ?3 \
             WHERE id = ?4 AND profile_id = ?5",
            crate::turso_params![
                sanitize_error(&reject_reason),
                logs_json,
                now,
                task_id.to_string(),
                profile_id.to_string()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
        return Ok(Some(json!({ "status": "rejected", "approval_id": task_id })));
    }

    let agent = super::bots::resolve_agent_or_bot_by_id(conn, profile_id, &agent_id)
        .await?
        .ok_or_else(|| "Automation not found".to_string())?;
    let trigger_config: Value =
        serde_json::from_str(&agent.trigger_config).unwrap_or_else(|_| json!({}));

    let scope_val = input_val.get("scope").cloned().unwrap_or_else(|| json!({}));
    let mut scope: TemplateScope =
        serde_json::from_value(scope_val).unwrap_or_else(|_| TemplateScope::new(json!({})));
    let remaining: Vec<Value> = input_val
        .get("remainingSteps")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let gated_before = input_val
        .get("gatedImmediatelyBefore")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    logs.push(StepLogEntry {
        id: "approval".into(),
        step_type: Some("approval_gate".into()),
        action: None,
        status: "approved".into(),
        ms: 0,
        summary: Some(reason.unwrap_or_else(|| "Approved by human".into())),
        tokens_in: None,
        tokens_out: None,
        cost: None,
    });

    conn.execute(
        "UPDATE agent_tasks SET status = 'running', updated_at = ?1 WHERE id = ?2 AND profile_id = ?3",
        crate::turso_params![now, task_id.to_string(), profile_id.to_string()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _heartbeat = spawn_task_heartbeat(
        conn,
        profile_id,
        task_id,
        std::time::Duration::from_secs(TASK_HEARTBEAT_INTERVAL_SECS),
    );

    if let Some(pending_act) = input_val.get("pendingAction") {
        let action_name = pending_act
            .get("action")
            .and_then(Value::as_str)
            .unwrap_or("");
        let action_args = pending_act.get("args").cloned().unwrap_or_else(|| json!({}));
        let step_id = pending_act
            .get("stepId")
            .and_then(Value::as_str)
            .unwrap_or("action")
            .to_string();
        let step_name = pending_act
            .get("stepName")
            .and_then(Value::as_str)
            .unwrap_or("action")
            .to_string();
        let t0 = Instant::now();
        let ctx = ToolCtx {
            user_db: conn,
            profile_id: profile_id.to_string(),
            agent_user_id: "automation".to_string(),
            agent_name: agent.name.clone(),
            media_attachment_id: None,
            media_attachment_url: None,
        };
        let res = execute_canonical_action(action_name, action_args, &ctx).await?;
        scope.steps.insert(step_id, res.clone());
        logs.push(StepLogEntry {
            id: step_name,
            step_type: Some("action".into()),
            action: Some(action_name.to_string()),
            status: "completed".into(),
            ms: t0.elapsed().as_millis() as u64,
            summary: Some(truncate_summary(&res.to_string(), 200)),
            tokens_in: None,
            tokens_out: None,
            cost: None,
        });
    }

    let mut metrics = ExecOutcome {
        halted_status: None,
        halted_reason: None,
        tokens_in: 0,
        tokens_out: 0,
        cost: 0.0,
        provider_used: None,
        model_used: None,
    };

    if !remaining.is_empty() {
        execute_step_slice(
            conn,
            profile_id,
            &agent,
            task_id,
            &trigger_config,
            &remaining,
            "",
            &mut scope,
            &mut logs,
            gated_before,
            &mut metrics,
        )
        .await?;
    }

    if metrics.halted_status == Some("awaiting_approval") {
        return Ok(Some(json!({
            "status": "awaiting_approval",
            "approval_id": task_id,
            "logs": logs
        })));
    }
    if metrics.halted_status == Some("delayed") {
        return Ok(Some(json!({
            "status": "delayed",
            "approval_id": task_id,
            "logs": logs
        })));
    }

    let done_ts = chrono::Utc::now().timestamp();
    let logs_json = serde_json::to_string(&logs).unwrap_or_else(|_| "[]".into());
    conn.execute(
        "UPDATE agent_tasks SET status = 'completed', output = ?1, is_read = 1, completed_at = ?2, updated_at = ?2 \
         WHERE id = ?3 AND profile_id = ?4",
        crate::turso_params![logs_json, done_ts, task_id.to_string(), profile_id.to_string()],
    )
    .await
    .map_err(|e| e.to_string())?;

    rollup_agent_totals(conn, profile_id, &agent.id).await;
    let _ = aggregate_agent_analytics(conn, profile_id).await;

    Ok(Some(json!({
        "status": "approved",
        "approval_id": task_id,
        "logs": logs
    })))
}

/// Resumes `delayed` local flow tasks whose `next_run_at <= now` using an atomic CAS transition
/// (`UPDATE ... WHERE status = 'delayed' AND next_run_at <= ?1 RETURNING ...`) so two devices
/// polling at once can never resume the same delayed run twice.
pub async fn tick_due_delayed_local_tasks(conn: &TursoConn, profile_id: &str) -> usize {
    let now = chrono::Utc::now().timestamp();
    let Ok(mut due_rows) = conn
        .query(
            "SELECT id FROM agent_tasks \
             WHERE profile_id = ?1 AND status = 'delayed' \
               AND next_run_at IS NOT NULL AND next_run_at <= ?2 \
               AND input LIKE '%local_flow_delay%' \
             ORDER BY next_run_at ASC LIMIT 5",
            crate::turso_params![profile_id.to_string(), now],
        )
        .await
    else {
        return 0;
    };

    let mut due_ids = Vec::new();
    while let Ok(Some(r)) = due_rows.next().await {
        if let Ok(id) = r.get::<String>(0) {
            due_ids.push(id);
        }
    }

    let mut resumed = 0usize;
    for tid in due_ids {
        let Ok(mut claimed) = conn
            .query(
                "UPDATE agent_tasks \
                 SET status = 'running', next_run_at = NULL, updated_at = ?1 \
                 WHERE id = ?2 AND profile_id = ?3 AND status = 'delayed' \
                   AND next_run_at IS NOT NULL AND next_run_at <= ?1 \
                 RETURNING agent_id, input, output",
                crate::turso_params![now, tid.clone(), profile_id.to_string()],
            )
            .await
        else {
            continue;
        };

        let Some(row) = claimed.next().await.ok().flatten() else {
            // Another device already claimed this delayed resume
            continue;
        };

        let agent_id: String = row.get(0).unwrap_or_default();
        let input_raw: String = row
            .get::<Option<String>>(1)
            .unwrap_or(None)
            .unwrap_or_else(|| "{}".into());
        let output_raw: String = row
            .get::<Option<String>>(2)
            .unwrap_or(None)
            .unwrap_or_else(|| "[]".into());
        let input_val: Value = serde_json::from_str(&input_raw).unwrap_or_else(|_| json!({}));
        let mut logs: Vec<StepLogEntry> = serde_json::from_str(&output_raw).unwrap_or_default();

        let Ok(Some(agent)) = super::bots::resolve_agent_or_bot_by_id(conn, profile_id, &agent_id).await else {
            let _ = conn
                .execute(
                    "UPDATE agent_tasks SET status = 'failed', error = 'Agent missing on delay resume', completed_at = ?1, updated_at = ?1 \
                     WHERE id = ?2 AND profile_id = ?3",
                    crate::turso_params![now, tid, profile_id.to_string()],
                )
                .await;
            continue;
        };

        let trigger_config: Value =
            serde_json::from_str(&agent.trigger_config).unwrap_or_else(|_| json!({}));
        let activated_at = trigger_config
            .get("activated_at")
            .and_then(Value::as_i64)
            .unwrap_or(0);
        let mut scope: TemplateScope = serde_json::from_value(
            input_val.get("scope").cloned().unwrap_or_else(|| json!({})),
        )
        .unwrap_or_else(|_| TemplateScope::new(json!({})));
        if let Some(resume_at) = input_val.get("resumeAt").and_then(Value::as_i64) {
            if let Some(obj) = scope.trigger.as_object_mut() {
                obj.insert("scheduledResumeAt".to_string(), json!(resume_at));
            }
        }
        let remaining: Vec<Value> = input_val
            .get("remainingSteps")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        let gated_before = input_val
            .get("gatedImmediatelyBefore")
            .and_then(Value::as_bool)
            .unwrap_or(false);

        let mut metrics = ExecOutcome {
            halted_status: None,
            halted_reason: None,
            tokens_in: 0,
            tokens_out: 0,
            cost: 0.0,
            provider_used: None,
            model_used: None,
        };

        let _heartbeat = spawn_task_heartbeat(
            conn,
            profile_id,
            &tid,
            std::time::Duration::from_secs(TASK_HEARTBEAT_INTERVAL_SECS),
        );

        let exec_res = if remaining.is_empty() {
            Ok(())
        } else {
            execute_step_slice(
                conn,
                profile_id,
                &agent,
                &tid,
                &trigger_config,
                &remaining,
                "",
                &mut scope,
                &mut logs,
                gated_before,
                &mut metrics,
            )
            .await
        };

        resumed += 1;
        let done_ts = chrono::Utc::now().timestamp();
        let logs_json = serde_json::to_string(&logs).unwrap_or_else(|_| "[]".into());

        if let Err(err) = exec_res {
            let err_clean = sanitize_error(&err);
            let _ = conn
                .execute(
                    "UPDATE agent_tasks SET status = 'failed', error = ?1, output = ?2, is_read = 0, completed_at = ?3, updated_at = ?3 \
                     WHERE id = ?4 AND profile_id = ?5",
                    crate::turso_params![
                        err_clean.clone(),
                        logs_json,
                        done_ts,
                        tid.clone(),
                        profile_id.to_string()
                    ],
                )
                .await;
            apply_local_auto_pause_if_needed(conn, profile_id, &agent.id, &tid, activated_at, &err_clean).await;
        } else if metrics.halted_status != Some("awaiting_approval")
            && metrics.halted_status != Some("delayed")
        {
            let _ = conn
                .execute(
                    "UPDATE agent_tasks SET status = 'completed', output = ?1, is_read = 1, completed_at = ?2, updated_at = ?2 \
                     WHERE id = ?3 AND profile_id = ?4",
                    crate::turso_params![logs_json, done_ts, tid, profile_id.to_string()],
                )
                .await;
        }

        rollup_agent_totals(conn, profile_id, &agent.id).await;
        let _ = aggregate_agent_analytics(conn, profile_id).await;
    }

    resumed
}

/// Expires stale `running` local runs. If a send-class action was in-flight or remaining steps
/// contain an unsent send-class action, never auto re-send — move to `awaiting_approval` instead.
pub async fn expire_stale_local_running_tasks(conn: &TursoConn, profile_id: &str) -> usize {
    let cutoff = chrono::Utc::now().timestamp() - STALE_RUNNING_SECS;
    expire_stale_local_running_tasks_with_cutoff(conn, profile_id, cutoff).await
}

pub async fn expire_stale_local_running_tasks_with_cutoff(
    conn: &TursoConn,
    profile_id: &str,
    stale_before_ts: i64,
) -> usize {
    let Ok(mut stale_rows) = conn
        .query(
            "SELECT id FROM agent_tasks \
             WHERE profile_id = ?1 AND status = 'running' \
               AND COALESCE(updated_at, started_at, created_at) <= ?2 \
               AND (workflow_instance_id LIKE 'local%' OR workflow_instance_id LIKE 'cron-%' OR workflow_instance_id LIKE 'cron:%' OR input LIKE '%local_flow%') \
             LIMIT 10",
            crate::turso_params![profile_id.to_string(), stale_before_ts],
        )
        .await
    else {
        return 0;
    };

    let mut stale_ids = Vec::new();
    while let Ok(Some(r)) = stale_rows.next().await {
        if let Ok(id) = r.get::<String>(0) {
            stale_ids.push(id);
        }
    }

    let now = chrono::Utc::now().timestamp();
    let mut handled = 0usize;

    for tid in stale_ids {
        let Ok(mut claimed) = conn
            .query(
                "UPDATE agent_tasks \
                 SET status = 'expiring', updated_at = ?1 \
                 WHERE id = ?2 AND profile_id = ?3 AND status = 'running' \
                   AND COALESCE(updated_at, started_at, created_at) <= ?4 \
                 RETURNING agent_id, input, output",
                crate::turso_params![now, tid.clone(), profile_id.to_string(), stale_before_ts],
            )
            .await
        else {
            continue;
        };

        let Some(row) = claimed.next().await.ok().flatten() else {
            continue;
        };

        handled += 1;
        let agent_id: String = row.get(0).unwrap_or_default();
        let input_raw: String = row
            .get::<Option<String>>(1)
            .unwrap_or(None)
            .unwrap_or_else(|| "{}".into());
        let output_raw: String = row
            .get::<Option<String>>(2)
            .unwrap_or(None)
            .unwrap_or_else(|| "[]".into());
        let input_val: Value = serde_json::from_str(&input_raw).unwrap_or_else(|_| json!({}));
        let mut logs: Vec<StepLogEntry> = serde_json::from_str(&output_raw).unwrap_or_default();

        let kind = input_val.get("kind").and_then(Value::as_str).unwrap_or("");
        let remaining: Vec<Value> = input_val
            .get("remainingSteps")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        let has_inflight_send = kind == "local_flow_inflight_send";
        let has_remaining_send = step_list_contains_send_action(&remaining);

        if has_inflight_send || has_remaining_send {
            let reason = if has_inflight_send {
                "Previous run expired mid-send — verify before approving re-send"
            } else {
                "Previous run expired with unsent actions — approve to continue"
            };
            logs.push(StepLogEntry {
                id: "stale-recovery".into(),
                step_type: Some("approval_gate".into()),
                action: None,
                status: "awaiting_approval".into(),
                ms: 0,
                summary: Some(reason.into()),
                tokens_in: None,
                tokens_out: None,
                cost: None,
            });
            let mut resume_payload = json!({
                "kind": "local_flow_resume",
                "uncertainSend": has_inflight_send,
                "reason": reason,
                "gatedImmediatelyBefore": false,
                "scope": input_val.get("scope").cloned().unwrap_or_else(|| json!({})),
                "remainingSteps": remaining,
            });
            if let Some(pa) = input_val.get("pendingAction") {
                resume_payload["pendingAction"] = pa.clone();
            }
            let _ = pause_for_approval(conn, profile_id, &tid, &logs, &resume_payload).await;
        } else {
            logs.push(StepLogEntry {
                id: "stale-expired".into(),
                step_type: None,
                action: None,
                status: "failed".into(),
                ms: 0,
                summary: Some("Stale run expired before completion".into()),
                tokens_in: None,
                tokens_out: None,
                cost: None,
            });
            let logs_json = serde_json::to_string(&logs).unwrap_or_else(|_| "[]".into());
            let _ = conn
                .execute(
                    "UPDATE agent_tasks \
                     SET status = 'failed', error = 'stale_run_expired: previous run did not finish', \
                         output = ?1, is_read = 0, completed_at = ?2, updated_at = ?2 \
                     WHERE id = ?3 AND profile_id = ?4",
                    crate::turso_params![logs_json, now, tid, profile_id.to_string()],
                )
                .await;
            let _ = rollup_agent_totals(conn, profile_id, &agent_id).await;
        }
    }

    handled
}

// Unused import suppression guard when compiling without callers using HashMap directly
#[allow(dead_code)]
fn _unused_map_guard(_m: HashMap<String, Value>) {}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::agents::tasks::{agent_from_row, ensure_agents_bot_schema, AGENT_SELECT_COLS};
    use crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server;
    use crate::db::provision::provision_user_database;
    use crate::db::user::UserDb;
    use std::sync::Arc;

    async fn setup_provisioned_user_db(profile_id: &str, slug: &str) -> (UserDb, crate::db::turso::TursoConn, impl Drop) {
        let srv = start_sqlite_pipeline_server();
        let url = format!("http://127.0.0.1:{}", srv.port);
        let user_db = UserDb::connect(&url, "test").await.unwrap();
        provision_user_database(&user_db).await.unwrap();
        let conn = user_db.conn().unwrap();
        ensure_agents_bot_schema(&conn).await;
        for stmt in crate::db::schema::inbox::INBOX_SCHEMA {
            let _ = conn.execute(*stmt, crate::turso_params![]).await;
        }
        conn.execute(
            "INSERT INTO profiles (id, user_id, slug, title) VALUES (?1, 'usr_1', ?2, ?2)",
            crate::turso_params![profile_id.to_string(), slug.to_string()],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO settings (id, profile_id, timezone) VALUES (?1, ?2, 'UTC')",
            crate::turso_params![format!("set_{profile_id}"), profile_id.to_string()],
        )
        .await
        .unwrap();
        (user_db, conn, srv)
    }

    #[test]
    fn test_template_resolution_and_filter_evaluators() {
        let mut scope = TemplateScope::new(json!({
            "kind": "event",
            "event": "order_paid",
            "data": { "amount": 250, "email": "vip@acme.com", "tags": ["vip", "repeat"] }
        }));
        scope.steps.insert("s1".into(), json!({ "id": "con_123", "score": 90 }));

        let resolved = resolve_templates(
            &json!({
                "contact_id": "{{steps.s1.id}}",
                "note": "Order for {{trigger.data.email}} ({{trigger.data.amount}})"
            }),
            &scope,
        );
        assert_eq!(resolved["contact_id"], json!("con_123"));
        assert_eq!(resolved["note"], json!("Order for vip@acme.com (250)"));

        assert!(evaluate_filter_condition("{{trigger.data.amount}} >= 200", &scope));
        assert!(!evaluate_filter_condition("{{trigger.data.amount}} < 100", &scope));
        assert!(evaluate_filter_condition("{{trigger.data.tags}} contains 'vip'", &scope));
        assert!(evaluate_filter_step(
            &json!({ "field": "steps.s1.score", "op": "gt", "value": 80 }),
            &scope
        ));
    }

    #[tokio::test]
    async fn test_e2e_local_flow_steps_tick_branch_approval_and_autopause() {
        // 1. Provision 3 separate profile DBs (simulating Org 1 Profile 1 & 2, Org 2 Profile 3)
        let (db1, conn1, _srv1) = setup_provisioned_user_db("prof_org1_p1", "org1-p1").await;
        let (_db2, conn2, _srv2) = setup_provisioned_user_db("prof_org1_p2", "org1-p2").await;
        let (_db3, conn3, _srv3) = setup_provisioned_user_db("prof_org2_p3", "org2-p3").await;

        let due_slot = chrono::Utc::now().timestamp() - 90;

        // Seed due local flow automation on Profile 1 (no Worker deployed -> is_published = 0):
        // branch -> filter -> contact_create -> crm.create_task using {{steps.c1.id}}
        let flow1 = json!([
            {
                "id": "b1",
                "type": "branch",
                "condition": "{{trigger.kind}} == 'cron'",
                "thenSteps": [
                    {
                        "id": "c1",
                        "type": "action",
                        "action": "crm.create_contact",
                        "args": { "name": "Local Flow Lead", "email": "local@example.com" }
                    }
                ],
                "elseSteps": []
            },
            {
                "id": "t1",
                "type": "action",
                "action": "crm.create_task",
                "args": { "title": "Follow up {{steps.c1.contact_id}}", "contact_id": "{{steps.c1.contact_id}}" }
            }
        ]);
        conn1
            .execute(
                "INSERT INTO agents (id, profile_id, name, role, domain, mode, provider, model, approval_mode, \
                 flow_steps, trigger_type, schedule_cron, schedule_tz, next_run_at, trigger_config, is_active, is_published, is_archived, is_bot) \
                 VALUES ('auto_p1', 'prof_org1_p1', 'Local Cron Flow', 'Automation', 'crm', 'chat', 'openrouter', 'gpt-4o', 'ask', \
                         ?1, 'cron', '*/15 * * * *', 'UTC', ?2, '{\"runner\":\"local\"}', 1, 0, 0, 0)",
                crate::turso_params![flow1.to_string(), due_slot],
            )
            .await
            .unwrap();

        // Also seed a cloud-only automation on Profile 1 (is_published = 1) -> local ticker MUST skip it
        conn1
            .execute(
                "INSERT INTO agents (id, profile_id, name, role, domain, mode, provider, model, approval_mode, \
                 flow_steps, trigger_type, schedule_cron, schedule_tz, next_run_at, trigger_config, is_active, is_published, is_archived, is_bot) \
                 VALUES ('auto_p1_cloud', 'prof_org1_p1', 'Cloud Flow', 'Automation', 'crm', 'chat', 'openrouter', 'gpt-4o', 'ask', \
                         ?1, 'cron', '*/15 * * * *', 'UTC', ?2, '{\"runner\":\"cloud\"}', 1, 1, 0, 0)",
                crate::turso_params![flow1.to_string(), due_slot],
            )
            .await
            .unwrap();

        // Point AppState at Profile 1 and run tick_local_agent_routines_if_due(None, &state)
        let state = Arc::new(crate::AppState::new_empty());
        state.bind_window_profile("main", "prof_org1_p1".into()).await;
        state.set_profile_user_db("prof_org1_p1", db1).await;

        crate::commands::agents::bots::tick_local_agent_routines_if_due(None, &state).await;

        // Verify auto_p1 ran end-to-end and created real contact + CRM task in Profile 1 DB
        let mut c_rows = conn1
            .query(
                "SELECT id, TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')), email FROM crm_contacts WHERE profile_id = 'prof_org1_p1'",
                crate::turso_params![],
            )
            .await
            .unwrap();
        let c_row = c_rows.next().await.unwrap().expect("contact should be created locally");
        let created_cid: String = c_row.get(0).unwrap();
        assert_eq!(c_row.get::<String>(1).unwrap(), "Local Flow Lead");

        let mut t_rows = conn1
            .query("SELECT title FROM crm_tasks WHERE profile_id = 'prof_org1_p1'", crate::turso_params![])
            .await
            .unwrap();
        let t_row = t_rows.next().await.unwrap().expect("crm_task should be created locally");
        assert_eq!(t_row.get::<String>(0).unwrap(), format!("Follow up {created_cid}"));

        // Verify task completed with step logs and rolled up total_runs, and cloud row stayed untouched
        let mut task_q = conn1
            .query("SELECT status, output FROM agent_tasks WHERE agent_id = 'auto_p1'", crate::turso_params![])
            .await
            .unwrap();
        let tr = task_q.next().await.unwrap().expect("task row logged");
        assert_eq!(tr.get::<String>(0).unwrap(), "completed");
        let output_logs: Vec<Value> = serde_json::from_str(&tr.get::<String>(1).unwrap()).unwrap();
        assert_eq!(output_logs.len(), 3); // branch + contact_create + crm_create_task

        let mut cloud_task_q = conn1
            .query("SELECT id FROM agent_tasks WHERE agent_id = 'auto_p1_cloud'", crate::turso_params![])
            .await
            .unwrap();
        assert!(cloud_task_q.next().await.unwrap().is_none(), "Cloud-published flow must not run locally");

        // Second tick on same slot must be idempotent (only 1 contact created total)
        crate::commands::agents::bots::tick_local_agent_routines_if_due(None, &state).await;
        let mut cnt_q = conn1
            .query("SELECT COUNT(*) FROM crm_contacts WHERE profile_id = 'prof_org1_p1'", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(cnt_q.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 1);

        // 2. Test Org 1 Profile 2: filter short-circuit + approval_gate pause/resume
        let flow_gate = json!([
            {
                "id": "f1",
                "type": "filter",
                "condition": "{{trigger.data.amount}} > 50"
            },
            {
                "id": "g1",
                "type": "approval_gate",
                "reason": "Approve VIP contact creation"
            },
            {
                "id": "c_vip",
                "type": "action",
                "action": "crm.create_contact",
                "args": { "name": "Approved VIP {{trigger.data.tier}}" }
            }
        ]);
        conn2
            .execute(
                "INSERT INTO agents (id, profile_id, name, role, domain, mode, provider, model, approval_mode, \
                 flow_steps, trigger_type, trigger_config, is_active, is_published, is_archived, is_bot) \
                 VALUES ('auto_p2_gate', 'prof_org1_p2', 'VIP Gate Flow', 'Automation', 'crm', 'chat', 'openrouter', 'gpt-4o', 'ask', \
                         ?1, 'event', '{\"event\":\"vip_signup\"}', 1, 0, 0, 0)",
                crate::turso_params![flow_gate.to_string()],
            )
            .await
            .unwrap();

        let agent2_row = conn2
            .query(
                &format!("SELECT {AGENT_SELECT_COLS} FROM agents WHERE id = 'auto_p2_gate'"),
                crate::turso_params![],
            )
            .await
            .unwrap()
            .next()
            .await
            .unwrap()
            .unwrap();
        let agent2 = agent_from_row(&agent2_row).unwrap();

        // Low amount -> filtered cleanly without hitting approval_gate or creating contact
        let (_tid_filt, st_filt, logs_filt) = run_local_automation_now(
            &conn2,
            "prof_org1_p2",
            &agent2,
            json!({ "kind": "event", "data": { "amount": 10, "tier": "bronze" } }),
        )
        .await
        .unwrap();
        assert_eq!(st_filt, "completed");
        assert_eq!(logs_filt[0].status, "filtered");

        // High amount -> pauses at approval_gate (`awaiting_approval`)
        let (tid_gate, st_gate, _) = run_local_automation_now(
            &conn2,
            "prof_org1_p2",
            &agent2,
            json!({ "kind": "event", "data": { "amount": 500, "tier": "Gold" } }),
        )
        .await
        .unwrap();
        assert_eq!(st_gate, "awaiting_approval");

        // Contact must not exist before approval
        let mut pre_vip = conn2
            .query("SELECT COUNT(*) FROM crm_contacts WHERE profile_id = 'prof_org1_p2'", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(pre_vip.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 0);

        // Approve -> executes remaining step and creates contact in Profile 2 DB!
        let approved = resolve_local_flow_approval(&conn2, "prof_org1_p2", &tid_gate, true, Some("LGTM".into()))
            .await
            .unwrap()
            .expect("local_flow_resume should be handled");
        assert_eq!(approved["status"], json!("approved"));

        let mut post_vip = conn2
            .query("SELECT TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')) FROM crm_contacts WHERE profile_id = 'prof_org1_p2'", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(post_vip.next().await.unwrap().unwrap().get::<String>(0).unwrap(), "Approved VIP Gold");

        // 3. Test Org 2 Profile 3: 5 consecutive failures trigger auto-pause (`is_active = 0`)
        let flow_bad = json!([
            { "id": "bad1", "type": "action", "action": "nonexistent_tool_xyz", "args": {} }
        ]);
        conn3
            .execute(
                "INSERT INTO agents (id, profile_id, name, role, domain, mode, provider, model, approval_mode, \
                 flow_steps, trigger_type, trigger_config, is_active, is_published, is_archived, is_bot) \
                 VALUES ('auto_p3_fail', 'prof_org2_p3', 'Broken Flow', 'Automation', 'crm', 'chat', 'openrouter', 'gpt-4o', 'ask', \
                         ?1, 'manual', '{\"activated_at\":0}', 1, 0, 0, 0)",
                crate::turso_params![flow_bad.to_string()],
            )
            .await
            .unwrap();
        let agent3_row = conn3
            .query(
                &format!("SELECT {AGENT_SELECT_COLS} FROM agents WHERE id = 'auto_p3_fail'"),
                crate::turso_params![],
            )
            .await
            .unwrap()
            .next()
            .await
            .unwrap()
            .unwrap();
        let agent3 = agent_from_row(&agent3_row).unwrap();

        for _ in 0..5 {
            let err = run_local_automation_now(&conn3, "prof_org2_p3", &agent3, json!({ "kind": "manual" }))
                .await
                .unwrap_err();
            assert!(err.contains("Unknown tool"));
        }

        let mut p3_active = conn3
            .query("SELECT is_active FROM agents WHERE id = 'auto_p3_fail'", crate::turso_params![])
            .await
            .unwrap();
        assert_eq!(p3_active.next().await.unwrap().unwrap().get::<i64>(0).unwrap(), 0, "5 failures must auto-pause local automation");
    }

    fn start_mock_openai_sse_server(reply_text: &'static str) -> (String, impl Drop) {
        use std::io::{Read, Write};
        use std::net::TcpListener;

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let stop = Arc::new(std::sync::atomic::AtomicBool::new(false));
        let stop_bg = stop.clone();

        std::thread::spawn(move || {
            listener.set_nonblocking(true).ok();
            while !stop_bg.load(std::sync::atomic::Ordering::SeqCst) {
                match listener.accept() {
                    Ok((mut stream, _)) => {
                        let mut buf = [0u8; 4096];
                        let _ = stream.read(&mut buf);
                        let chunk1 = format!(
                            "data: {}\n\n",
                            json!({
                                "choices": [{ "delta": { "content": reply_text }, "finish_reason": null }]
                            })
                        );
                        let chunk2 = "data: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n";
                        let body = format!("{chunk1}{chunk2}");
                        let resp = format!(
                            "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-cache\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                            body.len(),
                            body
                        );
                        let _ = stream.write_all(resp.as_bytes());
                        let _ = stream.flush();
                    }
                    Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                        std::thread::sleep(std::time::Duration::from_millis(10));
                    }
                    Err(_) => break,
                }
            }
        });

        struct StopGuard(Arc<std::sync::atomic::AtomicBool>);
        impl Drop for StopGuard {
            fn drop(&mut self) {
                self.0.store(true, std::sync::atomic::Ordering::SeqCst);
            }
        }
        (format!("http://127.0.0.1:{port}/v1/chat/completions"), StopGuard(stop))
    }

    struct TursoDevGuard {
        child: std::process::Child,
        db_file: std::path::PathBuf,
    }
    impl Drop for TursoDevGuard {
        fn drop(&mut self) {
            let _ = self.child.kill();
            let _ = self.child.wait();
            let _ = std::fs::remove_file(&self.db_file);
        }
    }

    async fn start_local_turso_dev_server() -> Option<(String, String, TursoDevGuard)> {
        let turso_bin = if std::path::Path::new("/opt/homebrew/bin/turso").exists() {
            "/opt/homebrew/bin/turso"
        } else {
            "turso"
        };
        let probe = std::net::TcpListener::bind("127.0.0.1:0").ok()?;
        let port = probe.local_addr().ok()?.port();
        drop(probe);

        let db_file = std::env::temp_dir().join(format!("bk_turso_phase1_{}.db", Uuid::new_v4()));
        let child = std::process::Command::new(turso_bin)
            .args([
                "dev",
                "-p",
                &port.to_string(),
                "-f",
                &db_file.to_string_lossy(),
            ])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn()
            .ok()?;
        let guard = TursoDevGuard { child, db_file };

        let url = format!("http://127.0.0.1:{port}");
        let client = reqwest::Client::new();
        for _ in 0..80 {
            if let Ok(r) = client.get(format!("{url}/health")).send().await {
                if r.status().is_success() {
                    return Some((url, "local-dev".to_string(), guard));
                }
            }
            tokio::time::sleep(std::time::Duration::from_millis(100)).await;
        }
        None
    }

    async fn run_phase1_verification_suite(url: &str, token: &str, label: &str) {
        use std::sync::atomic::{AtomicUsize, Ordering};
        use tokio::io::{AsyncReadExt, AsyncWriteExt};

        let user_db = UserDb::connect(url, token).await.unwrap();
        provision_user_database(&user_db).await.unwrap();
        let conn = user_db.conn().unwrap();
        ensure_agents_bot_schema(&conn).await;
        for stmt in crate::db::schema::inbox::INBOX_SCHEMA {
            let _ = conn.execute(*stmt, crate::turso_params![]).await;
        }

        let pid = format!("prof_p1_{label}");
        conn.execute(
            "INSERT OR IGNORE INTO profiles (id, user_id, slug, title) VALUES (?1, 'usr_p1', ?1, ?1)",
            crate::turso_params![pid.clone()],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT OR IGNORE INTO settings (id, profile_id, timezone) VALUES (?1, ?2, 'UTC')",
            crate::turso_params![format!("set_{pid}"), pid.clone()],
        )
        .await
        .unwrap();

        // A. No-Worker activation validation
        assert!(crate::commands::agents::automations::validate_activation_target_supported(0, "cron").is_ok());
        assert!(crate::commands::agents::automations::validate_activation_target_supported(0, "event").is_ok());
        assert!(crate::commands::agents::automations::validate_activation_target_supported(0, "manual").is_ok());
        let wh_err = crate::commands::agents::automations::validate_activation_target_supported(0, "webhook").unwrap_err();
        assert!(wh_err.contains("Cloudflare Worker"));
        assert!(crate::commands::agents::automations::validate_activation_target_supported(1, "webhook").is_ok());

        // B. Two concurrent runners on one slot + CAS next_run_at advance + full execution (no stranded running routine_)
        let now = chrono::Utc::now().timestamp();
        let slot_ts = now - 60;
        let future_ts = now + 900;
        let conc_steps = json!([
            { "id": "conc_task", "type": "action", "action": "crm.create_task", "args": { "title": "Slot won task" } }
        ]);
        conn.execute(
            "INSERT INTO agents (id, profile_id, name, role, domain, mode, provider, model, approval_mode, \
             flow_steps, trigger_type, schedule_cron, schedule_tz, next_run_at, is_active, is_published, is_archived, is_bot) \
             VALUES ('auto_conc', ?1, 'Concurrent Slot Check', 'Automation', 'crm', 'chat', 'openrouter', 'gpt-4o', 'ask', \
                     ?2, 'cron', '*/15 * * * *', 'UTC', ?3, 1, 0, 0, 0)",
            crate::turso_params![pid.clone(), conc_steps.to_string(), slot_ts],
        )
        .await
        .unwrap();

        let (c_a, c_b) = tokio::join!(
            crate::commands::agents::bots::claim_due_local_cron_slot(
                &conn, &pid, "auto_conc", slot_ts, "Conc A", "Run A", Some(future_ts)
            ),
            crate::commands::agents::bots::claim_due_local_cron_slot(
                &conn, &pid, "auto_conc", slot_ts, "Conc B", "Run B", Some(future_ts)
            )
        );
        let won_ids: Vec<String> = [c_a.unwrap(), c_b.unwrap()].into_iter().flatten().collect();
        assert_eq!(won_ids.len(), 1, "[{label}] Exactly ONE concurrent runner may claim slot");

        let conc_row = conn
            .query(
                &format!("SELECT {AGENT_SELECT_COLS} FROM agents WHERE id = 'auto_conc'"),
                crate::turso_params![],
            )
            .await
            .unwrap()
            .next()
            .await
            .unwrap()
            .unwrap();
        let conc_agent = agent_from_row(&conc_row).unwrap();
        let (conc_status, _) = run_claimed_local_automation_task(
            &conn,
            &pid,
            &conc_agent,
            &won_ids[0],
            json!({ "kind": "cron", "slotTs": slot_ts }),
        )
        .await
        .unwrap();
        assert_eq!(conc_status, "completed", "[{label}] Claimed routine_ task must finish cleanly");

        // Also test CRM/Inbox/Social atomic interval lease prevents concurrent double-tick
        let (l_a, l_b) = tokio::join!(
            crate::commands::crm_agent::try_claim_interval_lease(&conn, &pid, "crm.last_run_at", 900, now),
            crate::commands::crm_agent::try_claim_interval_lease(&conn, &pid, "crm.last_run_at", 900, now)
        );
        assert_eq!([l_a, l_b].into_iter().filter(|x| *x).count(), 1, "[{label}] Interval lease must allow only 1 device");

        // C. Long delay (>30s -> 2 hours) MUST NOT shorten; resumes atomically once due
        let (mock_url, _mock_guard) = start_mock_openai_sse_server("Follow-up drafted for Enterprise Lead");
        let flow_delay_and_ai = json!([
            { "id": "d1", "type": "delay", "duration": "2 hours" },
            { "id": "ai1", "type": "ai", "provider": "test_mock", "model": mock_url, "prompt": "Draft note for {{trigger.data.email}}" },
            { "id": "c_after", "type": "action", "action": "crm.create_contact", "args": { "name": "Delayed AI Lead", "email": "{{trigger.data.email}}", "notes": "{{steps.ai1.text}}" } }
        ]);
        conn.execute(
            "INSERT INTO agents (id, profile_id, name, role, domain, mode, provider, model, approval_mode, \
             flow_steps, trigger_type, trigger_config, is_active, is_published, is_archived, is_bot) \
             VALUES ('auto_delay_ai', ?1, 'Delay+AI Event', 'Automation', 'crm', 'chat', 'test_mock', ?2, 'ask', \
                     ?3, 'event', '{\"event\":\"lead_created\"}', 1, 0, 0, 0)",
            crate::turso_params![pid.clone(), mock_url.clone(), flow_delay_and_ai.to_string()],
        )
        .await
        .unwrap();

        let agent_delay_row = conn
            .query(
                &format!("SELECT {AGENT_SELECT_COLS} FROM agents WHERE id = 'auto_delay_ai'"),
                crate::turso_params![],
            )
            .await
            .unwrap()
            .next()
            .await
            .unwrap()
            .unwrap();
        let agent_delay = agent_from_row(&agent_delay_row).unwrap();

        // Trigger event flow -> pauses at 'delayed' with next_run_at ~ now + 7200 (never 30s!)
        let (tid_delay, st_delay, _) = run_local_automation_now(
            &conn,
            &pid,
            &agent_delay,
            json!({ "kind": "event", "event": "lead_created", "data": { "email": "delay-ai@acme.com" } }),
        )
        .await
        .unwrap();
        assert_eq!(st_delay, "delayed");

        let mut d_check = conn
            .query("SELECT status, next_run_at FROM agent_tasks WHERE id = ?1", crate::turso_params![tid_delay.clone()])
            .await
            .unwrap();
        let d_row = d_check.next().await.unwrap().unwrap();
        assert_eq!(d_row.get::<String>(0).unwrap(), "delayed");
        let saved_resume_at = d_row.get::<i64>(1).unwrap();
        assert!(saved_resume_at >= now + 7100, "[{label}] 2h delay must NOT be shortened (got next_run_at={saved_resume_at}, now={now})");

        // Advance next_run_at into past and race two concurrent tick_due_delayed_local_tasks -> only 1 resumes
        conn.execute(
            "UPDATE agent_tasks SET next_run_at = ?1 WHERE id = ?2",
            crate::turso_params![now - 5, tid_delay.clone()],
        )
        .await
        .unwrap();
        let (r_a, r_b) = tokio::join!(
            tick_due_delayed_local_tasks(&conn, &pid),
            tick_due_delayed_local_tasks(&conn, &pid)
        );
        assert_eq!(r_a + r_b, 1, "[{label}] Delayed resume must run exactly once across concurrent callers");

        // Verify AI step output populated contact note cleanly
        let mut lead_q = conn
            .query("SELECT id, email, notes FROM crm_contacts WHERE profile_id = ?1 AND email = 'delay-ai@acme.com'", crate::turso_params![pid.clone()])
            .await
            .unwrap();
        let lr = lead_q.next().await.unwrap().expect("Delayed + AI flow should create contact");
        assert_eq!(lr.get::<String>(2).unwrap(), "Follow-up drafted for Enterprise Lead");

        // D. Kill mid-send recovery: stale running task with inflight send NEVER auto re-sends -> awaiting_approval
        let stale_ts = now - 900;
        let inflight_input = json!({
            "kind": "local_flow_inflight_send",
            "pendingAction": {
                "stepId": "send1",
                "stepName": "send1",
                "action": "invoice_send",
                "args": { "invoice_id": "inv_999" }
            },
            "scope": { "trigger": { "kind": "cron" }, "steps": {} },
            "remainingSteps": []
        });
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, workflow_instance_id, title, input, output, status, task_type, started_at, created_at, updated_at) \
             VALUES ('task_mid_kill', 'auto_conc', ?1, 'local-kill-test', 'Run mid-send', ?2, '[]', 'running', 'automation', ?3, ?3, ?3)",
            crate::turso_params![pid.clone(), inflight_input.to_string(), stale_ts],
        )
        .await
        .unwrap();

        let expired_cnt = expire_stale_local_running_tasks(&conn, &pid).await;
        assert_eq!(expired_cnt, 1);

        let mut kill_q = conn
            .query("SELECT status, task_type, input, output FROM agent_tasks WHERE id = 'task_mid_kill'", crate::turso_params![])
            .await
            .unwrap();
        let kr = kill_q.next().await.unwrap().unwrap();
        assert_eq!(kr.get::<String>(0).unwrap(), "awaiting_approval");
        assert_eq!(kr.get::<String>(1).unwrap(), "automation_approval");
        let kr_input: Value = serde_json::from_str(&kr.get::<String>(2).unwrap()).unwrap();
        assert_eq!(kr_input["uncertainSend"], json!(true));

        // Reject uncertain send -> marked rejected without re-sending
        let rej = resolve_local_flow_approval(&conn, &pid, "task_mid_kill", false, Some("Already sent manually".into()))
            .await
            .unwrap()
            .unwrap();
        assert_eq!(rej["status"], json!("rejected"));

        // E. Inbox send race (`inbox_flush_scheduled` vs `inbox_flush_send_auto`) + stuck `sending` recovery (NEVER auto-resend) + exact send count = 1
        let send_counter = Arc::new(AtomicUsize::new(0));
        let send_counter_srv = send_counter.clone();
        let email_listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let email_addr = email_listener.local_addr().unwrap();
        let email_srv_handle = tokio::spawn(async move {
            loop {
                let Ok((mut sock, _)) = email_listener.accept().await else {
                    break;
                };
                let sc = send_counter_srv.clone();
                tokio::spawn(async move {
                    let mut buf = vec![0u8; 8192];
                    let _ = sock.read(&mut buf).await;
                    let n = sc.fetch_add(1, Ordering::SeqCst) + 1;
                    tokio::time::sleep(std::time::Duration::from_millis(60)).await;
                    let body = format!("{{\"success\":true,\"result\":{{\"id\":\"cf_msg_{n}\"}}}}");
                    let reply = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    let _ = sock.write_all(reply.as_bytes()).await;
                });
            }
        });

        let cf_extra = json!({ "account_id": format!("test_http::acc_1::http://{email_addr}") }).to_string();
        conn.execute(
            "INSERT INTO connections (id, profile_id, name, service, access_token, extra, is_active, created_at, updated_at) \
             VALUES ('conn_cf', ?1, 'CF Test', 'cloudflare', 'tok_test', ?2, 1, ?3, ?3)",
            crate::turso_params![pid.clone(), cf_extra, now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_mailboxes \
             (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, address, send_provider, send_connection_id, daily_send_cap, is_active, created_at, updated_at) \
             VALUES ('mb_auto', ?1, 'hosted', 'agent', 'send_auto', 'open', 'allowlist', 'bot@acme.test', 'cf_email', 'conn_cf', 100, 1, ?2, ?2)",
            crate::turso_params![pid.clone(), now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_address_rules (id, profile_id, mailbox_id, pattern, direction, action, reason, source, created_at, updated_at) \
             VALUES ('rule_allow_lead', ?1, 'mb_auto', 'lead@acme.test', 'out', 'allow', 'manual', 'manual', ?2, ?2)",
            crate::turso_params![pid.clone(), now],
        )
        .await
        .unwrap();

        // 1) Due agent-authored scheduled message on send_auto+allowlist mailbox (raced by both flushers)
        conn.execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, send_after, send_error, screen_status, received_at, created_at, updated_at) \
             VALUES ('msg_sched_race', ?1, 'mb_auto', 'mb_auto', 'msg_sched_race', 'out', 'agent', 'bot@acme.test', '[\"lead@acme.test\"]', 'Scheduled Note', 'Hello once!', 'ready', 'scheduled', ?2, NULL, 'clean', ?2, ?2, ?2)",
            crate::turso_params![pid.clone(), now - 30],
        )
        .await
        .unwrap();
        // 2) Message crashed mid-dispatch (stuck in 'sending' with '__dispatching:auto', stale > 600s) -> must fail, NEVER re-send
        conn.execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, send_after, send_error, screen_status, received_at, created_at, updated_at) \
             VALUES ('msg_stuck_dispatch', ?1, 'mb_auto', 'mb_auto', 'msg_stuck_dispatch', 'out', 'agent', 'bot@acme.test', '[\"lead@acme.test\"]', 'Interrupted Send', 'Do not double send', 'ready', 'sending', NULL, '__dispatching:auto', 'clean', ?2, ?2, ?2)",
            crate::turso_params![pid.clone(), stale_ts],
        )
        .await
        .unwrap();
        // 3) Legacy message stuck in 'sending' without __dispatching prefix (stale > 600s) -> must also fail, NEVER re-send
        conn.execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, send_after, send_error, screen_status, received_at, created_at, updated_at) \
             VALUES ('msg_stuck_legacy', ?1, 'mb_auto', 'mb_auto', 'msg_stuck_legacy', 'out', 'agent', 'bot@acme.test', '[\"lead@acme.test\"]', 'Legacy Stuck Send', 'Do not re-send', 'ready', 'sending', ?2, NULL, 'clean', ?2, ?2, ?2)",
            crate::turso_params![pid.clone(), stale_ts],
        )
        .await
        .unwrap();

        let (sched_res, auto_res) = tokio::join!(
            crate::commands::inbox::provider::inbox_flush_scheduled_internal(&conn, &pid),
            crate::commands::inbox::provider::inbox_flush_send_auto_internal(&conn, &pid)
        );
        assert_eq!(sched_res.unwrap(), 1, "[{label}] Scheduled flush should send exactly 1 message");
        assert_eq!(auto_res.unwrap(), 0, "[{label}] send_auto must NOT claim scheduled/in-flight/stuck messages");

        // Second flush pass must STILL send 0 more (total remains 1)
        let r2_sched = crate::commands::inbox::provider::inbox_flush_scheduled_internal(&conn, &pid).await.unwrap();
        let r2_auto = crate::commands::inbox::provider::inbox_flush_send_auto_internal(&conn, &pid).await.unwrap();
        assert_eq!(r2_sched + r2_auto, 0);
        let total_http_sends = send_counter.load(Ordering::SeqCst);
        assert_eq!(total_http_sends, 1, "[{label}] Total email sends across flush race + stale recovery must be EXACTLY 1");
        email_srv_handle.abort();

        // F. Live run > 600s heartbeat protects active task from stale expiry, then expires when dropped
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, workflow_instance_id, title, input, output, status, task_type, started_at, created_at, updated_at) \
             VALUES ('task_live_hb', 'auto_conc', ?1, 'local-live-hb', 'Long Live AI Task', '{}', '[]', 'running', 'automation', ?2, ?2, ?2)",
            crate::turso_params![pid.clone(), stale_ts],
        )
        .await
        .unwrap();
        {
            let _hb = spawn_task_heartbeat(&conn, &pid, "task_live_hb", std::time::Duration::from_millis(60));
            tokio::time::sleep(std::time::Duration::from_millis(220)).await;
            let live_exp = expire_stale_local_running_tasks(&conn, &pid).await;
            assert_eq!(live_exp, 0, "[{label}] Active heartbeat must keep live running task from expiring");
            let mut alive_q = conn
                .query(
                    "SELECT status, updated_at FROM agent_tasks WHERE id = 'task_live_hb'",
                    crate::turso_params![],
                )
                .await
                .unwrap();
            let ar = alive_q.next().await.unwrap().unwrap();
            let alive_status = ar.get::<String>(0).unwrap();
            let alive_upd = ar.get::<i64>(1).unwrap();
            assert_eq!(alive_status, "running");
            assert!(alive_upd > now - 600, "[{label}] Heartbeat must push updated_at past stale cutoff");
            println!(
                "=== [{label}] task_live_hb while heartbeat active === id=task_live_hb status={} updated_at={} cutoff={}",
                alive_status,
                alive_upd,
                now - STALE_RUNNING_SECS,
            );
        }
        // Simulate process crash after heartbeat drops -> stale task must expire cleanly to 'failed'
        conn.execute(
            "UPDATE agent_tasks SET updated_at = ?1 WHERE id = 'task_live_hb'",
            crate::turso_params![stale_ts],
        )
        .await
        .unwrap();
        assert_eq!(expire_stale_local_running_tasks(&conn, &pid).await, 1);

        // G. Cloud Worker parity: canonical `cron-{agentId}-{slotTs}` + shared `crm_config` snooze lease + `rule-%` triage exclusion
        let worker_slot = now + 300;
        let worker_inst = format!("cron-auto_conc-{worker_slot}");
        let worker_idem = format!("cron-auto_conc-{worker_slot}");
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, workflow_instance_id, title, input, status, task_type, idempotency_key, completed_at, created_at, updated_at) \
             VALUES (?1, 'auto_conc', ?2, ?1, 'Worker Slot Claim', '{}', 'completed', 'automation', ?3, ?4, ?4, ?4)",
            crate::turso_params![worker_inst, pid.clone(), worker_idem, now],
        )
        .await
        .unwrap();
        let app_claim_after_worker = crate::commands::agents::bots::claim_due_local_cron_slot(
            &conn, &pid, "auto_conc", worker_slot, "App Retry", "Prompt", Some(worker_slot + 900),
        )
        .await
        .unwrap();
        assert!(app_claim_after_worker.is_none(), "[{label}] App must not double-claim canonical Worker cron slot");

        // Shared snooze lease: Worker claim blocks app claim within 270s window
        assert!(crate::commands::crm_agent::try_claim_interval_lease(&conn, &pid, "inbox.snooze_wake_last_run_at", 270, now).await);
        assert!(!crate::commands::crm_agent::try_claim_interval_lease(&conn, &pid, "inbox.snooze_wake_last_run_at", 270, now + 10).await);

        // App pending triage skips Cloud Worker `rule-%` tasks
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, workflow_instance_id, title, input, status, task_type, created_at, updated_at) \
             VALUES ('rule-r1-msg1', 'inbox_triage', ?1, 'rule-r1-msg1', 'Worker Triage', '{}', 'pending', 'inbox_triage', ?2, ?2)",
            crate::turso_params![pid.clone(), now],
        )
        .await
        .unwrap();
        let app_triage_ran = crate::commands::inbox::agent::process_pending_rule_and_triage_tasks(&conn, &pid).await.unwrap();
        assert_eq!(app_triage_ran, 0, "[{label}] App must not double-run Cloud Worker rule-% triage tasks");

        // Print rows for verification audit
        println!("=== [{label}] inbox send_count={total_http_sends} inbox_messages rows ===");
        let mut print_msgs = conn
            .query(
                "SELECT id, send_status, send_after, send_error FROM inbox_messages WHERE profile_id = ?1 ORDER BY id ASC",
                crate::turso_params![pid.clone()],
            )
            .await
            .unwrap();
        while let Some(r) = print_msgs.next().await.unwrap() {
            println!(
                "inbox_msg id={} send_status={:?} send_after={:?} send_error={:?}",
                r.get::<String>(0).unwrap_or_default(),
                r.get::<Option<String>>(1).unwrap_or(None),
                r.get::<Option<i64>>(2).unwrap_or(None),
                r.get::<Option<String>>(3).unwrap_or(None),
            );
        }

        println!("=== [{label}] crm_config lease rows ===");
        let mut print_cfg = conn
            .query(
                "SELECT config_key, config_val FROM crm_config WHERE profile_id = ?1 ORDER BY config_key ASC",
                crate::turso_params![pid.clone()],
            )
            .await
            .unwrap();
        while let Some(r) = print_cfg.next().await.unwrap() {
            println!(
                "crm_config key={} val={}",
                r.get::<String>(0).unwrap_or_default(),
                r.get::<String>(1).unwrap_or_default(),
            );
        }

        println!("=== [{label}] agent_tasks rows ===");
        let mut print_tasks = conn
            .query(
                "SELECT id, agent_id, status, task_type, idempotency_key, next_run_at, completed_at FROM agent_tasks WHERE profile_id = ?1 ORDER BY created_at ASC, id ASC",
                crate::turso_params![pid.clone()],
            )
            .await
            .unwrap();
        while let Some(r) = print_tasks.next().await.unwrap() {
            println!(
                "task id={} agent={} status={} type={} idem={:?} next_run_at={:?} completed_at={:?}",
                r.get::<String>(0).unwrap_or_default(),
                r.get::<String>(1).unwrap_or_default(),
                r.get::<String>(2).unwrap_or_default(),
                r.get::<Option<String>>(3).unwrap_or(None).unwrap_or_default(),
                r.get::<Option<String>>(4).unwrap_or(None),
                r.get::<Option<i64>>(5).unwrap_or(None),
                r.get::<Option<i64>>(6).unwrap_or(None),
            );
        }

        println!("=== [{label}] crm_contacts rows ===");
        let mut print_contacts = conn
            .query(
                "SELECT id, email, notes FROM crm_contacts WHERE profile_id = ?1",
                crate::turso_params![pid.clone()],
            )
            .await
            .unwrap();
        while let Some(r) = print_contacts.next().await.unwrap() {
            println!(
                "contact id={} email={:?} notes={:?}",
                r.get::<String>(0).unwrap_or_default(),
                r.get::<Option<String>>(1).unwrap_or(None),
                r.get::<Option<String>>(2).unwrap_or(None),
            );
        }
    }

    #[tokio::test]
    async fn test_phase1_verification_sqlite_and_real_turso() {
        // 1. SQLite pipeline server
        let srv = start_sqlite_pipeline_server();
        run_phase1_verification_suite(&format!("http://127.0.0.1:{}", srv.port), "test", "sqlite").await;

        // 2. Real Turso DB (TURSO_TEST_DATABASE_URL/AUTH_TOKEN if set, else local `turso dev` sqld server)
        if let (Ok(u), Ok(t)) = (
            std::env::var("TURSO_TEST_DATABASE_URL"),
            std::env::var("TURSO_TEST_AUTH_TOKEN"),
        ) {
            if !u.trim().is_empty() {
                run_phase1_verification_suite(u.trim(), t.trim(), "turso_remote").await;
                return;
            }
        }
        if let Some((t_url, t_tok, _turso_guard)) = start_local_turso_dev_server().await {
            run_phase1_verification_suite(&t_url, &t_tok, "turso_dev_sqld").await;
        } else {
            panic!("Real Turso server (turso dev or TURSO_TEST_DATABASE_URL) is required for Phase 1 verification");
        }
    }

    async fn run_phase2_verification_suite(url: &str, token: &str, label: &str) {
        let user_db = UserDb::connect(url, token).await.unwrap();
        provision_user_database(&user_db).await.unwrap();
        let conn = user_db.conn().unwrap();
        ensure_agents_bot_schema(&conn).await;
        for stmt in crate::db::schema::inbox::INBOX_SCHEMA {
            let _ = conn.execute(*stmt, crate::turso_params![]).await;
        }
        for stmt in crate::db::schema::social::SCHEMA_SQL {
            let _ = conn.execute(*stmt, crate::turso_params![]).await;
        }
        for stmt in crate::db::schema::shop::SHOP_SCHEMA {
            let _ = conn.execute(*stmt, crate::turso_params![]).await;
        }
        for stmt in crate::db::schema::shop_ops::SHOP_OPS_SCHEMA {
            let _ = conn.execute(*stmt, crate::turso_params![]).await;
        }

        let pid = format!("prof_p2_{label}");
        let now = chrono::Utc::now().timestamp();
        conn.execute(
            "INSERT OR IGNORE INTO profiles (id, user_id, slug, title) VALUES (?1, 'usr_p2', ?1, ?1)",
            crate::turso_params![pid.clone()],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT OR IGNORE INTO settings (id, profile_id, timezone) VALUES (?1, ?2, 'UTC')",
            crate::turso_params![format!("set_{pid}"), pid.clone()],
        )
        .await
        .unwrap();

        // 1. Non-overlapping ticks guarantee: holding DOMAIN_BG_TICK_LOCK skips overlapping tick immediately
        {
            let _held = crate::domain_bg_tick_lock_for_test().lock().await;
            let empty_state = Arc::new(crate::AppState::new_empty());
            let ran = crate::tick_domain_background_jobs_if_due(&empty_state).await;
            assert!(!ran, "[{label}] Overlapping boot/resume/interval tick must return false without blocking");
        }

        // 2. Several missed slots of one routine (e.g. 12 missed 15-min slots = 3 hours) run ONCE & advance next_run_at > now
        let missed_slot = now - 10_800;
        let missed_steps = json!([
            { "id": "catchup_task", "type": "action", "action": "crm.create_task", "args": { "title": "Missed catchup task" } }
        ]);
        conn.execute(
            "INSERT INTO agents (id, profile_id, name, role, domain, mode, provider, model, approval_mode, \
             flow_steps, trigger_type, schedule_cron, schedule_tz, next_run_at, is_active, is_published, is_archived, is_bot) \
             VALUES ('auto_missed', ?1, 'Missed Slots Catchup', 'Automation', 'crm', 'chat', 'openrouter', 'gpt-4o', 'ask', \
                     ?2, 'cron', '*/15 * * * *', 'UTC', ?3, 1, 0, 0, 0)",
            crate::turso_params![pid.clone(), missed_steps.to_string(), missed_slot],
        )
        .await
        .unwrap();

        let empty_state = Arc::new(crate::AppState::new_empty());
        let mut total_claims = 0usize;
        for _ in 0..3 {
            let mut due_q = conn
                .query(
                    &format!(
                        "SELECT {AGENT_SELECT_COLS} FROM agents \
                         WHERE id = 'auto_missed' AND profile_id = ?1 AND next_run_at IS NOT NULL AND next_run_at <= ?2"
                    ),
                    crate::turso_params![pid.clone(), now],
                )
                .await
                .unwrap();
            if let Some(r) = due_q.next().await.unwrap() {
                let ag = agent_from_row(&r).unwrap();
                let s_ts = ag.next_run_at.unwrap();
                let next_future = crate::commands::agents::automations::compute_next_cron_run(
                    &empty_state, &conn, &pid, "*/15 * * * *", "UTC", now.max(s_ts),
                )
                .await;
                assert!(next_future.unwrap_or(0) > now);
                if let Some(tid) = crate::commands::agents::bots::claim_due_local_cron_slot(
                    &conn, &pid, &ag.id, s_ts, "Missed Slots Catchup", "Catchup", next_future,
                )
                .await
                .unwrap()
                {
                    total_claims += 1;
                    let (st, _) = run_claimed_local_automation_task(
                        &conn, &pid, &ag, &tid, json!({ "kind": "cron", "slotTs": s_ts }),
                    )
                    .await
                    .unwrap();
                    assert_eq!(st, "completed");
                }
            }
        }
        assert_eq!(total_claims, 1, "[{label}] Multiple missed slots must collapse into 1 catch-up run");

        // 3. Scheduled Inbox email > 2 hours late goes to approval (never auto-sends), then approve once
        let email_sends = Arc::new(std::sync::atomic::AtomicUsize::new(0));
        let email_sends_srv = email_sends.clone();
        let email_listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let email_addr = email_listener.local_addr().unwrap();
        let email_srv_handle = tokio::spawn(async move {
            use tokio::io::{AsyncReadExt, AsyncWriteExt};
            loop {
                let Ok((mut sock, _)) = email_listener.accept().await else {
                    break;
                };
                let sc = email_sends_srv.clone();
                tokio::spawn(async move {
                    let mut buf = vec![0u8; 8192];
                    let _ = sock.read(&mut buf).await;
                    let n = sc.fetch_add(1, std::sync::atomic::Ordering::SeqCst) + 1;
                    let body = format!("{{\"success\":true,\"result\":{{\"id\":\"cf_late_ok_{n}\"}}}}");
                    let reply = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    let _ = sock.write_all(reply.as_bytes()).await;
                });
            }
        });
        let cf_extra = json!({ "account_id": format!("test_http::acc_p2::http://{email_addr}") }).to_string();
        conn.execute(
            "INSERT INTO connections (id, profile_id, name, service, access_token, extra, is_active, created_at, updated_at) \
             VALUES ('conn_cf_p2', ?1, 'CF P2', 'cloudflare', 'tok_p2', ?2, 1, ?3, ?3)",
            crate::turso_params![pid.clone(), cf_extra, now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO inbox_mailboxes \
             (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, address, send_provider, send_connection_id, daily_send_cap, is_active, created_at, updated_at) \
             VALUES ('mb_p2', ?1, 'hosted', 'general', 'draft', 'open', 'open', 'owner@acme.test', 'cf_email', 'conn_cf_p2', 50, 1, ?2, ?2)",
            crate::turso_params![pid.clone(), now],
        )
        .await
        .unwrap();
        let late_email_ts = now - 7_500;
        conn.execute(
            "INSERT INTO inbox_messages \
             (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, subject, body_text, body_status, send_status, send_after, send_error, screen_status, received_at, created_at, updated_at) \
             VALUES ('msg_late_2h', ?1, 'mb_p2', 'mb_p2', 'msg_late_2h', 'out', 'human', 'owner@acme.test', '[\"vip@acme.test\"]', 'Late Promo', 'Hello', 'ready', 'scheduled', ?2, NULL, 'clean', ?2, ?2, ?2)",
            crate::turso_params![pid.clone(), late_email_ts],
        )
        .await
        .unwrap();
        let sent_late = crate::commands::inbox::provider::inbox_flush_scheduled_internal(&conn, &pid).await.unwrap();
        assert_eq!(sent_late, 0, "[{label}] Email > 2h late must NOT send automatically");
        assert_eq!(email_sends.load(std::sync::atomic::Ordering::SeqCst), 0);

        // Approve late email -> sends ONCE and never returns to approval
        let email_task_id: String = conn
            .query(
                "SELECT id FROM agent_tasks WHERE profile_id = ?1 AND agent_id = 'inbox' AND source_id = 'msg_late_2h' AND status = 'awaiting_approval' LIMIT 1",
                crate::turso_params![pid.clone()],
            )
            .await
            .unwrap()
            .next()
            .await
            .unwrap()
            .unwrap()
            .get(0)
            .unwrap();
        let inb_res = crate::commands::inbox::agent::resolve_inbox_approval_internal(&conn, &pid, &email_task_id, true, None)
            .await
            .unwrap();
        assert_eq!(inb_res["result"]["ready_to_send"], json!(true));
        let sent_msg = crate::commands::inbox::provider::inbox_send_by_id_internal(&conn, &pid, "msg_late_2h", None)
            .await
            .unwrap();
        assert_eq!(sent_msg.send_status.as_deref(), Some("sent"));
        assert_eq!(email_sends.load(std::sync::atomic::Ordering::SeqCst), 1, "[{label}] Approved late email must send exactly ONCE");
        assert_eq!(crate::commands::inbox::provider::inbox_flush_scheduled_internal(&conn, &pid).await.unwrap(), 0);
        assert!(crate::commands::inbox::agent::resolve_inbox_approval_internal(&conn, &pid, &email_task_id, true, None).await.is_err());
        email_srv_handle.abort();

        // 4. Scheduled Social post > 2 hours late goes to approval (never auto-publishes), then approve once
        let social_posts_sent = Arc::new(std::sync::atomic::AtomicUsize::new(0));
        let social_posts_srv = social_posts_sent.clone();
        let social_listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let social_addr = social_listener.local_addr().unwrap();
        let social_srv_handle = tokio::spawn(async move {
            use tokio::io::{AsyncReadExt, AsyncWriteExt};
            loop {
                let Ok((mut sock, _)) = social_listener.accept().await else {
                    break;
                };
                let sc = social_posts_srv.clone();
                tokio::spawn(async move {
                    let mut buf = vec![0u8; 8192];
                    let _ = sock.read(&mut buf).await;
                    let n = sc.fetch_add(1, std::sync::atomic::Ordering::SeqCst) + 1;
                    let body = format!("{{\"ok\":true,\"id\":\"tw_{n}\"}}");
                    let reply = format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    let _ = sock.write_all(reply.as_bytes()).await;
                });
            }
        });
        conn.execute(
            "INSERT INTO connections (id, profile_id, name, service, access_token, is_active, created_at, updated_at) \
             VALUES ('conn_comp_p2', ?1, 'Composio P2', 'composio', 'comp_tok_p2', 1, ?2, ?2)",
            crate::turso_params![pid.clone(), now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO social_accounts (id, profile_id, platform, platform_username, is_connected, is_active, created_at, updated_at) \
             VALUES ('acc_tw', ?1, 'twitter', 'acme', 1, 1, ?2, ?2)",
            crate::turso_params![pid.clone(), now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO social_account_connections (social_account_id, connection_id, external_account_id, is_primary, created_at) \
             VALUES ('acc_tw', 'conn_comp_p2', ?1, 1, ?2)",
            crate::turso_params![format!("test_http::http://{social_addr}/publish"), now],
        )
        .await
        .unwrap();

        let late_post_ts = now - 8_000;
        conn.execute(
            "INSERT INTO social_posts \
             (id, profile_id, account_id, platform, content, status, approval_status, scheduled_via, scheduled_for, created_at, updated_at) \
             VALUES ('sp_late_2h', ?1, 'acc_tw', 'twitter', 'Late promo tweet', 'scheduled', 'auto_sent', 'composio', ?2, ?2, ?2)",
            crate::turso_params![pid.clone(), late_post_ts],
        )
        .await
        .unwrap();
        let (pub_cnt, appr_cnt) = crate::commands::social::agent::tick_scheduled_composio_social_posts(&conn, &pid, now).await;
        assert_eq!((pub_cnt, appr_cnt), (0, 1), "[{label}] Social post > 2h late must move to approval");
        assert_eq!(social_posts_sent.load(std::sync::atomic::Ordering::SeqCst), 0);

        let social_task_id: String = conn
            .query(
                "SELECT id FROM agent_tasks WHERE profile_id = ?1 AND agent_id = 'social' AND source_id = 'sp_late_2h' AND status = 'awaiting_approval' LIMIT 1",
                crate::turso_params![pid.clone()],
            )
            .await
            .unwrap()
            .next()
            .await
            .unwrap()
            .unwrap()
            .get(0)
            .unwrap();
        let soc_res = crate::commands::social::agent::resolve_social_approval_internal(&conn, &pid, &social_task_id, true, None)
            .await
            .unwrap();
        assert_eq!(soc_res["status"], json!("approved"));
        assert_eq!(soc_res["result"]["status"], json!("published"));
        assert_eq!(social_posts_sent.load(std::sync::atomic::Ordering::SeqCst), 1, "[{label}] Approved late social post must publish exactly ONCE");
        assert_eq!(crate::commands::social::agent::tick_scheduled_composio_social_posts(&conn, &pid, now).await, (0, 0));
        assert!(crate::commands::social::agent::resolve_social_approval_internal(&conn, &pid, &social_task_id, true, None).await.is_err());
        social_srv_handle.abort();

        // 5. Delayed automation > 2 hours late with send-class step goes to approval even when approval_mode='auto', then approve once
        conn.execute(
            "INSERT INTO shop_documents (id, profile_id, doc_type, doc_number, status, grand_total, created_at, updated_at) \
             VALUES ('inv_late_1', ?1, 'invoice', 'INV-9001', 'draft', 150.0, ?2, ?2)",
            crate::turso_params![pid.clone(), now],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO agents (id, profile_id, name, role, domain, mode, provider, model, approval_mode, \
             trigger_type, is_active, is_published, is_archived, is_bot) \
             VALUES ('auto_late_delay', ?1, 'Late Delayed Auto', 'Automation', 'fin', 'chat', 'openrouter', 'gpt-4o', 'auto', \
                     'event', 1, 0, 0, 0)",
            crate::turso_params![pid.clone()],
        )
        .await
        .unwrap();
        let late_delay_input = json!({
            "kind": "local_flow_delay",
            "delayStepId": "d1",
            "resumeAt": now - 7_500,
            "gatedImmediatelyBefore": false,
            "scope": { "trigger": { "kind": "event" }, "steps": {} },
            "remainingSteps": [
                { "id": "s_late", "type": "action", "action": "invoice_send", "args": { "invoice_id": "inv_late_1" } }
            ]
        });
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, workflow_instance_id, title, input, output, status, task_type, next_run_at, created_at, updated_at) \
             VALUES ('task_late_delay', 'auto_late_delay', ?1, 'local-late-delay', 'Late Delay Run', ?2, '[]', 'delayed', 'automation', ?3, ?3, ?3)",
            crate::turso_params![pid.clone(), late_delay_input.to_string(), now - 7_500],
        )
        .await
        .unwrap();
        assert_eq!(tick_due_delayed_local_tasks(&conn, &pid).await, 1);

        let mut ld_q = conn
            .query("SELECT status, task_type, input FROM agent_tasks WHERE id = 'task_late_delay'", crate::turso_params![])
            .await
            .unwrap();
        let ld_row = ld_q.next().await.unwrap().unwrap();
        assert_eq!(ld_row.get::<String>(0).unwrap(), "awaiting_approval");
        assert_eq!(ld_row.get::<String>(1).unwrap(), "automation_approval");
        let ld_in: Value = serde_json::from_str(&ld_row.get::<String>(2).unwrap()).unwrap();
        assert_eq!(ld_in["lateSend"], json!(true));

        // Approve concurrently twice -> only ONE executes `invoice_send`, status becomes completed, never returns to approval
        let (ap_a, ap_b) = tokio::join!(
            resolve_local_flow_approval(&conn, &pid, "task_late_delay", true, None),
            resolve_local_flow_approval(&conn, &pid, "task_late_delay", true, None)
        );
        let ap_wins = [ap_a.unwrap(), ap_b.unwrap()].into_iter().flatten().count();
        assert_eq!(ap_wins, 1, "[{label}] Concurrent approval of late automation send must win only once");
        assert_eq!(tick_due_delayed_local_tasks(&conn, &pid).await, 0);

        let inv_status: String = conn
            .query("SELECT status FROM shop_documents WHERE id = 'inv_late_1'", crate::turso_params![])
            .await
            .unwrap()
            .next()
            .await
            .unwrap()
            .unwrap()
            .get(0)
            .unwrap();
        assert_eq!(inv_status, "sent");

        // Print rows for verification audit
        println!(
            "=== [{label}] Phase 2 send counts: email_send_count={} social_post_count={} inv_status={} ===",
            email_sends.load(std::sync::atomic::Ordering::SeqCst),
            social_posts_sent.load(std::sync::atomic::Ordering::SeqCst),
            inv_status,
        );
        println!("=== [{label}] Phase 2 agents rows ===");
        let mut ag_q = conn
            .query("SELECT id, next_run_at FROM agents WHERE profile_id = ?1 ORDER BY id", crate::turso_params![pid.clone()])
            .await
            .unwrap();
        while let Some(r) = ag_q.next().await.unwrap() {
            println!("agent id={} next_run_at={:?} (now={})", r.get::<String>(0).unwrap(), r.get::<Option<i64>>(1).unwrap(), now);
        }

        println!("=== [{label}] Phase 2 inbox_messages rows ===");
        let mut im_q = conn
            .query("SELECT id, send_status, send_error FROM inbox_messages WHERE profile_id = ?1 ORDER BY id", crate::turso_params![pid.clone()])
            .await
            .unwrap();
        while let Some(r) = im_q.next().await.unwrap() {
            println!("inbox_msg id={} send_status={:?} send_error={:?}", r.get::<String>(0).unwrap(), r.get::<Option<String>>(1).unwrap(), r.get::<Option<String>>(2).unwrap());
        }

        println!("=== [{label}] Phase 2 social_posts rows ===");
        let mut sp_q = conn
            .query("SELECT id, status, approval_status, error FROM social_posts WHERE profile_id = ?1 ORDER BY id", crate::turso_params![pid.clone()])
            .await
            .unwrap();
        while let Some(r) = sp_q.next().await.unwrap() {
            println!("social_post id={} status={} approval_status={} error={:?}", r.get::<String>(0).unwrap(), r.get::<String>(1).unwrap(), r.get::<String>(2).unwrap(), r.get::<Option<String>>(3).unwrap());
        }

        println!("=== [{label}] Phase 2 agent_tasks rows ===");
        let mut t_q = conn
            .query("SELECT id, agent_id, status, task_type, idempotency_key FROM agent_tasks WHERE profile_id = ?1 ORDER BY id", crate::turso_params![pid.clone()])
            .await
            .unwrap();
        while let Some(r) = t_q.next().await.unwrap() {
            println!("task id={} agent={} status={} type={:?} idem={:?}", r.get::<String>(0).unwrap(), r.get::<String>(1).unwrap(), r.get::<String>(2).unwrap(), r.get::<Option<String>>(3).unwrap(), r.get::<Option<String>>(4).unwrap());
        }
    }

    #[tokio::test]
    async fn test_phase2_verification_sqlite_and_real_turso() {
        let srv = start_sqlite_pipeline_server();
        run_phase2_verification_suite(&format!("http://127.0.0.1:{}", srv.port), "test", "sqlite").await;

        if let (Ok(u), Ok(t)) = (
            std::env::var("TURSO_TEST_DATABASE_URL"),
            std::env::var("TURSO_TEST_AUTH_TOKEN"),
        ) {
            if !u.trim().is_empty() {
                run_phase2_verification_suite(u.trim(), t.trim(), "turso_remote").await;
                return;
            }
        }
        if let Some((t_url, t_tok, _turso_guard)) = start_local_turso_dev_server().await {
            run_phase2_verification_suite(&t_url, &t_tok, "turso_dev_sqld").await;
        } else {
            panic!("Real Turso server (turso dev or TURSO_TEST_DATABASE_URL) is required for Phase 2 verification");
        }
    }

    #[tokio::test]
    async fn test_opt_in_starter_canonical_actions_execute_e2e() {
        let (_user_db, conn, _srv) = setup_provisioned_user_db("prof_optin_actions", "optin-actions").await;
        for stmt in crate::db::schema::social::SCHEMA_SQL {
            let _ = conn.execute(*stmt, crate::turso_params![]).await;
        }
        let ctx = ToolCtx {
            user_db: &conn,
            profile_id: "prof_optin_actions".to_string(),
            agent_user_id: "automation".to_string(),
            agent_name: "Starter Flow".to_string(),
            media_attachment_id: None,
            media_attachment_url: None,
        };

        assert_eq!(resolve_canonical_action_name("inbox.primary_brief"), "inbox_run_primary_brief");
        assert_eq!(resolve_canonical_action_name("inbox.daily_digest"), "inbox_run_daily_digest");
        assert_eq!(resolve_canonical_action_name("inbox.run_triage"), "inbox_run_triage");
        assert_eq!(resolve_canonical_action_name("crm.run_proactive"), "crm_run_proactive");
        assert_eq!(resolve_canonical_action_name("social.run_triage"), "social_run_triage");

        let brief_res = execute_canonical_action(
            &resolve_canonical_action_name("inbox.primary_brief"),
            json!({ "hours": 24 }),
            &ctx,
        )
        .await
        .expect("inbox.primary_brief should execute cleanly");
        assert_eq!(brief_res["thread_count"], json!(0));

        let digest_res = execute_canonical_action(
            &resolve_canonical_action_name("inbox.daily_digest"),
            json!({}),
            &ctx,
        )
        .await
        .expect("inbox.daily_digest should execute even when background digest opt-in is false");
        assert!(digest_res.get("digest").is_some());

        let triage_res = execute_canonical_action(
            &resolve_canonical_action_name("inbox.run_triage"),
            json!({ "auto_draft": false, "stale_nudges": false, "extract_proposals": false }),
            &ctx,
        )
        .await
        .expect("inbox.run_triage should execute cleanly");
        assert!(triage_res.get("triage").is_some());

        let crm_res = execute_canonical_action(
            &resolve_canonical_action_name("crm.run_proactive"),
            json!({ "job": "all" }),
            &ctx,
        )
        .await
        .expect("crm.run_proactive should execute cleanly");
        assert_eq!(crm_res["job"], json!("all"));

        let social_res = execute_canonical_action(
            &resolve_canonical_action_name("social.run_triage"),
            json!({ "daily_brief": false }),
            &ctx,
        )
        .await
        .expect("social.run_triage should execute cleanly");
        assert!(social_res.get("triage").is_some());
    }

    #[tokio::test]
    async fn test_opt_in_config_defaults_and_automation_local_trigger_output_e2e() {
        let (_user_db, conn, _srv) = setup_provisioned_user_db("prof_optin_e2e", "optin-e2e").await;
        let pid = "prof_optin_e2e";
        for stmt in crate::db::schema::domains::MY_DOMAINS_SCHEMA {
            let _ = conn.execute(*stmt, crate::turso_params![]).await;
        }
        let now = chrono::Utc::now().timestamp();
        conn.execute(
            "INSERT INTO my_domains (id, profile_id, domain, tld, expires_at, auto_renew, created_at, updated_at)
             VALUES ('dom_1', ?1, 'expiring.example.com', 'com', ?2, 0, ?3, ?3)",
            crate::turso_params![pid.to_string(), now + 10 * 86_400, now],
        )
        .await
        .unwrap();

        // 1. Verify all proactive AI / digest background keys default to opt-in (false)
        assert!(!crate::commands::crm_agent::is_opt_in_enabled(&conn, pid, "crm.proactive_enabled").await);
        assert!(!crate::commands::crm_agent::is_opt_in_enabled(&conn, pid, "inbox.digest_enabled").await);
        assert!(!crate::commands::crm_agent::is_opt_in_enabled(&conn, pid, "inbox.ai_triage_enabled").await);
        assert!(!crate::commands::crm_agent::is_opt_in_enabled(&conn, pid, "inbox.auto_draft_enabled").await);
        assert!(!crate::commands::crm_agent::is_opt_in_enabled(&conn, pid, "inbox.stale_nudges_enabled").await);
        assert!(!crate::commands::crm_agent::is_opt_in_enabled(&conn, pid, "inbox.proposals_enabled").await);
        assert!(!crate::commands::crm_agent::is_opt_in_enabled(&conn, pid, "social.triage_enabled").await);
        assert!(!crate::commands::crm_agent::is_opt_in_enabled(&conn, pid, "social.daily_brief_enabled").await);

        let crm_cfg = crate::commands::crm_agent::load_crm_config(&conn, pid).await;
        assert!(!crm_cfg.proactive_enabled);

        // 2. Insert an App + Cloud automation with allowed_tools and canonical starter step
        let steps = json!([
            {
                "id": "s1",
                "type": "action",
                "label": "Check expiring domains",
                "action": "domains.list_expiring",
                "args": { "within_days": 30 }
            }
        ]);
        let tools_json = r#"["crm_search_contacts","contact_create"]"#;
        conn.execute(
            "INSERT INTO agents (id, profile_id, name, description, role, domain, mode, provider, model, \
             allowed_tools, approval_mode, max_steps, handoff_targets, flow_steps, trigger_type, \
             schedule_cron, schedule_tz, trigger_config, is_active, is_published, is_archived, created_at, updated_at) \
             VALUES ('auto_dom_e2e', ?1, 'Expiring Domain Alert', 'Check expiring domains', 'Automation', 'domains', 'chat', \
                     'openrouter', 'google/gemini-2.5-flash', ?2, 'auto', 8, '[]', ?3, 'cron', '0 9 * * 1', 'UTC', \
                     '{\"runner\":\"cloud\"}', 1, 1, 0, unixepoch(), unixepoch())",
            crate::turso_params![pid.to_string(), tools_json.to_string(), steps.to_string()],
        )
        .await
        .unwrap();

        let mut agent_rows = conn
            .query(
                &format!("SELECT {AGENT_SELECT_COLS} FROM agents WHERE id = 'auto_dom_e2e' AND profile_id = ?1"),
                crate::turso_params![pid.to_string()],
            )
            .await
            .unwrap();
        let agent_row = agent_rows.next().await.unwrap().unwrap();
        let agent = agent_from_row(&agent_row).unwrap();
        assert!(agent.is_active);
        assert!(agent.is_published);
        assert_eq!(agent.allowed_tools, tools_json);

        // 3. Execute locally (App-only test run path) even though is_published = true,
        //    and assert agent_tasks.output stores JSON StepLogEntry[] readable by RunHistorySlideOver.
        let (task_id, status, logs) = run_local_automation_now(
            &conn,
            pid,
            &agent,
            json!({ "kind": "manual", "source": "ui_test" }),
        )
        .await
        .expect("local trigger should run even when is_published is true");

        assert_eq!(status, "completed");
        assert_eq!(logs.len(), 1);
        assert_eq!(logs[0].action.as_deref(), Some("domain_list_expiring"));

        let mut t_rows = conn
            .query(
                "SELECT status, output FROM agent_tasks WHERE id = ?1 AND profile_id = ?2",
                crate::turso_params![task_id, pid.to_string()],
            )
            .await
            .unwrap();
        let t_row = t_rows.next().await.unwrap().unwrap();
        let db_status: String = t_row.get(0).unwrap();
        let db_output: String = t_row.get(1).unwrap();
        assert_eq!(db_status, "completed");
        let parsed_out: Value = serde_json::from_str(&db_output).unwrap();
        let arr = parsed_out.as_array().expect("agent_tasks.output must be a JSON array of step logs");
        assert_eq!(arr.len(), 1);
        assert_eq!(arr[0]["status"], json!("completed"));
        let summary_str = arr[0].get("summary").and_then(Value::as_str).unwrap_or("");
        assert!(summary_str.contains("expiring.example.com"), "expected domain in summary: {summary_str}");
    }

    #[test]
    fn test_content_delete_collection_delete_and_publishing_update_require_approval() {
        let allow_all = json!({ "allowlist": ["*"] });
        for mode in ["ask", "auto", "always_ask"] {
            assert!(requires_approval_before_action(
                "content_delete",
                &json!({ "content_id_or_slug": "post_1" }),
                mode,
                &allow_all,
                false
            ));
            assert!(requires_approval_before_action(
                "collection_delete",
                &json!({ "collection_id_or_slug": "col_1" }),
                mode,
                &allow_all,
                false
            ));
            assert!(requires_approval_before_action(
                "content_update",
                &json!({ "content_id_or_slug": "post_1", "published": true }),
                mode,
                &allow_all,
                false
            ));
            assert!(requires_approval_before_action(
                "content_update",
                &json!({ "content_id_or_slug": "post_1", "status": "publish" }),
                mode,
                &allow_all,
                false
            ));
        }
        assert!(!requires_approval_before_action(
            "content_update",
            &json!({ "content_id_or_slug": "post_1", "title": "Draft", "published": false }),
            "ask",
            &json!({}),
            false
        ));
        assert!(requires_approval_before_action(
            "shop_create_new_bill",
            &json!({ "line_items": [] }),
            "ask",
            &json!({}),
            false
        ));
    }
}

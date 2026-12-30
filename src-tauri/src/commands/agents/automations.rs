// src-tauri/src/commands/agents/automations.rs
//
// WHAT: Cloud Automation CRUD, activation, signed Worker calls (/trigger, /approve, /cron-next),
//       Cloudflare connect-gate check, and desktop event-trigger dispatchers.
// HOW:  Stores automations in `agents` (with `flow_steps` JSON, `is_active=0` on create/edit,
//       explicit `schedule_tz` from `settings.timezone`), signs desktop->Worker calls with
//       HMAC-SHA256 (`AUTOMATION_SIGNING_SECRET` from `connections`), and retries brief `401`
//       responses right after Worker secret deploys (§12c).

use crate::commands::agents::tasks::{AgentRow, AgentTaskRow};
use crate::commands::deploy::{
    get_or_create_automation_signing_secret, load_cloudflare_connection,
};
use crate::AppState;
use chrono::{Datelike, Timelike};
use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

type HmacSha256 = Hmac<Sha256>;

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AutomationCfStatus {
    pub cloudflare_connected: bool,
    pub cf_account_id: Option<String>,
    pub worker_deployed: bool,
    pub worker_url: Option<String>,
    pub worker_name: Option<String>,
    pub profile_timezone: String,
    pub connected_ai_providers: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateAutomationInput {
    pub name: String,
    pub description: Option<String>,
    pub domain: Option<String>,
    pub approval_mode: Option<String>,
    pub flow_steps: Option<String>,
    pub trigger_type: Option<String>,
    pub schedule_cron: Option<String>,
    pub schedule_tz: Option<String>,
    pub trigger_config: Option<String>,
    pub allowed_tools: Option<String>,
    pub system_prompt: Option<String>,
    pub user_prompt: Option<String>,
    pub provider: Option<String>,
    pub model: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAutomationInput {
    pub id: String,
    pub name: Option<String>,
    pub description: Option<String>,
    pub domain: Option<String>,
    pub approval_mode: Option<String>,
    pub flow_steps: Option<String>,
    pub clear_flow_steps: Option<bool>,
    pub trigger_type: Option<String>,
    pub schedule_cron: Option<String>,
    pub schedule_tz: Option<String>,
    pub trigger_config: Option<String>,
    pub allowed_tools: Option<String>,
    pub system_prompt: Option<String>,
    pub user_prompt: Option<String>,
    pub provider: Option<String>,
    pub model: Option<String>,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

pub fn normalize_approval_mode(raw: Option<&str>) -> String {
    match raw.map(str::trim) {
        Some("auto") => "auto".to_string(),
        Some("always_ask") => "always_ask".to_string(),
        _ => "ask".to_string(),
    }
}

pub fn normalize_trigger_type(raw: Option<&str>) -> String {
    match raw.map(str::trim) {
        Some("cron") | Some("schedule") => "cron".to_string(),
        Some("event") => "event".to_string(),
        Some("webhook") => "webhook".to_string(),
        Some("inbound_mail") => "inbound_mail".to_string(),
        Some("handoff") => "handoff".to_string(),
        _ => "manual".to_string(),
    }
}

pub async fn resolve_profile_timezone(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> String {
    if let Ok(mut rows) = conn
        .query(
            "SELECT timezone FROM settings WHERE profile_id = ?1 LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(Some(tz)) = row.get::<Option<String>>(0) {
                let t = tz.trim();
                if !t.is_empty() {
                    return t.to_string();
                }
            }
        }
    }
    "UTC".to_string()
}

pub fn sign_worker_payload(
    secret: &str,
    timestamp_sec: i64,
    method: &str,
    path_with_query: &str,
    raw_body: &str,
) -> Result<String, String> {
    let mut hasher = Sha256::new();
    hasher.update(raw_body.as_bytes());
    let body_hash = hex::encode(hasher.finalize());
    let canonical = format!(
        "{}.{}.{}.{}",
        timestamp_sec,
        method.trim().to_ascii_uppercase(),
        path_with_query,
        body_hash
    );
    let mut mac = HmacSha256::new_from_slice(secret.trim().as_bytes())
        .map_err(|e| format!("HMAC key error: {}", e))?;
    mac.update(canonical.as_bytes());
    Ok(hex::encode(mac.finalize().into_bytes()))
}

pub(crate) fn is_local_only_action_name(action: &str) -> bool {
    matches!(
        action.trim(),
        "inbox.primary_brief"
            | "inbox_run_primary_brief"
            | "inbox.daily_digest"
            | "inbox_run_daily_digest"
            | "inbox.run_triage"
            | "inbox_run_triage"
            | "crm.run_proactive"
            | "crm_run_proactive"
            | "social.run_triage"
            | "social_run_triage"
    )
}

fn slice_requires_local_only(steps: &[serde_json::Value]) -> bool {
    for item in steps {
        let Some(obj) = item.as_object() else {
            continue;
        };
        let kind = obj.get("type").and_then(|v| v.as_str()).unwrap_or("");
        if kind == "action" {
            if let Some(act) = obj.get("action").and_then(|v| v.as_str()) {
                if is_local_only_action_name(act) {
                    return true;
                }
            }
        } else if kind == "branch" {
            if let Some(arr) = obj.get("thenSteps").and_then(|v| v.as_array()) {
                if slice_requires_local_only(arr) {
                    return true;
                }
            }
            if let Some(arr) = obj.get("elseSteps").and_then(|v| v.as_array()) {
                if slice_requires_local_only(arr) {
                    return true;
                }
            }
        }
    }
    false
}

/// Returns true if `flow_steps` contains any desktop-only action that Cloudflare Workers cannot run.
pub(crate) fn flow_steps_require_local_only(flow_steps: Option<&str>) -> bool {
    let Some(raw) = flow_steps.map(str::trim).filter(|s| !s.is_empty()) else {
        return false;
    };
    let Ok(parsed) = serde_json::from_str::<serde_json::Value>(raw) else {
        return false;
    };
    parsed
        .as_array()
        .map(|arr| slice_requires_local_only(arr))
        .unwrap_or(false)
}

pub(crate) fn validate_flow_steps_json(raw: &str) -> Result<Vec<serde_json::Value>, String> {
    let parsed: serde_json::Value =
        serde_json::from_str(raw).map_err(|e| format!("Invalid flow_steps JSON: {}", e))?;
    let arr = parsed
        .as_array()
        .ok_or_else(|| "flow_steps must be a JSON array".to_string())?;
    for (idx, item) in arr.iter().enumerate() {
        let obj = item
            .as_object()
            .ok_or_else(|| format!("Step {} must be an object", idx + 1))?;
        if obj.get("id").and_then(|v| v.as_str()).unwrap_or("").trim().is_empty() {
            return Err(format!("Step {} is missing id", idx + 1));
        }
        let kind = obj.get("type").and_then(|v| v.as_str()).unwrap_or("");
        if !matches!(kind, "action" | "ai" | "filter" | "delay" | "approval_gate" | "branch") {
            return Err(format!("Step {} has unsupported type '{}'", idx + 1, kind));
        }
        if kind == "branch" {
            if let Some(then_steps) = obj.get("thenSteps") {
                validate_flow_steps_json(&then_steps.to_string())?;
            }
            if let Some(else_steps) = obj.get("elseSteps") {
                validate_flow_steps_json(&else_steps.to_string())?;
            }
        }
    }
    Ok(arr.clone())
}

fn merge_trigger_config_activation(
    existing_raw: &str,
    activated_at: i64,
) -> String {
    let mut obj = serde_json::from_str::<serde_json::Value>(existing_raw)
        .ok()
        .and_then(|v| v.as_object().cloned())
        .unwrap_or_default();
    obj.remove("runner");
    obj.insert("activated_at".into(), serde_json::json!(activated_at));
    serde_json::Value::Object(obj).to_string()
}

pub fn compute_next_cron_utc_fallback(cron_expr: &str, after_sec: i64) -> Option<i64> {
    let parts: Vec<&str> = cron_expr.split_whitespace().collect();
    if parts.len() != 5 {
        return None;
    }

    fn parse_set_opt(part: &str, min: u32, max: u32, dow: bool) -> Option<Vec<u32>> {
        let mut out = Vec::new();
        for tok in part.split(',').map(str::trim).filter(|s| !s.is_empty()) {
            let mut sp = tok.split('/');
            let range_s = sp.next().unwrap_or("*");
            let step: u32 = sp
                .next()
                .and_then(|s| s.parse::<u32>().ok())
                .unwrap_or(1)
                .max(1);
            let (start, end) = if range_s == "*" {
                (min, max)
            } else if let Some((a, b)) = range_s.split_once('-') {
                let sa = a.parse::<u32>().ok()?;
                let sb = b.parse::<u32>().ok()?;
                (sa.max(min), sb.min(max))
            } else {
                let v = range_s.parse::<u32>().ok()?;
                (v, if tok.contains('/') { max } else { v })
            };
            let mut cur = start;
            while cur <= end {
                let norm = if dow && cur == 7 { 0 } else { cur };
                if !out.contains(&norm) {
                    out.push(norm);
                }
                cur += step;
            }
        }
        if out.is_empty() { None } else { Some(out) }
    }

    let mins = parse_set_opt(parts[0], 0, 59, false)?;
    let hours = parse_set_opt(parts[1], 0, 23, false)?;
    let doms = parse_set_opt(parts[2], 1, 31, false)?;
    let months = parse_set_opt(parts[3], 1, 12, false)?;
    let dows = parse_set_opt(parts[4], 0, 7, true)?;

    let mut ts = (after_sec / 60) * 60 + 60;
    let limit = ts + 366 * 24 * 3600;
    while ts <= limit {
        if let Some(dt) = chrono::DateTime::from_timestamp(ts, 0) {
            let dow = dt.weekday().num_days_from_sunday();
            if months.contains(&dt.month())
                && doms.contains(&dt.day())
                && dows.contains(&dow)
                && hours.contains(&dt.hour())
                && mins.contains(&dt.minute())
            {
                return Some(ts);
            }
        }
        ts += 60;
    }
    None
}

pub fn is_valid_cron_expr(cron_expr: &str) -> bool {
    compute_next_cron_utc_fallback(cron_expr.trim(), 0).is_some()
}

pub async fn compute_next_cron_run(
    state: &Arc<AppState>,
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    cron_expr: &str,
    schedule_tz: &str,
    after_sec: i64,
) -> Option<i64> {
    let trimmed = cron_expr.trim();
    if trimmed.is_empty() {
        return None;
    }
    if let Some(ref wurl) = resolve_worker_base_url(state, profile_id).await {
        if let Ok(secret) = get_or_create_automation_signing_secret(conn, profile_id).await {
            let q = format!(
                "/automation/cron-next?cron={}&tz={}&after={}",
                urlencoding::encode(trimmed),
                urlencoding::encode(schedule_tz),
                after_sec
            );
            if let Ok(resp) =
                signed_worker_request(wurl, &q, reqwest::Method::GET, &secret, None).await
            {
                if let Some(ts) = resp.get("nextRunAt").and_then(|v| v.as_i64()) {
                    return Some(ts);
                }
            }
        }
    }
    compute_next_cron_utc_fallback(trimmed, after_sec)
}

pub(crate) async fn resolve_worker_base_url(
    state: &Arc<AppState>,
    profile_id: &str,
) -> Option<String> {
    let org_id = {
        let org = state.organization.read().await;
        org.as_ref().map(|o| o.id.clone())?
    };
    let cdb = state.cdb().await.ok()?;
    let deps = cdb.get_deployments(&org_id).await.ok()?;
    let dep = deps.into_iter().find(|d| d.profile_id == profile_id && d.status == "active")?;

    if let Some(domain) = dep.custom_domain.filter(|s| !s.trim().is_empty()) {
        let clean = domain.trim().trim_start_matches("https://").trim_start_matches("http://");
        return Some(format!("https://{}", clean.trim_end_matches('/')));
    }
    dep.cf_deployment_url
        .filter(|s| !s.trim().is_empty())
        .map(|u| u.trim().trim_end_matches('/').to_string())
}

pub(crate) async fn signed_worker_request(
    worker_base_url: &str,
    path_and_query: &str,
    method: reqwest::Method,
    signing_secret: &str,
    body: Option<&serde_json::Value>,
) -> Result<serde_json::Value, String> {
    let http = crate::db::turso::create_shared_http_client();
    let url = format!("{}{}", worker_base_url.trim_end_matches('/'), path_and_query);
    let raw_body = match body {
        Some(v) => v.to_string(),
        None => String::new(),
    };

    let parsed_path_and_query = reqwest::Url::parse(&url)
        .map(|u| match u.query() {
            Some(q) if !q.is_empty() => format!("{}?{}", u.path(), q),
            _ => u.path().to_string(),
        })
        .unwrap_or_else(|_| path_and_query.to_string());

    // §12c: Retry brief 401s right after a deploy while secret_text propagates to edge isolates
    let delays_ms = [0u64, 750, 1500];
    for (idx, delay) in delays_ms.iter().enumerate() {
        if *delay > 0 {
            tokio::time::sleep(std::time::Duration::from_millis(*delay)).await;
        }
        let ts = chrono::Utc::now().timestamp();
        let sig = sign_worker_payload(
            signing_secret,
            ts,
            method.as_str(),
            &parsed_path_and_query,
            &raw_body,
        )?;

        let mut req = http
            .request(method.clone(), &url)
            .header("X-BK-Timestamp", ts.to_string())
            .header("X-BK-Signature", sig);

        if !raw_body.is_empty() {
            req = req
                .header("Content-Type", "application/json")
                .body(raw_body.clone());
        }

        let resp = req
            .send()
            .await
            .map_err(|e| format!("Worker request failed: {}", e))?;
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();

        if status.as_u16() == 401 && idx + 1 < delays_ms.len() {
            continue;
        }
        if !status.is_success() {
            return Err(format!("Worker returned HTTP {}: {}", status, text));
        }
        return serde_json::from_str(&text)
            .map_err(|e| format!("Invalid Worker JSON response: {}", e));
    }

    Err("Worker request failed after retries".to_string())
}

/// Checks `/automation/capabilities` on a deployed Worker URL so older Worker scripts
/// (lacking cloud bot routines) are refused before setting `is_published = 1`.
pub(crate) async fn check_worker_bot_capabilities_at_url(
    worker_base_url: &str,
    signing_secret: &str,
) -> Result<(), String> {
    match signed_worker_request(
        worker_base_url,
        "/automation/capabilities",
        reqwest::Method::GET,
        signing_secret,
        None,
    )
    .await
    {
        Ok(resp) => {
            let supported = resp
                .pointer("/capabilities/bot_routines")
                .and_then(serde_json::Value::as_bool)
                .or_else(|| resp.get("bot_routines").and_then(serde_json::Value::as_bool))
                .unwrap_or(false);
            if supported {
                Ok(())
            } else {
                Err("Redeploy your Worker to enable cloud bots.".into())
            }
        }
        Err(err) => {
            if err.contains("HTTP 401") {
                Err("App and Worker versions don't match. Update the app and redeploy.".into())
            } else if err.contains("HTTP 404")
                || err.contains("HTTP 405")
                || err.contains("Invalid Worker JSON response")
            {
                Err("Redeploy your Worker to enable cloud bots.".into())
            } else {
                Err(format!(
                    "Cloudflare Worker is unreachable ({err}). Check your deployment and try again."
                ))
            }
        }
    }
}

pub(crate) async fn verify_worker_supports_bot_routines(
    state: &Arc<AppState>,
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<String, String> {
    let worker_url = resolve_worker_base_url(state, profile_id)
        .await
        .ok_or_else(|| {
            "No active Cloudflare Worker deployment found. Deploy your Worker first to enable cloud bots."
                .to_string()
        })?;
    let signing_secret = get_or_create_automation_signing_secret(conn, profile_id).await?;
    check_worker_bot_capabilities_at_url(&worker_url, &signing_secret).await?;
    Ok(worker_url)
}

/// Called by `tasks.rs::resolve_agent_approval` when resolving an `automation` /
/// `automation_approval` task that has a `workflow_instance_id`.
pub async fn notify_worker_approval(
    state: &Arc<AppState>,
    profile_id: &str,
    workflow_instance_id: &str,
    approve: bool,
    reason: Option<String>,
) -> Result<Option<serde_json::Value>, String> {
    let user_db = state.require_user_db_for_profile(profile_id).await?;
    let conn = user_db.conn().map_err(|e| e.to_string())?;

    if let Some(ref worker_url) = resolve_worker_base_url(state, profile_id).await {
        let signing_secret = get_or_create_automation_signing_secret(&conn, profile_id).await?;
        let actor = state.get_current_approval_actor().await;
        let payload = serde_json::json!({
            "instanceId": workflow_instance_id,
            "profileId": profile_id,
            "approved": approve,
            "reason": reason,
            "actor": {
                "user_id": actor.user_id,
                "name": actor.name,
                "email": actor.email,
            },
        });
        if let Ok(res) = signed_worker_request(
            worker_url,
            "/approve",
            reqwest::Method::POST,
            &signing_secret,
            Some(&payload),
        )
        .await
        {
            return Ok(Some(res));
        }
    }

    // P3 Fallback: Cloudflare Workflows REST API (`POST /accounts/{acc}/workflows/{wf}/instances/{id}/events/human-approval`)
    let Ok((cf_acc, cf_tok)) = load_cloudflare_connection(&conn, profile_id).await else {
        return Ok(None);
    };
    let next_status = if approve { "approved" } else { "rejected" };
    let now = chrono::Utc::now().timestamp();
    let changed = conn
        .execute(
            "UPDATE agent_tasks SET status = ?1, is_read = 1, updated_at = ?2 \
             WHERE (workflow_instance_id = ?3 OR id = ?3) AND profile_id = ?4 AND status = 'awaiting_approval'",
            crate::turso_params![next_status, now, workflow_instance_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if changed == 0 {
        return Err("Approval already resolved or not awaiting_approval".into());
    }

    let url = format!(
        "https://api.cloudflare.com/client/v4/accounts/{}/workflows/agent-runner/instances/{}/events/human-approval",
        cf_acc.trim(),
        workflow_instance_id.trim()
    );
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|e| format!("HTTP client error: {}", e))?;
    let resp = client
        .post(&url)
        .bearer_auth(cf_tok.trim())
        .json(&serde_json::json!({ "approved": approve, "reason": reason }))
        .send()
        .await
        .map_err(|e| format!("CF Workflows REST approval failed: {}", e))?;
    let body: serde_json::Value = resp.json().await.unwrap_or_else(|_| serde_json::json!({}));
    Ok(Some(body))
}

/// Dispatches matching active `event` automations to the deployed Worker via signed `/trigger`.
pub async fn dispatch_event_trigger(
    state: &Arc<AppState>,
    profile_id: &str,
    event_name: &str,
    payload: serde_json::Value,
) -> Result<usize, String> {
    let user_db = match crate::commands::onboarding::connect_profile_user_db_background(state, profile_id).await {
        Ok(db) => db,
        Err(_) => state.require_user_db_for_profile(profile_id).await?,
    };
    let conn = user_db.conn().map_err(|e| e.to_string())?;
    crate::commands::agents::tasks::ensure_agents_bot_schema(&conn).await;

    let mut rows = conn
        .query(
            &format!(
                "SELECT {} FROM agents \
                 WHERE profile_id = ?1 \
                   AND COALESCE(is_bot, 0) = 0 \
                   AND is_active = 1 \
                   AND is_archived = 0 \
                   AND trigger_type = 'event' \
                   AND mode != 'cli'",
                crate::commands::agents::tasks::AGENT_SELECT_COLS
            ),
            crate::turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut cloud_targets: Vec<(String, String)> = Vec::new();
    let mut local_targets: Vec<crate::commands::agents::tasks::AgentRow> = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let Ok(agent) = crate::commands::agents::tasks::agent_from_row(&row) else {
            continue;
        };
        if let Ok(cfg) = serde_json::from_str::<serde_json::Value>(&agent.trigger_config) {
            if cfg.get("event").and_then(|v| v.as_str()) == Some(event_name) {
                if agent.is_published {
                    cloud_targets.push((agent.id, agent.name));
                } else {
                    local_targets.push(agent);
                }
            }
        }
    }

    let mut fired = 0usize;
    let trigger = serde_json::json!({
        "kind": "event",
        "event": event_name,
        "data": payload,
    });

    for agent in local_targets {
        if let Err(e) = crate::commands::agents::local_runner::run_local_automation_now(
            &conn,
            profile_id,
            &agent,
            trigger.clone(),
        )
        .await
        {
            log::warn!(
                "[automation] Local event '{}' failed for agent {}: {}",
                event_name,
                agent.id,
                e
            );
        } else {
            fired += 1;
        }
    }

    if !cloud_targets.is_empty() {
        if let Some(worker_url) = resolve_worker_base_url(state, profile_id).await {
            let signing_secret = get_or_create_automation_signing_secret(&conn, profile_id).await?;
            for (agent_id, name) in cloud_targets {
                let body = serde_json::json!({
                    "profileId": profile_id,
                    "agentId": agent_id,
                    "title": name,
                    "trigger": trigger,
                });
                if let Err(e) = signed_worker_request(
                    &worker_url,
                    "/trigger",
                    reqwest::Method::POST,
                    &signing_secret,
                    Some(&body),
                )
                .await
                {
                    log::warn!(
                        "[automation] Failed to trigger event '{}' for agent {}: {}",
                        event_name,
                        agent_id,
                        e
                    );
                } else {
                    fired += 1;
                }
            }
        }
    }
    Ok(fired)
}

pub fn spawn_event_trigger(
    state: Arc<AppState>,
    profile_id: String,
    event_name: &'static str,
    payload: serde_json::Value,
) {
    tokio::spawn(async move {
        if let Err(e) = dispatch_event_trigger(&state, &profile_id, event_name, payload).await {
            log::warn!("[automation] Event '{}' dispatch error: {}", event_name, e);
        }
    });
}

/// Checks if any affected item IDs are now at or below an active `shop_reorder_rules.min_qty`,
/// and if so fires `stock_below_reorder` non-blockingly.
pub fn spawn_low_stock_check(
    state: Arc<AppState>,
    profile_id: String,
    item_ids: Vec<String>,
) {
    if item_ids.is_empty() {
        return;
    }
    tokio::spawn(async move {
        let Ok(user_db) = state.require_user_db_for_profile(&profile_id).await else {
            return;
        };
        let Ok(conn) = user_db.conn() else {
            return;
        };
        for item_id in item_ids {
            let sql = "SELECT r.item_id, COALESCE(i.name, r.item_id), r.warehouse_id, r.min_qty, r.reorder_qty,
                              COALESCE((
                                SELECT sl.balance_after FROM shop_stock_ledger sl
                                WHERE sl.item_id = r.item_id
                                  AND (r.warehouse_id = '' OR r.warehouse_id IS NULL OR sl.warehouse_id = r.warehouse_id)
                                ORDER BY sl.created_at DESC, sl.rowid DESC LIMIT 1
                              ), 0) AS current_balance
                       FROM shop_reorder_rules r
                       LEFT JOIN shop_items i ON i.id = r.item_id
                       WHERE (r.profile_id = ?1 OR r.profile_id = '' OR r.profile_id IS NULL)
                         AND r.item_id = ?2
                         AND r.is_active = 1";
            if let Ok(mut rows) = conn.query(sql, crate::turso_params![profile_id.clone(), item_id]).await {
                while let Ok(Some(row)) = rows.next().await {
                    let id: String = row.get(0).unwrap_or_default();
                    let name: String = row.get(1).unwrap_or_default();
                    let wh_id: String = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
                    let min_qty: f64 = row.get(3).unwrap_or(0.0);
                    let reorder_qty: f64 = row.get(4).unwrap_or(0.0);
                    let balance: f64 = row.get(5).unwrap_or(0.0);
                    if balance <= min_qty {
                        let _ = dispatch_event_trigger(
                            &state,
                            &profile_id,
                            "stock_below_reorder",
                            serde_json::json!({
                                "item_id": id,
                                "item_name": name,
                                "warehouse_id": wh_id,
                                "current_balance": balance,
                                "min_qty": min_qty,
                                "reorder_qty": reorder_qty,
                            }),
                        )
                        .await;
                    }
                }
            }
        }
    });
}

// ── Tauri Commands ────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn check_automation_cf_status(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AutomationCfStatus, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let user_db = state.require_user_db_for_window(window.label()).await?;
    let conn = user_db.conn().map_err(|e| e.to_string())?;

    let org_id_opt = {
        let org = state.organization.read().await;
        org.as_ref().map(|o| o.id.clone())
    };
    let cdb_res = state.cdb().await;

    let conns_fut = async {
        conn.query(
            "SELECT service, provider, access_token FROM connections
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL)
               AND is_active = 1
               AND (
                 LOWER(service) IN ('openrouter', 'gemini', 'google', 'google_ai', 'googleai', 'anthropic', 'claude', 'openai', 'groq')
                 OR LOWER(provider) IN ('openrouter', 'gemini', 'google', 'google_ai', 'googleai', 'anthropic', 'claude', 'openai', 'groq')
               )",
            crate::turso_params![profile_id.clone()],
        )
        .await
    };

    let deps_fut = async {
        if let (Some(ref org_id), Ok(cdb)) = (&org_id_opt, cdb_res.as_ref()) {
            cdb.get_deployments(org_id).await.ok()
        } else {
            None
        }
    };

    let (tz, cf_res, ai_rows_res, deps_opt) = tokio::join!(
        resolve_profile_timezone(&conn, &profile_id),
        load_cloudflare_connection(&conn, &profile_id),
        conns_fut,
        deps_fut,
    );

    let mut cf_conn = cf_res.ok();
    let mut worker_url = None;
    let mut worker_name = None;
    let mut parent_dep_id: Option<String> = None;

    if let Some(deps) = deps_opt {
        if let Some(dep) = deps
            .iter()
            .find(|d| d.profile_id == profile_id && d.status == "active")
            .cloned()
        {
            worker_name = dep.cf_worker_name;
            worker_url = dep
                .custom_domain
                .filter(|s| !s.trim().is_empty())
                .map(|d| format!("https://{}", d.trim().trim_start_matches("https://")))
                .or(dep.cf_deployment_url);
            parent_dep_id = dep.deployment_id;
        }
        // Attached child deployment inherits Cloudflare credentials from its parent profile
        if cf_conn.is_none() {
            if let (Some(pid), Ok(cdb)) = (parent_dep_id.as_ref(), cdb_res.as_ref()) {
                if let Some(parent_dep) = deps.into_iter().find(|d| &d.id == pid) {
                    if let Ok((p_url, p_enc_tok, _, _)) = cdb.get_userdb_creds_full(&parent_dep.profile_id).await {
                        let secret = crate::commands::settings::get_secret();
                        if let Ok(p_tok) = crate::vault::decrypt(&p_enc_tok, &secret, &parent_dep.profile_id) {
                            if let Ok(p_db) = crate::db::user::UserDb::connect(&p_url, &p_tok).await {
                                if let Ok(p_conn) = p_db.conn() {
                                    cf_conn = load_cloudflare_connection(&p_conn, &parent_dep.profile_id).await.ok();
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    let mut has_openrouter = false;
    let mut has_gemini = false;
    let mut has_anthropic = false;
    let mut has_openai = false;
    let mut has_groq = false;
    if let Ok(mut rows) = ai_rows_res {
        while let Ok(Some(row)) = rows.next().await {
            let tok: String = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
            if tok.trim().is_empty() {
                continue;
            }
            let svc = row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_default().to_lowercase();
            let prv = row.get::<Option<String>>(1).unwrap_or(None).unwrap_or_default().to_lowercase();
            let check = |keys: &[&str]| keys.iter().any(|k| svc == *k || prv == *k);
            if check(&["openrouter"]) {
                has_openrouter = true;
            }
            if check(&["gemini", "google", "google_ai", "googleai"]) {
                has_gemini = true;
            }
            if check(&["anthropic", "claude"]) {
                has_anthropic = true;
            }
            if check(&["openai"]) {
                has_openai = true;
            }
            if check(&["groq"]) {
                has_groq = true;
            }
        }
    }
    let mut connected_ai_providers = Vec::new();
    if has_openrouter {
        connected_ai_providers.push("openrouter".to_string());
    }
    if has_gemini {
        connected_ai_providers.push("gemini".to_string());
    }
    if has_anthropic {
        connected_ai_providers.push("anthropic".to_string());
    }
    if has_openai {
        connected_ai_providers.push("openai".to_string());
    }
    if has_groq {
        connected_ai_providers.push("groq".to_string());
    }

    Ok(AutomationCfStatus {
        cloudflare_connected: cf_conn.is_some() || worker_url.is_some(),
        cf_account_id: cf_conn.map(|(acc, _)| acc),
        worker_deployed: worker_url.is_some(),
        worker_url,
        worker_name,
        profile_timezone: tz,
        connected_ai_providers,
    })
}

#[tauri::command]
pub async fn list_automations(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<AgentRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    crate::commands::agents::tasks::ensure_agents_bot_schema(&conn).await;

    let mut rows = conn
        .query(
            &format!(
                "SELECT {} FROM agents \
                 WHERE profile_id = ?1 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 \
                   AND (flow_steps IS NOT NULL OR role = 'Automation' OR trigger_type IN ('cron', 'event', 'webhook', 'inbound_mail', 'handoff')) \
                 ORDER BY updated_at DESC, name ASC",
                crate::commands::agents::tasks::AGENT_SELECT_COLS
            ),
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(crate::commands::agents::tasks::agent_from_row(&row)?);
    }
    Ok(items)
}

#[tauri::command]
pub async fn create_automation(
    data: CreateAutomationInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let name = data.name.trim().to_string();
    if name.is_empty() {
        return Err("Automation name is required".into());
    }
    let clean_flow_steps = match data.flow_steps.as_deref().map(str::trim) {
        Some(s) if !s.is_empty() => {
            validate_flow_steps_json(s)?;
            Some(s.to_string())
        }
        _ => {
            let has_prompts = data
                .system_prompt
                .as_deref()
                .map(|p| !p.trim().is_empty())
                .unwrap_or(false)
                || data
                    .user_prompt
                    .as_deref()
                    .map(|p| !p.trim().is_empty())
                    .unwrap_or(false);
            if !has_prompts {
                return Err("Provide either workflow flow_steps or an autonomous goal prompt".into());
            }
            None
        }
    };

    let id = format!("auto_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let approval_mode = normalize_approval_mode(data.approval_mode.as_deref());
    let trigger_type = normalize_trigger_type(data.trigger_type.as_deref());
    let tz = match data.schedule_tz {
        Some(ref s) if !s.trim().is_empty() => s.trim().to_string(),
        _ => resolve_profile_timezone(&conn, &profile_id).await,
    };
    let trigger_cfg = data.trigger_config.unwrap_or_else(|| "{}".into());

    // §3 & §7: Every create path MUST start paused (is_active = 0) with explicit tz
    conn.execute(
        "INSERT INTO agents (id, profile_id, name, description, role, domain, mode, provider, model, \
         system_prompt, user_prompt, allowed_tools, approval_mode, max_steps, handoff_targets, flow_steps, trigger_type, \
         schedule_cron, schedule_tz, trigger_config, is_active, is_archived, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, 'Automation', ?5, 'chat', COALESCE(?6, 'openrouter'), COALESCE(?7, 'google/gemini-3.5-flash-lite'), \
         ?8, ?9, ?10, ?11, 8, '[]', ?12, ?13, ?14, ?15, ?16, 0, 0, unixepoch(), unixepoch())",
        crate::turso_params![
            id.clone(),
            profile_id,
            name,
            data.description,
            data.domain.unwrap_or_else(|| "all".into()),
            data.provider,
            data.model,
            data.system_prompt,
            data.user_prompt,
            data.allowed_tools.unwrap_or_else(|| "[]".into()),
            approval_mode,
            clean_flow_steps,
            trigger_type,
            data.schedule_cron,
            tz,
            trigger_cfg
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            &format!(
                "SELECT {} FROM agents WHERE id = ?1",
                crate::commands::agents::tasks::AGENT_SELECT_COLS
            ),
            crate::turso_params![id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Automation insert failed".to_string())?;
    crate::commands::agents::tasks::agent_from_row(&row)
}

#[tauri::command]
pub async fn update_automation(
    data: UpdateAutomationInput,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if let Some(ref fs) = data.flow_steps {
        validate_flow_steps_json(fs)?;
    }
    let clear_fs = data.clear_flow_steps.unwrap_or(false);

    let approval_mode = data
        .approval_mode
        .as_deref()
        .map(|s| normalize_approval_mode(Some(s)));
    let trigger_type = data
        .trigger_type
        .as_deref()
        .map(|s| normalize_trigger_type(Some(s)));

    // §7b: Any edit to an automation puts it back to inactive until re-approved
    let mut updated_rows = conn
        .query(
            "UPDATE agents SET \
               name           = COALESCE(?1, name), \
               description    = COALESCE(?2, description), \
               domain         = COALESCE(?3, domain), \
               approval_mode  = COALESCE(?4, approval_mode), \
               flow_steps     = CASE WHEN ?5 = 1 THEN NULL ELSE COALESCE(?6, flow_steps) END, \
               trigger_type   = COALESCE(?7, trigger_type), \
               schedule_cron  = COALESCE(?8, schedule_cron), \
               schedule_tz    = COALESCE(?9, schedule_tz), \
               trigger_config = COALESCE(?10, trigger_config), \
               allowed_tools  = COALESCE(?11, allowed_tools), \
               system_prompt  = COALESCE(?12, system_prompt), \
               user_prompt    = COALESCE(?13, user_prompt), \
               provider       = COALESCE(?14, provider), \
               model          = COALESCE(?15, model), \
               is_active      = 0, \
               is_published   = 0, \
               next_run_at    = NULL, \
               updated_at     = unixepoch() \
             WHERE id = ?16 AND profile_id = ?17 AND COALESCE(is_bot, 0) = 0 \
             RETURNING id",
            crate::turso_params![
                data.name,
                data.description,
                data.domain,
                approval_mode,
                if clear_fs { 1i64 } else { 0i64 },
                data.flow_steps,
                trigger_type,
                data.schedule_cron,
                data.schedule_tz,
                data.trigger_config,
                data.allowed_tools,
                data.system_prompt,
                data.user_prompt,
                data.provider,
                data.model,
                data.id.clone(),
                profile_id.clone()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    if updated_rows.next().await.map_err(|e| e.to_string())?.is_none() {
        return Err("Automation not found".into());
    }

    let mut rows = conn
        .query(
            &format!(
                "SELECT {} FROM agents WHERE id = ?1 AND profile_id = ?2",
                crate::commands::agents::tasks::AGENT_SELECT_COLS
            ),
            crate::turso_params![data.id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Automation lookup failed".to_string())?;
    crate::commands::agents::tasks::agent_from_row(&row)
}

pub(crate) fn validate_activation_target_supported(is_published: i64, trigger_type: &str) -> Result<(), String> {
    if is_published == 0 {
        if trigger_type == "webhook" {
            return Err(
                "Webhook triggers require a deployed Cloudflare Worker. Connect Cloudflare and deploy your Worker first, or switch the trigger to Schedule, App Event, or Manual."
                    .into(),
            );
        }
        if trigger_type == "inbound_mail" {
            return Err(
                "Inbound email triggers require a deployed Cloudflare Worker. Connect Cloudflare and deploy your Worker first, or switch the trigger to Schedule or Manual."
                    .into(),
            );
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn activate_automation(
    id: String,
    active: bool,
    publish_cloud: Option<bool>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AgentRow, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    crate::commands::agents::tasks::ensure_agents_bot_schema(&conn).await;

    let mut rows = conn
        .query(
            "SELECT mode, flow_steps, trigger_type, schedule_cron, schedule_tz, trigger_config, \
                    system_prompt, user_prompt \
             FROM agents WHERE id = ?1 AND profile_id = ?2 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 LIMIT 1",
            crate::turso_params![id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Automation not found".to_string())?;

    let mode: String = row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_else(|| "chat".into());
    let flow_steps: Option<String> = row.get(1).unwrap_or(None);
    let trigger_type: String = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_else(|| "manual".into());
    let schedule_cron: Option<String> = row.get(3).unwrap_or(None);
    let schedule_tz: String = row.get::<Option<String>>(4).unwrap_or(None).unwrap_or_else(|| "UTC".into());
    let trigger_cfg: String = row.get::<Option<String>>(5).unwrap_or(None).unwrap_or_else(|| "{}".into());
    let system_prompt: String = row.get::<Option<String>>(6).unwrap_or(None).unwrap_or_default();
    let user_prompt: String = row.get::<Option<String>>(7).unwrap_or(None).unwrap_or_default();

    if active {
        if mode == "cli" {
            return Err("CLI agents cannot run in Cloudflare Workers; switch mode to hosted chat.".into());
        }
        if let Some(steps) = flow_steps.as_deref().filter(|s| !s.trim().is_empty()) {
            let parsed = validate_flow_steps_json(steps)?;
            if parsed.is_empty() && system_prompt.trim().is_empty() && user_prompt.trim().is_empty() {
                return Err("Add at least one step or an autonomous goal prompt before activating".into());
            }
        } else if system_prompt.trim().is_empty() && user_prompt.trim().is_empty() {
            return Err("Cannot activate: add flow steps or an autonomous goal prompt".into());
        }

        let local_only = flow_steps_require_local_only(flow_steps.as_deref());
        if local_only && publish_cloud == Some(true) {
            return Err(
                "This automation uses App-only actions (Inbox/CRM/Social local engine) and cannot be published to Cloud Workers; activate as App only."
                    .into(),
            );
        }

        let now = chrono::Utc::now().timestamp();
        let worker_url = resolve_worker_base_url(state.inner(), &profile_id).await;
        let is_pub: i64 = if !local_only && publish_cloud.unwrap_or(true) && mode != "cli" && worker_url.is_some() {
            1
        } else {
            0
        };
        validate_activation_target_supported(is_pub, &trigger_type)?;
        let next_cfg = merge_trigger_config_activation(&trigger_cfg, now);

        let next_run_at: Option<i64> = if trigger_type == "cron" {
            let cron_str = schedule_cron
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .ok_or_else(|| "Cron schedule expression is required".to_string())?;
            compute_next_cron_run(state.inner(), &conn, &profile_id, cron_str, &schedule_tz, now).await
        } else {
            None
        };

        conn.execute(
            "UPDATE agents SET is_active = 1, is_published = ?1, trigger_config = ?2, next_run_at = ?3, updated_at = unixepoch() \
             WHERE id = ?4 AND profile_id = ?5 AND COALESCE(is_bot, 0) = 0",
            crate::turso_params![is_pub, next_cfg, next_run_at, id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    } else {
        conn.execute(
            "UPDATE agents SET is_active = 0, is_published = 0, next_run_at = NULL, updated_at = unixepoch() \
             WHERE id = ?1 AND profile_id = ?2 AND COALESCE(is_bot, 0) = 0",
            crate::turso_params![id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    let mut out_rows = conn
        .query(
            &format!(
                "SELECT {} FROM agents WHERE id = ?1 AND profile_id = ?2",
                crate::commands::agents::tasks::AGENT_SELECT_COLS
            ),
            crate::turso_params![id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let out = out_rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Automation lookup failed".to_string())?;
    crate::commands::agents::tasks::agent_from_row(&out)
}

#[tauri::command]
pub async fn delete_automation(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE agents SET is_archived = 1, is_active = 0, is_published = 0, next_run_at = NULL, updated_at = unixepoch() \
         WHERE id = ?1 AND profile_id = ?2 AND COALESCE(is_bot, 0) = 0",
        crate::turso_params![id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn list_automation_runs(
    agent_id: Option<String>,
    limit: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<AgentTaskRow>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, agent_id, profile_id, parent_task_id, workflow_instance_id, \
             wait_event_type, title, input, output, status, task_type, source_id, provider_used, \
             model_used, tokens_in, tokens_out, cost, is_read, error, started_at, completed_at, \
             next_run_at, created_at, updated_at \
             FROM agent_tasks \
             WHERE profile_id = ?1 \
               AND task_type IN ('automation', 'automation_approval') \
               AND (?2 IS NULL OR agent_id = ?2) \
             ORDER BY created_at DESC LIMIT ?3",
            crate::turso_params![profile_id, agent_id, limit.unwrap_or(50).clamp(1, 200)],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(crate::commands::agents::tasks::task_from_row(&row)?);
    }
    Ok(items)
}

#[tauri::command]
pub async fn trigger_automation_run(
    agent_id: String,
    trigger_payload: Option<serde_json::Value>,
    target: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let agent = crate::commands::agents::bots::resolve_agent_or_bot_by_id(&conn, &profile_id, &agent_id)
        .await?
        .filter(|a| !a.is_bot)
        .ok_or_else(|| "Automation not found".to_string())?;

    if agent.mode == "cli" {
        return Err("CLI agents cannot run in Cloudflare Workers".into());
    }

    let local_only = flow_steps_require_local_only(agent.flow_steps.as_deref());
    let trigger = trigger_payload.unwrap_or_else(|| serde_json::json!({ "kind": "manual" }));
    let explicit_target = target
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_ascii_lowercase);

    if local_only && explicit_target.as_deref() == Some("cloud") {
        return Err(
            "This automation uses App-only actions (Inbox/CRM/Social local engine) and cannot run on Cloud Workers."
                .into(),
        );
    }

    let worker_url = match explicit_target.as_deref() {
        Some("local") | Some("app") => None,
        Some("cloud") => {
            let url = resolve_worker_base_url(state.inner(), &profile_id)
                .await
                .ok_or_else(|| "Cloudflare Worker is not deployed for this profile.".to_string())?;
            Some(url)
        }
        _ => {
            if !local_only && agent.is_published {
                resolve_worker_base_url(state.inner(), &profile_id).await
            } else {
                None
            }
        }
    };

    if let Some(w_url) = worker_url {
        let signing_secret = get_or_create_automation_signing_secret(&conn, &profile_id).await?;
        let body = serde_json::json!({
            "profileId": profile_id,
            "agentId": agent_id,
            "title": agent.name,
            "trigger": trigger,
        });

        signed_worker_request(
            &w_url,
            "/trigger",
            reqwest::Method::POST,
            &signing_secret,
            Some(&body),
        )
        .await
    } else {
        let (task_id, status, logs) = crate::commands::agents::local_runner::run_local_automation_now(
            &conn,
            &profile_id,
            &agent,
            trigger,
        )
        .await?;
        Ok(serde_json::json!({
            "ok": status != "failed",
            "runner": "local",
            "taskId": task_id,
            "status": status,
            "logs": logs,
        }))
    }
}

#[tauri::command]
pub async fn fire_automation_event(
    event_name: String,
    payload: Option<serde_json::Value>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let fired = dispatch_event_trigger(
        state.inner(),
        &profile_id,
        event_name.trim(),
        payload.unwrap_or_else(|| serde_json::json!({})),
    )
    .await?;
    Ok(serde_json::json!({ "ok": true, "event": event_name, "triggered": fired }))
}

pub fn hash_webhook_token_hex(token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(token.trim().as_bytes());
    hex::encode(hasher.finalize())
}

/// Generates a one-time webhook token (`bkwk_...`), stores ONLY its SHA-256 hash inside
/// `agents.trigger_config.webhook_token_hash`, switches `trigger_type = 'webhook'`, resets
/// `is_active = 0` for review, and returns the plaintext token once (§2, §4b).
#[tauri::command]
pub async fn generate_automation_webhook_token(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT trigger_config FROM agents WHERE id = ?1 AND profile_id = ?2 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 LIMIT 1",
            crate::turso_params![id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Automation not found".to_string())?;
    let existing_cfg = row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_else(|| "{}".into());

    let raw_token = format!(
        "bkwk_{}{}",
        Uuid::new_v4().to_string().replace('-', ""),
        &Uuid::new_v4().to_string().replace('-', "")[..12]
    );
    let token_hash = hash_webhook_token_hex(&raw_token);

    let mut obj = serde_json::from_str::<serde_json::Value>(&existing_cfg)
        .ok()
        .and_then(|v| v.as_object().cloned())
        .unwrap_or_default();
    obj.insert("webhook_token_hash".into(), serde_json::json!(token_hash));
    let merged_cfg = serde_json::Value::Object(obj).to_string();

    conn.execute(
        "UPDATE agents SET trigger_type = 'webhook', trigger_config = ?1, is_active = 0, is_published = 0, next_run_at = NULL, updated_at = unixepoch() \
         WHERE id = ?2 AND profile_id = ?3 AND COALESCE(is_bot, 0) = 0",
        crate::turso_params![merged_cfg, id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let worker_url = resolve_worker_base_url(state.inner(), &profile_id).await;
    let webhook_url = worker_url.map(|base| format!("{}/webhook/{}", base.trim_end_matches('/'), id));

    Ok(serde_json::json!({
        "ok": true,
        "tokenOnce": raw_token,
        "webhookUrl": webhook_url,
    }))
}

#[tauri::command]
pub async fn revoke_automation_webhook_token(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT trigger_config FROM agents WHERE id = ?1 AND profile_id = ?2 AND COALESCE(is_bot, 0) = 0 AND is_archived = 0 LIMIT 1",
            crate::turso_params![id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Automation not found".to_string())?;
    let existing_cfg = row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_else(|| "{}".into());

    let mut obj = serde_json::from_str::<serde_json::Value>(&existing_cfg)
        .ok()
        .and_then(|v| v.as_object().cloned())
        .unwrap_or_default();
    obj.remove("webhook_token_hash");
    let merged_cfg = serde_json::Value::Object(obj).to_string();

    conn.execute(
        "UPDATE agents SET trigger_config = ?1, is_active = 0, is_published = 0, next_run_at = NULL, updated_at = unixepoch() \
         WHERE id = ?2 AND profile_id = ?3 AND COALESCE(is_bot, 0) = 0",
        crate::turso_params![merged_cfg, id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(serde_json::json!({ "ok": true }))
}

/// "Describe it": turns a plain-English request into a schema-validated `flow_steps` draft
/// for user review in the editor (§7). Never writes or activates the automation directly.
#[tauri::command]
pub async fn describe_automation_flow(
    prompt: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let trimmed = prompt.trim();
    if trimmed.is_empty() {
        return Err("Describe what you want to automate first.".into());
    }

    let sys = r#"You convert plain-English business automation requests into valid BusinessKit Automation JSON.
Return ONLY a single JSON object (no markdown fences) with keys:
- name (string)
- description (string)
- domain ("general"|"crm"|"shop"|"inbox"|"content")
- triggerType ("manual"|"cron"|"event"|"webhook")
- scheduleCron (string or null, e.g. "0 9 * * *" when triggerType=="cron")
- eventName (string or null: one of "invoice_created", "form_submitted", "stock_below_reorder", "inbox_message_received", "stay_checked_out")
- approvalMode ("ask"|"always_ask"|"auto")
- steps (non-empty array of step objects, each with unique id like "s1","s2", plus type):
  - {"id":"s1","type":"action","label":"...","action":"<ALLOWED_ACTION>","args":{...}}
  - {"id":"s2","type":"ai","label":"...","prompt":"...","allowedTools":[...]}
  - {"id":"s3","type":"filter","label":"...","field":"trigger.data.amount_due","op":"gt","value":0}
  - {"id":"s4","type":"delay","label":"...","duration":"1 day"}
  - {"id":"s5","type":"approval_gate","label":"...","reason":"..."}

ALLOWED_ACTION values:
"crm.draft_payment_chase", "crm.draft_followup", "crm.create_contact", "crm.add_tag", "crm.create_task",
"shop.low_stock", "shop.add_stock", "invoice.send", "inbox.draft_reply", "inbox.propose_send",
"domains.list_expiring", "content.create_blog", "pages.publish", "automation.handoff", "system.noop".
Prefer rule steps over `ai` steps unless classification/writing text is needed. Always gate outbound send/publish steps with approvalMode:"ask" or an approval_gate."#;

    let raw = crate::commands::agents::chat::complete_text_with_profile_ai(
        &conn,
        &profile_id,
        sys,
        trimmed,
    )
    .await?;

    let cleaned = raw
        .trim()
        .trim_start_matches("```json")
        .trim_start_matches("```")
        .trim_end_matches("```")
        .trim();

    let mut parsed: serde_json::Value = serde_json::from_str(cleaned)
        .map_err(|e| format!("AI returned invalid automation JSON ({e})"))?;

    let steps_str = parsed
        .get("steps")
        .ok_or_else(|| "AI draft is missing steps array".to_string())?
        .to_string();
    validate_flow_steps_json(&steps_str)?;

    if let Some(obj) = parsed.as_object_mut() {
        let trig = normalize_trigger_type(obj.get("triggerType").and_then(|v| v.as_str()));
        obj.insert("triggerType".into(), serde_json::json!(trig));
        let amode = normalize_approval_mode(obj.get("approvalMode").and_then(|v| v.as_str()));
        obj.insert("approvalMode".into(), serde_json::json!(amode));
    }

    Ok(parsed)
}

// ── Tests ─────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sign_worker_payload_is_deterministic_hex() {
        let s1 = sign_worker_payload("my-secret", 1700000000, "POST", "/trigger", r#"{"a":1}"#).unwrap();
        let s2 = sign_worker_payload("my-secret", 1700000000, "post", "/trigger", r#"{"a":1}"#).unwrap();
        let s3 = sign_worker_payload("my-secret", 1700000001, "POST", "/trigger", r#"{"a":1}"#).unwrap();
        let s_diff_path = sign_worker_payload("my-secret", 1700000000, "POST", "/approve", r#"{"a":1}"#).unwrap();
        let s_diff_method = sign_worker_payload("my-secret", 1700000000, "GET", "/trigger", r#"{"a":1}"#).unwrap();
        let s_diff_body = sign_worker_payload("my-secret", 1700000000, "POST", "/trigger", r#"{"a":2}"#).unwrap();
        assert_eq!(s1.len(), 64);
        assert_eq!(s1, s2);
        assert_ne!(s1, s3);
        assert_ne!(s1, s_diff_path);
        assert_ne!(s1, s_diff_method);
        assert_ne!(s1, s_diff_body);
    }

    #[test]
    fn test_compute_next_cron_utc_fallback() {
        // Every 5 minutes after 1700000000 (2023-11-14T22:13:20Z -> 22:15:00Z = 1700000100)
        let next = compute_next_cron_utc_fallback("*/5 * * * *", 1700000000).unwrap();
        assert_eq!(next, 1700000100);
        assert_eq!(next % 300, 0);
    }

    #[test]
    fn test_merge_trigger_config_activation() {
        let merged = merge_trigger_config_activation(
            r#"{"event":"invoice_created","runner":"local"}"#,
            123456,
        );
        let v: serde_json::Value = serde_json::from_str(&merged).unwrap();
        assert_eq!(v["event"], "invoice_created");
        assert!(v.get("runner").is_none(), "trigger_config.runner must not be used; agents.is_published is the single local/cloud flag");
        assert_eq!(v["activated_at"], 123456);
    }

    #[test]
    fn test_p2_validate_ai_step_and_schedule_alias() {
        assert_eq!(normalize_trigger_type(Some("schedule")), "cron");
        assert_eq!(normalize_trigger_type(Some("cron")), "cron");
        assert_eq!(normalize_trigger_type(Some("webhook")), "webhook");
        let valid = validate_flow_steps_json(
            r#"[{"id":"s1","type":"ai","prompt":"Classify inquiry"},{"id":"s2","type":"action","action":"crm.create_contact"}]"#,
        );
        assert!(valid.is_ok());
        assert_eq!(hash_webhook_token_hex("abc").len(), 64);

        let branch_valid = validate_flow_steps_json(
            r#"[{"id":"b1","type":"branch","field":"trigger.data.amount_due","op":"gt","value":0,"thenSteps":[{"id":"t1","type":"action","action":"system.noop"}],"elseSteps":[{"id":"e1","type":"delay","duration":"10 seconds"}]}]"#,
        );
        assert!(branch_valid.is_ok());
    }

    #[test]
    fn test_flow_steps_require_local_only_detection() {
        assert!(!flow_steps_require_local_only(None));
        assert!(!flow_steps_require_local_only(Some("")));
        assert!(!flow_steps_require_local_only(Some(
            r#"[{"id":"s1","type":"action","action":"crm.create_task"}]"#
        )));
        for act in [
            "inbox.primary_brief",
            "inbox_run_primary_brief",
            "inbox.daily_digest",
            "inbox_run_daily_digest",
            "inbox.run_triage",
            "inbox_run_triage",
            "crm.run_proactive",
            "crm_run_proactive",
            "social.run_triage",
            "social_run_triage",
        ] {
            let raw = format!(r#"[{{"id":"s1","type":"action","action":"{act}"}}]"#);
            assert!(
                flow_steps_require_local_only(Some(&raw)),
                "expected {act} to be flagged local-only"
            );
        }
        let nested = r#"[{"id":"b1","type":"branch","field":"trigger.ok","op":"eq","value":true,"thenSteps":[{"id":"t1","type":"action","action":"inbox.primary_brief"}],"elseSteps":[]}]"#;
        assert!(flow_steps_require_local_only(Some(nested)));
    }
}

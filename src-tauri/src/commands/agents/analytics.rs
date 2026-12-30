// src-tauri/src/commands/agents/analytics.rs
//
// Agent Analytics & Autonomous System usage aggregation.
// Tracks session counts, messages, tool executions, token consumption, and model spend.
// Automatically prunes chat history older than 90 days after aggregation while preserving lifetime totals.

use crate::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, HashMap};
use std::sync::Arc;
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentAnalyticsRow {
    pub id: String,
    pub profile_id: String,
    pub total_sessions: i64,
    pub total_messages: i64,
    pub total_user_messages: i64,
    pub total_assistant_messages: i64,
    pub total_tool_calls: i64,
    pub total_prompt_tokens: i64,
    pub total_completion_tokens: i64,
    pub total_reasoning_tokens: i64,
    pub total_tokens: i64,
    pub total_cost: f64,
    pub sessions_7d: Value,
    pub sessions_30d: Value,
    pub sessions_12m: Value,
    pub sessions_lifetime: Value,
    pub cost_7d: Value,
    pub cost_30d: Value,
    pub cost_12m: Value,
    pub cost_lifetime: Value,
    pub tokens_7d: Value,
    pub tokens_30d: Value,
    pub tokens_12m: Value,
    pub tokens_lifetime: Value,
    pub tool_calls_7d: Value,
    pub tool_calls_30d: Value,
    pub tool_calls_12m: Value,
    pub tool_calls_lifetime: Value,
    pub model_breakdown: Value,
    pub provider_breakdown: Value,
    pub tool_breakdown: Value,
    pub staff_breakdown: Value,
    pub last_aggregated_at: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

pub fn estimate_tokens(text: &str) -> i64 {
    let char_count = text.chars().count();
    if char_count == 0 {
        return 0;
    }
    ((char_count as f64) / 3.8).ceil() as i64
}

pub fn estimate_cost_breakdown(
    model: &str,
    _provider: &str,
    prompt_tokens: i64,
    completion_tokens: i64,
    reasoning_tokens: i64,
) -> (f64, f64, f64, f64) {
    let m = model.to_lowercase();
    let (p_rate, c_rate) = if m.contains("gpt-6.3-astra") || m.contains("gpt-6.2-astra") {
        (8.00 / 1_000_000.0, 40.00 / 1_000_000.0)
    } else if m.contains("gpt-6.2-sol") {
        (2.00 / 1_000_000.0, 10.00 / 1_000_000.0)
    } else if m.contains("gpt-6.1-terra") {
        (1.00 / 1_000_000.0, 5.00 / 1_000_000.0)
    } else if m.contains("gpt-6-luna") {
        (0.10 / 1_000_000.0, 0.50 / 1_000_000.0)
    } else if m.contains("terra") || m.contains("gpt-5.6-terra") {
        (2.00 / 1_000_000.0, 8.00 / 1_000_000.0)
    } else if m.contains("luna") || m.contains("gpt-5.6-luna") {
        (0.40 / 1_000_000.0, 1.60 / 1_000_000.0)
    } else if m.contains("gpt-5.5") {
        (1.50 / 1_000_000.0, 6.00 / 1_000_000.0)
    } else if m.contains("gpt-oss-120b") || m.contains("oss-120b") {
        (0.15 / 1_000_000.0, 0.60 / 1_000_000.0)
    } else if m.contains("gpt-oss-20b") || m.contains("oss-20b") {
        (0.05 / 1_000_000.0, 0.20 / 1_000_000.0)
    } else if m.contains("fable-5-2") || m.contains("fable-5.2") || m.contains("5-2-fable") {
        (8.00 / 1_000_000.0, 40.00 / 1_000_000.0)
    } else if m.contains("fable") || m.contains("5-1-fable") || m.contains("fable-5.1") {
        (10.00 / 1_000_000.0, 50.00 / 1_000_000.0)
    } else if m.contains("opus-5-6") || m.contains("opus-5.6") {
        (4.00 / 1_000_000.0, 20.00 / 1_000_000.0)
    } else if m.contains("opus") || m.contains("claude-opus") || m.contains("claude-3-opus") || m.contains("claude-4-8-opus") || m.contains("claude-5-opus") {
        (15.00 / 1_000_000.0, 75.00 / 1_000_000.0)
    } else if m.contains("haiku") || m.contains("claude-haiku") || m.contains("claude-3-5-haiku") || m.contains("claude-4-5-haiku") {
        (1.00 / 1_000_000.0, 5.00 / 1_000_000.0)
    } else if m.contains("sonnet-5-6") || m.contains("sonnet-5.6") {
        (2.00 / 1_000_000.0, 10.00 / 1_000_000.0)
    } else if m.contains("sonnet-5-5") || m.contains("sonnet-5.5") {
        (3.00 / 1_000_000.0, 15.00 / 1_000_000.0)
    } else if m.contains("sonnet") || m.contains("claude-sonnet") || m.contains("claude-5-sonnet") || m.contains("claude-3-7-sonnet") || m.contains("claude-3-5-sonnet") {
        (2.00 / 1_000_000.0, 10.00 / 1_000_000.0)
    } else if m.contains("gemini-4-carbon") {
        (4.00 / 1_000_000.0, 20.00 / 1_000_000.0)
    } else if m.contains("gemini-4-neon") {
        (3.00 / 1_000_000.0, 15.00 / 1_000_000.0)
    } else if m.contains("gemini-helium") || m.contains("gemini-4-helium") {
        (1.50 / 1_000_000.0, 7.50 / 1_000_000.0)
    } else if m.contains("gemini-4-hydrogen") {
        (1.50 / 1_000_000.0, 7.50 / 1_000_000.0)
    } else if m.contains("3.8-flash") || m.contains("3.8_flash") {
        (0.75 / 1_000_000.0, 3.75 / 1_000_000.0)
    } else if m.contains("3.7-flash") || m.contains("3.7_flash") {
        (0.50 / 1_000_000.0, 3.00 / 1_000_000.0)
    } else if m.contains("3.6-flash") || m.contains("3.6_flash") {
        (0.30 / 1_000_000.0, 2.50 / 1_000_000.0)
    } else if m.contains("flash-lite") || m.contains("flash_lite") {
        (0.25 / 1_000_000.0, 1.50 / 1_000_000.0)
    } else if m.contains("flash") {
        (0.50 / 1_000_000.0, 3.00 / 1_000_000.0)
    } else if m.contains("pro") || m.contains("gemini-3.1-pro") || m.contains("gemini-2.5-pro") || m.contains("gemini-1.5-pro") {
        (1.25 / 1_000_000.0, 10.00 / 1_000_000.0)
    } else if m.contains("r1") || m.contains("deepseek-reasoner") {
        (0.55 / 1_000_000.0, 2.19 / 1_000_000.0)
    } else if m.contains("deepseek") {
        (0.14 / 1_000_000.0, 0.28 / 1_000_000.0)
    } else if m.contains("mistral-large") {
        (2.00 / 1_000_000.0, 6.00 / 1_000_000.0)
    } else if m.contains("mistral-medium") {
        (0.40 / 1_000_000.0, 1.20 / 1_000_000.0)
    } else if m.contains("mistral-small") || m.contains("mistral") {
        (0.10 / 1_000_000.0, 0.30 / 1_000_000.0)
    } else if m.contains("grok-4.6") {
        (2.50 / 1_000_000.0, 12.50 / 1_000_000.0)
    } else if m.contains("grok-4.5") || m.contains("grok-2") {
        (2.00 / 1_000_000.0, 10.00 / 1_000_000.0)
    } else if m.contains("grok-4.3") || m.contains("grok") {
        (1.50 / 1_000_000.0, 7.50 / 1_000_000.0)
    } else if m.contains("4o-mini") {
        (0.15 / 1_000_000.0, 0.60 / 1_000_000.0)
    } else if m.contains("4o") {
        (2.50 / 1_000_000.0, 10.00 / 1_000_000.0)
    } else if m.contains("llama-3.3") || m.contains("llama") {
        (0.10 / 1_000_000.0, 0.32 / 1_000_000.0)
    } else {
        (0.50 / 1_000_000.0, 2.00 / 1_000_000.0)
    };

    let prompt_cost = prompt_tokens as f64 * p_rate;
    let reasoning_cost = reasoning_tokens as f64 * c_rate;
    let standard_comp = (completion_tokens - reasoning_tokens).max(0);
    let comp_cost = standard_comp as f64 * c_rate;
    let total_cost = prompt_cost + reasoning_cost + comp_cost;
    (prompt_cost, comp_cost, reasoning_cost, total_cost)
}

#[derive(Clone, Copy, Default, Debug, PartialEq)]
struct BucketStats {
    sessions: i64,
    messages: i64,
    tokens: i64,
    cost: f64,
    tool_calls: i64,
}

/// Accumulates session and automation usage counters into a labeled time bucket.
fn merge_bucket_stats(map: &mut BTreeMap<String, BucketStats>, key: &str, add: BucketStats) {
    if key.is_empty() {
        return;
    }
    let entry = map.entry(key.to_string()).or_default();
    entry.sessions += add.sessions;
    entry.messages += add.messages;
    entry.tokens += add.tokens;
    entry.cost += add.cost;
    entry.tool_calls += add.tool_calls;
}

/// Pushes one time bucket entry into the parallel series vectors stored in `agent_analytics`.
fn push_period_bucket(
    ts: &mut Vec<Value>,
    costs: &mut Vec<Value>,
    tokens_out: &mut Vec<Value>,
    tool_calls_out: &mut Vec<Value>,
    date: &str,
    stats: BucketStats,
) {
    ts.push(json!({
        "date": date,
        "sessions": stats.sessions,
        "messages": stats.messages,
        "tokens": stats.tokens,
        "cost": stats.cost,
        "tool_calls": stats.tool_calls
    }));
    costs.push(json!({ "date": date, "cost": stats.cost }));
    tokens_out.push(json!({ "date": date, "tokens": stats.tokens }));
    tool_calls_out.push(json!({ "date": date, "count": stats.tool_calls }));
}

/// Merges chat-session and automation-run usage into model and provider breakdown maps.
fn merge_model_provider_usage(
    model_map: &mut HashMap<String, Value>,
    provider_map: &mut HashMap<String, Value>,
    model: &str,
    provider: &str,
    sessions: i64,
    tokens: i64,
    cost: f64,
    automation_runs: i64,
) {
    let entry = model_map.entry(model.to_string()).or_insert_with(|| {
        json!({ "sessions": 0, "tokens": 0, "cost": 0.0, "provider": provider })
    });
    if let Some(obj) = entry.as_object_mut() {
        let s = obj.get("sessions").and_then(|v| v.as_i64()).unwrap_or(0) + sessions;
        let t = obj.get("tokens").and_then(|v| v.as_i64()).unwrap_or(0) + tokens;
        let c = obj.get("cost").and_then(|v| v.as_f64()).unwrap_or(0.0) + cost;
        obj.insert("sessions".into(), json!(s));
        obj.insert("tokens".into(), json!(t));
        obj.insert("cost".into(), json!(c));
        if automation_runs > 0 {
            let r = obj.get("automation_runs").and_then(|v| v.as_i64()).unwrap_or(0) + automation_runs;
            obj.insert("automation_runs".into(), json!(r));
        }
        if !obj.contains_key("provider")
            || obj.get("provider").and_then(|v| v.as_str()) == Some("unknown")
            || obj.get("provider").and_then(|v| v.as_str()) == Some("automation")
        {
            obj.insert("provider".into(), json!(provider));
        }
    }

    let p_entry = provider_map
        .entry(provider.to_string())
        .or_insert_with(|| json!({ "sessions": 0, "tokens": 0, "cost": 0.0 }));
    if let Some(obj) = p_entry.as_object_mut() {
        let s = obj.get("sessions").and_then(|v| v.as_i64()).unwrap_or(0) + sessions;
        let t = obj.get("tokens").and_then(|v| v.as_i64()).unwrap_or(0) + tokens;
        let c = obj.get("cost").and_then(|v| v.as_f64()).unwrap_or(0.0) + cost;
        obj.insert("sessions".into(), json!(s));
        obj.insert("tokens".into(), json!(t));
        obj.insert("cost".into(), json!(c));
        if automation_runs > 0 {
            let r = obj.get("automation_runs").and_then(|v| v.as_i64()).unwrap_or(0) + automation_runs;
            obj.insert("automation_runs".into(), json!(r));
        }
    }
}

pub fn estimate_cost(model: &str, provider: &str, prompt_tokens: i64, completion_tokens: i64) -> f64 {
    let (_, _, _, total) = estimate_cost_breakdown(model, provider, prompt_tokens, completion_tokens, 0);
    total
}

pub async fn aggregate_agent_analytics(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<AgentAnalyticsRow, String> {
    // 1. Ensure row exists in agent_analytics (safe for legacy databases)
    let _ = conn.execute(
        "INSERT OR IGNORE INTO agent_analytics (id, profile_id) VALUES (hex(randomblob(16)), ?1)",
        crate::turso_params![profile_id],
    )
    .await;

    let (stored_cost, stored_tokens, stored_sessions) = if let Ok(mut ex_rows) = conn
        .query(
            "SELECT total_cost, total_tokens, total_sessions FROM agent_analytics WHERE profile_id = ?1 LIMIT 1",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = ex_rows.next().await {
            (
                row.get::<f64>(0).unwrap_or(0.0),
                row.get::<i64>(1).unwrap_or(0),
                row.get::<i64>(2).unwrap_or(0),
            )
        } else {
            (0.0, 0, 0)
        }
    } else {
        (0.0, 0, 0)
    };

    // 2. Query aggregate totals from agent_chat_sessions
    let mut sess_totals = conn
        .query(
            "SELECT COUNT(id), COALESCE(SUM(total_tokens), 0), COALESCE(SUM(prompt_tokens), 0), \
                    COALESCE(SUM(completion_tokens), 0), COALESCE(SUM(total_cost), 0.0), \
                    COALESCE(SUM(message_count), 0), COALESCE(SUM(tool_call_count), 0), \
                    COALESCE(SUM(reasoning_tokens), 0) \
             FROM agent_chat_sessions WHERE profile_id = ?1 OR profile_id = '' OR profile_id IS NULL",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (mut tot_sessions, mut tot_tokens, mut tot_prompt_tokens, mut tot_comp_tokens, mut tot_cost, tot_messages, tot_tool_calls, tot_reasoning_tokens) =
        if let Ok(Some(row)) = sess_totals.next().await {
            (
                row.get::<i64>(0).unwrap_or(0),
                row.get::<i64>(1).unwrap_or(0),
                row.get::<i64>(2).unwrap_or(0),
                row.get::<i64>(3).unwrap_or(0),
                row.get::<f64>(4).unwrap_or(0.0),
                row.get::<i64>(5).unwrap_or(0),
                row.get::<i64>(6).unwrap_or(0),
                row.get::<i64>(7).unwrap_or(0),
            )
        } else {
            (0, 0, 0, 0, 0.0, 0, 0, 0)
        };

    // Include completed/failed cloud automation & background task AI usage from agent_tasks
    if let Ok(mut task_totals) = conn
        .query(
            "SELECT COALESCE(SUM(COALESCE(tokens_in, 0)), 0), \
                    COALESCE(SUM(COALESCE(tokens_out, 0)), 0), \
                    COALESCE(SUM(COALESCE(cost, 0.0)), 0.0) \
             FROM agent_tasks \
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL) \
               AND COALESCE(task_type, '') NOT IN ('bot_delegation', 'bot_routine', 'idempotency_fence') \
               AND status IN ('completed', 'failed') \
               AND (COALESCE(tokens_in, 0) > 0 OR COALESCE(tokens_out, 0) > 0 OR COALESCE(cost, 0.0) > 0.0)",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = task_totals.next().await {
            let t_in = row.get::<i64>(0).unwrap_or(0);
            let t_out = row.get::<i64>(1).unwrap_or(0);
            let t_cost = row.get::<f64>(2).unwrap_or(0.0);
            tot_prompt_tokens += t_in;
            tot_comp_tokens += t_out;
            tot_tokens += t_in + t_out;
            tot_cost += t_cost;
        }
    }

    // Preserve lifetime totals across 90-day retention pruning
    tot_sessions = tot_sessions.max(stored_sessions);
    tot_tokens = tot_tokens.max(stored_tokens);
    if stored_cost > tot_cost {
        tot_cost = stored_cost;
    }
    if tot_cost == 0.0 && tot_tokens > 0 {
        tot_cost = estimate_cost("flash", "google", tot_prompt_tokens.max(tot_tokens / 2), tot_comp_tokens.max(tot_tokens / 2));
    }

    // 3. Query message breakdown (user vs assistant)
    let (tot_user_msgs, tot_asst_msgs) = if let Ok(mut msg_totals) = conn
        .query(
            "SELECT \
                COALESCE(SUM(CASE WHEN m.role = 'user' THEN 1 ELSE 0 END), 0), \
                COALESCE(SUM(CASE WHEN m.role = 'assistant' THEN 1 ELSE 0 END), 0) \
             FROM agent_chat_messages m \
             JOIN agent_chat_sessions s ON s.id = m.session_id \
             WHERE s.profile_id = ?1 OR s.profile_id = '' OR s.profile_id IS NULL",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = msg_totals.next().await {
            (row.get::<i64>(0).unwrap_or(0), row.get::<i64>(1).unwrap_or(0))
        } else {
            (0, 0)
        }
    } else {
        (0, 0)
    };

    // 4. Model, Provider & Staff breakdowns
    let mut model_map: HashMap<String, serde_json::Value> = HashMap::new();
    let mut provider_map: HashMap<String, serde_json::Value> = HashMap::new();
    let mut staff_map: HashMap<String, serde_json::Value> = HashMap::new();

    if let Ok(mut breakdown_rows) = conn
        .query(
            "SELECT COALESCE(s.model, 'unknown'), \
                    COALESCE(s.provider, 'unknown'), \
                    COALESCE(NULLIF(TRIM(s.staff_id), ''), NULLIF(TRIM(s.user_id), ''), 'Primary User (Owner)') as staff_name, \
                    COUNT(s.id), SUM(s.total_tokens), SUM(s.total_cost), SUM(s.message_count) \
             FROM agent_chat_sessions s \
             WHERE s.profile_id = ?1 OR s.profile_id = '' OR s.profile_id IS NULL \
             GROUP BY s.model, s.provider, staff_name",
            crate::turso_params![profile_id],
        )
        .await
    {

    while let Ok(Some(row)) = breakdown_rows.next().await {
        let m: String = row.get(0).unwrap_or_else(|_| "unknown".into());
        let p: String = row.get(1).unwrap_or_else(|_| "unknown".into());
        let u: String = row.get(2).unwrap_or_else(|_| "Primary User (Owner)".into());
        let cnt: i64 = row.get(3).unwrap_or(0);
        let toks: i64 = row.get(4).unwrap_or(0);
        let cst: f64 = row.get(5).unwrap_or(0.0);
        let msgs: i64 = row.get(6).unwrap_or(0);

        merge_model_provider_usage(&mut model_map, &mut provider_map, &m, &p, cnt, toks, cst, 0);

        // Update staff breakdown
        let u_entry = staff_map.entry(u).or_insert_with(|| json!({ "sessions": 0, "messages": 0, "tokens": 0, "cost": 0.0 }));
        if let Some(obj) = u_entry.as_object_mut() {
            let s = obj.get("sessions").and_then(|v| v.as_i64()).unwrap_or(0) + cnt;
            let m_count = obj.get("messages").and_then(|v| v.as_i64()).unwrap_or(0) + msgs;
            let t = obj.get("tokens").and_then(|v| v.as_i64()).unwrap_or(0) + toks;
            let c = obj.get("cost").and_then(|v| v.as_f64()).unwrap_or(0.0) + cst;
            obj.insert("sessions".into(), json!(s));
            obj.insert("messages".into(), json!(m_count));
            obj.insert("tokens".into(), json!(t));
            obj.insert("cost".into(), json!(c));
        }
    }
    }

    if let Ok(mut task_breakdown_rows) = conn
        .query(
            "SELECT COALESCE(NULLIF(TRIM(model_used), ''), 'automation'), \
                    COALESCE(NULLIF(TRIM(provider_used), ''), 'automation'), \
                    COUNT(id), \
                    COALESCE(SUM(COALESCE(tokens_in, 0) + COALESCE(tokens_out, 0)), 0), \
                    COALESCE(SUM(COALESCE(cost, 0.0)), 0.0) \
             FROM agent_tasks \
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL) \
               AND COALESCE(task_type, '') NOT IN ('bot_delegation', 'bot_routine', 'idempotency_fence') \
               AND status IN ('completed', 'failed') \
               AND (COALESCE(tokens_in, 0) > 0 OR COALESCE(tokens_out, 0) > 0 OR COALESCE(cost, 0.0) > 0.0) \
             GROUP BY model_used, provider_used",
            crate::turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(row)) = task_breakdown_rows.next().await {
            let m: String = row.get(0).unwrap_or_else(|_| "automation".into());
            let p: String = row.get(1).unwrap_or_else(|_| "automation".into());
            let cnt: i64 = row.get(2).unwrap_or(0);
            let toks: i64 = row.get(3).unwrap_or(0);
            let cst: f64 = row.get(4).unwrap_or(0.0);
            merge_model_provider_usage(&mut model_map, &mut provider_map, &m, &p, 0, toks, cst, cnt);
        }
    }

    let model_json = json!(model_map).to_string();
    let provider_json = json!(provider_map).to_string();
    let staff_json = json!(staff_map).to_string();
    let now = chrono::Utc::now().timestamp();

    // 5. Build Time Series (7d, 30d, 12m, lifetime) combining chat sessions + automation tasks
    let mut daily_map: BTreeMap<String, BucketStats> = BTreeMap::new();
    let thirty_days_ago = now - (30 * 86400);

    if let Ok(mut daily_rows) = conn
        .query(
            "SELECT strftime('%Y-%m-%d', datetime(created_at, 'unixepoch')), \
                    COUNT(id), SUM(message_count), SUM(total_tokens), SUM(total_cost), \
                    COALESCE(SUM(tool_call_count), 0) \
             FROM agent_chat_sessions \
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL) AND created_at >= ?2 \
             GROUP BY strftime('%Y-%m-%d', datetime(created_at, 'unixepoch')) \
             ORDER BY created_at ASC",
            crate::turso_params![profile_id, thirty_days_ago],
        )
        .await
    {
        while let Ok(Some(row)) = daily_rows.next().await {
            let dt: String = row.get(0).unwrap_or_default();
            merge_bucket_stats(
                &mut daily_map,
                &dt,
                BucketStats {
                    sessions: row.get(1).unwrap_or(0),
                    messages: row.get(2).unwrap_or(0),
                    tokens: row.get(3).unwrap_or(0),
                    cost: row.get(4).unwrap_or(0.0),
                    tool_calls: row.get(5).unwrap_or(0),
                },
            );
        }
    }

    if let Ok(mut task_daily_rows) = conn
        .query(
            "SELECT strftime('%Y-%m-%d', datetime(COALESCE(completed_at, created_at), 'unixepoch')), \
                    COALESCE(SUM(COALESCE(tokens_in, 0) + COALESCE(tokens_out, 0)), 0), \
                    COALESCE(SUM(COALESCE(cost, 0.0)), 0.0) \
             FROM agent_tasks \
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL) \
               AND COALESCE(task_type, '') NOT IN ('bot_delegation', 'bot_routine', 'idempotency_fence') \
               AND status IN ('completed', 'failed') \
               AND COALESCE(completed_at, created_at) >= ?2 \
               AND (COALESCE(tokens_in, 0) > 0 OR COALESCE(tokens_out, 0) > 0 OR COALESCE(cost, 0.0) > 0.0) \
             GROUP BY strftime('%Y-%m-%d', datetime(COALESCE(completed_at, created_at), 'unixepoch'))",
            crate::turso_params![profile_id, thirty_days_ago],
        )
        .await
    {
        while let Ok(Some(row)) = task_daily_rows.next().await {
            let dt: String = row.get(0).unwrap_or_default();
            merge_bucket_stats(
                &mut daily_map,
                &dt,
                BucketStats {
                    sessions: 0,
                    messages: 0,
                    tokens: row.get(1).unwrap_or(0),
                    cost: row.get(2).unwrap_or(0.0),
                    tool_calls: 0,
                },
            );
        }
    }

    let mut ts_7d = Vec::new();
    let mut cost_7d = Vec::new();
    let mut tokens_7d = Vec::new();
    let mut tool_calls_7d = Vec::new();
    for i in (0..7).rev() {
        let day_ts = now - (i * 86400);
        let dt = chrono::DateTime::from_timestamp(day_ts, 0)
            .map(|d| d.format("%Y-%m-%d").to_string())
            .unwrap_or_default();
        let stats = daily_map.get(&dt).copied().unwrap_or_default();
        push_period_bucket(&mut ts_7d, &mut cost_7d, &mut tokens_7d, &mut tool_calls_7d, &dt, stats);
    }

    let mut ts_30d = Vec::new();
    let mut cost_30d = Vec::new();
    let mut tokens_30d = Vec::new();
    let mut tool_calls_30d = Vec::new();
    for i in (0..30).rev() {
        let day_ts = now - (i * 86400);
        let dt = chrono::DateTime::from_timestamp(day_ts, 0)
            .map(|d| d.format("%Y-%m-%d").to_string())
            .unwrap_or_default();
        let stats = daily_map.get(&dt).copied().unwrap_or_default();
        push_period_bucket(&mut ts_30d, &mut cost_30d, &mut tokens_30d, &mut tool_calls_30d, &dt, stats);
    }

    let mut monthly_map: BTreeMap<String, BucketStats> = BTreeMap::new();
    if let Ok(mut monthly_rows) = conn
        .query(
            "SELECT strftime('%Y-%m', datetime(created_at, 'unixepoch')), \
                    COUNT(id), SUM(message_count), SUM(total_tokens), SUM(total_cost), \
                    COALESCE(SUM(tool_call_count), 0) \
             FROM agent_chat_sessions \
             WHERE profile_id = ?1 OR profile_id = '' OR profile_id IS NULL \
             GROUP BY strftime('%Y-%m', datetime(created_at, 'unixepoch')) \
             ORDER BY created_at ASC",
            crate::turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(row)) = monthly_rows.next().await {
            let dt: String = row.get(0).unwrap_or_default();
            merge_bucket_stats(
                &mut monthly_map,
                &dt,
                BucketStats {
                    sessions: row.get(1).unwrap_or(0),
                    messages: row.get(2).unwrap_or(0),
                    tokens: row.get(3).unwrap_or(0),
                    cost: row.get(4).unwrap_or(0.0),
                    tool_calls: row.get(5).unwrap_or(0),
                },
            );
        }
    }
    if let Ok(mut task_monthly_rows) = conn
        .query(
            "SELECT strftime('%Y-%m', datetime(COALESCE(completed_at, created_at), 'unixepoch')), \
                    COALESCE(SUM(COALESCE(tokens_in, 0) + COALESCE(tokens_out, 0)), 0), \
                    COALESCE(SUM(COALESCE(cost, 0.0)), 0.0) \
             FROM agent_tasks \
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL) \
               AND COALESCE(task_type, '') NOT IN ('bot_delegation', 'bot_routine', 'idempotency_fence') \
               AND status IN ('completed', 'failed') \
               AND (COALESCE(tokens_in, 0) > 0 OR COALESCE(tokens_out, 0) > 0 OR COALESCE(cost, 0.0) > 0.0) \
             GROUP BY strftime('%Y-%m', datetime(COALESCE(completed_at, created_at), 'unixepoch'))",
            crate::turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(row)) = task_monthly_rows.next().await {
            let dt: String = row.get(0).unwrap_or_default();
            merge_bucket_stats(
                &mut monthly_map,
                &dt,
                BucketStats {
                    sessions: 0,
                    messages: 0,
                    tokens: row.get(1).unwrap_or(0),
                    cost: row.get(2).unwrap_or(0.0),
                    tool_calls: 0,
                },
            );
        }
    }

    let mut ts_12m = Vec::new();
    let mut cost_12m = Vec::new();
    let mut tokens_12m = Vec::new();
    let mut tool_calls_12m = Vec::new();
    for (dt, stats) in &monthly_map {
        push_period_bucket(&mut ts_12m, &mut cost_12m, &mut tokens_12m, &mut tool_calls_12m, dt, *stats);
    }

    let mut yearly_map: BTreeMap<String, BucketStats> = BTreeMap::new();
    if let Ok(mut yearly_rows) = conn
        .query(
            "SELECT strftime('%Y', datetime(created_at, 'unixepoch')), \
                    COUNT(id), SUM(message_count), SUM(total_tokens), SUM(total_cost), \
                    COALESCE(SUM(tool_call_count), 0) \
             FROM agent_chat_sessions \
             WHERE profile_id = ?1 OR profile_id = '' OR profile_id IS NULL \
             GROUP BY strftime('%Y', datetime(created_at, 'unixepoch')) \
             ORDER BY created_at ASC",
            crate::turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(row)) = yearly_rows.next().await {
            let yr: String = row.get(0).unwrap_or_default();
            merge_bucket_stats(
                &mut yearly_map,
                &yr,
                BucketStats {
                    sessions: row.get(1).unwrap_or(0),
                    messages: row.get(2).unwrap_or(0),
                    tokens: row.get(3).unwrap_or(0),
                    cost: row.get(4).unwrap_or(0.0),
                    tool_calls: row.get(5).unwrap_or(0),
                },
            );
        }
    }
    if let Ok(mut task_yearly_rows) = conn
        .query(
            "SELECT strftime('%Y', datetime(COALESCE(completed_at, created_at), 'unixepoch')), \
                    COALESCE(SUM(COALESCE(tokens_in, 0) + COALESCE(tokens_out, 0)), 0), \
                    COALESCE(SUM(COALESCE(cost, 0.0)), 0.0) \
             FROM agent_tasks \
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL) \
               AND COALESCE(task_type, '') NOT IN ('bot_delegation', 'bot_routine', 'idempotency_fence') \
               AND status IN ('completed', 'failed') \
               AND (COALESCE(tokens_in, 0) > 0 OR COALESCE(tokens_out, 0) > 0 OR COALESCE(cost, 0.0) > 0.0) \
             GROUP BY strftime('%Y', datetime(COALESCE(completed_at, created_at), 'unixepoch'))",
            crate::turso_params![profile_id],
        )
        .await
    {
        while let Ok(Some(row)) = task_yearly_rows.next().await {
            let yr: String = row.get(0).unwrap_or_default();
            merge_bucket_stats(
                &mut yearly_map,
                &yr,
                BucketStats {
                    sessions: 0,
                    messages: 0,
                    tokens: row.get(1).unwrap_or(0),
                    cost: row.get(2).unwrap_or(0.0),
                    tool_calls: 0,
                },
            );
        }
    }

    let mut ts_lifetime = Vec::new();
    let mut cost_lifetime: HashMap<String, f64> = HashMap::new();
    let mut tokens_lifetime: HashMap<String, i64> = HashMap::new();
    let mut sessions_lifetime: HashMap<String, i64> = HashMap::new();
    let mut tool_calls_lifetime: HashMap<String, i64> = HashMap::new();
    for (yr, stats) in &yearly_map {
        ts_lifetime.push(json!({
            "date": yr,
            "sessions": stats.sessions,
            "messages": stats.messages,
            "tokens": stats.tokens,
            "cost": stats.cost,
            "tool_calls": stats.tool_calls
        }));
        cost_lifetime.insert(yr.clone(), stats.cost);
        tokens_lifetime.insert(yr.clone(), stats.tokens);
        sessions_lifetime.insert(yr.clone(), stats.sessions);
        tool_calls_lifetime.insert(yr.clone(), stats.tool_calls);
    }

    let s_7d_json = json!(ts_7d).to_string();
    let s_30d_json = json!(ts_30d).to_string();
    let s_12m_json = json!(ts_12m).to_string();
    let s_life_json = json!(sessions_lifetime).to_string();
    let c_7d_json = json!(cost_7d).to_string();
    let c_30d_json = json!(cost_30d).to_string();
    let c_12m_json = json!(cost_12m).to_string();
    let c_life_json = json!(cost_lifetime).to_string();
    let t_7d_json = json!(tokens_7d).to_string();
    let t_30d_json = json!(tokens_30d).to_string();
    let t_12m_json = json!(tokens_12m).to_string();
    let t_life_json = json!(tokens_lifetime).to_string();
    let tc_7d_json = json!(tool_calls_7d).to_string();
    let tc_30d_json = json!(tool_calls_30d).to_string();
    let tc_12m_json = json!(tool_calls_12m).to_string();
    let tc_life_json = json!(tool_calls_lifetime).to_string();

    let insert_upsert_sql = r#"
        INSERT INTO agent_analytics (
            id, profile_id, total_sessions, total_messages, total_user_messages,
            total_assistant_messages, total_tool_calls, total_prompt_tokens,
            total_completion_tokens, total_tokens, total_cost, sessions_7d,
            sessions_30d, sessions_12m, sessions_lifetime, cost_7d, cost_30d,
            cost_12m, cost_lifetime, tokens_7d, tokens_30d, tokens_12m,
            tokens_lifetime, model_breakdown, provider_breakdown, tool_breakdown,
            staff_breakdown, last_aggregated_at, created_at, updated_at,
            total_reasoning_tokens, tool_calls_7d, tool_calls_30d, tool_calls_12m,
            tool_calls_lifetime
        ) VALUES (
            hex(randomblob(16)), ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10,
            ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22,
            ?23, ?24, '{}', ?25, ?26, ?26, ?26, ?27, ?28, ?29, ?30, ?31
        ) ON CONFLICT(profile_id) DO UPDATE SET
            total_sessions = excluded.total_sessions,
            total_messages = excluded.total_messages,
            total_user_messages = excluded.total_user_messages,
            total_assistant_messages = excluded.total_assistant_messages,
            total_tool_calls = excluded.total_tool_calls,
            total_prompt_tokens = excluded.total_prompt_tokens,
            total_completion_tokens = excluded.total_completion_tokens,
            total_tokens = excluded.total_tokens,
            total_cost = excluded.total_cost,
            sessions_7d = excluded.sessions_7d,
            sessions_30d = excluded.sessions_30d,
            sessions_12m = excluded.sessions_12m,
            sessions_lifetime = excluded.sessions_lifetime,
            cost_7d = excluded.cost_7d,
            cost_30d = excluded.cost_30d,
            cost_12m = excluded.cost_12m,
            cost_lifetime = excluded.cost_lifetime,
            tokens_7d = excluded.tokens_7d,
            tokens_30d = excluded.tokens_30d,
            tokens_12m = excluded.tokens_12m,
            tokens_lifetime = excluded.tokens_lifetime,
            model_breakdown = excluded.model_breakdown,
            provider_breakdown = excluded.provider_breakdown,
            staff_breakdown = excluded.staff_breakdown,
            last_aggregated_at = excluded.last_aggregated_at,
            updated_at = excluded.updated_at,
            total_reasoning_tokens = excluded.total_reasoning_tokens,
            tool_calls_7d = excluded.tool_calls_7d,
            tool_calls_30d = excluded.tool_calls_30d,
            tool_calls_12m = excluded.tool_calls_12m,
            tool_calls_lifetime = excluded.tool_calls_lifetime
    "#;
    let _ = conn.execute(
        insert_upsert_sql,
        crate::turso_params![
            profile_id,
            tot_sessions,
            tot_messages,
            tot_user_msgs,
            tot_asst_msgs,
            tot_tool_calls,
            tot_prompt_tokens,
            tot_comp_tokens,
            tot_tokens,
            tot_cost,
            s_7d_json,
            s_30d_json,
            s_12m_json,
            s_life_json,
            c_7d_json,
            c_30d_json,
            c_12m_json,
            c_life_json,
            t_7d_json,
            t_30d_json,
            t_12m_json,
            t_life_json,
            model_json.clone(),
            provider_json.clone(),
            staff_json.clone(),
            now,
            tot_reasoning_tokens,
            tc_7d_json,
            tc_30d_json,
            tc_12m_json,
            tc_life_json,
        ],
    )
    .await;

    // 6. Delete chats older than 90 days after aggregation (preserve pinned & saved chats forever)
    let ninety_days_ago = now - (90 * 86400);
    let _ = conn.execute(
        "DELETE FROM agent_chat_messages WHERE session_id IN (SELECT id FROM agent_chat_sessions WHERE profile_id = ?1 AND updated_at < ?2 AND COALESCE(is_pinned, 0) = 0 AND COALESCE(is_saved, 0) = 0)",
        crate::turso_params![profile_id, ninety_days_ago],
    ).await;
    let _ = conn.execute(
        "DELETE FROM agent_chat_sessions WHERE profile_id = ?1 AND updated_at < ?2 AND COALESCE(is_pinned, 0) = 0 AND COALESCE(is_saved, 0) = 0",
        crate::turso_params![profile_id, ninety_days_ago],
    ).await;

    Ok(AgentAnalyticsRow {
        id: format!("aa_{}", profile_id),
        profile_id: profile_id.to_string(),
        total_sessions: tot_sessions,
        total_messages: tot_messages,
        total_user_messages: tot_user_msgs,
        total_assistant_messages: tot_asst_msgs,
        total_tool_calls: tot_tool_calls,
        total_prompt_tokens: tot_prompt_tokens,
        total_completion_tokens: tot_comp_tokens,
        total_reasoning_tokens: tot_reasoning_tokens,
        total_tokens: tot_tokens,
        total_cost: tot_cost,
        sessions_7d: json!(ts_7d),
        sessions_30d: json!(ts_30d),
        sessions_12m: json!(ts_12m),
        sessions_lifetime: json!(sessions_lifetime),
        cost_7d: json!(cost_7d),
        cost_30d: json!(cost_30d),
        cost_12m: json!(cost_12m),
        cost_lifetime: json!(cost_lifetime),
        tokens_7d: json!(tokens_7d),
        tokens_30d: json!(tokens_30d),
        tokens_12m: json!(tokens_12m),
        tokens_lifetime: json!(tokens_lifetime),
        tool_calls_7d: json!(tool_calls_7d),
        tool_calls_30d: json!(tool_calls_30d),
        tool_calls_12m: json!(tool_calls_12m),
        tool_calls_lifetime: json!(tool_calls_lifetime),
        model_breakdown: serde_json::from_str(&model_json).unwrap_or(json!({})),
        provider_breakdown: serde_json::from_str(&provider_json).unwrap_or(json!({})),
        tool_breakdown: json!({}),
        staff_breakdown: serde_json::from_str(&staff_json).unwrap_or(json!({})),
        last_aggregated_at: now,
        created_at: now,
        updated_at: now,
    })
}

#[tauri::command]
pub async fn aggregate_agent_analytics_cmd(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    aggregate_agent_analytics(&conn, &profile_id).await.map(|_| ())
}

#[tauri::command]
pub async fn get_agent_analytics(
    _app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Option<AgentAnalyticsRow>, String> {
    let profile_id = match state.require_profile_for_window(window.label()).await {
        Ok(p) => p,
        Err(_) => return Ok(None),
    };
    let db = match state.require_user_db_for_window(window.label()).await {
        Ok(d) => d,
        Err(_) => return Ok(None),
    };
    let conn = match db.conn() {
        Ok(c) => c,
        Err(_) => return Ok(None),
    };

    // 1. FAST PATH: Direct single SELECT from pre-aggregated `agent_analytics` table (< 50ms)
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, profile_id, total_sessions, total_messages, total_user_messages, \
                    total_assistant_messages, total_tool_calls, total_prompt_tokens, \
                    total_completion_tokens, total_tokens, total_cost, sessions_7d, \
                    sessions_30d, sessions_12m, sessions_lifetime, cost_7d, cost_30d, \
                    cost_12m, cost_lifetime, tokens_7d, tokens_30d, tokens_12m, \
                    tokens_lifetime, model_breakdown, provider_breakdown, tool_breakdown, \
                    staff_breakdown, last_aggregated_at, created_at, updated_at, \
                    COALESCE(total_reasoning_tokens, 0), COALESCE(tool_calls_7d, '[]'), \
                    COALESCE(tool_calls_30d, '[]'), COALESCE(tool_calls_12m, '[]'), \
                    COALESCE(tool_calls_lifetime, '{}') \
             FROM agent_analytics \
             WHERE profile_id = ?1 OR profile_id = '' OR profile_id IS NULL \
             ORDER BY (CASE WHEN profile_id = ?1 THEN 1 ELSE 0 END) DESC LIMIT 1",
            crate::turso_params![&profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            return Ok(Some(AgentAnalyticsRow {
                id: row.get(0).unwrap_or_else(|_| format!("aa_{}", profile_id)),
                profile_id: row.get(1).unwrap_or_else(|_| profile_id.clone()),
                total_sessions: row.get(2).unwrap_or(0),
                total_messages: row.get(3).unwrap_or(0),
                total_user_messages: row.get(4).unwrap_or(0),
                total_assistant_messages: row.get(5).unwrap_or(0),
                total_tool_calls: row.get(6).unwrap_or(0),
                total_prompt_tokens: row.get(7).unwrap_or(0),
                total_completion_tokens: row.get(8).unwrap_or(0),
                total_tokens: row.get(9).unwrap_or(0),
                total_cost: row.get(10).unwrap_or(0.0),
                sessions_7d: row.get::<String>(11).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                sessions_30d: row.get::<String>(12).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                sessions_12m: row.get::<String>(13).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                sessions_lifetime: row.get::<String>(14).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!({})),
                cost_7d: row.get::<String>(15).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                cost_30d: row.get::<String>(16).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                cost_12m: row.get::<String>(17).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                cost_lifetime: row.get::<String>(18).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!({})),
                tokens_7d: row.get::<String>(19).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                tokens_30d: row.get::<String>(20).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                tokens_12m: row.get::<String>(21).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                tokens_lifetime: row.get::<String>(22).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!({})),
                tool_calls_7d: row.get::<String>(31).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                tool_calls_30d: row.get::<String>(32).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                tool_calls_12m: row.get::<String>(33).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!([])),
                tool_calls_lifetime: row.get::<String>(34).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!({})),
                model_breakdown: row.get::<String>(23).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!({})),
                provider_breakdown: row.get::<String>(24).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!({})),
                tool_breakdown: row.get::<String>(25).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!({})),
                staff_breakdown: row.get::<String>(26).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or(json!({})),
                last_aggregated_at: row.get(27).unwrap_or(0),
                created_at: row.get(28).unwrap_or(0),
                updated_at: row.get(29).unwrap_or(0),
                total_reasoning_tokens: row.get(30).unwrap_or(0),
            }));
        }
    }

    // 2. Only if the table row has not been aggregated yet, do initial aggregate
    match aggregate_agent_analytics(&conn, &profile_id).await {
        Ok(row) => Ok(Some(row)),
        Err(err) => {
            log::warn!("aggregate_agent_analytics error: {}, returning default row", err);
            let now = chrono::Utc::now().timestamp();
            Ok(Some(AgentAnalyticsRow {
                id: format!("aa_{}", profile_id),
                profile_id: profile_id.to_string(),
                total_sessions: 0,
                total_messages: 0,
                total_user_messages: 0,
                total_assistant_messages: 0,
                total_tool_calls: 0,
                total_prompt_tokens: 0,
                total_completion_tokens: 0,
                total_reasoning_tokens: 0,
                total_tokens: 0,
                total_cost: 0.0,
                sessions_7d: json!([]),
                sessions_30d: json!([]),
                sessions_12m: json!([]),
                sessions_lifetime: json!({}),
                cost_7d: json!([]),
                cost_30d: json!([]),
                cost_12m: json!([]),
                cost_lifetime: json!({}),
                tokens_7d: json!([]),
                tokens_30d: json!([]),
                tokens_12m: json!([]),
                tokens_lifetime: json!({}),
                tool_calls_7d: json!([]),
                tool_calls_30d: json!([]),
                tool_calls_12m: json!([]),
                tool_calls_lifetime: json!({}),
                model_breakdown: json!({}),
                provider_breakdown: json!({}),
                tool_breakdown: json!({}),
                staff_breakdown: json!({}),
                last_aggregated_at: now,
                created_at: now,
                updated_at: now,
            }))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_merge_model_provider_usage_combines_chat_and_automations() {
        let mut models = HashMap::new();
        let mut providers = HashMap::new();

        merge_model_provider_usage(&mut models, &mut providers, "gpt-4o", "openai", 2, 1200, 0.015, 0);
        merge_model_provider_usage(&mut models, &mut providers, "gpt-4o", "openai", 0, 800, 0.010, 3);
        merge_model_provider_usage(&mut models, &mut providers, "automation", "automation", 0, 400, 0.002, 1);

        assert_eq!(models["gpt-4o"]["sessions"], 2);
        assert_eq!(models["gpt-4o"]["tokens"], 2000);
        assert!((models["gpt-4o"]["cost"].as_f64().unwrap() - 0.025).abs() < 1e-9);
        assert_eq!(models["gpt-4o"]["automation_runs"], 3);

        assert_eq!(providers["openai"]["sessions"], 2);
        assert_eq!(providers["openai"]["tokens"], 2000);
        assert_eq!(providers["openai"]["automation_runs"], 3);
        assert_eq!(providers["automation"]["automation_runs"], 1);
    }

    #[test]
    fn test_merge_bucket_stats_and_push_period_bucket() {
        let mut monthly = BTreeMap::new();
        merge_bucket_stats(
            &mut monthly,
            "2026-12",
            BucketStats { sessions: 1, messages: 4, tokens: 500, cost: 0.01, tool_calls: 2 },
        );
        merge_bucket_stats(
            &mut monthly,
            "2026-12",
            BucketStats { sessions: 0, messages: 0, tokens: 350, cost: 0.007, tool_calls: 0 },
        );
        merge_bucket_stats(
            &mut monthly,
            "2026-11",
            BucketStats { sessions: 0, messages: 0, tokens: 200, cost: 0.004, tool_calls: 0 },
        );

        let keys: Vec<&String> = monthly.keys().collect();
        assert_eq!(keys, vec!["2026-11", "2026-12"]);

        let mut ts = Vec::new();
        let mut costs = Vec::new();
        let mut toks = Vec::new();
        let mut tcs = Vec::new();
        for (dt, stats) in &monthly {
            push_period_bucket(&mut ts, &mut costs, &mut toks, &mut tcs, dt, *stats);
        }

        assert_eq!(ts.len(), 2);
        assert_eq!(ts[0]["date"], "2026-11");
        assert_eq!(ts[0]["tokens"], 200);
        assert_eq!(ts[1]["tokens"], 850);
        assert!((costs[1]["cost"].as_f64().unwrap() - 0.017).abs() < 1e-9);
    }
}

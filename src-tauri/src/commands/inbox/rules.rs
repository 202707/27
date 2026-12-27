// src-tauri/src/commands/inbox/rules.rs
//
// Inbox rules commands — manage plain-English triage rules per mailbox.
//
// Commands:
//   inbox_list_rules    — list rules for the active profile (optionally filtered by mailbox)
//   inbox_create_rule   — add a new triage rule
//   inbox_update_rule   — update mutable rule fields (dynamic SET)
//   inbox_delete_rule   — permanently remove a rule by id
//
// All commands gate on license + active profile.
// Queries are always scoped WHERE profile_id = ?.

use crate::db::turso::TursoParam;
use crate::db::turso::TursoRow;
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Structs ───────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct InboxRule {
    pub id: String,
    pub profile_id: String,
    pub user_id: Option<String>,
    pub staff_id: Option<String>,
    pub updated_by: Option<String>,
    pub mailbox_id: Option<String>,
    pub name: Option<String>,
    pub prompt: String,
    pub actions_json: String,
    pub conditions_json: String,
    pub learned_patterns_json: String,
    pub is_enabled: i64,
    pub sort_order: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateRuleData {
    pub mailbox_id: Option<String>,
    pub name: Option<String>,
    pub prompt: String,
    pub actions_json: String,
    pub conditions_json: Option<String>,
    pub learned_patterns_json: Option<String>,
    pub user_id: Option<String>,
    pub staff_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateRuleData {
    pub name: Option<String>,
    pub prompt: Option<String>,
    pub actions_json: Option<String>,
    pub conditions_json: Option<String>,
    pub learned_patterns_json: Option<String>,
    pub is_enabled: Option<i64>,
    pub sort_order: Option<i64>,
    pub updated_by: Option<String>,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/// Validates rule actions against safety tiers:
/// - Permanently forbids `delete` and `notify_sender`
/// - Forbids AI template variables (`{{ ... }}`) in `send`, `forward`, or `webhook` actions.
pub(crate) fn validate_rule_actions_json(actions_json: &str) -> Result<(), String> {
    let val: serde_json::Value = serde_json::from_str(actions_json)
        .map_err(|e| format!("Invalid actions_json: {e}"))?;
    let arr = val
        .as_array()
        .ok_or_else(|| "actions_json must be a JSON array".to_string())?;
    for entry in arr {
        let act = entry
            .get("action")
            .or_else(|| entry.get("type"))
            .or_else(|| entry.get("tool"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .trim()
            .to_ascii_lowercase();
        if act == "delete" || act == "trash" || act == "permanent_delete" {
            return Err("Action 'delete' is disabled for automated Inbox rules".to_string());
        }
        if act == "notify_sender" || act == "auto_reply_sender" {
            return Err("Action 'notify_sender' is disabled for safety".to_string());
        }
        if matches!(act.as_str(), "send" | "forward" | "webhook") {
            let serialized = entry.to_string();
            if serialized.contains("{{") || serialized.contains("}}") {
                return Err(format!(
                    "Action '{act}' requires fixed values — AI template placeholders ({{{{ }}}}) are not permitted"
                ));
            }
        }
    }
    Ok(())
}

fn row_to_rule(row: &TursoRow) -> InboxRule {
    InboxRule {
        id:                    row.get::<String>(0).unwrap_or_default(),
        profile_id:            row.get::<String>(1).unwrap_or_default(),
        user_id:               row.get::<Option<String>>(2).unwrap_or(None),
        staff_id:              row.get::<Option<String>>(3).unwrap_or(None),
        updated_by:            row.get::<Option<String>>(4).unwrap_or(None),
        mailbox_id:            row.get::<Option<String>>(5).unwrap_or(None),
        name:                  row.get::<Option<String>>(6).unwrap_or(None),
        prompt:                row.get::<String>(7).unwrap_or_default(),
        actions_json:          row.get::<String>(8).unwrap_or_else(|_| "[]".into()),
        conditions_json:       row.get::<String>(9).unwrap_or_else(|_| "{}".into()),
        learned_patterns_json: row.get::<String>(10).unwrap_or_else(|_| "{}".into()),
        is_enabled:            row.get::<i64>(11).unwrap_or(1),
        sort_order:            row.get::<i64>(12).unwrap_or(0),
        created_at:            row.get::<i64>(13).unwrap_or(0),
        updated_at:            row.get::<i64>(14).unwrap_or(0),
    }
}

const SELECT_RULE: &str =
    "SELECT id, profile_id, user_id, staff_id, updated_by, mailbox_id, name,
            prompt, actions_json, COALESCE(conditions_json, '{}'),
            COALESCE(learned_patterns_json, '{}'), is_enabled, sort_order, created_at, updated_at
     FROM inbox_rules";

// ── inbox_list_rules ──────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_list_rules(
    mailbox_id: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxRule>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sql = format!(
        "{} WHERE profile_id = ? AND (? IS NULL OR mailbox_id = ?)
         ORDER BY sort_order ASC, created_at ASC",
        SELECT_RULE
    );

    let mut rows = conn
        .query(
            &sql,
            crate::turso_params![profile_id, mailbox_id.clone(), mailbox_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rules = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        rules.push(row_to_rule(&row));
    }
    Ok(rules)
}

// ── inbox_create_rule ─────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_create_rule(
    data: CreateRuleData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxRule, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    validate_rule_actions_json(&data.actions_json)?;
    let conditions_json = data
        .conditions_json
        .filter(|s| serde_json::from_str::<serde_json::Value>(s).is_ok())
        .unwrap_or_else(|| "{}".to_string());
    let learned_json = data
        .learned_patterns_json
        .filter(|s| serde_json::from_str::<serde_json::Value>(s).is_ok())
        .unwrap_or_else(|| "{}".to_string());

    let id = uuid::Uuid::new_v4().to_string();
    let now = Utc::now().timestamp();

    conn.execute(
        "INSERT INTO inbox_rules
             (id, profile_id, user_id, staff_id, mailbox_id, name,
              prompt, actions_json, conditions_json, learned_patterns_json,
              is_enabled, sort_order, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,1,0,?,?)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            data.user_id,
            data.staff_id,
            data.mailbox_id,
            data.name,
            data.prompt,
            data.actions_json,
            conditions_json,
            learned_json,
            now,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_RULE);
    let mut rows = conn
        .query(&sel, crate::turso_params![id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_rule(&row)),
        _ => Err("Rule not found after insert".into()),
    }
}

// ── inbox_update_rule ─────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_update_rule(
    rule_id: String,
    data: UpdateRuleData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxRule, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if let Some(ref aj) = data.actions_json {
        validate_rule_actions_json(aj)?;
    }

    let now = Utc::now().timestamp();
    let mut sets: Vec<&'static str> = Vec::new();
    let mut params: Vec<TursoParam> = Vec::new();

    sets.push("updated_at = ?");
    params.push(now.into());

    if let Some(v) = data.name                  { sets.push("name = ?");                  params.push(v.into()); }
    if let Some(v) = data.prompt                { sets.push("prompt = ?");                params.push(v.into()); }
    if let Some(v) = data.actions_json          { sets.push("actions_json = ?");          params.push(v.into()); }
    if let Some(v) = data.conditions_json       { sets.push("conditions_json = ?");       params.push(v.into()); }
    if let Some(v) = data.learned_patterns_json { sets.push("learned_patterns_json = ?"); params.push(v.into()); }
    if let Some(v) = data.is_enabled            { sets.push("is_enabled = ?");            params.push(v.into()); }
    if let Some(v) = data.sort_order            { sets.push("sort_order = ?");            params.push(v.into()); }
    if let Some(v) = data.updated_by            { sets.push("updated_by = ?");            params.push(v.into()); }

    params.push(rule_id.clone().into());
    params.push(profile_id.clone().into());

    let sql = format!(
        "UPDATE inbox_rules SET {} WHERE id = ? AND profile_id = ?",
        sets.join(", ")
    );
    conn.execute(&sql, params).await.map_err(|e| e.to_string())?;

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_RULE);
    let mut rows = conn
        .query(&sel, crate::turso_params![rule_id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_rule(&row)),
        _ => Err("Rule not found after update".into()),
    }
}

// ── inbox_delete_rule ─────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_delete_rule(
    rule_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "DELETE FROM inbox_rules WHERE id = ? AND profile_id = ?",
        crate::turso_params![rule_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

// ── inbox_run_rule_agent ──────────────────────────────────────────────────────
// Rule action dispatcher for the 'run_agent' action type (P2).
//
// When a triage rule fires with a 'run_agent' action this command creates an
// agent_tasks row (task_type='inbox_triage', status='pending') containing the
// thread context and rule prompt. The agent worker picks it up asynchronously.
//
// Returns the new agent_tasks.id so the caller can poll for completion.

#[tauri::command]
pub async fn inbox_run_rule_agent(
    thread_id: String,
    rule_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<String, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Fetch the rule and verify it has a 'run_agent' action
    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_RULE);
    let mut rule_rows = conn
        .query(&sel, crate::turso_params![rule_id.clone(), profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    let rule = match rule_rows.next().await {
        Ok(Some(row)) => row_to_rule(&row),
        _ => return Err(format!("Rule {rule_id} not found")),
    };

    if !rule.actions_json.contains("run_agent") {
        return Err(format!(
            "Rule {rule_id} does not have a 'run_agent' action"
        ));
    }

    // 2. Fetch thread subject + latest message snippet
    let mut thread_rows = conn
        .query(
            "SELECT t.subject, m.snippet \
             FROM inbox_threads t \
             LEFT JOIN inbox_messages m \
               ON m.id = (SELECT id FROM inbox_messages \
                          WHERE thread_id = t.id \
                          ORDER BY received_at DESC LIMIT 1) \
             WHERE t.id = ? AND t.profile_id = ? LIMIT 1",
            crate::turso_params![thread_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (subject, snippet) = match thread_rows.next().await {
        Ok(Some(row)) => (
            row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_default(),
            row.get::<Option<String>>(1).unwrap_or(None).unwrap_or_default(),
        ),
        _ => return Err(format!("Thread {thread_id} not found")),
    };

    // 3. Build input JSON
    let input_json = serde_json::json!({
        "thread_id": thread_id,
        "rule_id":   rule_id,
        "prompt":    rule.prompt,
        "subject":   subject,
        "snippet":   snippet,
    })
    .to_string();

    // 4. Insert agent_tasks row
    let task_id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().timestamp();

    conn.execute(
        "INSERT INTO agent_tasks \
         (id, agent_id, profile_id, title, input, status, created_at, updated_at) \
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)",
        crate::turso_params![
            task_id.clone(),
            "inbox_triage",          // logical agent identifier
            profile_id,
            format!("Triage: {subject}"),
            input_json,
            now,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(task_id)
}

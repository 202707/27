// src-tauri/src/commands/inbox/address_rules.rs
//
// Inbox address-rule commands — allow/block/suppress per email pattern.
//
// Commands:
//   inbox_list_address_rules  — list address rules for the active profile
//   inbox_add_address_rule    — add a new allow/block/suppress rule
//   inbox_remove_address_rule — delete an address rule by id
//
// All commands gate on license + active profile.
// Queries are always scoped WHERE profile_id = ?.

use crate::db::turso::TursoRow;
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Structs ───────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct InboxAddressRule {
    pub id: String,
    pub profile_id: String,
    pub user_id: Option<String>,
    pub staff_id: Option<String>,
    pub updated_by: Option<String>,
    pub mailbox_id: Option<String>,
    pub pattern: String,
    pub direction: String,
    pub action: String,
    pub reason: Option<String>,
    pub source: Option<String>,
    pub created_at: i64,
    pub updated_at: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct CreateAddressRuleData {
    pub mailbox_id: Option<String>,
    pub pattern: String,
    pub direction: String,
    pub action: String,
    pub reason: Option<String>,
    pub source: Option<String>,
    pub user_id: Option<String>,
    pub staff_id: Option<String>,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn row_to_address_rule(row: &TursoRow) -> InboxAddressRule {
    InboxAddressRule {
        id:          row.get::<String>(0).unwrap_or_default(),
        profile_id:  row.get::<String>(1).unwrap_or_default(),
        user_id:     row.get::<Option<String>>(2).unwrap_or(None),
        staff_id:    row.get::<Option<String>>(3).unwrap_or(None),
        updated_by:  row.get::<Option<String>>(4).unwrap_or(None),
        mailbox_id:  row.get::<Option<String>>(5).unwrap_or(None),
        pattern:     row.get::<String>(6).unwrap_or_default(),
        direction:   row.get::<String>(7).unwrap_or_default(),
        action:      row.get::<String>(8).unwrap_or_default(),
        reason:      row.get::<Option<String>>(9).unwrap_or(None),
        source:      row.get::<Option<String>>(10).unwrap_or(None),
        created_at:  row.get::<i64>(11).unwrap_or(0),
        updated_at:  row.get::<Option<i64>>(12).unwrap_or(None),
    }
}

const SELECT_ADDRESS_RULE: &str =
    "SELECT id, profile_id, user_id, staff_id, updated_by, mailbox_id,
            pattern, direction, action, reason, source, created_at, updated_at
     FROM inbox_address_rules";

// ── inbox_list_address_rules ──────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_list_address_rules(
    mailbox_id: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxAddressRule>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sql = format!(
        "{} WHERE profile_id = ? AND (? IS NULL OR mailbox_id = ?)
         ORDER BY created_at DESC",
        SELECT_ADDRESS_RULE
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
        rules.push(row_to_address_rule(&row));
    }
    Ok(rules)
}

// ── inbox_add_address_rule ────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_add_address_rule(
    data: CreateAddressRuleData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxAddressRule, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let id = uuid::Uuid::new_v4().to_string();
    let now = Utc::now().timestamp();

    conn.execute(
        "INSERT INTO inbox_address_rules
             (id, profile_id, user_id, staff_id, mailbox_id, pattern,
              direction, action, reason, source, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            data.user_id,
            data.staff_id,
            data.mailbox_id,
            data.pattern,
            data.direction,
            data.action,
            data.reason,
            data.source,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_ADDRESS_RULE);
    let mut rows = conn
        .query(&sel, crate::turso_params![id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_address_rule(&row)),
        _ => Err("Address rule not found after insert".into()),
    }
}

// ── inbox_remove_address_rule ─────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_remove_address_rule(
    rule_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "DELETE FROM inbox_address_rules WHERE id = ? AND profile_id = ?",
        crate::turso_params![rule_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

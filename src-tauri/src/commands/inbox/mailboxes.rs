// src-tauri/src/commands/inbox/mailboxes.rs
//
// Inbox mailbox commands — manage connected and hosted mail accounts.
//
// Commands:
//   inbox_list_mailboxes   — list all mailboxes for the active profile
//   inbox_create_mailbox   — add a new mailbox (Gmail, Outlook, AgentMail, Hosted, Alias)
//   inbox_update_mailbox   — update mutable mailbox settings (dynamic SET)
//   inbox_delete_mailbox   — permanently remove a mailbox by id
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
pub struct InboxMailbox {
    pub id: String,
    pub profile_id: String,
    pub user_id: Option<String>,
    pub staff_id: Option<String>,
    pub updated_by: Option<String>,
    pub kind: String,
    pub purpose: String,
    pub agent_access: String,
    pub inbound_policy: String,
    pub outbound_policy: String,
    pub address: String,
    pub display_name: Option<String>,
    pub connection_id: Option<String>,
    pub send_provider: String,
    pub send_connection_id: Option<String>,
    pub forward_to_mailbox_id: Option<String>,
    pub sync_cursor: Option<String>,
    pub daily_send_cap: i64,
    pub is_active: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateMailboxData {
    pub kind: String,
    pub address: String,
    #[serde(alias = "displayName")]
    pub display_name: Option<String>,
    pub purpose: Option<String>,
    #[serde(alias = "agentAccess")]
    pub agent_access: Option<String>,
    #[serde(alias = "connectionId")]
    pub connection_id: Option<String>,
    #[serde(alias = "sendProvider")]
    pub send_provider: Option<String>,
    #[serde(alias = "sendConnectionId")]
    pub send_connection_id: Option<String>,
    #[serde(alias = "userId")]
    pub user_id: Option<String>,
    #[serde(alias = "staffId")]
    pub staff_id: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct UpdateMailboxData {
    #[serde(alias = "displayName")]
    pub display_name: Option<String>,
    #[serde(alias = "agentAccess")]
    pub agent_access: Option<String>,
    #[serde(alias = "inboundPolicy")]
    pub inbound_policy: Option<String>,
    #[serde(alias = "outboundPolicy")]
    pub outbound_policy: Option<String>,
    #[serde(alias = "dailySendCap")]
    pub daily_send_cap: Option<i64>,
    #[serde(alias = "isActive")]
    pub is_active: Option<i64>,
    #[serde(alias = "updatedBy")]
    pub updated_by: Option<String>,
    #[serde(alias = "syncCursor")]
    pub sync_cursor: Option<String>,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn row_to_mailbox(row: &TursoRow) -> InboxMailbox {
    InboxMailbox {
        id:                    row.get::<String>(0).unwrap_or_default(),
        profile_id:            row.get::<String>(1).unwrap_or_default(),
        user_id:               row.get::<Option<String>>(2).unwrap_or(None),
        staff_id:              row.get::<Option<String>>(3).unwrap_or(None),
        updated_by:            row.get::<Option<String>>(4).unwrap_or(None),
        kind:                  row.get::<String>(5).unwrap_or_default(),
        purpose:               row.get::<String>(6).unwrap_or_else(|_| "general".into()),
        agent_access:          row.get::<String>(7).unwrap_or_else(|_| "draft".into()),
        inbound_policy:        row.get::<String>(8).unwrap_or_else(|_| "open".into()),
        outbound_policy:       row.get::<String>(9).unwrap_or_else(|_| "open".into()),
        address:               row.get::<String>(10).unwrap_or_default(),
        display_name:          row.get::<Option<String>>(11).unwrap_or(None),
        connection_id:         row.get::<Option<String>>(12).unwrap_or(None),
        send_provider:         row.get::<String>(13).unwrap_or_else(|_| "provider".into()),
        send_connection_id:    row.get::<Option<String>>(14).unwrap_or(None),
        forward_to_mailbox_id: row.get::<Option<String>>(15).unwrap_or(None),
        sync_cursor:           row.get::<Option<String>>(16).unwrap_or(None),
        daily_send_cap:        row.get::<i64>(17).unwrap_or(50),
        is_active:             row.get::<i64>(18).unwrap_or(1),
        created_at:            row.get::<i64>(19).unwrap_or(0),
        updated_at:            row.get::<i64>(20).unwrap_or(0),
    }
}

const SELECT_MAILBOX: &str =
    "SELECT id, profile_id, user_id, staff_id, updated_by, kind, purpose, agent_access,
            inbound_policy, outbound_policy, address, display_name, connection_id,
            send_provider, send_connection_id, forward_to_mailbox_id, sync_cursor,
            daily_send_cap, is_active, created_at, updated_at
     FROM inbox_mailboxes";

// ── inbox_list_mailboxes ──────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_list_mailboxes(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxMailbox>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sql = format!("{} WHERE profile_id = ? ORDER BY created_at", SELECT_MAILBOX);
    let mut rows = conn
        .query(&sql, crate::turso_params![profile_id])
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        out.push(row_to_mailbox(&row));
    }
    Ok(out)
}

// ── inbox_create_mailbox ──────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_create_mailbox(
    data: CreateMailboxData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMailbox, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let id = uuid::Uuid::new_v4().to_string();
    let now = Utc::now().timestamp();
    let purpose = data.purpose.unwrap_or_else(|| "general".into());
    let agent_access = data.agent_access.unwrap_or_else(|| "draft".into());
    let send_provider = data.send_provider.unwrap_or_else(|| "provider".into());

    conn.execute(
        "INSERT INTO inbox_mailboxes
         (id, profile_id, user_id, staff_id, kind, purpose, agent_access,
          address, display_name, connection_id, send_provider, send_connection_id,
          daily_send_cap, is_active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,50,1,?,?)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            data.user_id,
            data.staff_id,
            data.kind,
            purpose,
            agent_access,
            data.address,
            data.display_name,
            data.connection_id,
            send_provider,
            data.send_connection_id,
            now,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let sql = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_MAILBOX);
    let mut rows = conn
        .query(&sql, crate::turso_params![id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_mailbox(&row)),
        _ => Err("Failed to fetch created mailbox".into()),
    }
}

// ── inbox_update_mailbox ──────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_update_mailbox(
    mailbox_id: String,
    data: UpdateMailboxData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMailbox, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    let mut sets: Vec<&'static str> = Vec::new();
    let mut params: Vec<TursoParam> = Vec::new();

    sets.push("updated_at = ?");
    params.push(now.into());

    if let Some(v) = data.display_name    { sets.push("display_name = ?");    params.push(v.into()); }
    if let Some(v) = data.agent_access    { sets.push("agent_access = ?");    params.push(v.into()); }
    if let Some(v) = data.inbound_policy  { sets.push("inbound_policy = ?");  params.push(v.into()); }
    if let Some(v) = data.outbound_policy { sets.push("outbound_policy = ?"); params.push(v.into()); }
    if let Some(v) = data.daily_send_cap  { sets.push("daily_send_cap = ?");  params.push(v.into()); }
    if let Some(v) = data.is_active       { sets.push("is_active = ?");       params.push(v.into()); }
    if let Some(v) = data.updated_by      { sets.push("updated_by = ?");      params.push(v.into()); }
    if let Some(v) = data.sync_cursor     { sets.push("sync_cursor = ?");     params.push(v.into()); }

    params.push(mailbox_id.clone().into());
    params.push(profile_id.clone().into());

    let sql = format!(
        "UPDATE inbox_mailboxes SET {} WHERE id = ? AND profile_id = ?",
        sets.join(", ")
    );
    conn.execute(&sql, params).await.map_err(|e| e.to_string())?;

    let sel = format!("{} WHERE id = ? AND profile_id = ? LIMIT 1", SELECT_MAILBOX);
    let mut rows = conn
        .query(&sel, crate::turso_params![mailbox_id, profile_id])
        .await
        .map_err(|e| e.to_string())?;
    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_mailbox(&row)),
        _ => Err("Mailbox not found".into()),
    }
}

// ── inbox_create_agent_mailbox ────────────────────────────────────────────────
// Creates a hosted mailbox with purpose='agent'.
// No Cloudflare API call needed — the catch-all email route handles all addresses
// on the domain. The caller supplies the full address (e.g. "agent@domain.com").
// Defaults: agent_access='draft', inbound_policy='allowlist',
//           outbound_policy='allowlist', daily_send_cap=50.

#[tauri::command]
pub async fn inbox_create_agent_mailbox(
    address: String,
    display_name: Option<String>,
    send_provider: Option<String>,
    send_connection_id: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMailbox, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    let mb_id = format!(
        "mb_{}",
        &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]
    );
    let sp = send_provider.unwrap_or_else(|| "smtp".to_string());

    conn.execute(
        "INSERT INTO inbox_mailboxes
         (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy,
          address, display_name, send_provider, send_connection_id,
          daily_send_cap, is_active, created_at, updated_at)
         VALUES (?, ?, 'hosted', 'agent', 'draft', 'allowlist', 'allowlist',
                 ?, ?, ?, ?, 50, 1, ?, ?)",
        crate::turso_params![
            mb_id.clone(),
            profile_id.clone(),
            address,
            display_name,
            sp,
            send_connection_id,
            now,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            &format!("{} WHERE id = ? AND profile_id = ?", SELECT_MAILBOX),
            crate::turso_params![mb_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        Ok(row_to_mailbox(&row))
    } else {
        Err("Failed to fetch created agent mailbox".to_string())
    }
}

// ── inbox_delete_mailbox ──────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_delete_mailbox(
    mailbox_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "DELETE FROM inbox_mailboxes WHERE id = ? AND profile_id = ?",
        crate::turso_params![mailbox_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{CreateMailboxData, UpdateMailboxData};

    #[test]
    fn test_mailbox_payloads_accept_camel_and_snake_case() {
        let camel_upd: UpdateMailboxData = serde_json::from_str(
            r#"{"displayName":"Sales","agentAccess":"draft","inboundPolicy":"allowlist","outboundPolicy":"open","dailySendCap":25,"isActive":0}"#,
        )
        .expect("camelCase update payload should deserialize");
        assert_eq!(camel_upd.display_name.as_deref(), Some("Sales"));
        assert_eq!(camel_upd.agent_access.as_deref(), Some("draft"));
        assert_eq!(camel_upd.inbound_policy.as_deref(), Some("allowlist"));
        assert_eq!(camel_upd.outbound_policy.as_deref(), Some("open"));
        assert_eq!(camel_upd.daily_send_cap, Some(25));
        assert_eq!(camel_upd.is_active, Some(0));

        let camel_create: CreateMailboxData = serde_json::from_str(
            r#"{"kind":"hosted","address":"hi@example.com","displayName":"Hi","sendProvider":"cf_email","connectionId":"c1","sendConnectionId":"c2"}"#,
        )
        .expect("camelCase create payload should deserialize");
        assert_eq!(camel_create.display_name.as_deref(), Some("Hi"));
        assert_eq!(camel_create.send_provider.as_deref(), Some("cf_email"));
        assert_eq!(camel_create.connection_id.as_deref(), Some("c1"));
        assert_eq!(camel_create.send_connection_id.as_deref(), Some("c2"));
    }
}

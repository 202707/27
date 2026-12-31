// src-tauri/src/commands/inbox/provider.rs
//
// Inbox provider commands — mailbox connectivity, DNS health, send/receive plumbing.
//
// Commands:
//   inbox_connect_gmail        — stub (OAuth flow not yet implemented)
//   inbox_connect_outlook      — stub (OAuth flow not yet implemented)
//   inbox_setup_hosted_mailbox — stub (Cloudflare wizard deferred)
//   inbox_create_alias         — stub (Cloudflare forwarding deferred)
//   inbox_check_dns            — SPF/DKIM/DMARC lookup for a mailbox domain
//   inbox_sync_mailbox         — per-mailbox provider pull (stub logs intent)
//   inbox_purge_raw            — count + log R2 keys eligible for early delete
//   inbox_set_mailbox_policy   — update purpose/agent_access/inbound/outbound policy
//   inbox_release_held         — set screen_status='unscreened' on a held message
//   inbox_send                 — route a draft message through its send_provider
//
// All commands gate on license + active profile, scoped WHERE profile_id = ?.
// require_profile() returns a String (the profile_id directly).

use crate::commands::inbox::mailboxes::InboxMailbox;
use crate::commands::inbox::messages::InboxMessage;
use crate::db::turso::TursoParam;
use crate::db::turso::TursoRow;
use crate::AppState;
use crate::turso_params;
use chrono::{Datelike, TimeZone, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Local-only types ──────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize)]
pub struct DnsCheckResult {
    pub spf_ok: bool,
    pub dkim_ok: bool,
    pub dmarc_ok: bool,
    pub notes: String,
}

#[derive(Debug, Deserialize)]
pub struct SetMailboxPolicyData {
    pub purpose: Option<String>,
    pub agent_access: Option<String>,
    pub inbound_policy: Option<String>,
    pub outbound_policy: Option<String>,
    pub updated_by: Option<String>,
}

// ── Row helpers ───────────────────────────────────────────────────────────────

fn row_to_mailbox(row: &TursoRow) -> InboxMailbox {
    InboxMailbox {
        id:                    row.get::<String>(0).unwrap_or_default(),
        profile_id:            row.get::<String>(1).unwrap_or_default(),
        user_id:               row.get::<Option<String>>(2).unwrap_or(None),
        staff_id:              row.get::<Option<String>>(3).unwrap_or(None),
        updated_by:            row.get::<Option<String>>(4).unwrap_or(None),
        kind:                  row.get::<String>(5).unwrap_or_default(),
        purpose:               row.get::<String>(6).unwrap_or_default(),
        agent_access:          row.get::<String>(7).unwrap_or_default(),
        inbound_policy:        row.get::<String>(8).unwrap_or_default(),
        outbound_policy:       row.get::<String>(9).unwrap_or_default(),
        address:               row.get::<String>(10).unwrap_or_default(),
        display_name:          row.get::<Option<String>>(11).unwrap_or(None),
        connection_id:         row.get::<Option<String>>(12).unwrap_or(None),
        send_provider:         row.get::<String>(13).unwrap_or_default(),
        send_connection_id:    row.get::<Option<String>>(14).unwrap_or(None),
        forward_to_mailbox_id: row.get::<Option<String>>(15).unwrap_or(None),
        sync_cursor:           row.get::<Option<String>>(16).unwrap_or(None),
        daily_send_cap:        row.get::<i64>(17).unwrap_or(100),
        is_active:             row.get::<i64>(18).unwrap_or(1),
        created_at:            row.get::<i64>(19).unwrap_or(0),
        updated_at:            row.get::<i64>(20).unwrap_or(0),
    }
}

fn row_to_message(row: &TursoRow) -> InboxMessage {
    InboxMessage {
        id:                  row.get::<String>(0).unwrap_or_default(),
        profile_id:          row.get::<String>(1).unwrap_or_default(),
        thread_id:           row.get::<Option<String>>(2).unwrap_or(None),
        mailbox_id:          row.get::<String>(3).unwrap_or_default(),
        source_mailbox_id:   row.get::<String>(4).unwrap_or_default(),
        user_id:             row.get::<Option<String>>(5).unwrap_or(None),
        staff_id:            row.get::<Option<String>>(6).unwrap_or(None),
        updated_by:          row.get::<Option<String>>(7).unwrap_or(None),
        replied_by:          row.get::<Option<String>>(8).unwrap_or(None),
        provider_message_id: row.get::<String>(9).unwrap_or_default(),
        message_id_header:   row.get::<Option<String>>(10).unwrap_or(None),
        in_reply_to:         row.get::<Option<String>>(11).unwrap_or(None),
        references_header:   row.get::<Option<String>>(12).unwrap_or(None),
        direction:           row.get::<String>(13).unwrap_or_default(),
        author:              row.get::<String>(14).unwrap_or_else(|_| "external".into()),
        from_addr:           row.get::<String>(15).unwrap_or_default(),
        from_name:           row.get::<Option<String>>(16).unwrap_or(None),
        to_addrs:            row.get::<String>(17).unwrap_or_else(|_| "[]".into()),
        cc_addrs:            row.get::<Option<String>>(18).unwrap_or(None),
        subject:             row.get::<Option<String>>(19).unwrap_or(None),
        snippet:             row.get::<Option<String>>(20).unwrap_or(None),
        body_text:           row.get::<Option<String>>(21).unwrap_or(None),
        body_html:           row.get::<Option<String>>(22).unwrap_or(None),
        body_status:         row.get::<String>(23).unwrap_or_else(|_| "ready".into()),
        raw_r2_key:          row.get::<Option<String>>(24).unwrap_or(None),
        send_status:         row.get::<Option<String>>(25).unwrap_or(None),
        send_after:          row.get::<Option<i64>>(26).unwrap_or(None),
        send_error:          row.get::<Option<String>>(27).unwrap_or(None).filter(|s| !s.starts_with("__dispatching:")),
        screen_status:       row.get::<String>(28).unwrap_or_else(|_| "unscreened".into()),
        is_read:             row.get::<i64>(29).unwrap_or(0),
        has_attachments:     row.get::<i64>(30).unwrap_or(0),
        contact_id:          row.get::<Option<String>>(31).unwrap_or(None),
        received_at:         row.get::<i64>(32).unwrap_or(0),
        created_at:          row.get::<i64>(33).unwrap_or(0),
    }
}

const MB_SELECT: &str =
    "SELECT id, profile_id, user_id, staff_id, updated_by, kind, purpose, agent_access, \
     inbound_policy, outbound_policy, address, display_name, connection_id, send_provider, \
     send_connection_id, forward_to_mailbox_id, sync_cursor, daily_send_cap, is_active, \
     created_at, updated_at FROM inbox_mailboxes";

const MSG_SELECT: &str =
    "SELECT id, profile_id, thread_id, mailbox_id, source_mailbox_id, \
     user_id, staff_id, updated_by, replied_by, \
     provider_message_id, message_id_header, in_reply_to, references_header, \
     direction, author, from_addr, from_name, \
     to_addrs, cc_addrs, subject, snippet, \
     body_text, body_html, body_status, raw_r2_key, \
     send_status, send_after, send_error, \
     screen_status, is_read, has_attachments, contact_id, received_at, created_at \
     FROM inbox_messages";

// ── inbox_connect_gmail ───────────────────────────────────────────────────────
// Desktop Gmail OAuth 2.0 loopback flow (RFC 8252).
// Opens Google consent screen → listens on 127.0.0.1:19998 → exchanges code →
// stores tokens in connections table (service='gmail') → creates inbox_mailbox.
//
// Required env / settings keys (read from AppState or settings table):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
// Scopes: gmail.readonly + gmail.send + userinfo.email

#[tauri::command]
pub async fn inbox_connect_gmail(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // ── 1. Read Google OAuth credentials from settings ────────────────────────
    let mut s_rows = conn
        .query(
            "SELECT value FROM settings WHERE key IN ('google_client_id','google_client_secret') \
             AND profile_id = ? ORDER BY key",
            turso_params![profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut client_id = String::new();
    let mut client_secret = String::new();
    let mut idx = 0usize;
    while let Ok(Some(row)) = s_rows.next().await {
        let v = row.get::<String>(0).unwrap_or_default();
        if idx == 0 { client_id = v; } else { client_secret = v; }
        idx += 1;
    }

    if client_id.is_empty() || client_secret.is_empty() {
        return Err("Google OAuth credentials not configured — set google_client_id and google_client_secret in Settings > Connections".to_string());
    }

    const CALLBACK_PORT: u16 = 19998;
    let redirect_uri = format!("http://127.0.0.1:{}/callback", CALLBACK_PORT);
    let state_param = uuid::Uuid::new_v4().to_string();

    // ── 2. Build consent URL ─────────────────────────────────────────────────
    let scopes = "https://www.googleapis.com/auth/gmail.readonly \
                  https://www.googleapis.com/auth/gmail.send \
                  https://www.googleapis.com/auth/userinfo.email \
                  https://www.googleapis.com/auth/userinfo.profile";

    let auth_url = format!(
        "https://accounts.google.com/o/oauth2/v2/auth\
         ?response_type=code\
         &client_id={}\
         &redirect_uri={}\
         &scope={}\
         &state={}\
         &access_type=offline\
         &prompt=consent",
        urlencoding::encode(&client_id),
        urlencoding::encode(&redirect_uri),
        urlencoding::encode(scopes),
        urlencoding::encode(&state_param),
    );

    // ── 3. Open browser ──────────────────────────────────────────────────────
    open::that(&auth_url).map_err(|e| format!("Failed to open browser: {e}"))?;

    // ── 4. Start loopback server and wait for OAuth callback ─────────────────
    let server = tiny_http::Server::http(format!("127.0.0.1:{}", CALLBACK_PORT))
        .map_err(|e| format!("Failed to start OAuth callback server: {e}"))?;

    let mut code_opt: Option<String> = None;

    // Try up to 10 requests, waiting up to 5 minutes for each
    for _ in 0..10 {
        let req = match server.recv_timeout(std::time::Duration::from_secs(300)) {
            Ok(Some(r)) => r,
            _ => break,
        };

        let url_str = req.url().to_string();
        let query = url_str.split('?').nth(1).unwrap_or("");
        let params: std::collections::HashMap<String, String> = query
            .split('&')
            .filter_map(|kv| {
                let mut it = kv.splitn(2, '=');
                Some((
                    urlencoding::decode(it.next()?).ok()?.into_owned(),
                    urlencoding::decode(it.next().unwrap_or("")).ok()?.into_owned(),
                ))
            })
            .collect();

        if params.get("state").map(|s| s.as_str()) != Some(&state_param) {
            let _ = req.respond(tiny_http::Response::from_string("State mismatch").with_status_code(400));
            continue;
        }

        if let Some(code) = params.get("code") {
            code_opt = Some(code.clone());
            let html = r#"<!doctype html><html><body style="font-family:system-ui;background:#0f0f0f;color:#fff;display:flex;height:100vh;margin:0;align-items:center;justify-content:center"><div style="text-align:center"><div style="font-size:48px">✓</div><h2>Gmail connected!</h2><p style="color:#888">You can close this tab.</p></div><script>setTimeout(()=>window.close(),1500)</script></body></html>"#;
            let _ = req.respond(
                tiny_http::Response::from_string(html)
                    .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"text/html"[..]).unwrap()),
            );
            break;
        }
    }

    let code = code_opt.ok_or("OAuth cancelled or timed out")?;

    // ── 5. Exchange code for tokens ──────────────────────────────────────────
    let http = crate::db::turso::create_shared_http_client();
    let token_resp = http
        .post("https://oauth2.googleapis.com/token")
        .form(&[
            ("code", code.as_str()),
            ("client_id", client_id.as_str()),
            ("client_secret", client_secret.as_str()),
            ("redirect_uri", redirect_uri.as_str()),
            ("grant_type", "authorization_code"),
        ])
        .send()
        .await
        .map_err(|e| format!("Token exchange request failed: {e}"))?;

    let token_body: serde_json::Value = token_resp.json().await
        .map_err(|e| format!("Token parse failed: {e}"))?;

    let access_token = token_body["access_token"].as_str()
        .ok_or("No access_token in Google response")?;
    let refresh_token = token_body["refresh_token"].as_str().unwrap_or("");
    let expires_in = token_body["expires_in"].as_i64().unwrap_or(3600);

    // ── 6. Fetch Gmail address ───────────────────────────────────────────────
    let profile_resp = http
        .get("https://www.googleapis.com/oauth2/v2/userinfo")
        .bearer_auth(access_token)
        .send()
        .await
        .map_err(|e| format!("Userinfo request failed: {e}"))?;

    let user_info: serde_json::Value = profile_resp.json().await
        .map_err(|e| format!("Userinfo parse failed: {e}"))?;

    let gmail_address = user_info["email"].as_str()
        .ok_or("Could not get email from Google userinfo")?;
    let display_name = user_info["name"].as_str().map(|s| s.to_string());

    // ── 7. Encrypt tokens and store in connections ───────────────────────────
    let enc_secret = crate::commands::settings::get_secret();
    let enc_access = crate::vault::encrypt(access_token, &enc_secret, &profile_id)
        .map_err(|e| format!("Encrypt access_token failed: {e}"))?;
    let enc_refresh = crate::vault::encrypt(refresh_token, &enc_secret, &profile_id)
        .map_err(|e| format!("Encrypt refresh_token failed: {e}"))?;

    let now = Utc::now().timestamp();
    let token_expires_at = now + expires_in;
    let conn_id = format!("conn_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);

    conn.execute(
        "INSERT OR REPLACE INTO connections \
         (id, profile_id, name, service, client_id, access_token, refresh_token, token_expires_at, created_at, updated_at) \
         VALUES (?, ?, ?, 'gmail', ?, ?, ?, ?, ?, ?)",
        turso_params![
            conn_id.clone(), profile_id.clone(),
            format!("Gmail – {}", gmail_address),
            client_id, enc_access, enc_refresh,
            token_expires_at, now, now
        ],
    ).await.map_err(|e| e.to_string())?;

    // ── 8. Upsert inbox_mailbox ──────────────────────────────────────────────
    let mb_id = format!("mb_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
    conn.execute(
        "INSERT OR IGNORE INTO inbox_mailboxes \
         (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, \
          address, display_name, connection_id, send_provider, daily_send_cap, is_active, created_at, updated_at) \
         VALUES (?, ?, 'gmail', 'general', 'draft', 'open', 'open', ?, ?, ?, 'provider', 100, 1, ?, ?)",
        turso_params![
            mb_id, profile_id.clone(),
            gmail_address.to_string(), display_name,
            conn_id, now, now
        ],
    ).await.map_err(|e| e.to_string())?;

    Ok(format!("Gmail connected: {}", gmail_address))
}


// ── inbox_connect_outlook ─────────────────────────────────────────────────────
// Desktop Outlook/Microsoft OAuth 2.0 loopback flow (RFC 8252).
// Opens Microsoft consent screen → listens on 127.0.0.1:19999 → exchanges code →
// stores tokens in connections table (service='outlook').
//
// Required settings keys: microsoft_client_id, microsoft_client_secret, microsoft_tenant_id
// Scopes: Mail.Read, Mail.Send, User.Read, offline_access

#[tauri::command]
pub async fn inbox_connect_outlook(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // ── 1. Read Azure credentials from settings ──────────────────────────────
    let mut s_rows = conn
        .query(
            "SELECT key, value FROM settings \
             WHERE key IN ('microsoft_client_id','microsoft_client_secret','microsoft_tenant_id') \
             AND profile_id = ?",
            turso_params![profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut client_id = String::new();
    let mut client_secret = String::new();
    let mut tenant_id = "common".to_string();

    while let Ok(Some(row)) = s_rows.next().await {
        let k = row.get::<String>(0).unwrap_or_default();
        let v = row.get::<String>(1).unwrap_or_default();
        match k.as_str() {
            "microsoft_client_id"     => client_id = v,
            "microsoft_client_secret" => client_secret = v,
            "microsoft_tenant_id"     => tenant_id = v,
            _ => {}
        }
    }

    if client_id.is_empty() || client_secret.is_empty() {
        return Err("Microsoft OAuth credentials not configured — set microsoft_client_id and microsoft_client_secret in Settings > Connections".to_string());
    }

    const CALLBACK_PORT: u16 = 19999;
    let redirect_uri = format!("http://127.0.0.1:{}/callback", CALLBACK_PORT);
    let state_param = uuid::Uuid::new_v4().to_string();
    let scopes = "Mail.Read Mail.Send User.Read offline_access";

    let auth_url = format!(
        "https://login.microsoftonline.com/{}/oauth2/v2.0/authorize\
         ?response_type=code\
         &client_id={}\
         &redirect_uri={}\
         &scope={}\
         &state={}\
         &response_mode=query",
        tenant_id,
        urlencoding::encode(&client_id),
        urlencoding::encode(&redirect_uri),
        urlencoding::encode(scopes),
        urlencoding::encode(&state_param),
    );

    open::that(&auth_url).map_err(|e| format!("Failed to open browser: {e}"))?;

    let server = tiny_http::Server::http(format!("127.0.0.1:{}", CALLBACK_PORT))
        .map_err(|e| format!("Failed to start OAuth callback server: {e}"))?;

    let mut code_opt: Option<String> = None;

    for _ in 0..10 {
        let req = match server.recv_timeout(std::time::Duration::from_secs(300)) {
            Ok(Some(r)) => r,
            _ => break,
        };

        let url_str = req.url().to_string();
        let query = url_str.split('?').nth(1).unwrap_or("");
        let params: std::collections::HashMap<String, String> = query
            .split('&')
            .filter_map(|kv| {
                let mut it = kv.splitn(2, '=');
                Some((
                    urlencoding::decode(it.next()?).ok()?.into_owned(),
                    urlencoding::decode(it.next().unwrap_or("")).ok()?.into_owned(),
                ))
            })
            .collect();

        if params.get("state").map(|s| s.as_str()) != Some(&state_param) {
            let _ = req.respond(tiny_http::Response::from_string("State mismatch").with_status_code(400));
            continue;
        }

        if let Some(code) = params.get("code") {
            code_opt = Some(code.clone());
            let html = r#"<!doctype html><html><body style="font-family:system-ui;background:#0f0f0f;color:#fff;display:flex;height:100vh;margin:0;align-items:center;justify-content:center"><div style="text-align:center"><div style="font-size:48px">✓</div><h2>Outlook connected!</h2><p style="color:#888">You can close this tab.</p></div><script>setTimeout(()=>window.close(),1500)</script></body></html>"#;
            let _ = req.respond(
                tiny_http::Response::from_string(html)
                    .with_header(tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"text/html"[..]).unwrap()),
            );
            break;
        }
    }

    let code = code_opt.ok_or("OAuth cancelled or timed out")?;

    let http = crate::db::turso::create_shared_http_client();
    let token_resp = http
        .post(format!(
            "https://login.microsoftonline.com/{}/oauth2/v2.0/token",
            tenant_id
        ))
        .form(&[
            ("code", code.as_str()),
            ("client_id", client_id.as_str()),
            ("client_secret", client_secret.as_str()),
            ("redirect_uri", redirect_uri.as_str()),
            ("grant_type", "authorization_code"),
            ("scope", scopes),
        ])
        .send()
        .await
        .map_err(|e| format!("Token exchange failed: {e}"))?;

    let token_body: serde_json::Value = token_resp.json().await
        .map_err(|e| format!("Token parse failed: {e}"))?;

    let access_token = token_body["access_token"].as_str()
        .ok_or("No access_token in Microsoft response")?;
    let refresh_token = token_body["refresh_token"].as_str().unwrap_or("");
    let expires_in = token_body["expires_in"].as_i64().unwrap_or(3600);

    // Fetch Outlook address via Graph /me
    let me_resp = http
        .get("https://graph.microsoft.com/v1.0/me")
        .bearer_auth(access_token)
        .send()
        .await
        .map_err(|e| format!("Graph /me request failed: {e}"))?;

    let me_json: serde_json::Value = me_resp.json().await
        .map_err(|e| format!("Graph /me parse failed: {e}"))?;

    let email = me_json["mail"].as_str()
        .or_else(|| me_json["userPrincipalName"].as_str())
        .ok_or("Could not get email from Microsoft Graph")?;
    let display_name = me_json["displayName"].as_str().map(|s| s.to_string());

    let enc_secret = crate::commands::settings::get_secret();
    let enc_access = crate::vault::encrypt(access_token, &enc_secret, &profile_id)
        .map_err(|e| format!("Encrypt access_token failed: {e}"))?;
    let enc_refresh = crate::vault::encrypt(refresh_token, &enc_secret, &profile_id)
        .map_err(|e| format!("Encrypt refresh_token failed: {e}"))?;

    let now = Utc::now().timestamp();
    let token_expires_at = now + expires_in;
    let conn_id = format!("conn_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);

    conn.execute(
        "INSERT OR REPLACE INTO connections \
         (id, profile_id, name, service, client_id, access_token, refresh_token, token_expires_at, created_at, updated_at) \
         VALUES (?, ?, ?, 'outlook', ?, ?, ?, ?, ?, ?)",
        turso_params![
            conn_id.clone(), profile_id.clone(),
            format!("Outlook – {}", email),
            client_id, enc_access, enc_refresh,
            token_expires_at, now, now
        ],
    ).await.map_err(|e| e.to_string())?;

    let mb_id = format!("mb_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
    conn.execute(
        "INSERT OR IGNORE INTO inbox_mailboxes \
         (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, \
          address, display_name, connection_id, send_provider, daily_send_cap, is_active, created_at, updated_at) \
         VALUES (?, ?, 'outlook', 'general', 'draft', 'open', 'open', ?, ?, ?, 'provider', 100, 1, ?, ?)",
        turso_params![
            mb_id, profile_id.clone(),
            email.to_string(), display_name,
            conn_id, now, now
        ],
    ).await.map_err(|e| e.to_string())?;

    Ok(format!("Outlook connected: {}", email))
}

// ── inbox_connect_from_connection ─────────────────────────────────────────────
// Links an existing row from `connections` (e.g. a Gmail or Outlook account synced
// via Composio) into `inbox_mailboxes` and returns the created/updated mailbox.

#[tauri::command]
pub async fn inbox_connect_from_connection(
    connection_id: String,
    purpose: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMailbox, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut c_rows = conn
        .query(
            "SELECT service, email, username, label, extra \
             FROM connections \
             WHERE id = ?1 AND (profile_id = ?2 OR profile_id = '' OR profile_id IS NULL) LIMIT 1",
            turso_params![connection_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let c_row = match c_rows.next().await {
        Ok(Some(r)) => r,
        _ => return Err("Connection not found".to_string()),
    };

    let service = c_row.get::<String>(0).unwrap_or_default().trim().to_lowercase();
    if service != "gmail" && service != "outlook" {
        return Err(format!("Connection service '{service}' is not a Gmail or Outlook mailbox"));
    }

    let email_col = c_row.get::<Option<String>>(1).unwrap_or(None);
    let username_col = c_row.get::<Option<String>>(2).unwrap_or(None);
    let label_col = c_row.get::<Option<String>>(3).unwrap_or(None);
    let extra_str = c_row.get::<String>(4).unwrap_or_else(|_| "{}".to_string());
    let extra: serde_json::Value = serde_json::from_str(&extra_str).unwrap_or(serde_json::Value::Null);

    let address = email_col
        .filter(|s| s.contains('@'))
        .or_else(|| username_col.filter(|s| s.contains('@')))
        .or_else(|| label_col.clone().filter(|s| s.contains('@')))
        .ok_or_else(|| "This connection does not have an email address yet. Click Sync on your Composio connection first.".to_string())?
        .trim()
        .to_lowercase();

    let display_name = extra
        .get("display_name")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or(label_col);

    let mb_purpose = purpose
        .filter(|p| p == "general" || p == "agent")
        .unwrap_or_else(|| "general".to_string());
    let now = Utc::now().timestamp();

    // Upsert inbox_mailboxes by (profile_id, address)
    let existing_mb_id: Option<String> = match conn
        .query(
            "SELECT id FROM inbox_mailboxes WHERE profile_id = ?1 AND LOWER(address) = LOWER(?2) LIMIT 1",
            turso_params![profile_id.clone(), address.clone()],
        )
        .await
    {
        Ok(mut rows) => rows.next().await.ok().flatten().and_then(|r| r.get::<String>(0).ok()),
        Err(_) => None,
    };

    let mb_id = if let Some(eid) = existing_mb_id {
        conn.execute(
            "UPDATE inbox_mailboxes \
             SET kind = ?1, connection_id = ?2, send_provider = 'provider', \
                 display_name = COALESCE(?3, display_name), is_active = 1, updated_at = ?4 \
             WHERE id = ?5 AND profile_id = ?6",
            turso_params![
                service.clone(),
                connection_id.clone(),
                display_name.clone(),
                now,
                eid.clone(),
                profile_id.clone()
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
        eid
    } else {
        let nid = format!("mb_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
        conn.execute(
            "INSERT INTO inbox_mailboxes \
             (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, \
              address, display_name, connection_id, send_provider, daily_send_cap, is_active, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, 'draft', 'open', 'open', ?5, ?6, ?7, 'provider', 100, 1, ?8, ?8)",
            turso_params![
                nid.clone(),
                profile_id.clone(),
                service,
                mb_purpose,
                address,
                display_name,
                connection_id,
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
        nid
    };

    let mut out_rows = conn
        .query(
            &format!("{MB_SELECT} WHERE id = ?1 AND profile_id = ?2 LIMIT 1"),
            turso_params![mb_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    match out_rows.next().await {
        Ok(Some(row)) => Ok(row_to_mailbox(&row)),
        _ => Err("Failed to load created mailbox".to_string()),
    }
}

// ── inbox_setup_hosted_mailbox ────────────────────────────────────────────────
// Checks the Cloudflare zone for the given domain, verifies email routing is
// enabled, and returns a human-readable status string the UI can display.
// Steps: (1) find zone by domain name, (2) check email routing is enabled,
// (3) verify catch-all destination is configured. Does NOT deploy the Worker
// or create R2 bucket (P2) — those remain manual for now.

#[derive(Debug, Serialize, Clone)]
pub struct CfSendingDnsRecord {
    pub record_type: String,
    pub name: String,
    pub content: String,
    pub priority: Option<i64>,
    pub exists_in_dns: bool,
    pub conflict_id: Option<String>,
    pub conflict_content: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct CfSendingActivationResult {
    pub email_sending_enabled: bool,
    pub sending_domain: String,
    pub sending_subdomain_id: Option<String>,
    pub sending_dns_records: Vec<CfSendingDnsRecord>,
    pub notes: String,
}

#[derive(Debug, Serialize)]
pub struct HostedSetupStatus {
    pub zone_found: bool,
    pub email_routing_enabled: bool,
    pub catch_all_configured: bool,
    pub catch_all_action: Option<String>,
    pub rule_configured: bool,
    pub zone_id: Option<String>,
    pub workers: Vec<String>,
    pub destination_addresses: Vec<String>,
    pub email_sending_enabled: bool,
    pub email_sending_note: Option<String>,
    pub sending_domain: String,
    pub sending_subdomain_id: Option<String>,
    pub sending_dns_records: Vec<CfSendingDnsRecord>,
    pub notes: String,
}

fn resolve_sending_domain(zone_apex: &str, sending_subdomain: Option<&str>) -> String {
    let apex = zone_apex.trim().trim_end_matches('.').to_lowercase();
    let Some(raw) = sending_subdomain.map(str::trim).filter(|s| !s.is_empty()) else {
        return apex;
    };
    let cleaned = raw.trim_start_matches('.').trim_end_matches('.').to_lowercase();
    if cleaned.is_empty() || cleaned == apex {
        apex
    } else if cleaned.ends_with(&format!(".{apex}")) {
        cleaned
    } else {
        format!("{cleaned}.{apex}")
    }
}

fn norm_dns_str(s: &str) -> String {
    s.trim().trim_end_matches('.').trim_matches('"').to_lowercase()
}

fn push_dns_items_from_json(arr: &[serde_json::Value], out: &mut Vec<(String, String, String, Option<i64>)>) {
    for rec in arr {
        let rtype = rec["type"].as_str().unwrap_or("").trim().to_uppercase();
        let name = rec["name"].as_str().unwrap_or("").trim().to_string();
        let content = rec["content"].as_str().unwrap_or("").trim().to_string();
        let priority = rec["priority"].as_i64();
        if !rtype.is_empty() && !name.is_empty() && !content.is_empty() {
            let exists = out.iter().any(|(t, n, c, p)| {
                t == &rtype && norm_dns_str(n) == norm_dns_str(&name) && norm_dns_str(c) == norm_dns_str(&content) && p == &priority
            });
            if !exists {
                out.push((rtype, name, content, priority));
            }
        }
    }
}

async fn fetch_cf_sending_dns_records(
    http: &reqwest::Client,
    zone_id: &str,
    sending_domain: &str,
    subdomain_id: Option<&str>,
    cf_api_token: &str,
) -> Vec<CfSendingDnsRecord> {
    let mut raw_required: Vec<(String, String, String, Option<i64>)> = Vec::new();

    if let Some(sub_id) = subdomain_id.filter(|s| !s.trim().is_empty()) {
        let sub_dns_url = format!(
            "https://api.cloudflare.com/client/v4/zones/{}/email/sending/subdomains/{}/dns",
            zone_id, sub_id
        );
        if let Ok(resp) = http.get(&sub_dns_url).bearer_auth(cf_api_token).send().await {
            if let Ok(body) = resp.json::<serde_json::Value>().await {
                if let Some(arr) = body["result"].as_array() {
                    push_dns_items_from_json(arr, &mut raw_required);
                }
            }
        }
    }

    if raw_required.is_empty() {
        let zone_dns_url = format!(
            "https://api.cloudflare.com/client/v4/zones/{}/email/sending/dns",
            zone_id
        );
        if let Ok(resp) = http.get(&zone_dns_url).bearer_auth(cf_api_token).send().await {
            if let Ok(body) = resp.json::<serde_json::Value>().await {
                if let Some(arr) = body["result"].as_array() {
                    push_dns_items_from_json(arr, &mut raw_required);
                }
            }
        }
    }

    // Fallback expected bounce MX records if Cloudflare didn't expose `/dns` preview before paid/onboard step
    if raw_required.is_empty() {
        let bounce_host = format!("cf-bounce.{sending_domain}");
        raw_required.push(("MX".into(), bounce_host.clone(), "route1.mx.cloudflare.net.".into(), Some(34)));
        raw_required.push(("MX".into(), bounce_host.clone(), "route2.mx.cloudflare.net.".into(), Some(81)));
        raw_required.push(("MX".into(), bounce_host, "route3.mx.cloudflare.net.".into(), Some(58)));
    }

    // Load live zone DNS records to check verification status & detect conflicts
    let mut live_records: Vec<(String, String, String, String)> = Vec::new();
    let live_url = format!(
        "https://api.cloudflare.com/client/v4/zones/{}/dns_records?per_page=200",
        zone_id
    );
    if let Ok(resp) = http.get(&live_url).bearer_auth(cf_api_token).send().await {
        if let Ok(body) = resp.json::<serde_json::Value>().await {
            if let Some(arr) = body["result"].as_array() {
                for r in arr {
                    let id = r["id"].as_str().unwrap_or("").to_string();
                    let rt = r["type"].as_str().unwrap_or("").to_uppercase();
                    let rn = r["name"].as_str().unwrap_or("").to_string();
                    let rc = r["content"].as_str().unwrap_or("").to_string();
                    if !id.is_empty() && !rt.is_empty() {
                        live_records.push((id, rt, rn, rc));
                    }
                }
            }
        }
    }

    // Ensure DMARC & SPF for the sending domain are included alongside Cloudflare's DKIM / bounce MX records.
    let dmarc_host = format!("_dmarc.{sending_domain}");
    let dmarc_host_norm = norm_dns_str(&dmarc_host);
    if !raw_required.iter().any(|(t, n, _, _)| t == "TXT" && norm_dns_str(n) == dmarc_host_norm) {
        raw_required.push((
            "TXT".into(),
            dmarc_host.clone(),
            format!("v=DMARC1; p=none; rua=mailto:dmarc@{sending_domain}"),
            None,
        ));
    }

    let send_host_norm = norm_dns_str(sending_domain);
    let has_req_spf = raw_required.iter().any(|(t, n, c, _)| {
        t == "TXT" && norm_dns_str(n) == send_host_norm && c.to_lowercase().contains("v=spf1")
    });
    if !has_req_spf {
        raw_required.push((
            "TXT".into(),
            sending_domain.to_string(),
            "v=spf1 include:_spf.mx.cloudflare.net ~all".into(),
            None,
        ));
    }

    raw_required
        .into_iter()
        .map(|(rtype, name, content, priority)| {
            let n_norm = norm_dns_str(&name);
            let c_norm = norm_dns_str(&content);
            let c_lower = content.to_lowercase();
            let is_dmarc = rtype == "TXT" && n_norm.starts_with("_dmarc.") && c_lower.contains("v=dmarc1");
            let is_spf = rtype == "TXT" && c_lower.starts_with("v=spf1");

            let matched_live = live_records.iter().find(|(_, lt, ln, lc)| {
                if lt != &rtype || norm_dns_str(ln) != n_norm {
                    return false;
                }
                if norm_dns_str(lc) == c_norm {
                    return true;
                }
                if is_dmarc && lc.to_lowercase().contains("v=dmarc1") {
                    return true;
                }
                if is_spf {
                    let lc_l = lc.to_lowercase();
                    return lc_l.starts_with("v=spf1") && lc_l.contains("include:_spf.mx.cloudflare.net");
                }
                false
            });

            let exact = matched_live.is_some();
            let display_content = matched_live
                .map(|(_, _, _, lc)| lc.clone())
                .unwrap_or(content.clone());

            let conflict = if exact {
                None
            } else {
                live_records.iter().find(|(_, lt, ln, lc)| {
                    if lt != &rtype || norm_dns_str(ln) != n_norm {
                        return false;
                    }
                    if rtype == "TXT" {
                        let lc_l = lc.to_lowercase();
                        (lc_l.starts_with("v=spf1") && is_spf)
                            || (lc_l.starts_with("v=dmarc1") && is_dmarc)
                    } else {
                        rtype == "CNAME"
                    }
                })
            };

            CfSendingDnsRecord {
                record_type: rtype,
                name,
                content: display_content,
                priority,
                exists_in_dns: exact,
                conflict_id: conflict.map(|c| c.0.clone()),
                conflict_content: conflict.map(|c| c.3.clone()),
            }
        })
        .collect()
}

/// Shared provisioning & verification for Cloudflare Email Sending DNS records.
/// Removes conflicting records in place (when `replace_conflicts = true`), invokes
/// Cloudflare subdomain/zone DNS activation, creates any still-missing required records,
/// and re-verifies the live DNS state.
async fn provision_cf_sending_dns_records(
    http: &reqwest::Client,
    zone_id: &str,
    sending_domain: &str,
    existing_sub_id: Option<String>,
    cf_api_token: &str,
    replace_conflicts: bool,
) -> (Option<String>, Vec<CfSendingDnsRecord>, bool) {
    let pre_records = fetch_cf_sending_dns_records(
        http,
        zone_id,
        sending_domain,
        existing_sub_id.as_deref(),
        cf_api_token,
    )
    .await;

    if replace_conflicts {
        for rec in &pre_records {
            if let Some(ref cid) = rec.conflict_id {
                let del_url = format!(
                    "https://api.cloudflare.com/client/v4/zones/{}/dns_records/{}",
                    zone_id, cid
                );
                let _ = http.delete(&del_url).bearer_auth(cf_api_token).send().await;
            }
        }
    }

    let mut sub_id = existing_sub_id;
    let sub_url = format!(
        "https://api.cloudflare.com/client/v4/zones/{}/email/sending/subdomains",
        zone_id
    );
    if sub_id.is_none() {
        if let Ok(resp) = http
            .post(&sub_url)
            .bearer_auth(cf_api_token)
            .json(&serde_json::json!({ "name": sending_domain }))
            .send()
            .await
        {
            if let Ok(body) = resp.json::<serde_json::Value>().await {
                if let Some(id) = body["result"]["tag"].as_str().or_else(|| body["result"]["id"].as_str()) {
                    sub_id = Some(id.to_string());
                }
            }
        }
    }

    if let Some(ref sid) = sub_id {
        let sub_dns_url = format!(
            "https://api.cloudflare.com/client/v4/zones/{}/email/sending/subdomains/{}/dns",
            zone_id, sid
        );
        let _ = http.post(&sub_dns_url).bearer_auth(cf_api_token).json(&serde_json::json!({})).send().await;
        let sub_patch_url = format!(
            "https://api.cloudflare.com/client/v4/zones/{}/email/sending/subdomains/{}",
            zone_id, sid
        );
        let _ = http.patch(&sub_patch_url).bearer_auth(cf_api_token).json(&serde_json::json!({ "enabled": true })).send().await;
    } else {
        let dns_url = format!("https://api.cloudflare.com/client/v4/zones/{}/email/sending/dns", zone_id);
        let _ = http.post(&dns_url).bearer_auth(cf_api_token).json(&serde_json::json!({ "name": sending_domain })).send().await;
        let enable_url = format!("https://api.cloudflare.com/client/v4/zones/{}/email/sending/enable", zone_id);
        let _ = http.post(&enable_url).bearer_auth(cf_api_token).header("Content-Type", "application/json").body("{}").send().await;
    }

    let mid_records = fetch_cf_sending_dns_records(
        http,
        zone_id,
        sending_domain,
        sub_id.as_deref(),
        cf_api_token,
    )
    .await;
    let create_dns_url = format!("https://api.cloudflare.com/client/v4/zones/{}/dns_records", zone_id);
    for rec in &mid_records {
        if !rec.exists_in_dns {
            let mut body = serde_json::json!({
                "type": rec.record_type,
                "name": rec.name,
                "content": rec.content,
                "ttl": 1,
            });
            if let Some(p) = rec.priority {
                body["priority"] = serde_json::json!(p);
            }
            let _ = http.post(&create_dns_url).bearer_auth(cf_api_token).json(&body).send().await;
        }
    }

    let final_records = fetch_cf_sending_dns_records(
        http,
        zone_id,
        sending_domain,
        sub_id.as_deref(),
        cf_api_token,
    )
    .await;
    let all_ok = !final_records.is_empty() && final_records.iter().all(|r| r.exists_in_dns);
    (sub_id, final_records, all_ok)
}

async fn try_onboard_cf_email_sending(
    http: &reqwest::Client,
    zone_id: &str,
    zone_apex: &str,
    sending_domain: &str,
    cf_api_token: &str,
    attempt_onboard: bool,
) -> (bool, Option<String>, Vec<CfSendingDnsRecord>, Option<String>) {
    let sub_url = format!(
        "https://api.cloudflare.com/client/v4/zones/{}/email/sending/subdomains",
        zone_id
    );
    let mut sub_id: Option<String> = None;
    let mut active = false;

    if let Ok(resp) = http.get(&sub_url).bearer_auth(cf_api_token).send().await {
        if let Ok(body) = resp.json::<serde_json::Value>().await {
            if body["success"].as_bool().unwrap_or(false) {
                if let Some(arr) = body["result"].as_array() {
                    if let Some(found) = arr.iter().find(|item| {
                        item["name"]
                            .as_str()
                            .map(|n| n.eq_ignore_ascii_case(sending_domain))
                            .unwrap_or(false)
                    }) {
                        sub_id = found["tag"]
                            .as_str()
                            .or_else(|| found["id"].as_str())
                            .map(|s| s.to_string());
                        let enabled_flag = found["enabled"].as_bool().unwrap_or(true);
                        let st = found["status"].as_str().unwrap_or("enabled");
                        active = enabled_flag && !st.eq_ignore_ascii_case("disabled");
                    }
                }
            }
        }
    }

    let mut last_err: Option<String> = None;

    if !active && attempt_onboard {
        if sub_id.is_none() {
            if let Ok(resp) = http
                .post(&sub_url)
                .bearer_auth(cf_api_token)
                .json(&serde_json::json!({ "name": sending_domain }))
                .send()
                .await
            {
                let body: serde_json::Value = resp.json().await.unwrap_or_default();
                if body["success"].as_bool().unwrap_or(false) {
                    sub_id = body["result"]["tag"]
                        .as_str()
                        .or_else(|| body["result"]["id"].as_str())
                        .map(|s| s.to_string());
                    active = body["result"]["enabled"].as_bool().unwrap_or(false);
                } else if let Some(m) = body["errors"].as_array().and_then(|a| a.first()).and_then(|e| e["message"].as_str()) {
                    last_err = Some(m.to_string());
                }
            }
        }

        if !active && sending_domain.eq_ignore_ascii_case(zone_apex) {
            let enable_url = format!("https://api.cloudflare.com/client/v4/zones/{}/email/sending/enable", zone_id);
            if let Ok(resp) = http
                .post(&enable_url)
                .bearer_auth(cf_api_token)
                .header("Content-Type", "application/json")
                .body("{}")
                .send()
                .await
            {
                let body: serde_json::Value = resp.json().await.unwrap_or_default();
                if body["success"].as_bool().unwrap_or(false) {
                    active = true;
                } else if last_err.is_none() {
                    if let Some(m) = body["errors"].as_array().and_then(|a| a.first()).and_then(|e| e["message"].as_str()) {
                        last_err = Some(m.to_string());
                    }
                }
            }
        }
    }

    let (sub_id, dns_records, all_verified) = if attempt_onboard {
        provision_cf_sending_dns_records(http, zone_id, sending_domain, sub_id, cf_api_token, true).await
    } else {
        let recs = fetch_cf_sending_dns_records(
            http,
            zone_id,
            sending_domain,
            sub_id.as_deref(),
            cf_api_token,
        )
        .await;
        let ok = !recs.is_empty() && recs.iter().all(|r| r.exists_in_dns);
        (sub_id, recs, ok)
    };

    let note = if all_verified {
        Some(format!("Cloudflare Email Sending DNS records auto-added & verified for '{sending_domain}'."))
    } else if attempt_onboard {
        Some(match last_err {
            Some(m) => format!(
                "Email Sending DNS records checked/added for '{sending_domain}' ({m}) — review DNS records on the next step."
            ),
            None => format!("Review Email Sending DNS records for '{sending_domain}' on the next step."),
        })
    } else {
        None
    };

    (active && all_verified || all_verified, sub_id, dns_records, note)
}

#[tauri::command]
pub async fn inbox_activate_cf_sending_dns(
    zone_id: String,
    sending_domain: String,
    subdomain_id: Option<String>,
    cf_api_token: String,
    replace_conflicts: Option<bool>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<CfSendingActivationResult, String> {
    state.require_license_for_window(window.label()).await?;
    state.require_profile_for_window(window.label()).await?;

    let http = crate::db::turso::create_shared_http_client();
    let zone_id = zone_id.trim().to_string();
    let sending_domain = sending_domain.trim().to_lowercase();
    let should_replace = replace_conflicts.unwrap_or(true);

    let (sub_id, final_records, all_ok) = provision_cf_sending_dns_records(
        &http,
        &zone_id,
        &sending_domain,
        subdomain_id,
        &cf_api_token,
        should_replace,
    )
    .await;

    let missing = final_records.iter().filter(|r| !r.exists_in_dns).count();
    let notes = if all_ok {
        format!("All {} DNS records verified and active for '{sending_domain}'.", final_records.len())
    } else {
        format!("{missing} DNS record(s) still pending for '{sending_domain}' — ensure your Cloudflare API Token has Zone DNS: Edit + Email Sending: Edit, or finish in Cloudflare Dashboard.")
    };

    Ok(CfSendingActivationResult {
        email_sending_enabled: all_ok,
        sending_domain,
        sending_subdomain_id: sub_id,
        sending_dns_records: final_records,
        notes,
    })
}

fn build_cf_routing_action(action_kind: &str, target: Option<&str>) -> Result<serde_json::Value, String> {
    match action_kind {
        "forward" => {
            let dest = target.map(str::trim).filter(|s| !s.is_empty())
                .ok_or("Destination email address is required for 'Send to an email'.")?;
            Ok(serde_json::json!({ "type": "forward", "value": [dest] }))
        }
        "worker" => {
            let worker = target.map(str::trim).filter(|s| !s.is_empty())
                .ok_or("Worker name is required for 'Send to a Worker'.")?;
            Ok(serde_json::json!({ "type": "worker", "value": [worker] }))
        }
        "drop" => Ok(serde_json::json!({ "type": "drop" })),
        other => Err(format!("Unsupported Email Routing action: '{other}'")),
    }
}

#[tauri::command]
pub async fn inbox_setup_hosted_mailbox(
    domain: String,
    cf_account_id: String,
    cf_api_token: String,
    auto_enable: Option<bool>,
    onboard_sending: Option<bool>,
    sending_subdomain: Option<String>,
    routing_mode: Option<String>,
    routing_action: Option<String>,
    routing_target: Option<String>,
    custom_address: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<HostedSetupStatus, String> {
    state.require_license_for_window(window.label()).await?;
    state.require_profile_for_window(window.label()).await?;

    let http = crate::db::turso::create_shared_http_client();
    let domain = domain.trim().to_lowercase();
    let cf_account_id = cf_account_id.trim().to_string();
    let should_auto_enable = auto_enable.unwrap_or(true);

    // ── 1. Find zone by domain ────────────────────────────────────────────────
    let zones_url = format!(
        "https://api.cloudflare.com/client/v4/zones?name={}&status=active",
        domain
    );
    let zones_resp = http
        .get(&zones_url)
        .bearer_auth(&cf_api_token)
        .send()
        .await
        .map_err(|e| format!("CF zones API failed: {e}"))?;

    let zones_body: serde_json::Value = zones_resp.json().await
        .map_err(|e| format!("CF zones parse failed: {e}"))?;

    let zone_id = zones_body["result"]
        .as_array()
        .and_then(|arr| arr.first())
        .and_then(|z| z["id"].as_str())
        .map(|s| s.to_string());

    let account_id_from_zone = zones_body["result"]
        .as_array()
        .and_then(|arr| arr.first())
        .and_then(|z| z["account"]["id"].as_str())
        .map(|s| s.to_string());
    let effective_account_id = if !cf_account_id.is_empty() {
        cf_account_id
    } else {
        account_id_from_zone.unwrap_or_default()
    };

    let sending_domain = resolve_sending_domain(&domain, sending_subdomain.as_deref());

    if zone_id.is_none() {
        return Ok(HostedSetupStatus {
            zone_found: false,
            email_routing_enabled: false,
            catch_all_configured: false,
            catch_all_action: None,
            rule_configured: false,
            zone_id: None,
            workers: Vec::new(),
            destination_addresses: Vec::new(),
            email_sending_enabled: false,
            email_sending_note: None,
            sending_domain,
            sending_subdomain_id: None,
            sending_dns_records: Vec::new(),
            notes: format!("Zone for '{domain}' not found in your Cloudflare account. Add and activate the domain first."),
        });
    }

    let zone_id = zone_id.unwrap();

    // Fetch Workers and destination addresses on the account when account_id is available
    let mut workers: Vec<String> = Vec::new();
    let mut email_capable_workers: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut workers_with_known_handlers: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut destination_addresses: Vec<String> = Vec::new();
    if !effective_account_id.is_empty() {
        if let Ok(w_resp) = http
            .get(&format!("https://api.cloudflare.com/client/v4/accounts/{effective_account_id}/workers/scripts"))
            .bearer_auth(&cf_api_token)
            .send()
            .await
        {
            if let Ok(w_body) = w_resp.json::<serde_json::Value>().await {
                if let Some(arr) = w_body["result"].as_array() {
                    for w in arr {
                        if let Some(id) = w["id"].as_str() {
                            workers.push(id.to_string());
                            if let Some(handlers) = w["handlers"].as_array() {
                                workers_with_known_handlers.insert(id.to_string());
                                if handlers.iter().any(|h| h.as_str() == Some("email")) {
                                    email_capable_workers.insert(id.to_string());
                                }
                            }
                        }
                    }
                }
            }
        }
        if let Ok(d_resp) = http
            .get(&format!("https://api.cloudflare.com/client/v4/accounts/{effective_account_id}/email/routing/addresses"))
            .bearer_auth(&cf_api_token)
            .send()
            .await
        {
            if let Ok(d_body) = d_resp.json::<serde_json::Value>().await {
                if let Some(arr) = d_body["result"].as_array() {
                    for a in arr {
                        if let Some(email) = a["email"].as_str() {
                            let verified = a["verified"].as_str().map(|s| !s.is_empty()).unwrap_or(false);
                            if verified {
                                destination_addresses.push(email.to_string());
                            }
                        }
                    }
                }
            }
        }
    }

    // ── 2. Check email routing status ─────────────────────────────────────────
    let routing_url = format!(
        "https://api.cloudflare.com/client/v4/zones/{}/email/routing",
        zone_id
    );
    let routing_resp = http
        .get(&routing_url)
        .bearer_auth(&cf_api_token)
        .send()
        .await
        .map_err(|e| format!("CF email routing API failed: {e}"))?;

    let routing_body: serde_json::Value = routing_resp.json().await
        .map_err(|e| format!("CF routing parse failed: {e}"))?;

    let mut routing_enabled = routing_body["result"]["enabled"].as_bool().unwrap_or(false);
    let mut auto_enabled_now = false;
    let mut enable_error_note: Option<String> = None;

    if !routing_enabled && should_auto_enable {
        // 2a. Enable Email Routing DNS records (MX/SPF) first — required by Cloudflare to activate routing
        let dns_url = format!("https://api.cloudflare.com/client/v4/zones/{}/email/routing/dns", zone_id);
        let mut cf_err: Option<String> = None;
        if let Ok(dresp) = http
            .post(&dns_url)
            .bearer_auth(&cf_api_token)
            .header("Content-Type", "application/json")
            .json(&serde_json::json!({ "name": domain }))
            .send()
            .await
        {
            let dbody: serde_json::Value = dresp.json().await.unwrap_or_default();
            if !dbody["success"].as_bool().unwrap_or(false) {
                if let Some(msg) = dbody["errors"]
                    .as_array()
                    .and_then(|arr| arr.first())
                    .and_then(|e| e["message"].as_str())
                {
                    cf_err = Some(msg.to_string());
                }
            }
        }

        // 2b. Explicitly call /enable
        let enable_url = format!("https://api.cloudflare.com/client/v4/zones/{}/email/routing/enable", zone_id);
        if let Ok(eresp) = http
            .post(&enable_url)
            .bearer_auth(&cf_api_token)
            .header("Content-Type", "application/json")
            .body("{}")
            .send()
            .await
        {
            let ebody: serde_json::Value = eresp.json().await.unwrap_or_default();
            if !ebody["success"].as_bool().unwrap_or(false) && cf_err.is_none() {
                if let Some(msg) = ebody["errors"]
                    .as_array()
                    .and_then(|arr| arr.first())
                    .and_then(|e| e["message"].as_str())
                {
                    cf_err = Some(msg.to_string());
                }
            }
        }

        // 2c. Re-verify REAL routing status from Cloudflare (never trust success=true blindly)
        if let Ok(check_resp) = http.get(&routing_url).bearer_auth(&cf_api_token).send().await {
            if let Ok(check_body) = check_resp.json::<serde_json::Value>().await {
                if check_body["result"]["enabled"].as_bool().unwrap_or(false) {
                    routing_enabled = true;
                    auto_enabled_now = true;
                }
            }
        }
        if !routing_enabled {
            enable_error_note = Some(cf_err.unwrap_or_else(|| {
                "Cloudflare kept Email Routing disabled (check Email Routing DNS permissions or conflicting MX records)".to_string()
            }));
        }
    }

    if !routing_enabled {
        let extra_reason = enable_error_note
            .map(|m| format!(" {m}."))
            .unwrap_or_default();
        return Ok(HostedSetupStatus {
            zone_found: true,
            email_routing_enabled: false,
            catch_all_configured: false,
            catch_all_action: None,
            rule_configured: false,
            zone_id: Some(zone_id),
            workers,
            destination_addresses,
            email_sending_enabled: false,
            email_sending_note: None,
            sending_domain,
            sending_subdomain_id: None,
            sending_dns_records: Vec::new(),
            notes: format!("Cloudflare Email Routing is currently Disabled for '{domain}'.{extra_reason}"),
        });
    }

    // ── 3. Optionally create/update routing rule or catch-all ─────────────────
    let mut rule_configured = false;
    let mut rule_note: Option<String> = None;
    let mut pending_verify_email: Option<String> = None;

    if let Some(act) = routing_action.as_deref().map(str::trim).filter(|s| !s.is_empty() && *s != "skip") {
        let action_obj = build_cf_routing_action(act, routing_target.as_deref())?;
        let worker_warning: Option<String> = if act == "worker" {
            let target_w = routing_target.as_deref().map(str::trim).unwrap_or("");
            if !workers.is_empty() && !workers.iter().any(|w| w == target_w) {
                Some(format!("Warning: Worker '{target_w}' was not found on your Cloudflare account — deploy your site in Deploy first."))
            } else if workers_with_known_handlers.contains(target_w) && !email_capable_workers.contains(target_w) {
                Some(format!("Warning: Worker '{target_w}' has no email() handler yet — re-deploy in Deploy to register it as an Email Worker."))
            } else {
                None
            }
        } else {
            None
        };

        // Ensure forwarding destination address is registered with Cloudflare (sends verification email if new)
        if act == "forward" && !effective_account_id.is_empty() {
            if let Some(dest) = routing_target.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                if !destination_addresses.iter().any(|d| d.eq_ignore_ascii_case(dest)) {
                    let _ = http
                        .post(&format!("https://api.cloudflare.com/client/v4/accounts/{effective_account_id}/email/routing/addresses"))
                        .bearer_auth(&cf_api_token)
                        .json(&serde_json::json!({ "email": dest }))
                        .send()
                        .await;
                    pending_verify_email = Some(dest.to_string());
                }
            }
        }

        let mode = routing_mode.as_deref().unwrap_or("address");
        if mode == "catch_all" {
            let ca_url = format!("https://api.cloudflare.com/client/v4/zones/{zone_id}/email/routing/rules/catch_all");
            let body = serde_json::json!({
                "matchers": [{ "type": "all" }],
                "actions": [action_obj],
                "enabled": true,
                "name": "BusinessKit catch-all"
            });
            match http.put(&ca_url).bearer_auth(&cf_api_token).json(&body).send().await {
                Ok(r) => {
                    let rb: serde_json::Value = r.json().await.unwrap_or_default();
                    if rb["success"].as_bool().unwrap_or(false) && rb["result"]["enabled"].as_bool().unwrap_or(true) {
                        rule_configured = true;
                        rule_note = Some(match &worker_warning {
                            Some(w) => format!("Catch-all rule enabled ({act}). {w}"),
                            None => format!("Catch-all rule enabled ({act})."),
                        });
                    } else {
                        let emsg = rb["errors"].as_array().and_then(|a| a.first()).and_then(|e| e["message"].as_str())
                            .unwrap_or("Failed to update catch-all rule");
                        rule_note = Some(format!("Catch-all update failed: {emsg}."));
                    }
                }
                Err(e) => {
                    rule_note = Some(format!("Catch-all request failed: {e}."));
                }
            }
        } else if let Some(addr) = custom_address.as_deref().map(str::trim).filter(|s| s.contains('@')) {
            let rules_url = format!("https://api.cloudflare.com/client/v4/zones/{zone_id}/email/routing/rules");
            let existing_rules: serde_json::Value = match http.get(&rules_url).bearer_auth(&cf_api_token).send().await {
                Ok(r) => r.json().await.unwrap_or_default(),
                Err(_) => serde_json::Value::Null,
            };
            let existing_id = existing_rules["result"]
                .as_array()
                .and_then(|arr| {
                    arr.iter().find(|r| {
                        r["matchers"].as_array().map(|ms| {
                            ms.iter().any(|m| {
                                m["type"].as_str() == Some("literal")
                                    && m["field"].as_str() == Some("to")
                                    && m["value"].as_str().map(|v| v.eq_ignore_ascii_case(addr)).unwrap_or(false)
                            })
                        }).unwrap_or(false)
                    })
                })
                .and_then(|r| r["id"].as_str())
                .map(|s| s.to_string());

            let body = serde_json::json!({
                "matchers": [{ "type": "literal", "field": "to", "value": addr }],
                "actions": [action_obj],
                "enabled": true,
                "name": format!("BusinessKit: {addr}"),
                "priority": 10
            });
            let req = if let Some(rid) = existing_id {
                http.put(&format!("{rules_url}/{rid}")).bearer_auth(&cf_api_token).json(&body)
            } else {
                http.post(&rules_url).bearer_auth(&cf_api_token).json(&body)
            };
            match req.send().await {
                Ok(r) => {
                    let rb: serde_json::Value = r.json().await.unwrap_or_default();
                    if rb["success"].as_bool().unwrap_or(false) {
                        rule_configured = true;
                        rule_note = Some(match &worker_warning {
                            Some(w) => format!("Routing rule created/enabled for {addr} ({act}). {w}"),
                            None => format!("Routing rule created/enabled for {addr} ({act})."),
                        });
                    } else {
                        let emsg = rb["errors"].as_array().and_then(|a| a.first()).and_then(|e| e["message"].as_str())
                            .unwrap_or("Failed to save routing rule");
                        rule_note = Some(format!("Rule update failed: {emsg}."));
                    }
                }
                Err(e) => {
                    rule_note = Some(format!("Rule request failed: {e}."));
                }
            }
        }
    }

    // ── 4. Check REAL catch-all rule status via /rules/catch_all ──────────────
    let ca_url = format!(
        "https://api.cloudflare.com/client/v4/zones/{}/email/routing/rules/catch_all",
        zone_id
    );
    let mut catch_all_enabled = false;
    let mut catch_all_action: Option<String> = None;
    if let Ok(ca_resp) = http.get(&ca_url).bearer_auth(&cf_api_token).send().await {
        if let Ok(ca_body) = ca_resp.json::<serde_json::Value>().await {
            let res = &ca_body["result"];
            catch_all_enabled = res["enabled"].as_bool().unwrap_or(false);
            catch_all_action = res["actions"]
                .as_array()
                .and_then(|arr| arr.first())
                .and_then(|a| a["type"].as_str())
                .map(|s| s.to_string());
        }
    }

    let want_sending_onboard = onboard_sending.unwrap_or(false);
    let (email_sending_enabled, sending_subdomain_id, sending_dns_records, email_sending_note) =
        try_onboard_cf_email_sending(
            &http,
            &zone_id,
            &domain,
            &sending_domain,
            &cf_api_token,
            want_sending_onboard,
        )
        .await;

    let mut parts: Vec<String> = Vec::new();
    if auto_enabled_now {
        parts.push(format!("Enabled Cloudflare Email Routing for '{domain}'."));
    } else {
        parts.push(format!("Cloudflare Email Routing is active for '{domain}'."));
    }
    if let Some(rn) = rule_note {
        parts.push(rn);
    }
    if let Some(ref sn) = email_sending_note {
        parts.push(sn.clone());
    }
    if let Some(pe) = pending_verify_email {
        parts.push(format!("Verification email sent to {pe} by Cloudflare — confirm it in your inbox so forwarding delivers."));
    }
    if !catch_all_enabled && routing_mode.as_deref() != Some("catch_all") {
        parts.push("Catch-all is currently Disabled (per-address rule mode or configure catch-all above).".to_string());
    }

    Ok(HostedSetupStatus {
        zone_found: true,
        email_routing_enabled: true,
        catch_all_configured: catch_all_enabled,
        catch_all_action,
        rule_configured,
        zone_id: Some(zone_id),
        workers,
        destination_addresses,
        email_sending_enabled,
        email_sending_note,
        sending_domain,
        sending_subdomain_id,
        sending_dns_records,
        notes: parts.join(" "),
    })
}


// ── inbox_create_alias ────────────────────────────────────────────────────────
// Creates an alias address that forwards inbound mail to a target mailbox.
// Optionally creates a Cloudflare Email Routing forwarding rule pointing the
// alias address at the Worker catch-all (or a specific destination).
// If cf_zone_id / cf_api_token not provided, only the DB row is created.

#[tauri::command]
pub async fn inbox_create_alias(
    alias_address: String,
    target_mailbox_id: String,
    display_name: Option<String>,
    cf_zone_id: Option<String>,
    cf_api_token: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<crate::commands::inbox::mailboxes::InboxMailbox, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    let mb_id = format!("mb_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);

    // Insert alias mailbox row
    conn.execute(
        "INSERT INTO inbox_mailboxes \
         (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, \
          address, display_name, forward_to_mailbox_id, send_provider, \
          daily_send_cap, is_active, created_at, updated_at) \
         VALUES (?, ?, 'alias', 'general', 'draft', 'open', 'open', \
                 ?, ?, ?, 'provider', 50, 1, ?, ?)",
        turso_params![
            mb_id.clone(), profile_id.clone(),
            alias_address.clone(), display_name,
            target_mailbox_id, now, now
        ],
    ).await.map_err(|e| e.to_string())?;

    // Optionally create CF email routing forwarding rule
    if let (Some(zone_id), Some(api_token)) = (cf_zone_id, cf_api_token) {
        let http = crate::db::turso::create_shared_http_client();
        let rule_url = format!(
            "https://api.cloudflare.com/client/v4/zones/{}/email/routing/rules",
            zone_id
        );
        let local_part = alias_address.split('@').next().unwrap_or(&alias_address);
        let body = serde_json::json!({
            "matchers": [{ "type": "literal", "field": "to", "value": alias_address }],
            "actions": [{ "type": "forward", "value": [format!("worker+{}@{}", local_part, alias_address.split('@').nth(1).unwrap_or("domain"))] }],
            "enabled": true,
            "name": format!("Alias: {}", alias_address),
            "priority": 10
        });
        match http
            .post(&rule_url)
            .bearer_auth(&api_token)
            .json(&body)
            .send()
            .await
        {
            Ok(r) if r.status().is_success() => {
                eprintln!("[inbox_create_alias] CF routing rule created for {alias_address}");
            }
            Ok(r) => {
                eprintln!("[inbox_create_alias] CF routing rule failed: status={}", r.status());
            }
            Err(e) => {
                eprintln!("[inbox_create_alias] CF routing rule error: {e}");
            }
        }
    }

    // Return created mailbox
    let const_sel = "SELECT id, profile_id, user_id, staff_id, updated_by, kind, purpose, agent_access, \
         inbound_policy, outbound_policy, address, display_name, connection_id, send_provider, \
         send_connection_id, forward_to_mailbox_id, sync_cursor, daily_send_cap, is_active, \
         created_at, updated_at FROM inbox_mailboxes";

    let mut rows = conn
        .query(
            &format!("{} WHERE id = ? AND profile_id = ?", const_sel),
            turso_params![mb_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_mailbox(&row)),
        _ => Err("Failed to fetch created alias mailbox".to_string()),
    }
}


// ── inbox_check_dns ───────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_check_dns(
    mailbox_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<DnsCheckResult, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Fetch mailbox address
    let mut rows = conn
        .query(
            "SELECT address FROM inbox_mailboxes WHERE id = ? AND profile_id = ?",
            turso_params![mailbox_id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let address = match rows.next().await {
        Ok(Some(row)) => row.get::<String>(0).unwrap_or_default(),
        _ => return Err(format!("Mailbox {mailbox_id} not found")),
    };

    let domain = address
        .split('@')
        .nth(1)
        .unwrap_or(&address)
        .to_string();

    use hickory_resolver::config::{ResolverConfig, ResolverOpts};
    use hickory_resolver::TokioAsyncResolver;

    let resolver = TokioAsyncResolver::tokio(ResolverConfig::default(), ResolverOpts::default());
    let mut notes = Vec::new();

    // SPF check
    let spf_ok = match resolver.txt_lookup(domain.clone()).await {
        Ok(txt) => {
            let found = txt.iter().any(|r| {
                r.iter().any(|data| {
                    std::str::from_utf8(data)
                        .map(|s| s.contains("v=spf1"))
                        .unwrap_or(false)
                })
            });
            if !found { notes.push(format!("SPF: no v=spf1 TXT on {domain}")); }
            found
        }
        Err(e) => { notes.push(format!("SPF lookup error on {domain}: {e}")); false }
    };

    // DMARC check
    let dmarc_domain = format!("_dmarc.{domain}");
    let dmarc_ok = match resolver.txt_lookup(dmarc_domain.clone()).await {
        Ok(txt) => {
            let found = txt.iter().any(|r| {
                r.iter().any(|data| {
                    std::str::from_utf8(data)
                        .map(|s| s.contains("v=DMARC1"))
                        .unwrap_or(false)
                })
            });
            if !found { notes.push(format!("DMARC: no v=DMARC1 at {dmarc_domain}")); }
            found
        }
        Err(e) => { notes.push(format!("DMARC lookup error at {dmarc_domain}: {e}")); false }
    };

    // DKIM check (check Cloudflare cf2024-1 and standard selectors)
    let mut dkim_ok = false;
    let dkim_selectors = [
        "cf2024-1._domainkey",
        "mail._domainkey",
        "selector1._domainkey",
        "google._domainkey",
        "default._domainkey",
        "k1._domainkey",
    ];
    for sel in &dkim_selectors {
        let candidate = format!("{sel}.{domain}");
        if let Ok(txt) = resolver.txt_lookup(candidate).await {
            let found = txt.iter().any(|r| {
                r.iter().any(|data| {
                    std::str::from_utf8(data)
                        .map(|s| s.contains("v=DKIM1"))
                        .unwrap_or(false)
                })
            });
            if found {
                dkim_ok = true;
                break;
            }
        }
    }
    if !dkim_ok {
        notes.push(format!(
            "DKIM: no v=DKIM1 found at cf2024-1._domainkey.{domain} or mail._domainkey.{domain}"
        ));
    }

    if notes.is_empty() {
        notes.push(format!("All DNS checks passed for {domain}"));
    }

    Ok(DnsCheckResult { spf_ok, dkim_ok, dmarc_ok, notes: notes.join("; ") })
}

struct HostedR2Creds {
    access_key: String,
    bearer_token: String,
    account_id: String,
    inbox_bucket: String,
    media_bucket: String,
}

/// Resolves Cloudflare / R2 API credentials for hosted mailbox `.eml` sync & attachment storage.
async fn resolve_hosted_r2_creds(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    connection_id: Option<&str>,
) -> Result<HostedR2Creds, String> {
    let mut r2_rows = if let Some(cid) = connection_id.filter(|s| !s.trim().is_empty()) {
        conn.query(
            "SELECT service, client_id, client_secret, external_profile_id, url, extra, access_token FROM connections \
             WHERE id = ? AND profile_id = ?",
            turso_params![cid.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?
    } else {
        conn.query(
            "SELECT service, client_id, client_secret, external_profile_id, url, extra, access_token FROM connections \
             WHERE profile_id = ? AND is_active = 1 AND LOWER(service) IN ('cloudflare', 'r2', 'cloudflare_r2') \
             ORDER BY CASE WHEN LOWER(service) = 'cloudflare' THEN 0 ELSE 1 END LIMIT 1",
            turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?
    };

    let enc_secret = crate::commands::settings::get_secret();
    let (mut access_key, mut bearer_token, mut account_id, mut inbox_bucket) =
        match r2_rows.next().await {
            Ok(Some(row)) => {
                let svc = row.get::<String>(0).unwrap_or_default().to_lowercase();
                let client_id = row.get::<String>(1).unwrap_or_default();
                let client_secret = row.get::<String>(2).unwrap_or_default();
                let ext_prof_id = row.get::<String>(3).unwrap_or_default();
                let url = row.get::<String>(4).unwrap_or_default();
                let extra = row.get::<String>(5).unwrap_or_default();
                let access_token = row.get::<String>(6).unwrap_or_default();

                if svc == "cloudflare" {
                    let parsed_acc = serde_json::from_str::<serde_json::Value>(&extra)
                        .ok()
                        .and_then(|v| {
                            ["account_id", "cf_account_id", "accountId"]
                                .iter()
                                .find_map(|k| v.get(*k).and_then(|s| s.as_str()).map(str::trim))
                                .filter(|s| !s.is_empty())
                                .map(str::to_string)
                        });
                    let acc = parsed_acc.unwrap_or_else(|| {
                        let raw = extra.trim();
                        if !raw.is_empty() && raw != "{}" {
                            raw.to_string()
                        } else {
                            ext_prof_id
                        }
                    });
                    let tok = crate::vault::decrypt(&access_token, &enc_secret, profile_id)
                        .unwrap_or(access_token);
                    let bkt = if !url.trim().is_empty() && !url.starts_with("http") {
                        url
                    } else {
                        "businesskit-inbox".to_string()
                    };
                    (String::new(), tok, acc, bkt)
                } else {
                    let secret = crate::vault::decrypt(&client_secret, &enc_secret, profile_id)
                        .unwrap_or(client_secret);
                    let parsed_acc = serde_json::from_str::<serde_json::Value>(&extra)
                        .ok()
                        .and_then(|v| v.get("account_id").and_then(|s| s.as_str()).map(|s| s.to_string()))
                        .unwrap_or_else(|| if !ext_prof_id.trim().is_empty() { ext_prof_id } else { extra });
                    (client_id, secret, parsed_acc, "businesskit-inbox".to_string())
                }
            }
            _ => return Err("No Cloudflare or R2 connection found for hosted mailbox".to_string()),
        };

    // Prefer the active `cloudflare` connection's API token for CF REST API object reads/writes/deletes.
    if !access_key.is_empty() || bearer_token.trim().is_empty() {
        if let Ok(mut cf_rows) = conn
            .query(
                "SELECT extra, access_token FROM connections \
                 WHERE profile_id = ? AND is_active = 1 AND LOWER(service) = 'cloudflare' LIMIT 1",
                turso_params![profile_id.to_string()],
            )
            .await
        {
            if let Ok(Some(cf_row)) = cf_rows.next().await {
                let cf_acc = cf_row.get::<String>(0).unwrap_or_default();
                let cf_tok_raw = cf_row.get::<String>(1).unwrap_or_default();
                let cf_tok = crate::vault::decrypt(&cf_tok_raw, &enc_secret, profile_id)
                    .unwrap_or(cf_tok_raw);
                if !cf_tok.trim().is_empty() {
                    bearer_token = cf_tok;
                    access_key.clear();
                    if account_id.trim().is_empty() && !cf_acc.trim().is_empty() {
                        account_id = cf_acc;
                    }
                }
            }
        }
    }

    if inbox_bucket.trim().is_empty() {
        inbox_bucket = "businesskit-inbox".to_string();
    }

    let media_cfg = crate::commands::media::get_r2_config_from_conn(conn, profile_id).await;
    let media_bucket = media_cfg
        .bucket_name
        .filter(|b| !b.trim().is_empty())
        .unwrap_or_else(|| "businesskit-media".to_string());

    Ok(HostedR2Creds {
        access_key,
        bearer_token,
        account_id,
        inbox_bucket,
        media_bucket,
    })
}

async fn delete_r2_object_cf(
    http: &reqwest::Client,
    creds: &HostedR2Creds,
    bucket: &str,
    key: &str,
) -> bool {
    delete_r2_object_cf_at(http, "https://api.cloudflare.com/client/v4", creds, bucket, key).await
}

async fn delete_r2_object_cf_at(
    http: &reqwest::Client,
    api_base: &str,
    creds: &HostedR2Creds,
    bucket: &str,
    key: &str,
) -> bool {
    let url = format!(
        "{}/accounts/{}/r2/buckets/{}/objects/{}",
        api_base.trim_end_matches('/'),
        creds.account_id.trim(),
        bucket.trim(),
        key
    );
    let mut req = http.delete(&url).bearer_auth(&creds.bearer_token);
    if !creds.access_key.trim().is_empty() {
        req = req.header("X-Auth-Key", &creds.access_key);
    }
    match req.send().await {
        Ok(r) => r.status().is_success() || r.status().as_u16() == 404,
        Err(_) => false,
    }
}

pub(crate) fn safe_download_content_type(content_type: &str, filename: &str) -> String {
    let base = content_type
        .split(';')
        .next()
        .unwrap_or("application/octet-stream")
        .trim()
        .to_lowercase();
    let ext = filename
        .rsplit(['/', '\\'])
        .next()
        .and_then(|leaf| leaf.rsplit_once('.').map(|(_, e)| e.to_lowercase()))
        .unwrap_or_default();
    if matches!(
        base.as_str(),
        "text/html" | "application/xhtml+xml" | "image/svg+xml" | "application/xml" | "text/xml"
    ) || matches!(ext.as_str(), "html" | "htm" | "xhtml" | "svg" | "svgz" | "xml")
        || is_blocked_executable_attachment(filename, &base)
        || base.is_empty()
    {
        "application/octet-stream".to_string()
    } else {
        base
    }
}

async fn put_r2_attachment_object_cf_at(
    http: &reqwest::Client,
    api_base: &str,
    creds: &HostedR2Creds,
    bucket: &str,
    key: &str,
    filename: &str,
    content_type: &str,
    body: Vec<u8>,
) -> bool {
    let url = format!(
        "{}/accounts/{}/r2/buckets/{}/objects/{}",
        api_base.trim_end_matches('/'),
        creds.account_id.trim(),
        bucket.trim(),
        key
    );
    let safe_name = sanitize_r2_attachment_filename(filename);
    let safe_ct = safe_download_content_type(content_type, &safe_name);
    let mut req = http
        .put(&url)
        .bearer_auth(&creds.bearer_token)
        .header("Content-Type", safe_ct)
        .header("Content-Disposition", format!("attachment; filename=\"{safe_name}\""))
        .header("X-Content-Type-Options", "nosniff")
        .body(body);
    if !creds.access_key.trim().is_empty() {
        req = req.header("X-Auth-Key", &creds.access_key);
    }
    matches!(req.send().await, Ok(r) if r.status().is_success())
}

async fn get_r2_object_cf_at(
    http: &reqwest::Client,
    api_base: &str,
    creds: &HostedR2Creds,
    bucket: &str,
    key: &str,
) -> Option<Vec<u8>> {
    let url = format!(
        "{}/accounts/{}/r2/buckets/{}/objects/{}",
        api_base.trim_end_matches('/'),
        creds.account_id.trim(),
        bucket.trim(),
        key.trim_start_matches('/')
    );
    let mut req = http.get(&url).bearer_auth(&creds.bearer_token);
    if !creds.access_key.trim().is_empty() {
        req = req.header("X-Auth-Key", &creds.access_key);
    }
    match req.send().await {
        Ok(resp) if resp.status().is_success() => resp.bytes().await.ok().map(|b| b.to_vec()),
        _ => None,
    }
}

#[cfg(test)]
async fn put_r2_object_cf_at(
    http: &reqwest::Client,
    api_base: &str,
    creds: &HostedR2Creds,
    bucket: &str,
    key: &str,
    content_type: &str,
    body: Vec<u8>,
) -> bool {
    let url = format!(
        "{}/accounts/{}/r2/buckets/{}/objects/{}",
        api_base.trim_end_matches('/'),
        creds.account_id.trim(),
        bucket.trim(),
        key
    );
    let mut req = http
        .put(&url)
        .bearer_auth(&creds.bearer_token)
        .header("Content-Type", content_type)
        .body(body);
    if !creds.access_key.trim().is_empty() {
        req = req.header("X-Auth-Key", &creds.access_key);
    }
    matches!(req.send().await, Ok(r) if r.status().is_success())
}

// ── inbox_sync_mailbox ────────────────────────────────────────────────────────
// For hosted mailboxes: fetches inbox_messages where body_status='pending',
// downloads raw .eml from R2 (CF S3-compat API), parses MIME with mail-parser,
// writes body_text/body_html (capped 256 KB), sets body_status='ready'|'truncated'.
// For Gmail/Outlook: logs intent (OAuth sync deferred to P2).
// Returns number of messages processed.

/// Extract attachments from a parsed MIME message, upload to R2 (`media_bucket` with fallback
/// to `inbox_bucket`), record in `inbox_attachments`, and update `has_attachments = 1`.
async fn upload_mime_parts_to_r2(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    msg_id: &str,
    parsed: &mail_parser::Message<'_>,
    http: &reqwest::Client,
    creds: &HostedR2Creds,
    now: i64,
) -> (i64, bool) {
    use mail_parser::MimeHeaders;
    let mut att_count: i64 = 0;
    let mut all_attachments_uploaded = true;
    for part in parsed.attachments() {
        let filename = part.attachment_name().unwrap_or("attachment").to_string();
        let content_type = part
            .content_type()
            .map(|ct| format!("{}/{}", ct.c_type, ct.c_subtype.as_deref().unwrap_or("octet-stream")))
            .unwrap_or_else(|| "application/octet-stream".to_string());
        let content_id = part.content_id().map(|s| s.to_string());
        let is_inline = part.content_disposition().map(|cd| cd.is_inline() as i64).unwrap_or(0i64);
        let body_bytes = part.contents();
        let size_bytes = body_bytes.len() as i64;

        let safe_name = sanitize_r2_attachment_filename(&filename);
        let att_key = format!("att/{}/{:03}_{}", sanitize_r2_path_segment(msg_id, "msg"), att_count, safe_name);
        let target_bucket = if !creds.inbox_bucket.trim().is_empty() {
            &creds.inbox_bucket
        } else {
            &creds.media_bucket
        };
        let uploaded = put_r2_attachment_object_cf_at(
            http,
            "https://api.cloudflare.com/client/v4",
            creds,
            target_bucket,
            &att_key,
            &safe_name,
            &content_type,
            body_bytes.to_vec(),
        )
        .await;

        if !uploaded {
            all_attachments_uploaded = false;
            eprintln!("[inbox_sync_mailbox] R2 att upload failed msg={msg_id} key={att_key}");
            continue;
        }

        let att_id = format!("att_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
        let _ = conn
            .execute(
                "INSERT OR IGNORE INTO inbox_attachments \
                 (id, profile_id, message_id, filename, content_type, size_bytes, \
                  content_id, is_inline, storage, r2_key, created_at) \
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'r2', ?, ?)",
                turso_params![
                    att_id,
                    profile_id.to_string(),
                    msg_id.to_string(),
                    filename,
                    content_type,
                    size_bytes,
                    content_id,
                    is_inline,
                    att_key,
                    now
                ],
            )
            .await;

        att_count += 1;
    }

    if att_count > 0 {
        let _ = conn
            .execute(
                "UPDATE inbox_messages SET has_attachments=1 WHERE id=? AND profile_id=?",
                turso_params![msg_id.to_string(), profile_id.to_string()],
            )
            .await;
    }

    (att_count, all_attachments_uploaded)
}

/// Security: Inbox attachments must NEVER be served from public R2/CDN URLs or inline in browsers.
/// Returns `None` so callers rely on authenticated `inbox_download_attachment` (with `Content-Disposition: attachment` + `nosniff`).
pub(crate) async fn resolve_r2_attachment_url(
    _conn: &crate::db::turso::TursoConn,
    _profile_id: &str,
    _r2_key: &str,
) -> Option<String> {
    None
}

#[derive(Debug, Serialize)]
pub struct InboxAttachmentDownload {
    pub id: String,
    pub filename: String,
    pub content_type: String,
    pub content_disposition: String,
    pub nosniff: bool,
    pub size_bytes: usize,
    pub storage: String,
    pub data_base64: String,
}

/// Download an inbox attachment via the authenticated app backend (never a public R2 URL),
/// fetching either from the private R2 inbox bucket or directly on demand from Gmail/Outlook.
/// Always forces `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`,
/// sanitized filenames, and neutralizes scriptable HTML/SVG/XML MIME types.
#[tauri::command]
pub async fn inbox_download_attachment(
    attachment_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxAttachmentDownload, String> {
    use base64::Engine;
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT a.id, a.filename, COALESCE(a.content_type, 'application/octet-stream'), \
                    a.storage, a.r2_key, a.provider_attachment_id, m.provider_message_id, \
                    mb.kind, mb.connection_id \
             FROM inbox_attachments a \
             JOIN inbox_messages m ON m.id = a.message_id \
             JOIN inbox_mailboxes mb ON mb.id = m.source_mailbox_id \
             WHERE a.id = ?1 AND a.profile_id = ?2 LIMIT 1",
            turso_params![attachment_id, profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Attachment not found".to_string())?;

    let id: String = row.get(0).unwrap_or_default();
    let raw_name: String = row.get(1).unwrap_or_else(|_| "attachment".into());
    let raw_ct: String = row.get(2).unwrap_or_else(|_| "application/octet-stream".into());
    let storage: String = row.get(3).unwrap_or_else(|_| "provider".into());
    let r2_key_opt: Option<String> = row.get(4).unwrap_or(None);
    let prov_att_id: Option<String> = row.get(5).unwrap_or(None);
    let prov_msg_id: String = row.get(6).unwrap_or_default();
    let mb_kind: String = row.get(7).unwrap_or_default();
    let conn_id_opt: Option<String> = row.get(8).unwrap_or(None);

    let safe_name = sanitize_r2_attachment_filename(&raw_name);
    let safe_ct = safe_download_content_type(&raw_ct, &safe_name);
    let http = crate::db::turso::create_shared_http_client();

    let bytes = if storage == "r2" {
        let r2_key = r2_key_opt.ok_or_else(|| "Attachment R2 key is missing".to_string())?;
        let creds = resolve_hosted_r2_creds(&conn, &profile_id, None).await?;
        let base = "https://api.cloudflare.com/client/v4";
        let primary_bucket = if !creds.inbox_bucket.trim().is_empty() {
            &creds.inbox_bucket
        } else {
            &creds.media_bucket
        };
        let mut downloaded = get_r2_object_cf_at(&http, base, &creds, primary_bucket, &r2_key).await;
        if downloaded.is_none() && creds.media_bucket != *primary_bucket {
            downloaded = get_r2_object_cf_at(&http, base, &creds, &creds.media_bucket, &r2_key).await;
        }
        downloaded.ok_or_else(|| "Failed to fetch attachment from private R2 bucket".to_string())?
    } else {
        let paid = prov_att_id.ok_or_else(|| "Provider attachment id is missing".to_string())?;
        let cid = conn_id_opt.ok_or_else(|| "Mailbox provider connection missing".to_string())?;
        let comp_creds = crate::commands::composio_integration::resolve_composio_child_credentials(
            &conn,
            &profile_id,
            &cid,
        )
        .await?;
        if mb_kind == "gmail" {
            let ep = format!(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages/{}/attachments/{}",
                urlencoding::encode(&prov_msg_id),
                urlencoding::encode(&paid)
            );
            let val = crate::commands::composio_integration::composio_proxy_request(
                &comp_creds.api_key,
                &comp_creds.connected_account_id,
                comp_creds.composio_user_id.as_deref(),
                &ep,
                "GET",
                None,
            )
            .await?;
            let data_b64 = val["data"]
                .as_str()
                .ok_or_else(|| "Gmail attachment payload missing data".to_string())?;
            base64::engine::general_purpose::URL_SAFE_NO_PAD
                .decode(data_b64)
                .or_else(|_| base64::engine::general_purpose::URL_SAFE.decode(data_b64))
                .map_err(|e| format!("Invalid Gmail attachment base64: {e}"))?
        } else if mb_kind == "outlook" {
            let ep = format!(
                "https://graph.microsoft.com/v1.0/me/messages/{}/attachments/{}",
                urlencoding::encode(&prov_msg_id),
                urlencoding::encode(&paid)
            );
            let val = crate::commands::composio_integration::composio_proxy_request(
                &comp_creds.api_key,
                &comp_creds.connected_account_id,
                comp_creds.composio_user_id.as_deref(),
                &ep,
                "GET",
                None,
            )
            .await?;
            let data_b64 = val["contentBytes"]
                .as_str()
                .ok_or_else(|| "Outlook attachment payload missing contentBytes".to_string())?;
            base64::engine::general_purpose::STANDARD
                .decode(data_b64)
                .map_err(|e| format!("Invalid Outlook attachment base64: {e}"))?
        } else {
            return Err(format!("Unsupported provider '{mb_kind}' for attachment download"));
        }
    };

    Ok(InboxAttachmentDownload {
        id,
        filename: safe_name.clone(),
        content_type: safe_ct,
        content_disposition: format!("attachment; filename=\"{safe_name}\""),
        nosniff: true,
        size_bytes: bytes.len(),
        storage,
        data_base64: base64::engine::general_purpose::STANDARD.encode(&bytes),
    })
}

#[derive(Debug, Serialize, Clone)]
pub struct InboxAttachmentItem {
    pub id: String,
    pub message_id: String,
    pub filename: String,
    pub content_type: String,
    pub size_bytes: i64,
    pub is_inline: bool,
    pub storage: String,
    pub r2_key: Option<String>,
    pub created_at: i64,
}

#[tauri::command]
pub async fn inbox_list_thread_attachments(
    thread_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<InboxAttachmentItem>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT a.id, a.message_id, a.filename, COALESCE(a.content_type, 'application/octet-stream'), \
                    COALESCE(a.size_bytes, 0), COALESCE(a.is_inline, 0), a.storage, a.r2_key, a.created_at \
             FROM inbox_attachments a \
             JOIN inbox_messages m ON m.id = a.message_id \
             WHERE m.thread_id = ?1 AND a.profile_id = ?2 \
             ORDER BY a.created_at ASC LIMIT 200",
            turso_params![thread_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Some(r) = rows.next().await.map_err(|e| e.to_string())? {
        out.push(InboxAttachmentItem {
            id: r.get(0).unwrap_or_default(),
            message_id: r.get(1).unwrap_or_default(),
            filename: r.get(2).unwrap_or_else(|_| "attachment".into()),
            content_type: r.get(3).unwrap_or_else(|_| "application/octet-stream".into()),
            size_bytes: r.get(4).unwrap_or(0),
            is_inline: r.get::<i64>(5).unwrap_or(0) != 0,
            storage: r.get(6).unwrap_or_else(|_| "provider".into()),
            r2_key: r.get::<Option<String>>(7).unwrap_or(None),
            created_at: r.get(8).unwrap_or(0),
        });
    }
    Ok(out)
}

#[derive(Debug, Serialize, Clone)]
pub struct InboxAttachmentShareLink {
    pub id: String,
    pub filename: String,
    pub url: String,
    pub expires_in_days: i64,
    pub expires_at: i64,
}

fn s3_uri_encode(input: &str, encode_slash: bool) -> String {
    let mut out = String::with_capacity(input.len());
    for b in input.as_bytes() {
        let ch = *b as char;
        if ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.' | '~') {
            out.push(ch);
        } else if ch == '/' && !encode_slash {
            out.push('/');
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

pub(crate) fn build_r2_presigned_get_url(
    account_id: &str,
    bucket_name: &str,
    object_key: &str,
    access_key_id: &str,
    secret_access_key: &str,
    filename: &str,
    content_type: &str,
    expires_days: Option<i64>,
    now_dt: chrono::DateTime<chrono::Utc>,
) -> Result<(String, i64, i64), String> {
    use hmac::{Hmac, Mac};
    use sha2::{Digest, Sha256};

    let acc = account_id.trim();
    let bkt = bucket_name.trim();
    let ak = access_key_id.trim();
    let sk = secret_access_key.trim();
    let key_clean = object_key.trim().trim_start_matches('/');
    if acc.is_empty() || bkt.is_empty() || ak.is_empty() || sk.is_empty() || key_clean.is_empty() {
        return Err(
            "R2 S3 Access Key ID, Secret Access Key, Account ID, and bucket are required to sign share links (check Settings -> Credentials -> R2)."
                .to_string(),
        );
    }

    let days = expires_days.unwrap_or(7).clamp(1, 30);
    let expires_secs = days * 86_400;
    let expires_at = now_dt.timestamp() + expires_secs;
    let amz_date = now_dt.format("%Y%m%dT%H%M%SZ").to_string();
    let date_stamp = now_dt.format("%Y%m%d").to_string();
    let credential_scope = format!("{date_stamp}/auto/s3/aws4_request");

    let safe_name = sanitize_r2_attachment_filename(filename);
    let safe_ct = safe_download_content_type(content_type, &safe_name);
    let disposition = format!("attachment; filename=\"{safe_name}\"");

    let host = format!("{acc}.r2.cloudflarestorage.com");
    let canonical_uri = format!("/{}/{}", s3_uri_encode(bkt, true), s3_uri_encode(key_clean, false));

    let mut params: Vec<(&str, String)> = vec![
        ("X-Amz-Algorithm", "AWS4-HMAC-SHA256".to_string()),
        ("X-Amz-Credential", format!("{ak}/{credential_scope}")),
        ("X-Amz-Date", amz_date.clone()),
        ("X-Amz-Expires", expires_secs.to_string()),
        ("X-Amz-SignedHeaders", "host".to_string()),
        ("response-content-disposition", disposition),
        ("response-content-type", safe_ct),
    ];
    params.sort_by(|a, b| a.0.cmp(b.0));

    let canonical_query: String = params
        .iter()
        .map(|(k, v)| format!("{}={}", s3_uri_encode(k, true), s3_uri_encode(v, true)))
        .collect::<Vec<_>>()
        .join("&");

    let canonical_headers = format!("host:{host}\n");
    let canonical_request = format!(
        "GET\n{canonical_uri}\n{canonical_query}\n{canonical_headers}\nhost\nUNSIGNED-PAYLOAD"
    );
    let req_hash = hex::encode(Sha256::digest(canonical_request.as_bytes()));
    let string_to_sign =
        format!("AWS4-HMAC-SHA256\n{amz_date}\n{credential_scope}\n{req_hash}");

    let hmac_fn = |key: &[u8], data: &[u8]| -> Vec<u8> {
        let mut mac = <Hmac<Sha256>>::new_from_slice(key).expect("HMAC can take key of any size");
        mac.update(data);
        mac.finalize().into_bytes().to_vec()
    };
    let k_date = hmac_fn(format!("AWS4{sk}").as_bytes(), date_stamp.as_bytes());
    let k_region = hmac_fn(&k_date, b"auto");
    let k_service = hmac_fn(&k_region, b"s3");
    let k_signing = hmac_fn(&k_service, b"aws4_request");
    let signature = hex::encode(hmac_fn(&k_signing, string_to_sign.as_bytes()));

    let signed_url = format!(
        "https://{host}{canonical_uri}?{canonical_query}&X-Amz-Signature={signature}"
    );
    Ok((signed_url, days, expires_at))
}

async fn create_attachment_share_link_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    attachment_id: &str,
    expires_days: Option<i64>,
) -> Result<InboxAttachmentShareLink, String> {
    let mut rows = conn
        .query(
            "SELECT a.id, a.filename, COALESCE(a.content_type, 'application/octet-stream'), \
                    a.storage, a.r2_key, m.thread_id, COALESCE(m.screen_status, 'unscreened') \
             FROM inbox_attachments a \
             JOIN inbox_messages m ON m.id = a.message_id \
             WHERE a.id = ?1 AND a.profile_id = ?2 LIMIT 1",
            turso_params![attachment_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Attachment not found".to_string())?;

    let id: String = row.get(0).unwrap_or_default();
    let filename: String = row.get(1).unwrap_or_else(|_| "attachment".into());
    let content_type: String = row.get(2).unwrap_or_else(|_| "application/octet-stream".into());
    let storage: String = row.get(3).unwrap_or_default();
    let r2_key: Option<String> = row.get(4).unwrap_or(None);
    let thread_id: Option<String> = row.get(5).unwrap_or(None);
    let screen_status: String = row.get(6).unwrap_or_else(|_| "unscreened".into());

    if matches!(screen_status.as_str(), "suspicious" | "blocked") {
        return Err("Refused: cannot create share link for a held attachment".to_string());
    }
    if let Some(ref tid) = thread_id {
        crate::commands::agents::tools::inbox::ensure_thread_not_held(conn, tid, profile_id).await?;
    }
    if storage != "r2" {
        return Err(
            "Provider attachments stay at Gmail/Outlook — Auto-File to private R2 first to copy a share link."
                .to_string(),
        );
    }
    let key = r2_key
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Attachment R2 key is missing".to_string())?;

    let r2_cfg = crate::commands::media::get_r2_config_from_conn(conn, profile_id).await;
    let hosted = resolve_hosted_r2_creds(conn, profile_id, None).await.ok();
    let enc_secret = crate::commands::settings::get_secret();

    let access_key = r2_cfg
        .access_key_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .or_else(|| hosted.as_ref().map(|h| h.access_key.clone()).filter(|s| !s.is_empty()))
        .unwrap_or_default();
    let secret_raw = r2_cfg
        .secret_access_key
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .unwrap_or_default();
    let secret_key = if secret_raw.is_empty() {
        String::new()
    } else {
        crate::vault::decrypt(&secret_raw, &enc_secret, profile_id).unwrap_or(secret_raw)
    };
    let account_id = r2_cfg
        .account_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
        .or_else(|| hosted.as_ref().map(|h| h.account_id.clone()).filter(|s| !s.is_empty()))
        .unwrap_or_default();
    let bucket_name = hosted
        .as_ref()
        .map(|h| h.inbox_bucket.clone())
        .filter(|s| !s.trim().is_empty())
        .or_else(|| r2_cfg.bucket_name.clone())
        .unwrap_or_else(|| "businesskit-inbox".to_string());

    let (url, days, expires_at) = build_r2_presigned_get_url(
        &account_id,
        &bucket_name,
        &key,
        &access_key,
        &secret_key,
        &filename,
        &content_type,
        expires_days,
        Utc::now(),
    )?;

    Ok(InboxAttachmentShareLink {
        id,
        filename: sanitize_r2_attachment_filename(&filename),
        url,
        expires_in_days: days,
        expires_at,
    })
}

/// Generate a time-limited AWS SigV4 signed R2 GET URL (`Content-Disposition: attachment`)
/// for a private R2 attachment (`default 7 days`, `max 30 days`).
#[tauri::command]
pub async fn inbox_create_attachment_share_link(
    attachment_id: String,
    expires_days: Option<i64>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxAttachmentShareLink, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    create_attachment_share_link_internal(&conn, &profile_id, &attachment_id, expires_days).await
}

/// Sync all active non-alias mailboxes for a profile, ignoring individual missing-credential
/// or transient provider errors so read tools and periodic sweeps stay resilient.
pub(crate) async fn inbox_sync_all_active_mailboxes_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> i64 {
    let Ok(mut rows) = conn
        .query(
            "SELECT id FROM inbox_mailboxes WHERE profile_id = ?1 AND is_active = 1 AND kind <> 'alias'",
            turso_params![profile_id.to_string()],
        )
        .await
    else {
        return 0;
    };
    let mut ids = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        if let Ok(id) = r.get::<String>(0) {
            if !id.trim().is_empty() {
                ids.push(id);
            }
        }
    }
    let mut total = 0i64;
    for id in ids {
        if let Ok(n) = inbox_sync_mailbox_internal(conn, profile_id, &id, None).await {
            total += n;
        }
    }
    total
}

#[tauri::command]
pub async fn inbox_sync_mailbox(
    mailbox_id: String,
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    inbox_sync_mailbox_internal(&conn, &profile_id, &mailbox_id, Some(&app)).await
}

pub(crate) async fn inbox_sync_mailbox_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mailbox_id: &str,
    app: Option<&tauri::AppHandle>,
) -> Result<i64, String> {
    // Wake any due snoozed threads on this mailbox
    let _ = wake_due_snoozed_threads(conn, profile_id, Some(mailbox_id)).await;

    // Fetch mailbox kind + connection_id + address
    let mut mb_rows = conn
        .query(
            "SELECT kind, connection_id, address FROM inbox_mailboxes WHERE id = ? AND profile_id = ?",
            turso_params![mailbox_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (kind, connection_id, mailbox_addr) = match mb_rows.next().await {
        Ok(Some(row)) => (
            row.get::<String>(0).unwrap_or_default(),
            row.get::<Option<String>>(1).unwrap_or(None),
            row.get::<String>(2).unwrap_or_default(),
        ),
        _ => return Err(format!("Mailbox {mailbox_id} not found")),
    };

    if let Some(ref cid) = connection_id {
        let mut svc_rows = conn
            .query(
                "SELECT COALESCE(service, '') FROM connections WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                turso_params![cid.clone(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(sr)) = svc_rows.next().await {
            let svc = sr.get::<String>(0).unwrap_or_default().to_lowercase();
            if svc == "imap_gmail" || svc == "imap_custom" {
                let processed = sync_imap_mailbox(conn, profile_id, mailbox_id, &mailbox_addr, cid).await?;
                if processed > 0 {
                    let _ = crate::commands::crm_agent::capture_inbox_messages_to_crm(conn, profile_id).await;
                    if let Some(a) = app {
                        crate::emit_to_profile_bg(
                            a,
                            profile_id,
                            "inbox-new-mail",
                            serde_json::json!({ "mailbox_id": mailbox_id, "count": processed }),
                        );
                    }
                }
                return Ok(processed);
            }
        }
    }

    if kind == "gmail" || kind == "outlook" {
        let Some(conn_id) = connection_id.as_deref() else {
            return Err("Mailbox has no connection_id".to_string());
        };
        let processed = if let Ok(creds) =
            crate::commands::composio_integration::resolve_composio_child_credentials(
                conn,
                profile_id,
                conn_id,
            )
            .await
        {
            if kind == "gmail" {
                sync_gmail_composio(conn, profile_id, mailbox_id, &mailbox_addr, &creds).await?
            } else {
                sync_outlook_composio(conn, profile_id, mailbox_id, &mailbox_addr, &creds).await?
            }
        } else {
            eprintln!("[inbox_sync_mailbox] non-Composio {kind} sync not yet implemented");
            0
        };

        if processed > 0 {
            let _ = crate::commands::crm_agent::capture_inbox_messages_to_crm(conn, profile_id).await;
            if let Some(a) = app {
                crate::emit_to_profile_bg(
                    a,
                    profile_id,
                    "inbox-new-mail",
                    serde_json::json!({ "mailbox_id": mailbox_id, "count": processed }),
                );
            }
        }
        return Ok(processed);
    }

    if kind != "hosted" {
        eprintln!("[inbox_sync_mailbox] sync for kind={kind} not yet implemented");
        return Ok(0);
    }

    let creds = resolve_hosted_r2_creds(conn, profile_id, connection_id.as_deref()).await?;

    // Fetch pending messages for this mailbox
    let mut pending = conn
        .query(
            "SELECT id, raw_r2_key FROM inbox_messages \
             WHERE profile_id = ? AND mailbox_id = ? AND body_status = 'pending' \
             AND raw_r2_key IS NOT NULL LIMIT 50",
            turso_params![profile_id.to_string(), mailbox_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let http = reqwest::Client::new();
    let mut processed: i64 = 0;

    while let Ok(Some(row)) = pending.next().await {
        let msg_id = row.get::<String>(0).unwrap_or_default();
        let r2_key = row.get::<String>(1).unwrap_or_default();

        let r2_url = format!(
            "https://api.cloudflare.com/client/v4/accounts/{}/r2/buckets/{}/objects/{}",
            creds.account_id.trim(),
            creds.inbox_bucket.trim(),
            r2_key
        );

        let mut req = http.get(&r2_url).bearer_auth(&creds.bearer_token);
        if !creds.access_key.trim().is_empty() {
            req = req.header("X-Auth-Key", &creds.access_key);
        }

        let eml_bytes = match req
            .send()
            .await
        {
            Ok(resp) if resp.status().is_success() => {
                match resp.bytes().await {
                    Ok(b) => b.to_vec(),
                    Err(e) => {
                        eprintln!("[inbox_sync_mailbox] R2 body read error msg={msg_id}: {e}");
                        continue;
                    }
                }
            }
            Ok(resp) => {
                eprintln!("[inbox_sync_mailbox] R2 fetch {} status={} msg={msg_id}", r2_url, resp.status());
                continue;
            }
            Err(e) => {
                eprintln!("[inbox_sync_mailbox] R2 fetch error msg={msg_id}: {e}");
                continue;
            }
        };

        // Parse MIME with mail-parser
        use mail_parser::MessageParser;
        let parsed = MessageParser::default().parse(&eml_bytes);
        let Some(parsed) = parsed else {
            eprintln!("[inbox_sync_mailbox] Failed to parse .eml for msg={msg_id}");
            continue;
        };

        const BODY_CAP: usize = 256 * 1024; // 256 KB

        let body_html = parsed.body_html(0).map(|s| {
            let cleaned = clean_email_html(&s);
            if cleaned.len() > BODY_CAP { cleaned.chars().take(BODY_CAP).collect() } else { cleaned }
        });

        let body_text = parsed.body_text(0).map(|s| {
            let t = s.to_string();
            if t.len() > BODY_CAP { t[..BODY_CAP].to_string() } else { t }
        });

        let truncated = body_html.as_ref().map(|b| b.len() >= BODY_CAP).unwrap_or(false)
            || body_text.as_ref().map(|b| b.len() >= BODY_CAP).unwrap_or(false);

        let body_status = if truncated { "truncated" } else { "ready" };

        let now = Utc::now().timestamp();
        let snippet = body_text
            .as_deref()
            .map(|t| t.chars().take(200).collect::<String>())
            .or_else(|| body_html.as_deref().map(|h| {
                let stripped = ammonia::Builder::default()
                    .tags(std::collections::HashSet::new())
                    .clean(h)
                    .to_string();
                stripped.chars().take(200).collect()
            }));

        if let Err(e) = conn.execute(
            "UPDATE inbox_messages SET body_text=?, body_html=?, body_status=?, snippet=?, updated_at=? \
             WHERE id=? AND profile_id=?",
            turso_params![
                body_text.clone(), body_html.clone(), body_status.to_string(),
                snippet.clone(), now, msg_id.clone(), profile_id.to_string()
            ],
        ).await {
            eprintln!("[inbox_sync_mailbox] DB update failed for msg={}: {e}", msg_id);
            continue;
        }

        // Run inbound screening, address allowlist/block check, CRM contact link & triage enqueue
        if let Ok(mut meta_rows) = conn
            .query(
                "SELECT m.thread_id, m.direction, m.from_addr, COALESCE(m.subject, ''), m.received_at, COALESCE(t.labels_json, '[]') \
                 FROM inbox_messages m \
                 LEFT JOIN inbox_threads t ON t.id = m.thread_id \
                 WHERE m.id = ?1 AND m.profile_id = ?2 LIMIT 1",
                turso_params![msg_id.clone(), profile_id.to_string()],
            )
            .await
        {
            if let Ok(Some(mr)) = meta_rows.next().await {
                let tid_opt = mr.get::<Option<String>>(0).unwrap_or(None);
                let dir = mr.get::<String>(1).unwrap_or_default();
                let from_addr = mr.get::<String>(2).unwrap_or_default();
                let subj = mr.get::<String>(3).unwrap_or_default();
                let rcv_at = mr.get::<i64>(4).unwrap_or(now);
                let lbls = mr.get::<String>(5).unwrap_or_else(|_| "[]".into());
                if dir == "in" {
                    let mut effective_lbls = lbls.clone();
                    if let Some(tid) = tid_opt.as_deref() {
                        let mut cur_lbls: Vec<String> = serde_json::from_str(&lbls).unwrap_or_default();
                        let has_spam_or_trash = cur_lbls.iter().any(|l| {
                            l.eq_ignore_ascii_case("SPAM")
                                || l.eq_ignore_ascii_case("JUNK")
                                || l.eq_ignore_ascii_case("TRASH")
                        });
                        if !has_spam_or_trash {
                            let mut changed = false;
                            if !cur_lbls.iter().any(|l| l.eq_ignore_ascii_case("INBOX")) {
                                cur_lbls.push("INBOX".to_string());
                                changed = true;
                            }
                            if !cur_lbls.iter().any(|l| l.to_uppercase().starts_with("CATEGORY_")) {
                                cur_lbls.push("CATEGORY_PERSONAL".to_string());
                                changed = true;
                            }
                            if changed {
                                effective_lbls = serde_json::to_string(&cur_lbls).unwrap_or_else(|_| lbls.clone());
                            }
                            let _ = conn
                                .execute(
                                    "UPDATE inbox_threads
                                     SET labels_json = ?1,
                                         state = CASE WHEN state IN ('awaiting', 'archived', 'done', 'snoozed', 'none') THEN 'needs_reply' ELSE state END,
                                         is_unread = 1,
                                         updated_at = ?2
                                     WHERE id = ?3 AND profile_id = ?4",
                                    turso_params![effective_lbls.clone(), now, tid.to_string(), profile_id.to_string()],
                                )
                                .await;
                        }
                    }
                    let _ = screen_and_classify_inbound_message(
                        &conn,
                        &profile_id,
                        &mailbox_id,
                        &msg_id,
                        tid_opt.as_deref(),
                        &from_addr,
                        Some(subj.as_str()),
                        body_text.as_deref(),
                        body_html.as_deref(),
                        &effective_lbls,
                        rcv_at,
                    )
                    .await;
                }
            }
        }

        // ── Extract attachments (upload to `businesskit-media`, fallback to `inbox_bucket`) ──
        let (_att_count, all_attachments_uploaded) =
            upload_mime_parts_to_r2(conn, profile_id, &msg_id, &parsed, &http, &creds, now).await;

        // Auto-delete raw .eml from `businesskit-inbox` now that body is in Turso DB & attachments are in R2
        if all_attachments_uploaded
            && delete_r2_object_cf(&http, &creds, &creds.inbox_bucket, &r2_key).await
        {
            let _ = conn.execute(
                "UPDATE inbox_messages SET raw_r2_key = NULL WHERE id = ? AND profile_id = ?",
                turso_params![msg_id.clone(), profile_id.to_string()],
            ).await;
        }

        processed += 1;
    }

    if processed > 0 {
        let _ = crate::commands::crm_agent::capture_inbox_messages_to_crm(conn, profile_id).await;
        if let Some(a) = app {
            crate::emit_to_profile_bg(
                a,
                profile_id,
                "inbox-new-mail",
                serde_json::json!({ "mailbox_id": mailbox_id, "count": processed }),
            );
        }
    }

    Ok(processed)
}

// ── inbox_purge_raw ───────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_purge_raw(
    mailbox_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let all_mailboxes = mailbox_id == "all";

    let mut rows = if all_mailboxes {
        conn.query(
            "SELECT id, raw_r2_key FROM inbox_messages \
             WHERE profile_id = ? AND raw_r2_key IS NOT NULL AND body_status <> 'pending'",
            turso_params![profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?
    } else {
        conn.query(
            "SELECT id, raw_r2_key FROM inbox_messages \
             WHERE profile_id = ? AND mailbox_id = ? AND raw_r2_key IS NOT NULL AND body_status <> 'pending'",
            turso_params![profile_id.clone(), mailbox_id],
        )
        .await
        .map_err(|e| e.to_string())?
    };

    let creds = resolve_hosted_r2_creds(&conn, &profile_id, None).await?;
    let http = reqwest::Client::new();

    let mut count: i64 = 0;
    while let Ok(Some(row)) = rows.next().await {
        let msg_id = row.get::<String>(0).unwrap_or_default();
        let r2_key = row.get::<String>(1).unwrap_or_default();
        if delete_r2_object_cf(&http, &creds, &creds.inbox_bucket, &r2_key).await {
            let _ = conn
                .execute(
                    "UPDATE inbox_messages SET raw_r2_key = NULL WHERE id = ? AND profile_id = ?",
                    turso_params![msg_id, profile_id.clone()],
                )
                .await;
            count += 1;
        }
    }

    Ok(count)
}

// ── inbox_set_mailbox_policy ──────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_set_mailbox_policy(
    mailbox_id: String,
    data: SetMailboxPolicyData,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMailbox, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Enforce: send_auto requires purpose='agent' AND outbound_policy='allowlist'
    if data.agent_access.as_deref() == Some("send_auto") {
        let purpose_ok = data.purpose.as_deref() == Some("agent");
        let policy_ok  = data.outbound_policy.as_deref() == Some("allowlist");
        if !purpose_ok || !policy_ok {
            return Err("send_auto agent_access requires purpose='agent' AND outbound_policy='allowlist'".to_string());
        }
    }

    let mut set_clauses: Vec<String> = Vec::new();
    let mut params: Vec<TursoParam> = Vec::new();

    if let Some(v) = &data.purpose {
        set_clauses.push("purpose = ?".to_string());
        params.push(TursoParam::Text(v.clone()));
    }
    if let Some(v) = &data.agent_access {
        set_clauses.push("agent_access = ?".to_string());
        params.push(TursoParam::Text(v.clone()));
    }
    if let Some(v) = &data.inbound_policy {
        set_clauses.push("inbound_policy = ?".to_string());
        params.push(TursoParam::Text(v.clone()));
    }
    if let Some(v) = &data.outbound_policy {
        set_clauses.push("outbound_policy = ?".to_string());
        params.push(TursoParam::Text(v.clone()));
    }
    if let Some(v) = &data.updated_by {
        set_clauses.push("updated_by = ?".to_string());
        params.push(TursoParam::Text(v.clone()));
    }

    if set_clauses.is_empty() {
        return Err("No policy fields provided to update".to_string());
    }

    set_clauses.push("updated_at = ?".to_string());
    params.push(TursoParam::Integer(Utc::now().timestamp()));
    params.push(TursoParam::Text(mailbox_id.clone()));
    params.push(TursoParam::Text(profile_id.clone()));

    let sql = format!(
        "UPDATE inbox_mailboxes SET {} WHERE id = ? AND profile_id = ?",
        set_clauses.join(", ")
    );

    conn.execute(&sql, params).await.map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            &format!("{MB_SELECT} WHERE id = ? AND profile_id = ?"),
            turso_params![mailbox_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    match rows.next().await {
        Ok(Some(row)) => Ok(row_to_mailbox(&row)),
        _ => Err("Mailbox not found after update".to_string()),
    }
}

// ── inbox_release_held ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_release_held(
    message_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();

    conn.execute(
        "UPDATE inbox_messages \
         SET screen_status = 'unscreened', updated_by = NULL \
         WHERE id = ? AND profile_id = ? AND screen_status IN ('suspicious', 'blocked')",
        turso_params![message_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = now; // suppress unused warning
    Ok(())
}

// ── inbox_send ────────────────────────────────────────────────────────────────

#[tauri::command]
pub(crate) async fn inbox_send_by_id_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    draft_id: &str,
    state_opt: Option<&Arc<AppState>>,
) -> Result<InboxMessage, String> {
    // 1. Fetch the draft (must be outbound, draft or scheduled)
    let mut msg_rows = conn
        .query(
            &format!(
                "{MSG_SELECT} WHERE id = ? AND profile_id = ? \
                 AND direction = 'out' AND send_status IN ('draft', 'scheduled')"
            ),
            turso_params![draft_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let msg = match msg_rows.next().await {
        Ok(Some(row)) => row_to_message(&row),
        _ => return Err(format!("Draft message {draft_id} not found or not sendable")),
    };

    // 2. Fetch the mailbox
    let mut mb_rows = conn
        .query(
            &format!("{MB_SELECT} WHERE id = ? AND profile_id = ?"),
            turso_params![msg.mailbox_id.clone(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mb = match mb_rows.next().await {
        Ok(Some(row)) => row_to_mailbox(&row),
        _ => return Err(format!("Mailbox {} not found", msg.mailbox_id)),
    };

    // 3. Guard: enforce agent_access, outbound_policy, address rules, and daily_send_cap
    enforce_outbound_send_gates(conn, profile_id, &msg, &mb, false).await?;

    // 4. Atomic claim FIRST prevents any concurrent edit from slipping between hash check and send.
    let now = Utc::now().timestamp();
    let mut claimed = conn
        .query(
            &format!(
                "UPDATE inbox_messages \
                 SET send_status = 'sending', send_error = '__dispatching:manual', updated_at = ?1 \
                 WHERE id = ?2 AND profile_id = ?3 \
                   AND send_status IN ('draft', 'scheduled') \
                   AND COALESCE(send_error, '') NOT LIKE '__dispatching:%' \
                 RETURNING id, author, COALESCE(approval_required, 0), COALESCE(content_version, 1), \
                           approved_sha256, send_after, mailbox_id, from_addr, to_addrs, cc_addrs, \
                           subject, body_text, body_html"
            ),
            turso_params![now, draft_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let Some(claimed_row) = claimed.next().await.map_err(|e| e.to_string())? else {
        return Err(format!("Draft message {draft_id} is already being sent"));
    };

    // Use the exact claimed row fields (never re-fetch mutable fields from DB after claim)
    let claimed_author = claimed_row.get::<String>(1).unwrap_or_default();
    let claimed_req_flag = claimed_row.get::<i64>(2).unwrap_or(0);
    let claimed_version = claimed_row.get::<i64>(3).unwrap_or(1);
    let claimed_approved_sha: Option<String> = claimed_row.get(4).unwrap_or(None);
    let claimed_send_after: Option<i64> = claimed_row.get(5).unwrap_or(None);
    let claimed_mb_id = claimed_row.get::<String>(6).unwrap_or_else(|_| msg.mailbox_id.clone());
    let claimed_from = claimed_row.get::<String>(7).unwrap_or_else(|_| msg.from_addr.clone());
    let claimed_to = claimed_row.get::<String>(8).unwrap_or_else(|_| msg.to_addrs.clone());
    let claimed_cc: Option<String> = claimed_row.get(9).unwrap_or(None);
    let claimed_subject: Option<String> = claimed_row.get(10).unwrap_or(None);
    let claimed_body_text: Option<String> = claimed_row.get(11).unwrap_or(None);
    let claimed_body_html: Option<String> = claimed_row.get(12).unwrap_or(None);

    let mut msg = msg;
    msg.mailbox_id = claimed_mb_id.clone();
    msg.from_addr = claimed_from.clone();
    msg.to_addrs = claimed_to.clone();
    msg.cc_addrs = claimed_cc.clone();
    msg.subject = claimed_subject.clone();
    msg.body_text = claimed_body_text.clone();
    msg.body_html = claimed_body_html.clone();
    msg.send_after = claimed_send_after;

    // 4b. Verify SHA-256 of the exact claimed copy + attachment bytes ONLY for agent/approval-gated items.
    // Manual human drafts and allowed send_auto agent mailboxes bypass this check.
    let needs_approval_check = crate::commands::agents::approval_audit::email_requires_approval_check(
        conn,
        profile_id,
        draft_id,
        &claimed_author,
        claimed_req_flag,
        &mb.purpose,
        &mb.agent_access,
    )
    .await;
    let mut verified_audit: Option<(String, String, String)> = None;
    if needs_approval_check {
        let is_scheduled_send = msg.send_status.as_deref() == Some("scheduled");
        let approval_type = if is_scheduled_send {
            "email_scheduled_send"
        } else {
            "email_send"
        };
        let hash_send_after = if is_scheduled_send {
            claimed_send_after
        } else {
            None
        };
        let atts = match crate::commands::agents::approval_audit::hash_email_attachments_strict(
            conn, profile_id, draft_id,
        )
        .await
        {
            Ok(a) => a,
            Err(err_msg) => {
                let _ = conn
                    .execute(
                        "UPDATE inbox_messages SET send_status = 'draft', send_error = ?1, updated_at = ?2 \
                         WHERE id = ?3 AND profile_id = ?4 AND send_status = 'sending'",
                        turso_params![err_msg.clone(), Utc::now().timestamp(), draft_id.to_string(), profile_id.to_string()],
                    )
                    .await;
                return Err(err_msg);
            }
        };
        let (snap_json, cur_sha) = crate::commands::agents::approval_audit::build_email_snapshot(
            &claimed_mb_id,
            &claimed_from,
            &claimed_to,
            claimed_cc.as_deref(),
            claimed_subject.as_deref(),
            claimed_body_text.as_deref(),
            claimed_body_html.as_deref(),
            hash_send_after,
            atts,
        );
        let exec_actor = match state_opt {
            Some(st) => st.get_current_approval_actor().await,
            None => crate::commands::agents::approval_audit::ApprovalActor::system("scheduler"),
        };
        if let Err(err_msg) = crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
            conn,
            profile_id,
            approval_type,
            None,
            "inbox_messages",
            draft_id,
            claimed_approved_sha.as_deref(),
            claimed_version,
            &cur_sha,
            &snap_json,
            &exec_actor,
            "send",
            "desktop",
        )
        .await
        {
            let _ = conn
                .execute(
                    "UPDATE inbox_messages
                     SET send_status = 'draft',
                         send_error = ?1,
                         approved_sha256 = NULL,
                         approved_history_id = NULL,
                         approved_by = NULL,
                         approved_at = NULL,
                         updated_at = ?2
                     WHERE id = ?3 AND profile_id = ?4 AND send_status = 'sending'",
                    turso_params![err_msg.clone(), Utc::now().timestamp(), draft_id.to_string(), profile_id.to_string()],
                )
                .await;
            return Err(err_msg);
        }
        verified_audit = Some((approval_type.to_string(), cur_sha, snap_json));
    }

    // 5. Route by send_provider (mark 'failed' on error so a failed send is never left in 'sending')
    let send_res: Result<InboxMessage, String> = match mb.send_provider.as_str() {
        "ses" => {
            dispatch_ses_message(&msg, &mb, profile_id, conn).await?;
            fetch_message_by_id(conn, draft_id, profile_id).await
        }
        "cf_email" => {
            dispatch_cf_email_message(&msg, &mb, profile_id, conn).await?;
            fetch_message_by_id(conn, draft_id, profile_id).await
        }
        "smtp" => {
            if let Some((cid, svc)) = resolve_composio_override_for_smtp(conn, profile_id, &mb).await {
                inbox_send_composio_with(&msg, &mb, draft_id.to_string(), profile_id.to_string(), conn.clone(), Some(&cid), &svc).await
            } else if let Some(st) = state_opt {
                inbox_send_smtp(&msg, &mb, draft_id.to_string(), profile_id.to_string(), conn.clone(), st.clone()).await
            } else {
                send_message_smtp_by_id(draft_id, profile_id, conn).await?;
                fetch_message_by_id(conn, draft_id, profile_id).await
            }
        }
        "provider" => {
            inbox_send_composio(&msg, &mb, draft_id.to_string(), profile_id.to_string(), conn.clone()).await
        }
        other => Err(format!("Send via provider '{other}' not yet implemented")),
    };

    if send_res.is_ok() {
        if let Some((approval_type, cur_sha, snap_json)) = verified_audit {
            let exec_actor = match state_opt {
                Some(st) => st.get_current_approval_actor().await,
                None => crate::commands::agents::approval_audit::ApprovalActor::system("scheduler"),
            };
            let _ = crate::commands::agents::approval_audit::record_approval_event(
                conn,
                profile_id,
                &approval_type,
                None,
                "inbox_messages",
                draft_id,
                "executed",
                &exec_actor,
                claimed_version,
                &cur_sha,
                &snap_json,
                None,
                "desktop",
            )
            .await;
        }
    }

    if let Err(err_msg) = &send_res {
        let _ = conn
            .execute(
                "UPDATE inbox_messages SET send_status = 'failed', send_error = ?1, updated_at = ?2 \
                 WHERE id = ?3 AND profile_id = ?4 AND send_status = 'sending'",
                turso_params![err_msg.clone(), Utc::now().timestamp(), draft_id.to_string(), profile_id.to_string()],
            )
            .await;
    }

    send_res
}

#[tauri::command]
pub async fn inbox_send(
    draft_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    inbox_send_by_id_internal(&conn, &profile_id, &draft_id, Some(state.inner())).await
}

// ── Composio Gmail / Outlook Sync & Send Helpers ──────────────────────────────

fn parse_email_addr_only(raw: &str) -> (String, Option<String>) {
    let trimmed = raw.trim();
    if let (Some(lt), Some(gt)) = (trimmed.rfind('<'), trimmed.rfind('>')) {
        if lt < gt {
            let email = trimmed[lt + 1..gt].trim().to_lowercase();
            let name = trimmed[..lt].trim().trim_matches('"').trim().to_string();
            return (email, if name.is_empty() { None } else { Some(name) });
        }
    }
    (trimmed.to_lowercase(), None)
}

fn parse_addr_list_json(raw: Option<&str>) -> String {
    let Some(s) = raw else { return "[]".to_string(); };
    let list: Vec<String> = s
        .split(',')
        .map(|part| parse_email_addr_only(part).0)
        .filter(|e| !e.is_empty())
        .collect();
    serde_json::to_string(&list).unwrap_or_else(|_| "[]".to_string())
}

fn decode_base64url_str(b64: &str) -> Option<String> {
    use base64::Engine;
    let cleaned: String = b64.chars().filter(|c| !c.is_whitespace()).collect();
    base64::engine::general_purpose::URL_SAFE_NO_PAD
        .decode(&cleaned)
        .or_else(|_| base64::engine::general_purpose::URL_SAFE.decode(&cleaned))
        .or_else(|_| base64::engine::general_purpose::STANDARD.decode(&cleaned))
        .ok()
        .and_then(|bytes| String::from_utf8(bytes).ok())
}

fn extract_gmail_bodies(payload: &serde_json::Value, out_text: &mut Option<String>, out_html: &mut Option<String>) {
    let mime = payload.get("mimeType").and_then(|v| v.as_str()).unwrap_or("");
    if let Some(data) = payload.pointer("/body/data").and_then(|v| v.as_str()) {
        if let Some(decoded) = decode_base64url_str(data) {
            if mime.eq_ignore_ascii_case("text/plain") && out_text.is_none() {
                *out_text = Some(decoded);
            } else if mime.eq_ignore_ascii_case("text/html") && out_html.is_none() {
                *out_html = Some(decoded);
            }
        }
    }
    if let Some(parts) = payload.get("parts").and_then(|v| v.as_array()) {
        for part in parts {
            extract_gmail_bodies(part, out_text, out_html);
        }
    }
}

const HTML_STYLE_REFRESH_EPOCH: i64 = 1796049500;

fn extract_safe_style_blocks(raw: &str) -> String {
    let lower = raw.to_ascii_lowercase();
    let mut blocks = String::new();
    let mut pos = 0usize;
    while let Some(rel_start) = lower[pos..].find("<style") {
        let open_start = pos + rel_start;
        let Some(rel_gt) = lower[open_start..].find('>') else { break; };
        let content_start = open_start + rel_gt + 1;
        let Some(rel_close) = lower[content_start..].find("</style") else { break; };
        let content_end = content_start + rel_close;
        let css = &raw[content_start..content_end];
        let css_lower = css.to_ascii_lowercase();
        // Skip style blocks containing dangerous directives
        if !css_lower.contains("@import")
            && !css_lower.contains("expression(")
            && !css_lower.contains("javascript:")
            && !css_lower.contains("behavior:")
            && !css_lower.contains("-moz-binding")
        {
            let trimmed = css.trim();
            if !trimmed.is_empty() {
                blocks.push_str("<style>");
                blocks.push_str(trimmed);
                blocks.push_str("</style>\n");
            }
        }
        pos = content_end + "</style".len();
    }
    blocks
}

fn clean_email_html(raw: &str) -> String {
    let style_blocks = extract_safe_style_blocks(raw);
    let style_props: std::collections::HashSet<&str> = [
        "align-items", "background", "background-color", "background-position",
        "background-repeat", "background-size", "border", "border-bottom",
        "border-bottom-color", "border-bottom-left-radius", "border-bottom-right-radius",
        "border-bottom-style", "border-bottom-width", "border-collapse", "border-color",
        "border-left", "border-left-color", "border-left-style", "border-left-width",
        "border-radius", "border-right", "border-right-color", "border-right-style",
        "border-right-width", "border-spacing", "border-style", "border-top",
        "border-top-color", "border-top-left-radius", "border-top-right-radius",
        "border-top-style", "border-top-width", "border-width", "box-sizing", "color",
        "display", "flex", "flex-direction", "font", "font-family", "font-size",
        "font-style", "font-weight", "gap", "height", "justify-content", "letter-spacing",
        "line-height", "list-style", "list-style-type", "margin", "margin-bottom",
        "margin-left", "margin-right", "margin-top", "max-height", "max-width",
        "min-height", "min-width", "opacity", "overflow", "overflow-wrap", "padding",
        "padding-bottom", "padding-left", "padding-right", "padding-top", "table-layout",
        "text-align", "text-decoration", "text-transform", "vertical-align", "white-space",
        "width", "word-break",
    ]
    .into_iter()
    .collect();

    let mut builder = ammonia::Builder::default();
    builder
        .add_tags(&[
            "font", "center", "span", "div", "section", "header", "footer", "article", "button",
        ])
        .add_generic_attributes(&[
            "style", "class", "align", "valign", "bgcolor", "width", "height", "dir", "role",
        ])
        .filter_style_properties(style_props)
        .add_tag_attributes(
            "table",
            &["border", "cellpadding", "cellspacing", "role", "bgcolor", "width", "align"],
        )
        .add_tag_attributes(
            "td",
            &["colspan", "rowspan", "bgcolor", "width", "height", "align", "valign"],
        )
        .add_tag_attributes(
            "th",
            &["colspan", "rowspan", "bgcolor", "width", "height", "align", "valign"],
        )
        .add_tag_attributes("img", &["src", "alt", "width", "height", "border"])
        .add_tag_attributes("a", &["href", "title", "target"])
        .add_tag_attributes("font", &["color", "face", "size"]);
    let cleaned_body = builder.clean(raw).to_string();
    if style_blocks.is_empty() {
        cleaned_body
    } else {
        format!("{style_blocks}{cleaned_body}")
    }
}

fn merge_labels_json(existing_json: &str, incoming_json: &str) -> String {
    let mut merged: Vec<String> = serde_json::from_str(existing_json).unwrap_or_default();
    let incoming: Vec<String> = serde_json::from_str(incoming_json).unwrap_or_default();
    for lbl in incoming {
        if !merged.iter().any(|x| x == &lbl) {
            merged.push(lbl);
        }
    }
    serde_json::to_string(&merged).unwrap_or_else(|_| "[]".to_string())
}

fn replace_category_label(labels_json: &str, new_label: &str) -> String {
    let mut labels: Vec<String> = serde_json::from_str(labels_json).unwrap_or_default();
    labels.retain(|l| !l.starts_with("CATEGORY_"));
    if !new_label.is_empty() {
        labels.push(new_label.to_string());
    }
    serde_json::to_string(&labels).unwrap_or_else(|_| "[]".to_string())
}

async fn resolve_sender_category_rule(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mailbox_id: &str,
    from_addr: &str,
) -> Option<(String, String)> {
    let target = from_addr.trim().to_lowercase();
    if target.is_empty() {
        return None;
    }
    let mut rows = conn
        .query(
            "SELECT actions_json FROM inbox_rules \
             WHERE profile_id = ?1 AND is_enabled = 1 AND (mailbox_id IS NULL OR mailbox_id = ?2) \
             ORDER BY sort_order ASC, created_at DESC",
            turso_params![profile_id.to_string(), mailbox_id.to_string()],
        )
        .await
        .ok()?;
    while let Ok(Some(row)) = rows.next().await {
        let raw = row.get::<String>(0).unwrap_or_default();
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) {
            if v.get("type").and_then(|x| x.as_str()) == Some("sender_category") {
                let rule_email = v
                    .get("sender_email")
                    .and_then(|x| x.as_str())
                    .unwrap_or("")
                    .trim()
                    .to_lowercase();
                if rule_email == target {
                    let cat = v
                        .get("category")
                        .and_then(|x| x.as_str())
                        .unwrap_or("")
                        .trim()
                        .to_string();
                    let lbl = v
                        .get("label")
                        .and_then(|x| x.as_str())
                        .unwrap_or("")
                        .trim()
                        .to_string();
                    if !cat.is_empty() || !lbl.is_empty() {
                        return Some((cat, lbl));
                    }
                }
            }
        }
    }
    None
}

pub async fn is_inbox_jobs_enabled(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> bool {
    let val = crate::commands::agents::tools::crm::get_crm_config_val(
        conn,
        profile_id,
        "inbox.jobs_enabled",
    )
    .await;
    match val.as_deref().map(str::trim) {
        Some("false") | Some("0") => false,
        _ => true,
    }
}

/// Checks `inbox.daily_llm_cap` (default 100) for the current UTC day and atomically
/// increments `inbox.daily_llm_usage` in `crm_config` using a single SQLite `UPDATE`
/// statement so concurrent background tasks cannot race or undercount.
pub async fn check_and_increment_inbox_daily_llm_cap(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> bool {
    let cap: i64 = crate::commands::agents::tools::crm::get_crm_config_val(
        conn,
        profile_id,
        "inbox.daily_llm_cap",
    )
    .await
    .and_then(|s| s.trim().parse::<i64>().ok())
    .unwrap_or(100)
    .max(0);
    if cap == 0 {
        return false;
    }

    let today = Utc::now().format("%Y-%m-%d").to_string();
    let now = Utc::now().timestamp();
    let init_json = serde_json::json!({ "date": today, "count": 0 }).to_string();
    let row_id = format!("cfg_llm_{profile_id}");

    // Ensure row exists race-safely via UNIQUE(profile_id, config_key)
    let _ = conn
        .execute(
            "INSERT OR IGNORE INTO crm_config (id, profile_id, config_key, config_val, updated_at) \
             VALUES (?1, ?2, 'inbox.daily_llm_usage', ?3, ?4)",
            turso_params![row_id, profile_id.to_string(), init_json, now],
        )
        .await;

    // Single atomic conditional UPDATE in SQLite
    let updated = conn
        .execute(
            "UPDATE crm_config \
             SET config_val = json_object( \
                     'date', ?1, \
                     'count', CASE \
                         WHEN json_valid(config_val) AND json_extract(config_val, '$.date') = ?1 \
                             THEN COALESCE(CAST(json_extract(config_val, '$.count') AS INTEGER), 0) + 1 \
                         ELSE 1 \
                     END \
                 ), \
                 updated_at = ?2 \
             WHERE profile_id = ?3 AND config_key = 'inbox.daily_llm_usage' \
               AND (CASE \
                        WHEN json_valid(config_val) AND json_extract(config_val, '$.date') = ?1 \
                            THEN COALESCE(CAST(json_extract(config_val, '$.count') AS INTEGER), 0) \
                        ELSE 0 \
                    END) < ?4",
            turso_params![today, now, profile_id.to_string(), cap],
        )
        .await
        .unwrap_or(0);
    updated > 0
}

/// Deterministic pre-filter before calling any LLM on an inbound message.
/// Skips automated/bulk senders, social, updates, newsletters, promos, existing sender rules, and held messages.
pub fn should_skip_llm_prefilter(
    from_addr: &str,
    subject_or_body: &str,
    labels_json: &str,
    has_sender_rule: bool,
    screen_status: &str,
) -> bool {
    if screen_status == "suspicious" || screen_status == "blocked" || has_sender_rule {
        return true;
    }
    let from_l = from_addr.trim().to_ascii_lowercase();
    let mut parts = from_l.splitn(2, '@');
    let local = parts.next().unwrap_or("");
    let domain = parts.next().unwrap_or("");
    if local.contains("noreply")
        || local.contains("no-reply")
        || local.contains("donotreply")
        || local.contains("do-not-reply")
        || local.starts_with("mailer-daemon")
        || local.starts_with("postmaster")
        || local.starts_with("notifications")
        || local.starts_with("notification")
        || local.starts_with("newsletter")
        || local.starts_with("news@")
        || local == "news"
        || local == "digest"
        || local == "updates"
        || local == "marketing"
        || local == "promo"
        || local == "promotions"
        || local == "bounce"
        || local == "automated"
        || local == "receipts"
        || local == "invoice"
        || local == "billing"
    {
        return true;
    }
    if domain.contains("facebookmail.com")
        || domain.ends_with(".linkedin.com")
        || domain == "linkedin.com"
        || domain == "x.com"
        || domain == "twitter.com"
        || domain.ends_with(".instagram.com")
        || domain == "instagram.com"
        || domain == "youtube.com"
        || domain.ends_with(".substack.com")
        || domain == "substack.com"
        || domain.ends_with(".beehiiv.com")
        || domain == "notifications.github.com"
    {
        return true;
    }
    let upper_lbls = labels_json.to_ascii_uppercase();
    if upper_lbls.contains("CATEGORY_PROMOTIONS")
        || upper_lbls.contains("CATEGORY_SOCIAL")
        || upper_lbls.contains("CATEGORY_UPDATES")
        || upper_lbls.contains("CATEGORY_FORUMS")
        || upper_lbls.contains("SPAM")
        || upper_lbls.contains("TRASH")
        || upper_lbls.contains("\"SENT\"")
        || upper_lbls.contains("\"DRAFT\"")
    {
        return true;
    }
    let text_l = subject_or_body.to_ascii_lowercase();
    if text_l.contains("list-unsubscribe:")
        || text_l.contains("precedence: bulk")
        || text_l.contains("precedence: list")
        || text_l.contains("unsubscribe from this list")
        || text_l.contains("manage your email preferences")
        || text_l.contains("manage email preferences")
        || text_l.contains("view this email in your browser")
    {
        return true;
    }
    false
}

/// Re-wakes due snoozed threads back to 'needs_reply' (if latest message is inbound)
/// or 'awaiting' (if latest message is outbound).
pub async fn wake_due_snoozed_threads(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mailbox_id: Option<&str>,
) -> Result<i64, String> {
    let now = Utc::now().timestamp();
    let mut rows = if let Some(mb) = mailbox_id {
        conn.query(
            "SELECT t.id, COALESCE((SELECT m.direction FROM inbox_messages m WHERE m.thread_id = t.id ORDER BY m.received_at DESC LIMIT 1), 'in') \
             FROM inbox_threads t \
             WHERE t.profile_id = ?1 AND t.mailbox_id = ?2 AND t.state = 'snoozed' \
               AND t.snoozed_until IS NOT NULL AND t.snoozed_until <= ?3",
            turso_params![profile_id.to_string(), mb.to_string(), now],
        )
        .await
        .map_err(|e| e.to_string())?
    } else {
        conn.query(
            "SELECT t.id, COALESCE((SELECT m.direction FROM inbox_messages m WHERE m.thread_id = t.id ORDER BY m.received_at DESC LIMIT 1), 'in') \
             FROM inbox_threads t \
             WHERE t.profile_id = ?1 AND t.state = 'snoozed' \
               AND t.snoozed_until IS NOT NULL AND t.snoozed_until <= ?2",
            turso_params![profile_id.to_string(), now],
        )
        .await
        .map_err(|e| e.to_string())?
    };

    let mut due: Vec<(String, String)> = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        let tid = r.get::<String>(0).unwrap_or_default();
        let dir = r.get::<String>(1).unwrap_or_else(|_| "in".into());
        if !tid.is_empty() {
            due.push((tid, dir));
        }
    }

    let mut woken = 0i64;
    for (tid, dir) in due {
        let next_state = if dir == "out" { "awaiting" } else { "needs_reply" };
        conn.execute(
            "UPDATE inbox_threads SET state = ?1, is_unread = 1, snoozed_until = NULL, updated_at = ?2 \
             WHERE id = ?3 AND profile_id = ?4",
            turso_params![next_state.to_string(), now, tid, profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
        woken += 1;
    }
    Ok(woken)
}

/// Runs address allowlist/block check, heuristic prompt-injection/phishing screen,
/// CRM contact linking, and idempotent triage task enqueue on newly synced inbound mail.
async fn screen_and_classify_inbound_message(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mailbox_id: &str,
    msg_id: &str,
    thread_id: Option<&str>,
    from_addr: &str,
    subject: Option<&str>,
    body_text: Option<&str>,
    body_html: Option<&str>,
    labels_json: &str,
    received_at: i64,
) -> Result<(), String> {
    let now = Utc::now().timestamp();
    let sender = from_addr.trim().to_lowercase();
    let domain_pat = sender.split('@').nth(1).map(|d| format!("*@{d}")).unwrap_or_default();

    // 1. Address block/allow check (inbox_address_rules)
    let mut rule_action: Option<String> = None;
    if !sender.is_empty() {
        if let Ok(mut ar_rows) = conn
            .query(
                "SELECT action FROM inbox_address_rules \
                 WHERE profile_id = ?1 AND direction = 'in' \
                   AND (mailbox_id IS NULL OR mailbox_id = ?2) \
                   AND (pattern = ?3 OR pattern = ?4) \
                 ORDER BY CASE WHEN mailbox_id IS NOT NULL THEN 0 ELSE 1 END, \
                          CASE WHEN pattern = ?3 THEN 0 ELSE 1 END LIMIT 1",
                turso_params![
                    profile_id.to_string(),
                    mailbox_id.to_string(),
                    sender.clone(),
                    domain_pat.clone()
                ],
            )
            .await
        {
            if let Ok(Some(row)) = ar_rows.next().await {
                rule_action = row.get::<String>(0).ok();
            }
        }
    }

    // 2. Match known CRM contact by sender email
    let contact_id: Option<String> = if !sender.is_empty() {
        match conn
            .query(
                "SELECT id FROM crm_contacts WHERE profile_id = ?1 AND LOWER(COALESCE(email,'')) = ?2 LIMIT 1",
                turso_params![profile_id.to_string(), sender.clone()],
            )
            .await
        {
            Ok(mut rows) => rows.next().await.ok().flatten().and_then(|r| r.get::<String>(0).ok()),
            Err(_) => None,
        }
    } else {
        None
    };

    // 3. Read mailbox policies (inbound_policy, agent_access)
    let (inbound_policy, agent_access) = match conn
        .query(
            "SELECT inbound_policy, agent_access FROM inbox_mailboxes WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            turso_params![mailbox_id.to_string(), profile_id.to_string()],
        )
        .await
    {
        Ok(mut rows) => match rows.next().await {
            Ok(Some(r)) => (
                r.get::<String>(0).unwrap_or_else(|_| "open".into()),
                r.get::<String>(1).unwrap_or_else(|_| "draft".into()),
            ),
            _ => ("open".to_string(), "draft".to_string()),
        },
        Err(_) => ("open".to_string(), "draft".to_string()),
    };

    // 4. Content heuristic screening across subject + text + html
    let combined_text = format!("{} {}", subject.unwrap_or(""), body_text.unwrap_or(""));
    let text_verdict = screen_text(&combined_text);
    let html_verdict = body_html.map(screen_text).unwrap_or("unscreened");

    let mut final_screen = if rule_action.as_deref() == Some("block") {
        "blocked"
    } else if text_verdict == "blocked" || html_verdict == "blocked" {
        "blocked"
    } else if text_verdict == "suspicious" || html_verdict == "suspicious" {
        "suspicious"
    } else if inbound_policy == "allowlist" && rule_action.as_deref() != Some("allow") && contact_id.is_none() {
        "suspicious"
    } else {
        "clean"
    };

    // Ensure rule-blocked overrides anything softer
    if rule_action.as_deref() == Some("block") {
        final_screen = "blocked";
    }

    let _ = conn
        .execute(
            "UPDATE inbox_messages SET screen_status = ?1, contact_id = COALESCE(contact_id, ?2), updated_at = ?3 \
             WHERE id = ?4 AND profile_id = ?5",
            turso_params![
                final_screen.to_string(),
                contact_id.clone(),
                now,
                msg_id.to_string(),
                profile_id.to_string()
            ],
        )
        .await;

    if let Some(tid) = thread_id {
        if let Some(ref cid) = contact_id {
            let _ = conn
                .execute(
                    "UPDATE inbox_threads \
                     SET linked_entity_type = COALESCE(linked_entity_type, 'contact'), \
                         linked_entity_id = COALESCE(linked_entity_id, ?1), updated_at = ?2 \
                     WHERE id = ?3 AND profile_id = ?4",
                    turso_params![cid.clone(), now, tid.to_string(), profile_id.to_string()],
                )
                .await;
        }

        if rule_action.as_deref() == Some("block") {
            let mut lbls: Vec<String> = serde_json::from_str(labels_json).unwrap_or_default();
            if !lbls.iter().any(|l| l.eq_ignore_ascii_case("SPAM")) {
                lbls.push("SPAM".to_string());
            }
            let lbls_str = serde_json::to_string(&lbls).unwrap_or_else(|_| "[\"SPAM\"]".to_string());
            let _ = conn
                .execute(
                    "UPDATE inbox_threads SET labels_json = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                    turso_params![lbls_str, now, tid.to_string(), profile_id.to_string()],
                )
                .await;
        }

        // 5. Enqueue idempotent triage task for clean inbound threads needing summary
        let can_triage = final_screen == "clean"
            && matches!(agent_access.as_str(), "triage" | "draft" | "send_auto")
            && !should_skip_llm_prefilter(&sender, &combined_text, labels_json, false, final_screen)
            && is_inbox_jobs_enabled(conn, profile_id).await;

        if can_triage {
            let needs_summary = conn
                .query(
                    "SELECT 1 FROM inbox_threads WHERE id = ?1 AND profile_id = ?2 AND agent_summary IS NULL LIMIT 1",
                    turso_params![tid.to_string(), profile_id.to_string()],
                )
                .await
                .ok();
            let enqueue = match needs_summary {
                Some(mut r) => r.next().await.ok().flatten().is_some(),
                None => false,
            };
            if enqueue {
                let task_id = format!("task_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
                let idem = format!("triage:{tid}:{received_at}");
                let input = serde_json::json!({
                    "thread_id": tid,
                    "message_id": msg_id,
                    "mailbox_id": mailbox_id
                })
                .to_string();
                let title = format!(
                    "Triage inbound thread: {}",
                    subject.unwrap_or("(no subject)").chars().take(60).collect::<String>()
                );
                let _ = conn
                    .execute(
                        "INSERT OR IGNORE INTO agent_tasks \
                         (id, agent_id, profile_id, title, input, status, task_type, source_id, idempotency_key, created_at, updated_at) \
                         VALUES (?1, 'inbox_triage', ?2, ?3, ?4, 'pending', 'inbox_triage', ?5, ?6, ?7, ?7)",
                        turso_params![
                            task_id,
                            profile_id.to_string(),
                            title,
                            input,
                            tid.to_string(),
                            idem,
                            now
                        ],
                    )
                    .await;
            }
        }
    }

    Ok(())
}

pub(crate) async fn upsert_synced_thread_and_message(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mailbox_id: &str,
    thread_key: &str,
    provider_message_id: &str,
    message_id_header: Option<String>,
    in_reply_to: Option<String>,
    references_header: Option<String>,
    direction: &str,
    author: &str,
    from_addr: &str,
    from_name: Option<String>,
    to_addrs_json: &str,
    cc_addrs_json: Option<String>,
    subject: Option<String>,
    snippet: Option<String>,
    body_text: Option<String>,
    body_html: Option<String>,
    labels_json: &str,
    is_read: i64,
    received_at: i64,
) -> Result<Option<String>, String> {
    const BODY_CAP: usize = 256 * 1024;
    let now = Utc::now().timestamp();

    let clean_html = body_html.map(|h| {
        let cleaned = clean_email_html(&h);
        if cleaned.len() > BODY_CAP { cleaned.chars().take(BODY_CAP).collect() } else { cleaned }
    });
    let capped_text = body_text.map(|t| {
        if t.len() > BODY_CAP { t.chars().take(BODY_CAP).collect() } else { t }
    });
    let truncated = clean_html.as_ref().map(|b| b.len() >= BODY_CAP).unwrap_or(false)
        || capped_text.as_ref().map(|b| b.len() >= BODY_CAP).unwrap_or(false);
    let body_status = if truncated { "truncated" } else { "ready" };

    // Apply saved sender category rule if configured (e.g. always move sender to Social)
    let sender_rule = if direction == "in" {
        resolve_sender_category_rule(conn, profile_id, mailbox_id, from_addr).await
    } else {
        None
    };
    let effective_labels_json = if let Some((_, ref lbl)) = sender_rule {
        replace_category_label(labels_json, lbl)
    } else {
        labels_json.to_string()
    };
    let effective_category: Option<String> = sender_rule.as_ref().and_then(|(cat, _)| {
        if cat.is_empty() { None } else { Some(cat.clone()) }
    });

    // Upsert thread by (mailbox_id, thread_key)
    let mut th_rows = conn
        .query(
            "SELECT id, last_message_at, message_count, is_unread, COALESCE(labels_json, '[]'), category FROM inbox_threads \
             WHERE mailbox_id = ?1 AND thread_key = ?2 LIMIT 1",
            turso_params![mailbox_id.to_string(), thread_key.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let thread_id = if let Ok(Some(row)) = th_rows.next().await {
        let tid = row.get::<String>(0).unwrap_or_default();
        let prev_last = row.get::<i64>(1).unwrap_or(0);
        let prev_count = row.get::<i64>(2).unwrap_or(0);
        let prev_unread = row.get::<i64>(3).unwrap_or(0);
        let prev_labels = row.get::<String>(4).unwrap_or_else(|_| "[]".to_string());
        let prev_cat = row.get::<Option<String>>(5).unwrap_or(None);
        let new_last = prev_last.max(received_at);
        let new_unread = if is_read == 0 { 1 } else { prev_unread };
        let mut merged_labels = merge_labels_json(&prev_labels, &effective_labels_json);
        if let Some((_, ref lbl)) = sender_rule {
            merged_labels = replace_category_label(&merged_labels, lbl);
        }
        let next_cat = effective_category.clone().or(prev_cat);
        let state_sql = if direction == "in" {
            ", state = CASE WHEN state IN ('awaiting', 'archived', 'done', 'snoozed', 'none') THEN 'needs_reply' ELSE state END"
        } else {
            ""
        };
        let update_sql = format!(
            "UPDATE inbox_threads SET last_message_at = ?1, message_count = ?2, is_unread = ?3, \
             subject = COALESCE(subject, ?4), labels_json = ?5, category = ?6, updated_at = ?7{state_sql} WHERE id = ?8 AND profile_id = ?9"
        );
        let _ = conn
            .execute(
                &update_sql,
                turso_params![
                    new_last,
                    prev_count + 1,
                    new_unread,
                    subject.clone(),
                    merged_labels,
                    next_cat,
                    now,
                    tid.clone(),
                    profile_id.to_string()
                ],
            )
            .await;
        tid
    } else {
        let tid = format!("th_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
        let init_state = if direction == "in" { "needs_reply" } else { "awaiting" };
        let init_unread = if is_read == 0 { 1i64 } else { 0i64 };
        let safe_labels = if effective_labels_json.trim().is_empty() { "[]" } else { effective_labels_json.as_str() };
        conn.execute(
            "INSERT INTO inbox_threads \
             (id, profile_id, mailbox_id, thread_key, subject, last_message_at, message_count, \
              is_unread, category, state, labels_json, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7, ?8, ?9, ?10, ?11, ?11)",
            turso_params![
                tid.clone(),
                profile_id.to_string(),
                mailbox_id.to_string(),
                thread_key.to_string(),
                subject.clone(),
                received_at,
                init_unread,
                effective_category,
                init_state.to_string(),
                safe_labels.to_string(),
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
        tid
    };

    let msg_id = format!("msg_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
    let send_status: Option<String> = if direction == "out" { Some("sent".to_string()) } else { None };

    let _ = conn
        .execute(
            "INSERT OR IGNORE INTO inbox_messages \
             (id, profile_id, thread_id, mailbox_id, source_mailbox_id, \
              provider_message_id, message_id_header, in_reply_to, references_header, \
              direction, author, from_addr, from_name, to_addrs, cc_addrs, \
              subject, snippet, body_text, body_html, body_status, send_status, \
              screen_status, is_read, has_attachments, received_at, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, \
                     ?16, ?17, ?18, ?19, ?20, ?21, 'unscreened', ?22, 0, ?23, ?24, ?24)",
            turso_params![
                msg_id.clone(),
                profile_id.to_string(),
                thread_id.clone(),
                mailbox_id.to_string(),
                mailbox_id.to_string(),
                provider_message_id.to_string(),
                message_id_header,
                in_reply_to,
                references_header,
                direction.to_string(),
                author.to_string(),
                from_addr.to_string(),
                from_name,
                to_addrs_json.to_string(),
                cc_addrs_json,
                subject.clone(),
                snippet,
                capped_text.clone(),
                clean_html.clone(),
                body_status.to_string(),
                send_status,
                is_read,
                received_at,
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    let was_inserted = conn
        .query(
            "SELECT 1 FROM inbox_messages WHERE id = ?1 LIMIT 1",
            turso_params![msg_id.clone()],
        )
        .await
        .ok();
    let inserted_now = match was_inserted {
        Some(mut r) => r.next().await.ok().flatten().is_some(),
        None => false,
    };

    if inserted_now && direction == "in" {
        let _ = screen_and_classify_inbound_message(
            conn,
            profile_id,
            mailbox_id,
            &msg_id,
            Some(&thread_id),
            from_addr,
            subject.as_deref(),
            capped_text.as_deref(),
            clean_html.as_deref(),
            &effective_labels_json,
            received_at,
        )
        .await;
    }

    Ok(if inserted_now { Some(msg_id) } else { None })
}

fn collect_gmail_attachment_parts(
    part: &serde_json::Value,
    out: &mut Vec<(String, String, i64, String, Option<String>, i64)>,
) {
    let att_id = part
        .pointer("/body/attachmentId")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let filename = part
        .get("filename")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty());
    if let Some(aid) = att_id {
        let fname = filename.unwrap_or("attachment").to_string();
        let mime = part
            .get("mimeType")
            .and_then(|v| v.as_str())
            .unwrap_or("application/octet-stream")
            .to_string();
        let size = part.pointer("/body/size").and_then(|v| v.as_i64()).unwrap_or(0);
        let mut content_id = None;
        let mut is_inline = 0i64;
        if let Some(hdrs) = part.get("headers").and_then(|h| h.as_array()) {
            for h in hdrs {
                let n = h.get("name").and_then(|x| x.as_str()).unwrap_or("");
                let v = h.get("value").and_then(|x| x.as_str()).unwrap_or("");
                if n.eq_ignore_ascii_case("Content-ID") && !v.trim().is_empty() {
                    content_id = Some(v.trim().to_string());
                } else if n.eq_ignore_ascii_case("Content-Disposition") && v.to_lowercase().contains("inline") {
                    is_inline = 1;
                }
            }
        }
        out.push((fname, mime, size, aid.to_string(), content_id, is_inline));
    }
    if let Some(parts) = part.get("parts").and_then(|p| p.as_array()) {
        for child in parts {
            collect_gmail_attachment_parts(child, out);
        }
    }
}

async fn resolve_gmail_primary_email(
    creds: &crate::commands::composio_integration::ComposioChildCredentials,
) -> Option<String> {
    if let Some(em) = creds.email.as_deref().map(str::trim).filter(|s| s.contains('@')) {
        return Some(em.to_lowercase());
    }
    let prof = crate::commands::composio_integration::composio_proxy_request(
        &creds.api_key,
        &creds.connected_account_id,
        creds.composio_user_id.as_deref(),
        "https://gmail.googleapis.com/gmail/v1/users/me/profile",
        "GET",
        None,
    )
    .await
    .ok()?;
    prof.get("emailAddress")
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_lowercase())
        .filter(|s| s.contains('@'))
}

fn header_list_contains_addr(raw: &str, target_lower: &str) -> bool {
    raw.split([',', ';']).any(|part| {
        let (addr, _) = parse_email_addr_only(part);
        !addr.is_empty() && addr.eq_ignore_ascii_case(target_lower)
    })
}

fn gmail_headers_match_alias(headers: &[serde_json::Value], alias_lower: &str) -> bool {
    const ADDR_HEADERS: &[&str] = &[
        "From",
        "To",
        "Cc",
        "Delivered-To",
        "X-Original-To",
        "X-Forwarded-To",
        "Resent-To",
    ];
    headers.iter().any(|h| {
        let hn = h.get("name").and_then(|v| v.as_str()).unwrap_or("");
        if ADDR_HEADERS.iter().any(|k| hn.eq_ignore_ascii_case(k)) {
            let hv = h.get("value").and_then(|v| v.as_str()).unwrap_or("");
            header_list_contains_addr(hv, alias_lower)
        } else {
            false
        }
    })
}

async fn sync_gmail_composio(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mailbox_id: &str,
    mailbox_addr: &str,
    creds: &crate::commands::composio_integration::ComposioChildCredentials,
) -> Result<i64, String> {
    // When mailbox_addr is a custom-domain alias forwarded to this Gmail account
    // (e.g. kumar@businesskit.io -> kaushalonly48@gmail.com), scope Gmail search &
    // header checks strictly to messages addressed to/from the alias.
    let trimmed_mb_addr = mailbox_addr.trim().to_lowercase();
    let primary_email = resolve_gmail_primary_email(creds).await;
    let alias_filter: Option<String> = match primary_email.as_deref() {
        Some(pe) if !trimmed_mb_addr.is_empty() && !trimmed_mb_addr.eq_ignore_ascii_case(pe) => {
            Some(trimmed_mb_addr.clone())
        }
        _ => None,
    };

    let list_ep = if let Some(ref alias_addr) = alias_filter {
        let q = format!(
            "(to:{0} OR from:{0} OR cc:{0} OR deliveredto:{0})",
            alias_addr
        );
        format!(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=35&includeSpamTrash=true&q={}",
            urlencoding::encode(&q)
        )
    } else {
        "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=35&includeSpamTrash=true".to_string()
    };

    let list_data = crate::commands::composio_integration::composio_proxy_request(
        &creds.api_key,
        &creds.connected_account_id,
        creds.composio_user_id.as_deref(),
        &list_ep,
        "GET",
        None,
    )
    .await?;

    let messages = list_data
        .get("messages")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let mut processed: i64 = 0;

    for m_ref in messages {
        let Some(gmail_id) = m_ref.get("id").and_then(|v| v.as_str()) else { continue; };

        // Skip already synced messages (unless thread has empty labels or message HTML needs style upgrade)
        let mut exists_rows = conn
            .query(
                "SELECT m.id, m.thread_id, COALESCE(t.labels_json, '[]'), m.updated_at, (m.body_html IS NOT NULL) \
                 FROM inbox_messages m \
                 LEFT JOIN inbox_threads t ON t.id = m.thread_id \
                 WHERE m.source_mailbox_id = ?1 AND m.provider_message_id = ?2 LIMIT 1",
                turso_params![mailbox_id.to_string(), gmail_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(er)) = exists_rows.next().await {
            let msg_id = er.get::<String>(0).unwrap_or_default();
            let tid_opt = er.get::<Option<String>>(1).unwrap_or(None);
            let existing_labels = er.get::<String>(2).unwrap_or_else(|_| "[]".into());
            let msg_updated_at = er.get::<i64>(3).unwrap_or(0);
            let has_html = er.get::<i64>(4).unwrap_or(0) != 0;
            let needs_style_upgrade = has_html && msg_updated_at < HTML_STYLE_REFRESH_EPOCH;

            if needs_style_upgrade && !msg_id.is_empty() {
                let full_ep = format!(
                    "https://gmail.googleapis.com/gmail/v1/users/me/messages/{}?format=full",
                    urlencoding::encode(gmail_id)
                );
                if let Ok(full_data) = crate::commands::composio_integration::composio_proxy_request(
                    &creds.api_key,
                    &creds.connected_account_id,
                    creds.composio_user_id.as_deref(),
                    &full_ep,
                    "GET",
                    None,
                )
                .await
                {
                    let mut up_text = None;
                    let mut up_html = None;
                    if let Some(payload) = full_data.get("payload") {
                        extract_gmail_bodies(payload, &mut up_text, &mut up_html);
                    }
                    let cleaned = up_html.map(|h| clean_email_html(&h));
                    let now_ts = Utc::now().timestamp();
                    let _ = conn
                        .execute(
                            "UPDATE inbox_messages SET body_html = COALESCE(?1, body_html), body_text = COALESCE(?2, body_text), updated_at = ?3 WHERE id = ?4 AND profile_id = ?5",
                            turso_params![cleaned, up_text, now_ts, msg_id, profile_id.to_string()],
                        )
                        .await;
                    if existing_labels.trim() == "[]" {
                        if let Some(tid) = tid_opt {
                            let min_labels: Vec<String> = full_data
                                .get("labelIds")
                                .and_then(|v| v.as_array())
                                .map(|arr| arr.iter().filter_map(|x| x.as_str().map(String::from)).collect())
                                .unwrap_or_default();
                            if !min_labels.is_empty() {
                                let lbl_json = serde_json::to_string(&min_labels).unwrap_or_else(|_| "[]".into());
                                let _ = conn
                                    .execute(
                                        "UPDATE inbox_threads SET labels_json = ?1 WHERE id = ?2 AND profile_id = ?3",
                                        turso_params![lbl_json, tid, profile_id.to_string()],
                                    )
                                    .await;
                            }
                        }
                    }
                    processed += 1;
                }
                continue;
            }

            if existing_labels.trim() == "[]" {
                if let Some(tid) = tid_opt {
                    let min_ep = format!(
                        "https://gmail.googleapis.com/gmail/v1/users/me/messages/{}?format=minimal",
                        urlencoding::encode(gmail_id)
                    );
                    if let Ok(min_data) = crate::commands::composio_integration::composio_proxy_request(
                        &creds.api_key,
                        &creds.connected_account_id,
                        creds.composio_user_id.as_deref(),
                        &min_ep,
                        "GET",
                        None,
                    )
                    .await
                    {
                        let min_labels: Vec<String> = min_data
                            .get("labelIds")
                            .and_then(|v| v.as_array())
                            .map(|arr| arr.iter().filter_map(|x| x.as_str().map(String::from)).collect())
                            .unwrap_or_default();
                        if !min_labels.is_empty() {
                            let lbl_json = serde_json::to_string(&min_labels).unwrap_or_else(|_| "[]".into());
                            let _ = conn
                                .execute(
                                    "UPDATE inbox_threads SET labels_json = ?1 WHERE id = ?2 AND profile_id = ?3",
                                    turso_params![lbl_json, tid, profile_id.to_string()],
                                )
                                .await;
                        }
                    }
                }
            }
            continue;
        }

        let detail_ep = format!(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/{}?format=full",
            urlencoding::encode(gmail_id)
        );
        let msg_data = match crate::commands::composio_integration::composio_proxy_request(
            &creds.api_key,
            &creds.connected_account_id,
            creds.composio_user_id.as_deref(),
            &detail_ep,
            "GET",
            None,
        )
        .await
        {
            Ok(d) => d,
            Err(e) => {
                eprintln!("[sync_gmail_composio] failed to fetch msg={gmail_id}: {e}");
                continue;
            }
        };

        let thread_key = msg_data
            .get("threadId")
            .and_then(|v| v.as_str())
            .unwrap_or(gmail_id);
        let snippet = msg_data
            .get("snippet")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());
        let received_at = msg_data
            .get("internalDate")
            .and_then(|v| v.as_str())
            .and_then(|s| s.parse::<i64>().ok())
            .map(|ms| ms / 1000)
            .unwrap_or_else(|| Utc::now().timestamp());

        let labels: Vec<&str> = msg_data
            .get("labelIds")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|x| x.as_str()).collect())
            .unwrap_or_default();
        let labels_json = serde_json::to_string(&labels).unwrap_or_else(|_| "[]".to_string());
        let is_read = if labels.contains(&"UNREAD") { 0i64 } else { 1i64 };

        let headers = msg_data
            .pointer("/payload/headers")
            .and_then(|v| v.as_array())
            .cloned()
            .unwrap_or_default();
        let find_header = |name: &str| -> Option<String> {
            headers.iter().find_map(|h| {
                let hn = h.get("name").and_then(|v| v.as_str()).unwrap_or("");
                if hn.eq_ignore_ascii_case(name) {
                    h.get("value").and_then(|v| v.as_str()).map(|s| s.to_string())
                } else {
                    None
                }
            })
        };

        if let Some(ref alias_addr) = alias_filter {
            if !gmail_headers_match_alias(&headers, alias_addr) {
                continue;
            }
        }

        let from_raw = find_header("From").unwrap_or_default();
        let (from_addr, from_name) = parse_email_addr_only(&from_raw);
        let to_addrs_json = parse_addr_list_json(find_header("To").as_deref());
        let cc_addrs_json = find_header("Cc").map(|c| parse_addr_list_json(Some(&c)));
        let subject = find_header("Subject");
        let message_id_header = find_header("Message-ID").or_else(|| find_header("Message-Id"));
        let in_reply_to = find_header("In-Reply-To");
        let references_header = find_header("References");

        let is_out = labels.contains(&"SENT") && from_addr.eq_ignore_ascii_case(mailbox_addr);
        let direction = if is_out { "out" } else { "in" };
        let author = if is_out { "human" } else { "external" };

        let mut body_text = None;
        let mut body_html = None;
        if let Some(payload) = msg_data.get("payload") {
            extract_gmail_bodies(payload, &mut body_text, &mut body_html);
        }

        if let Some(inserted_msg_id) = upsert_synced_thread_and_message(
            conn,
            profile_id,
            mailbox_id,
            thread_key,
            gmail_id,
            message_id_header,
            in_reply_to,
            references_header,
            direction,
            author,
            &from_addr,
            from_name,
            &to_addrs_json,
            cc_addrs_json,
            subject,
            snippet,
            body_text,
            body_html,
            &labels_json,
            is_read,
            received_at,
        )
        .await?
        {
            if let Some(payload) = msg_data.get("payload") {
                let mut g_atts = Vec::new();
                collect_gmail_attachment_parts(payload, &mut g_atts);
                if !g_atts.is_empty() {
                    let now_ts = Utc::now().timestamp();
                    for (fname, mime, sz, prov_aid, cid, is_inl) in g_atts {
                        let att_id = format!("att_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
                        let _ = conn
                            .execute(
                                "INSERT OR IGNORE INTO inbox_attachments \
                                 (id, profile_id, message_id, filename, content_type, size_bytes, \
                                  content_id, is_inline, storage, provider_attachment_id, created_at) \
                                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'provider', ?9, ?10)",
                                turso_params![
                                    att_id,
                                    profile_id.to_string(),
                                    inserted_msg_id.clone(),
                                    fname,
                                    mime,
                                    sz,
                                    cid,
                                    is_inl,
                                    prov_aid,
                                    now_ts
                                ],
                            )
                            .await;
                    }
                    let _ = conn
                        .execute(
                            "UPDATE inbox_messages SET has_attachments = 1 WHERE id = ?1 AND profile_id = ?2",
                            turso_params![inserted_msg_id.clone(), profile_id.to_string()],
                        )
                        .await;
                    let _ = copy_provider_attachments_to_r2(conn, profile_id, Some(&inserted_msg_id)).await;
                }
            }
            processed += 1;
        }
    }

    let _ = conn
        .execute(
            "UPDATE inbox_mailboxes SET updated_at = ?1 WHERE id = ?2 AND profile_id = ?3",
            turso_params![Utc::now().timestamp(), mailbox_id.to_string(), profile_id.to_string()],
        )
        .await;

    Ok(processed)
}

async fn sync_outlook_composio(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mailbox_id: &str,
    mailbox_addr: &str,
    creds: &crate::commands::composio_integration::ComposioChildCredentials,
) -> Result<i64, String> {
    let list_data = crate::commands::composio_integration::composio_proxy_request(
        &creds.api_key,
        &creds.connected_account_id,
        creds.composio_user_id.as_deref(),
        "https://graph.microsoft.com/v1.0/me/messages?$top=25&$orderby=receivedDateTime%20desc",
        "GET",
        None,
    )
    .await?;

    let messages = list_data
        .get("value")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let mut processed: i64 = 0;

    for m in messages {
        let Some(ms_id) = m.get("id").and_then(|v| v.as_str()) else { continue; };

        let mut exists_rows = conn
            .query(
                "SELECT id, updated_at, (body_html IS NOT NULL) FROM inbox_messages WHERE source_mailbox_id = ?1 AND provider_message_id = ?2 LIMIT 1",
                turso_params![mailbox_id.to_string(), ms_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(er)) = exists_rows.next().await {
            let msg_id = er.get::<String>(0).unwrap_or_default();
            let msg_updated_at = er.get::<i64>(1).unwrap_or(0);
            let has_html = er.get::<i64>(2).unwrap_or(0) != 0;
            if has_html && msg_updated_at < HTML_STYLE_REFRESH_EPOCH && !msg_id.is_empty() {
                let ct = m.pointer("/body/contentType").and_then(|v| v.as_str()).unwrap_or("text");
                if ct.eq_ignore_ascii_case("html") {
                    if let Some(raw_html) = m.pointer("/body/content").and_then(|v| v.as_str()) {
                        let cleaned = clean_email_html(raw_html);
                        let now_ts = Utc::now().timestamp();
                        let _ = conn
                            .execute(
                                "UPDATE inbox_messages SET body_html = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4",
                                turso_params![cleaned, now_ts, msg_id, profile_id.to_string()],
                            )
                            .await;
                        processed += 1;
                    }
                }
            }
            continue;
        }

        let thread_key = m
            .get("conversationId")
            .and_then(|v| v.as_str())
            .unwrap_or(ms_id);
        let subject = m.get("subject").and_then(|v| v.as_str()).map(|s| s.to_string());
        let snippet = m.get("bodyPreview").and_then(|v| v.as_str()).map(|s| s.to_string());
        let is_read = if m.get("isRead").and_then(|v| v.as_bool()).unwrap_or(false) { 1i64 } else { 0i64 };
        let received_at = m
            .get("receivedDateTime")
            .and_then(|v| v.as_str())
            .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
            .map(|dt| dt.timestamp())
            .unwrap_or_else(|| Utc::now().timestamp());

        let from_addr = m
            .pointer("/from/emailAddress/address")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_lowercase();
        let from_name = m
            .pointer("/from/emailAddress/name")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let extract_recipients = |field: &str| -> String {
            let list: Vec<String> = m
                .get(field)
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|r| r.pointer("/emailAddress/address").and_then(|a| a.as_str()))
                        .map(|s| s.to_lowercase())
                        .collect()
                })
                .unwrap_or_default();
            serde_json::to_string(&list).unwrap_or_else(|_| "[]".to_string())
        };

        let to_addrs_json = extract_recipients("toRecipients");
        let cc_addrs_json = {
            let s = extract_recipients("ccRecipients");
            if s == "[]" { None } else { Some(s) }
        };
        let message_id_header = m
            .get("internetMessageId")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let content_type = m
            .pointer("/body/contentType")
            .and_then(|v| v.as_str())
            .unwrap_or("text");
        let content = m
            .pointer("/body/content")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let (body_text, body_html) = if content_type.eq_ignore_ascii_case("html") {
            (snippet.clone(), content)
        } else {
            (content, None)
        };

        let is_out = !from_addr.is_empty() && from_addr.eq_ignore_ascii_case(mailbox_addr);
        let direction = if is_out { "out" } else { "in" };
        let author = if is_out { "human" } else { "external" };

        let is_draft = m.get("isDraft").and_then(|v| v.as_bool()).unwrap_or(false);
        let inf = m.get("inferenceClassification").and_then(|v| v.as_str()).unwrap_or("");
        let mut ol_labels: Vec<&str> = Vec::new();
        if is_draft {
            ol_labels.push("DRAFT");
        } else if is_out {
            ol_labels.push("SENT");
        } else {
            ol_labels.push("INBOX");
        }
        if inf.eq_ignore_ascii_case("other") {
            ol_labels.push("CATEGORY_UPDATES");
        } else {
            ol_labels.push("CATEGORY_PERSONAL");
        }
        let labels_json = serde_json::to_string(&ol_labels).unwrap_or_else(|_| "[\"INBOX\"]".to_string());

        if let Some(inserted_msg_id) = upsert_synced_thread_and_message(
            conn,
            profile_id,
            mailbox_id,
            thread_key,
            ms_id,
            message_id_header,
            None,
            None,
            direction,
            author,
            &from_addr,
            from_name,
            &to_addrs_json,
            cc_addrs_json,
            subject,
            snippet,
            body_text,
            body_html,
            &labels_json,
            is_read,
            received_at,
        )
        .await?
        {
            if m.get("hasAttachments").and_then(|v| v.as_bool()).unwrap_or(false) {
                let att_ep = format!(
                    "https://graph.microsoft.com/v1.0/me/messages/{}/attachments?$select=id,name,contentType,size,isInline,contentId",
                    urlencoding::encode(ms_id)
                );
                if let Ok(att_resp) = crate::commands::composio_integration::composio_proxy_request(
                    &creds.api_key,
                    &creds.connected_account_id,
                    creds.composio_user_id.as_deref(),
                    &att_ep,
                    "GET",
                    None,
                )
                .await
                {
                    if let Some(arr) = att_resp.get("value").and_then(|v| v.as_array()) {
                        let now_ts = Utc::now().timestamp();
                        let mut any_att = false;
                        for a in arr {
                            let Some(aid) = a.get("id").and_then(|v| v.as_str()).filter(|s| !s.is_empty()) else {
                                continue;
                            };
                            let fname = a.get("name").and_then(|v| v.as_str()).unwrap_or("attachment").to_string();
                            let mime = a.get("contentType").and_then(|v| v.as_str()).unwrap_or("application/octet-stream").to_string();
                            let sz = a.get("size").and_then(|v| v.as_i64()).unwrap_or(0);
                            let is_inl = if a.get("isInline").and_then(|v| v.as_bool()).unwrap_or(false) { 1i64 } else { 0i64 };
                            let cid = a.get("contentId").and_then(|v| v.as_str()).map(String::from);
                            let att_id = format!("att_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
                            let _ = conn
                                .execute(
                                    "INSERT OR IGNORE INTO inbox_attachments \
                                     (id, profile_id, message_id, filename, content_type, size_bytes, \
                                      content_id, is_inline, storage, provider_attachment_id, created_at) \
                                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'provider', ?9, ?10)",
                                    turso_params![
                                        att_id,
                                        profile_id.to_string(),
                                        inserted_msg_id.clone(),
                                        fname,
                                        mime,
                                        sz,
                                        cid,
                                        is_inl,
                                        aid.to_string(),
                                        now_ts
                                    ],
                                )
                                .await;
                            any_att = true;
                        }
                        if any_att {
                            let _ = conn
                                .execute(
                                    "UPDATE inbox_messages SET has_attachments = 1 WHERE id = ?1 AND profile_id = ?2",
                                    turso_params![inserted_msg_id.clone(), profile_id.to_string()],
                                )
                                .await;
                            let _ = copy_provider_attachments_to_r2(conn, profile_id, Some(&inserted_msg_id)).await;
                        }
                    }
                }
            }
            processed += 1;
        }
    }

    let _ = conn
        .execute(
            "UPDATE inbox_mailboxes SET updated_at = ?1 WHERE id = ?2 AND profile_id = ?3",
            turso_params![Utc::now().timestamp(), mailbox_id.to_string(), profile_id.to_string()],
        )
        .await;

    Ok(processed)
}

async fn load_draft_attachments(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    message_id: &str,
) -> Vec<(String, String, Vec<u8>)> {
    use base64::Engine;
    let mut rows = match conn
        .query(
            "SELECT filename, COALESCE(content_type, 'application/octet-stream'), r2_key \
             FROM inbox_attachments WHERE message_id = ?1 AND profile_id = ?2 AND r2_key IS NOT NULL",
            turso_params![message_id.to_string(), profile_id.to_string()],
        )
        .await
    {
        Ok(r) => r,
        Err(_) => return Vec::new(),
    };

    let http = crate::db::turso::create_shared_http_client();
    let mut out = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let filename = row.get::<String>(0).unwrap_or_else(|_| "attachment".into());
        let content_type = row.get::<String>(1).unwrap_or_else(|_| "application/octet-stream".into());
        let url = row.get::<String>(2).unwrap_or_default();
        if url.starts_with("data:") {
            if let Some((_, b64)) = url.split_once(";base64,") {
                if let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(b64.trim()) {
                    out.push((filename, content_type, bytes));
                }
            }
        } else if url.starts_with("http://") || url.starts_with("https://") {
            if let Ok(resp) = http.get(&url).send().await {
                if resp.status().is_success() {
                    if let Ok(bytes) = resp.bytes().await {
                        out.push((filename, content_type, bytes.to_vec()));
                    }
                }
            }
        } else if !url.trim().is_empty() {
            if let Ok(creds) = resolve_hosted_r2_creds(conn, profile_id, None).await {
                let base = "https://api.cloudflare.com/client/v4";
                let primary_bucket = if !creds.inbox_bucket.trim().is_empty() {
                    &creds.inbox_bucket
                } else {
                    &creds.media_bucket
                };
                let mut downloaded = get_r2_object_cf_at(&http, base, &creds, primary_bucket, &url).await;
                if downloaded.is_none() && creds.media_bucket != *primary_bucket {
                    downloaded = get_r2_object_cf_at(&http, base, &creds, &creds.media_bucket, &url).await;
                }
                if let Some(bytes) = downloaded {
                    out.push((filename, content_type, bytes));
                }
            }
        }
    }
    out
}

/// Strictly fetches a single attachment's raw bytes from Cloudflare R2.
/// Fails closed if R2 credentials are missing or the object cannot be downloaded.
pub(crate) async fn fetch_single_attachment_bytes_strict(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    r2_key: &str,
    filename: &str,
) -> Result<Vec<u8>, String> {
    let creds = resolve_hosted_r2_creds(conn, profile_id, None)
        .await
        .map_err(|e| format!("R2 credentials unavailable for '{filename}': {e}"))?;
    let http = crate::db::turso::create_shared_http_client();
    let base = "https://api.cloudflare.com/client/v4";
    let primary_bucket = if !creds.inbox_bucket.trim().is_empty() {
        &creds.inbox_bucket
    } else {
        &creds.media_bucket
    };
    let mut downloaded = get_r2_object_cf_at(&http, base, &creds, primary_bucket, r2_key).await;
    if downloaded.is_none() && creds.media_bucket != *primary_bucket {
        downloaded = get_r2_object_cf_at(&http, base, &creds, &creds.media_bucket, r2_key).await;
    }
    downloaded.ok_or_else(|| format!("R2 object '{r2_key}' for attachment '{filename}' could not be read"))
}

async fn resolve_composio_override_for_smtp(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mb: &InboxMailbox,
) -> Option<(String, String)> {
    let cid = mb.send_connection_id.as_deref().map(str::trim).filter(|s| !s.is_empty())?;
    let mut rows = conn
        .query(
            "SELECT service, provider FROM connections WHERE id = ?1 AND (profile_id = ?2 OR profile_id = '' OR profile_id IS NULL) LIMIT 1",
            turso_params![cid.to_string(), profile_id.to_string()],
        )
        .await
        .ok()?;
    let row = rows.next().await.ok().flatten()?;
    let svc = row.get::<String>(0).unwrap_or_default().trim().to_lowercase();
    let prov = row.get::<Option<String>>(1).unwrap_or(None).unwrap_or_default().trim().to_lowercase();
    if prov == "composio" && (svc == "gmail" || svc == "outlook") {
        Some((cid.to_string(), svc))
    } else {
        None
    }
}

async fn inbox_send_composio(
    msg: &InboxMessage,
    mb: &InboxMailbox,
    draft_id: String,
    profile_id: String,
    conn: crate::db::turso::TursoConn,
) -> Result<InboxMessage, String> {
    inbox_send_composio_with(msg, mb, draft_id, profile_id, conn, None, &mb.kind).await
}

fn is_valid_gmail_thread_key(tk: &str) -> bool {
    let t = tk.trim();
    !t.is_empty()
        && !t.starts_with("th_")
        && !t.starts_with("local-")
        && !t.starts_with("draft:")
        && t.chars().all(|c| c.is_ascii_alphanumeric())
}

fn encode_rfc2047_subject(subject: &str) -> String {
    use base64::Engine;
    if subject.is_ascii() {
        subject.replace(['\r', '\n'], " ")
    } else {
        let cleaned = subject.replace(['\r', '\n'], " ");
        let b64 = base64::engine::general_purpose::STANDARD.encode(cleaned.as_bytes());
        format!("=?UTF-8?B?{b64}?=")
    }
}

async fn inbox_send_composio_with(
    msg: &InboxMessage,
    mb: &InboxMailbox,
    draft_id: String,
    profile_id: String,
    conn: crate::db::turso::TursoConn,
    conn_id_override: Option<&str>,
    target_kind: &str,
) -> Result<InboxMessage, String> {
    use base64::Engine;

    let conn_id = conn_id_override
        .or(mb.connection_id.as_deref())
        .ok_or_else(|| "Mailbox has no connection_id".to_string())?;

    let creds = crate::commands::composio_integration::resolve_composio_child_credentials(
        &conn,
        &profile_id,
        conn_id,
    )
    .await?;

    let to_list: Vec<String> = serde_json::from_str(&msg.to_addrs)
        .unwrap_or_else(|_| vec![msg.to_addrs.clone()])
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();
    if to_list.is_empty() {
        return Err("Recipient address is required".to_string());
    }

    let cc_list: Vec<String> = msg
        .cc_addrs
        .as_deref()
        .and_then(|c| serde_json::from_str::<Vec<String>>(c).ok())
        .unwrap_or_default()
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();

    let subject_str = msg.subject.clone().unwrap_or_default();
    let body_str = msg.body_text.clone().unwrap_or_default();
    let html_opt = msg.body_html.as_deref().map(str::trim).filter(|s| !s.is_empty());
    let attachments = load_draft_attachments(&conn, &profile_id, &msg.id).await;

    let mut sent_provider_msg_id: Option<String> = None;
    let mut sent_gmail_thread_id: Option<String> = None;

    if target_kind == "gmail" {
        let mut mime = String::new();
        let from_hdr = match mb.display_name.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            Some(name) => format!("\"{}\" <{}>", name.replace(['"', '\r', '\n'], ""), mb.address),
            None => mb.address.clone(),
        };
        mime.push_str(&format!("From: {}\r\n", from_hdr));
        mime.push_str(&format!("To: {}\r\n", to_list.join(", ")));
        if !cc_list.is_empty() {
            mime.push_str(&format!("Cc: {}\r\n", cc_list.join(", ")));
        }
        mime.push_str(&format!("Subject: {}\r\n", encode_rfc2047_subject(&subject_str)));
        if let Some(mid) = &msg.message_id_header {
            mime.push_str(&format!("Message-ID: {}\r\n", mid));
        }
        if let Some(irt) = msg.in_reply_to.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            mime.push_str(&format!("In-Reply-To: {}\r\n", irt));
        }
        let refs_hdr = msg
            .references_header
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .or_else(|| msg.in_reply_to.as_deref().map(str::trim).filter(|s| !s.is_empty()));
        if let Some(refs) = refs_hdr {
            mime.push_str(&format!("References: {}\r\n", refs));
        }
        mime.push_str("MIME-Version: 1.0\r\n");

        if attachments.is_empty() {
            if let Some(html) = html_opt {
                mime.push_str("Content-Type: text/html; charset=utf-8\r\n\r\n");
                mime.push_str(html);
            } else {
                mime.push_str("Content-Type: text/plain; charset=utf-8\r\n\r\n");
                mime.push_str(&body_str);
            }
        } else {
            let boundary = format!("bk_mixed_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
            mime.push_str(&format!("Content-Type: multipart/mixed; boundary=\"{boundary}\"\r\n\r\n"));
            mime.push_str(&format!("--{boundary}\r\n"));
            if let Some(html) = html_opt {
                mime.push_str("Content-Type: text/html; charset=utf-8\r\n\r\n");
                mime.push_str(html);
            } else {
                mime.push_str("Content-Type: text/plain; charset=utf-8\r\n\r\n");
                mime.push_str(&body_str);
            }
            mime.push_str("\r\n");
            for (fname, ctype, bytes) in &attachments {
                let safe_name = fname.replace('"', "'");
                let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
                mime.push_str(&format!("--{boundary}\r\n"));
                mime.push_str(&format!("Content-Type: {ctype}; name=\"{safe_name}\"\r\n"));
                mime.push_str(&format!("Content-Disposition: attachment; filename=\"{safe_name}\"\r\n"));
                mime.push_str("Content-Transfer-Encoding: base64\r\n\r\n");
                mime.push_str(&encoded);
                mime.push_str("\r\n");
            }
            mime.push_str(&format!("--{boundary}--\r\n"));
        }

        let raw_b64 = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(mime.as_bytes());
        let mut payload = serde_json::json!({ "raw": raw_b64 });

        if let Some(tid) = &msg.thread_id {
            if let Ok(mut th_rows) = conn
                .query(
                    "SELECT thread_key FROM inbox_threads WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                    turso_params![tid.clone(), profile_id.clone()],
                )
                .await
            {
                if let Ok(Some(row)) = th_rows.next().await {
                    if let Ok(tk) = row.get::<String>(0) {
                        if is_valid_gmail_thread_key(&tk) {
                            payload["threadId"] = serde_json::Value::String(tk);
                        }
                    }
                }
            }
        }

        let gmail_resp = crate::commands::composio_integration::composio_proxy_request(
            &creds.api_key,
            &creds.connected_account_id,
            creds.composio_user_id.as_deref(),
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            "POST",
            Some(payload),
        )
        .await?;

        sent_provider_msg_id = gmail_resp
            .get("id")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        sent_gmail_thread_id = gmail_resp
            .get("threadId")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
    } else if target_kind == "outlook" {
        let to_recips: Vec<serde_json::Value> = to_list
            .iter()
            .map(|a| serde_json::json!({ "emailAddress": { "address": a } }))
            .collect();
        let cc_recips: Vec<serde_json::Value> = cc_list
            .iter()
            .map(|a| serde_json::json!({ "emailAddress": { "address": a } }))
            .collect();

        let (body_type, body_content) = if let Some(html) = html_opt {
            ("HTML", html.to_string())
        } else {
            ("Text", body_str.clone())
        };

        let att_json: Vec<serde_json::Value> = attachments
            .iter()
            .map(|(fname, ctype, bytes)| {
                serde_json::json!({
                    "@odata.type": "#microsoft.graph.fileAttachment",
                    "name": fname,
                    "contentType": ctype,
                    "contentBytes": base64::engine::general_purpose::STANDARD.encode(bytes)
                })
            })
            .collect();

        let mut msg_obj = serde_json::json!({
            "subject": subject_str,
            "body": {
                "contentType": body_type,
                "content": body_content
            },
            "toRecipients": to_recips,
            "ccRecipients": cc_recips
        });
        if !att_json.is_empty() {
            msg_obj["attachments"] = serde_json::Value::Array(att_json);
        }

        let payload = serde_json::json!({
            "message": msg_obj,
            "saveToSentItems": true
        });

        crate::commands::composio_integration::composio_proxy_request(
            &creds.api_key,
            &creds.connected_account_id,
            creds.composio_user_id.as_deref(),
            "https://graph.microsoft.com/v1.0/me/sendMail",
            "POST",
            Some(payload),
        )
        .await?;
    } else {
        return Err(format!("Unsupported provider kind '{}' for Composio send", target_kind));
    }

    finalize_sent_message_and_thread(
        &conn,
        &profile_id,
        &msg,
        sent_provider_msg_id.as_deref(),
    )
    .await?;

    if let (Some(gmail_tid), Some(local_tid)) = (sent_gmail_thread_id, msg.thread_id.as_deref()) {
        let _ = conn
            .execute(
                "UPDATE inbox_threads
                 SET thread_key = ?1
                 WHERE id = ?2 AND profile_id = ?3
                   AND (thread_key LIKE 'local-%' OR thread_key LIKE 'draft:%' OR thread_key LIKE 'th_%')",
                turso_params![gmail_tid, local_tid.to_string(), profile_id.clone()],
            )
            .await;
    }

    let mut updated = conn
        .query(
            &format!("{MSG_SELECT} WHERE id = ?1 AND profile_id = ?2"),
            turso_params![draft_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    match updated.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Message sent but failed to fetch updated row".to_string()),
    }
}

/// Ensures an outbound message has a corresponding `inbox_threads` row tagged with `SENT`,
/// marks `send_status='sent'` and updates timestamps consistently across all send providers.
async fn finalize_sent_message_and_thread(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    msg: &InboxMessage,
    provider_msg_id: Option<&str>,
) -> Result<(), String> {
    let clean_provider_id = provider_msg_id
        .map(|s| s.trim().trim_matches(|c| c == '<' || c == '>').trim().to_string())
        .filter(|s| !s.is_empty());
    let formatted_msg_id_header = clean_provider_id
        .as_deref()
        .filter(|s| s.contains('@'))
        .map(|s| format!("<{s}>"));

    let now = Utc::now().timestamp();
    let existing_tid = msg
        .thread_id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);

    let tid = if let Some(tid) = existing_tid {
        let mut cur_labels: Vec<String> = if let Ok(mut r) = conn
            .query(
                "SELECT COALESCE(labels_json, '[]') FROM inbox_threads WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                turso_params![tid.clone(), profile_id.to_string()],
            )
            .await
        {
            if let Ok(Some(row)) = r.next().await {
                row.get::<String>(0)
                    .ok()
                    .and_then(|s| serde_json::from_str::<Vec<String>>(&s).ok())
                    .unwrap_or_default()
            } else {
                Vec::new()
            }
        } else {
            Vec::new()
        };

        cur_labels.retain(|l| !l.eq_ignore_ascii_case("DRAFT"));
        if !cur_labels.iter().any(|l| l.eq_ignore_ascii_case("SENT")) {
            cur_labels.push("SENT".to_string());
        }
        let labels_json = serde_json::to_string(&cur_labels).unwrap_or_else(|_| "[\"SENT\"]".to_string());

        let _ = conn
            .execute(
                "UPDATE inbox_threads
                 SET state = 'awaiting',
                     replied_at = ?1,
                     last_message_at = MAX(last_message_at, ?1),
                     labels_json = ?2,
                     updated_at = ?1
                 WHERE id = ?3 AND profile_id = ?4",
                turso_params![now, labels_json, tid.clone(), profile_id.to_string()],
            )
            .await;
        tid
    } else {
        let new_tid = uuid::Uuid::new_v4().to_string();
        let thread_key = clean_provider_id
            .clone()
            .filter(|s| s.contains('@'))
            .unwrap_or_else(|| format!("local-{}", msg.id));
        let _ = conn
            .execute(
                "INSERT INTO inbox_threads
                 (id, profile_id, mailbox_id, user_id, staff_id, replied_by, replied_at,
                  thread_key, subject, last_message_at, message_count, is_unread, state,
                  labels_json, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?7, 1, 0, 'awaiting', '[\"SENT\"]', ?7, ?7)",
                turso_params![
                    new_tid.clone(),
                    profile_id.to_string(),
                    msg.mailbox_id.clone(),
                    msg.user_id.clone(),
                    msg.staff_id.clone(),
                    msg.replied_by.clone(),
                    now,
                    thread_key,
                    msg.subject.clone(),
                ],
            )
            .await;
        new_tid
    };

    conn.execute(
        "UPDATE inbox_messages
         SET thread_id = ?1,
             send_status = 'sent',
             send_error = NULL,
             received_at = ?2,
             updated_at = ?2,
             provider_message_id = COALESCE(?3, provider_message_id),
             message_id_header = COALESCE(message_id_header, ?4)
         WHERE id = ?5 AND profile_id = ?6",
        turso_params![
            tid.clone(),
            now,
            provider_msg_id.map(str::to_string),
            formatted_msg_id_header,
            msg.id.clone(),
            profile_id.to_string(),
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    let _ = conn
        .execute(
            "UPDATE inbox_threads
             SET message_count = (SELECT COUNT(*) FROM inbox_messages WHERE thread_id = ?1 AND profile_id = ?2)
             WHERE id = ?1 AND profile_id = ?2",
            turso_params![tid, profile_id.to_string()],
        )
        .await;

    Ok(())
}

async fn fetch_message_by_id(
    conn: &crate::db::turso::TursoConn,
    msg_id: &str,
    profile_id: &str,
) -> Result<InboxMessage, String> {
    let mut updated = conn
        .query(
            &format!("{MSG_SELECT} WHERE id = ? AND profile_id = ? LIMIT 1"),
            turso_params![msg_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    match updated.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Message sent but failed to fetch updated row".to_string()),
    }
}

fn build_lettre_email(
    msg: &InboxMessage,
    mb: &InboxMailbox,
    attachments: Vec<(String, String, Vec<u8>)>,
) -> Result<lettre::Message, String> {
    use lettre::{Address, Message as LettreMessage};
    use lettre::message::{Attachment, MultiPart, SinglePart};
    use lettre::message::header::ContentType;

    let to_list: Vec<String> = serde_json::from_str(&msg.to_addrs)
        .unwrap_or_else(|_| vec![msg.to_addrs.clone()]);

    let from_addr: Address = mb
        .address
        .parse()
        .map_err(|_| format!("Invalid from address: {}", mb.address))?;

    let mut email_builder = LettreMessage::builder()
        .from(lettre::message::Mailbox::new(mb.display_name.clone(), from_addr))
        .subject(msg.subject.clone().unwrap_or_default());

    for to in &to_list {
        let trimmed = to.trim();
        if trimmed.is_empty() {
            continue;
        }
        let addr: Address = trimmed
            .parse()
            .map_err(|_| format!("Invalid recipient address: {trimmed}"))?;
        email_builder = email_builder.to(lettre::message::Mailbox::new(None, addr));
    }

    if let Some(cc_raw) = &msg.cc_addrs {
        let cc_list: Vec<String> = serde_json::from_str(cc_raw).unwrap_or_default();
        for cc in &cc_list {
            let trimmed = cc.trim();
            if trimmed.is_empty() {
                continue;
            }
            if let Ok(addr) = trimmed.parse::<Address>() {
                email_builder = email_builder.cc(lettre::message::Mailbox::new(None, addr));
            }
        }
    }

    if let Some(irt) = &msg.in_reply_to {
        email_builder = email_builder.in_reply_to(irt.clone());
    }

    if attachments.is_empty() {
        if let Some(html) = &msg.body_html {
            email_builder
                .header(ContentType::TEXT_HTML)
                .body(html.clone())
                .map_err(|e| e.to_string())
        } else {
            email_builder
                .header(ContentType::TEXT_PLAIN)
                .body(msg.body_text.clone().unwrap_or_default())
                .map_err(|e| e.to_string())
        }
    } else {
        let body_part = if let Some(html) = &msg.body_html {
            SinglePart::builder().header(ContentType::TEXT_HTML).body(html.clone())
        } else {
            SinglePart::builder().header(ContentType::TEXT_PLAIN).body(msg.body_text.clone().unwrap_or_default())
        };
        let mut mixed = MultiPart::mixed().singlepart(body_part);
        for (fname, ctype, bytes) in attachments {
            let ct = ContentType::parse(&ctype).unwrap_or(ContentType::TEXT_PLAIN);
            mixed = mixed.singlepart(Attachment::new(fname).body(bytes, ct));
        }
        email_builder.multipart(mixed).map_err(|e| e.to_string())
    }
}

/// Sends an outbound message via the user's connected AWS SES (`aws_ses` / `ses`) connection.
async fn dispatch_ses_message(
    msg: &InboxMessage,
    mb: &InboxMailbox,
    profile_id: &str,
    conn: &crate::db::turso::TursoConn,
) -> Result<(), String> {
    use aws_config::BehaviorVersion;
    use aws_sdk_sesv2::config::Region;
    use aws_sdk_sesv2::primitives::Blob;
    use aws_sdk_sesv2::types::{EmailContent, RawMessage};
    use aws_sdk_sesv2::Client as SesClient;

    let mut rows = if let Some(cid) = mb.send_connection_id.as_deref().filter(|s| !s.trim().is_empty()) {
        conn.query(
            "SELECT client_id, client_secret, url FROM connections \
             WHERE id = ? AND profile_id = ? AND LOWER(service) IN ('aws_ses', 'ses') LIMIT 1",
            turso_params![cid.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?
    } else {
        conn.query(
            "SELECT client_id, client_secret, url FROM connections \
             WHERE profile_id = ? AND is_active = 1 AND LOWER(service) IN ('aws_ses', 'ses') \
             ORDER BY is_primary DESC, created_at DESC LIMIT 1",
            turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?
    };

    let (access_key, secret_raw, region_raw) = match rows.next().await {
        Ok(Some(r)) => (
            r.get::<String>(0).unwrap_or_default(),
            r.get::<String>(1).unwrap_or_default(),
            r.get::<String>(2).unwrap_or_default(),
        ),
        _ => {
            let mut fb = conn
                .query(
                    "SELECT client_id, client_secret, url FROM connections \
                     WHERE profile_id = ? AND is_active = 1 AND LOWER(service) IN ('aws_ses', 'ses') \
                     ORDER BY is_primary DESC, created_at DESC LIMIT 1",
                    turso_params![profile_id.to_string()],
                )
                .await
                .map_err(|e| e.to_string())?;
            match fb.next().await {
                Ok(Some(r)) => (
                    r.get::<String>(0).unwrap_or_default(),
                    r.get::<String>(1).unwrap_or_default(),
                    r.get::<String>(2).unwrap_or_default(),
                ),
                _ => {
                    return Err(
                        "No AWS SES connection found — connect AWS SES in Settings → Connections first."
                            .to_string(),
                    )
                }
            }
        }
    };

    let enc_secret = crate::commands::settings::get_secret();
    let secret_key = crate::vault::decrypt(&secret_raw, &enc_secret, profile_id).unwrap_or(secret_raw);

    let ak = access_key.trim().to_string();
    let sk = secret_key.trim().to_string();
    if ak.is_empty() || sk.is_empty() {
        return Err(
            "AWS SES connection is missing Access Key ID or Secret Access Key — update it in Settings → Connections."
                .to_string(),
        );
    }
    let region = {
        let r = region_raw.trim();
        if r.is_empty() { "us-east-1".to_string() } else { r.to_string() }
    };

    let attachments = load_draft_attachments(conn, profile_id, &msg.id).await;
    let email = build_lettre_email(msg, mb, attachments)?;
    let raw_bytes = email.formatted();

    let credentials = aws_sdk_sesv2::config::Credentials::new(ak, sk, None, None, "businesskit_ses");
    let config = aws_config::defaults(BehaviorVersion::latest())
        .region(Region::new(region))
        .credentials_provider(credentials)
        .load()
        .await;
    let client = SesClient::new(&config);

    let raw_msg = RawMessage::builder().data(Blob::new(raw_bytes)).build().map_err(|e| e.to_string())?;
    let res = client
        .send_email()
        .content(EmailContent::builder().raw(raw_msg).build())
        .send()
        .await
        .map_err(|e| format!("AWS SES send failed: {e}"))?;

    let ses_id = res.message_id().map(|s| s.to_string());
    finalize_sent_message_and_thread(conn, profile_id, msg, ses_id.as_deref()).await?;

    Ok(())
}

/// Sends an email payload via Cloudflare Email Service (`POST /accounts/{id}/email/sending/send`).
async fn send_cf_email_at(
    http: &reqwest::Client,
    api_base: &str,
    account_id: &str,
    bearer_token: &str,
    msg: &InboxMessage,
    mb: &InboxMailbox,
    attachments: Vec<(String, String, Vec<u8>)>,
) -> Result<Option<String>, String> {
    use base64::Engine;

    let to_list: Vec<String> = serde_json::from_str(&msg.to_addrs)
        .unwrap_or_else(|_| vec![msg.to_addrs.clone()])
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .collect();
    if to_list.is_empty() {
        return Err("At least one recipient email address is required".to_string());
    }

    let from_str = match mb.display_name.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(name) => format!("{} <{}>", name.replace('"', ""), mb.address.trim()),
        None => mb.address.trim().to_string(),
    };

    let mut payload = serde_json::json!({
        "from": from_str,
        "to": if to_list.len() == 1 { serde_json::Value::String(to_list[0].clone()) } else { serde_json::json!(to_list) },
        "subject": msg.subject.clone().unwrap_or_default(),
    });

    if let Some(cc_raw) = &msg.cc_addrs {
        let cc_list: Vec<String> = serde_json::from_str::<Vec<String>>(cc_raw)
            .unwrap_or_default()
            .into_iter()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
        if !cc_list.is_empty() {
            payload["cc"] = serde_json::json!(cc_list);
        }
    }

    if let Some(html) = msg.body_html.as_deref().filter(|s| !s.trim().is_empty()) {
        payload["html"] = serde_json::Value::String(html.to_string());
    }
    if let Some(text) = msg.body_text.as_deref().filter(|s| !s.trim().is_empty()) {
        payload["text"] = serde_json::Value::String(text.to_string());
    }
    if payload.get("html").is_none() && payload.get("text").is_none() {
        payload["text"] = serde_json::Value::String(String::new());
    }

    let mut cf_headers = serde_json::Map::new();
    if let Some(irt) = msg.in_reply_to.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        cf_headers.insert("In-Reply-To".to_string(), serde_json::Value::String(irt.to_string()));
    }
    let cf_refs = msg
        .references_header
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .or_else(|| msg.in_reply_to.as_deref().map(str::trim).filter(|s| !s.is_empty()));
    if let Some(refs) = cf_refs {
        cf_headers.insert("References".to_string(), serde_json::Value::String(refs.to_string()));
    }
    if !cf_headers.is_empty() {
        payload["headers"] = serde_json::Value::Object(cf_headers);
    }

    if !attachments.is_empty() {
        let att_json: Vec<serde_json::Value> = attachments
            .into_iter()
            .map(|(fname, ctype, bytes)| {
                serde_json::json!({
                    "content": base64::engine::general_purpose::STANDARD.encode(&bytes),
                    "filename": fname,
                    "type": ctype,
                    "disposition": "attachment",
                })
            })
            .collect();
        payload["attachments"] = serde_json::Value::Array(att_json);
    }

    let url = format!(
        "{}/accounts/{}/email/sending/send",
        api_base.trim_end_matches('/'),
        account_id.trim()
    );
    let resp = http
        .post(&url)
        .bearer_auth(bearer_token)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Cloudflare Email Sending request failed: {e}"))?;

    let status = resp.status();
    let body: serde_json::Value = resp.json().await.unwrap_or_default();
    if !status.is_success() || body["success"].as_bool() == Some(false) {
        let err_msg = body["errors"]
            .as_array()
            .and_then(|a| a.first())
            .and_then(|e| e["message"].as_str())
            .map(|s| s.to_string())
            .unwrap_or_else(|| format!("HTTP {status}: {body}"));
        return Err(format!("Cloudflare Email Sending failed: {err_msg}"));
    }

    let cf_msg_id = body["result"]["message_id"]
        .as_str()
        .or_else(|| body["result"]["id"].as_str())
        .map(|s| s.to_string());
    Ok(cf_msg_id)
}

async fn dispatch_cf_email_message(
    msg: &InboxMessage,
    mb: &InboxMailbox,
    profile_id: &str,
    conn: &crate::db::turso::TursoConn,
) -> Result<(), String> {
    let creds = resolve_hosted_r2_creds(
        conn,
        profile_id,
        mb.send_connection_id.as_deref().or(mb.connection_id.as_deref()),
    )
    .await?;
    if creds.account_id.trim().is_empty() || creds.bearer_token.trim().is_empty() {
        return Err("No Cloudflare Account ID / API Token found for Email Sending.".to_string());
    }
    let (cf_api_base, account_id): (String, String) = {
        #[cfg(test)]
        {
            if let Some(rest) = creds.account_id.strip_prefix("test_http::") {
                if let Some((acc, url)) = rest.split_once("::") {
                    (url.to_string(), acc.to_string())
                } else {
                    ("https://api.cloudflare.com/client/v4".to_string(), creds.account_id.clone())
                }
            } else {
                ("https://api.cloudflare.com/client/v4".to_string(), creds.account_id.clone())
            }
        }
        #[cfg(not(test))]
        {
            ("https://api.cloudflare.com/client/v4".to_string(), creds.account_id.clone())
        }
    };

    let attachments = load_draft_attachments(conn, profile_id, &msg.id).await;
    let http = crate::db::turso::create_shared_http_client();
    let cf_msg_id = send_cf_email_at(
        &http,
        &cf_api_base,
        &account_id,
        &creds.bearer_token,
        msg,
        mb,
        attachments,
    )
    .await?;

    finalize_sent_message_and_thread(conn, profile_id, msg, cf_msg_id.as_deref()).await?;
    Ok(())
}

async fn enforce_outbound_send_gates(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    msg: &InboxMessage,
    mb: &InboxMailbox,
    require_send_auto_for_unapproved_agent: bool,
) -> Result<(), String> {
    if mb.is_active == 0 {
        return Err("Mailbox is inactive — sending is disabled".to_string());
    }
    if mb.agent_access == "none" {
        return Err("Mailbox agent_access is 'none' — sending is not permitted".to_string());
    }

    let mb_purpose = if mb.purpose.is_empty() { "general" } else { mb.purpose.as_str() };
    let mb_out_policy = if mb.outbound_policy.is_empty() { "open" } else { mb.outbound_policy.as_str() };

    if require_send_auto_for_unapproved_agent
        && msg.author == "agent"
        && msg.updated_by.as_deref() != Some("human")
    {
        let mut app_rows = conn
            .query(
                "SELECT 1 FROM agent_tasks
                 WHERE profile_id = ?1 AND agent_id = 'inbox'
                   AND source_id = ?2
                   AND task_type IN ('inbox_schedule_send', 'inbox_propose_send', 'inbox_rule_proposal')
                   AND status = 'completed'
                 LIMIT 1",
                turso_params![profile_id.to_string(), msg.id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        let has_approval = matches!(app_rows.next().await, Ok(Some(_)));
        if !has_approval && (mb_purpose != "agent" || mb.agent_access != "send_auto") {
            return Err(
                "Autonomous agent send requires an agent mailbox with agent_access='send_auto' or explicit approval"
                    .to_string(),
            );
        }
    }

    // Collect every recipient (to_addrs + cc_addrs) and check outbound block/suppression + allowlist rules.
    let mut recipients: Vec<String> = serde_json::from_str::<Vec<String>>(&msg.to_addrs)
        .unwrap_or_else(|_| vec![msg.to_addrs.clone()])
        .into_iter()
        .map(|s| parse_email_addr_only(&s).0)
        .filter(|s| !s.is_empty() && s.contains('@'))
        .collect();
    if let Some(cc_raw) = &msg.cc_addrs {
        if let Ok(cc_vec) = serde_json::from_str::<Vec<String>>(cc_raw) {
            for c in cc_vec {
                let addr = parse_email_addr_only(&c).0;
                if !addr.is_empty() && addr.contains('@') {
                    recipients.push(addr);
                }
            }
        }
    }

    for recip in &recipients {
        let domain = recip.split('@').nth(1).unwrap_or("").to_lowercase();
        let star_domain = if domain.is_empty() { String::new() } else { format!("*@{domain}") };
        let at_domain = if domain.is_empty() { String::new() } else { format!("@{domain}") };

        let mut ar_rows = conn
            .query(
                "SELECT action FROM inbox_address_rules
                 WHERE profile_id = ?1 AND direction = 'out'
                   AND (mailbox_id IS NULL OR mailbox_id = ?2)
                   AND (LOWER(pattern) = ?3 OR (?4 <> '' AND LOWER(pattern) = ?4)
                        OR (?5 <> '' AND LOWER(pattern) = ?5) OR (?6 <> '' AND LOWER(pattern) = ?6))",
                turso_params![
                    profile_id.to_string(),
                    mb.id.clone(),
                    recip.clone(),
                    star_domain,
                    at_domain,
                    domain
                ],
            )
            .await
            .map_err(|e| e.to_string())?;

        let mut has_allow = false;
        while let Ok(Some(ar)) = ar_rows.next().await {
            let act = ar.get::<String>(0).unwrap_or_default();
            if act == "block" {
                return Err(format!("Blocked by outbound address/suppression rule: {recip}"));
            }
            if act == "allow" {
                has_allow = true;
            }
        }
        if mb_out_policy == "allowlist" && !has_allow {
            return Err(format!("Recipient {recip} is not in mailbox outbound allowlist"));
        }
    }

    // Enforce mailbox daily send cap across all providers (UTC day start).
    let now_dt = chrono::Utc::now();
    let today_start = chrono::Utc
        .with_ymd_and_hms(now_dt.year(), now_dt.month(), now_dt.day(), 0, 0, 0)
        .unwrap()
        .timestamp();
    let mut cap_rows = conn
        .query(
            "SELECT COUNT(*) FROM inbox_messages
             WHERE mailbox_id = ?1 AND profile_id = ?2 AND direction = 'out'
               AND send_status = 'sent' AND COALESCE(received_at, created_at) >= ?3",
            turso_params![mb.id.clone(), profile_id.to_string(), today_start],
        )
        .await
        .map_err(|e| e.to_string())?;
    let sent_today: i64 = match cap_rows.next().await {
        Ok(Some(row)) => row.get::<i64>(0).unwrap_or(0),
        _ => 0,
    };
    if sent_today >= mb.daily_send_cap {
        return Err(format!(
            "Daily send cap reached ({sent_today}/{} sent today on {}). Raise Daily Send Cap in Mailboxes -> Policy to send more today.",
            mb.daily_send_cap,
            mb.address
        ));
    }

    Ok(())
}

async fn dispatch_message_by_id_and_provider(
    msg_id: &str,
    profile_id: &str,
    conn: &crate::db::turso::TursoConn,
) -> Result<(), String> {
    let mut m_rows = conn
        .query(
            &format!("{MSG_SELECT} WHERE id = ? AND profile_id = ? LIMIT 1"),
            turso_params![msg_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let msg = match m_rows.next().await {
        Ok(Some(r)) => row_to_message(&r),
        _ => return Err(format!("Message {msg_id} not found")),
    };

    let mut mb_rows = conn
        .query(
            &format!("{MB_SELECT} WHERE id = ? AND profile_id = ? LIMIT 1"),
            turso_params![msg.mailbox_id.clone(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let mb = match mb_rows.next().await {
        Ok(Some(r)) => row_to_mailbox(&r),
        _ => return Err(format!("Mailbox {} not found", msg.mailbox_id)),
    };

    enforce_outbound_send_gates(conn, profile_id, &msg, &mb, true).await?;

    match mb.send_provider.as_str() {
        "smtp" => {
            if let Some((cid, svc)) = resolve_composio_override_for_smtp(&conn, &profile_id, &mb).await {
                inbox_send_composio_with(&msg, &mb, msg_id.to_string(), profile_id.to_string(), conn.clone(), Some(&cid), &svc)
                    .await
                    .map(|_| ())
            } else {
                send_message_smtp_by_id(msg_id, profile_id, conn).await
            }
        }
        "ses" => dispatch_ses_message(&msg, &mb, profile_id, conn).await,
        "cf_email" => dispatch_cf_email_message(&msg, &mb, profile_id, conn).await,
        "provider" => inbox_send_composio(&msg, &mb, msg_id.to_string(), profile_id.to_string(), conn.clone())
            .await
            .map(|_| ()),
        other => Err(format!("Send via '{other}' not supported")),
    }
}

// ── send_message_smtp_by_id ───────────────────────────────────────────────────
// Shared SMTP send helper called by inbox_send, inbox_flush_send_auto, and any
// future auto-dispatch path. Looks up the message + mailbox, checks the daily
// send cap, routes through SMTP, and marks send_status='sent'/'failed'.
//
// Parameters
//   msg_id     — inbox_messages.id of the outbound draft (send_status must be
//                'draft', 'scheduled', or 'sending')
//   profile_id — active profile scope
//   conn       — live TursoConn (caller owns the lease)
//
// Returns Ok(()) on successful SMTP delivery.

async fn send_message_smtp_by_id(
    msg_id: &str,
    profile_id: &str,
    conn: &crate::db::turso::TursoConn,
) -> Result<(), String> {
    use lettre::transport::smtp::authentication::Credentials;
    use lettre::transport::smtp::client::Tls;
    use lettre::transport::smtp::client::TlsParameters;
    use lettre::{AsyncSmtpTransport, AsyncTransport, Tokio1Executor};

    // 1. Fetch the message row
    let mut msg_rows = conn
        .query(
            &format!(
                "{MSG_SELECT} WHERE id = ? AND profile_id = ? \
                 AND direction = 'out' AND send_status IN ('draft', 'scheduled', 'sending')"
            ),
            turso_params![msg_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let msg = match msg_rows.next().await {
        Ok(Some(row)) => row_to_message(&row),
        _ => return Err(format!("Message {msg_id} not found or not sendable")),
    };

    // 2. Fetch the mailbox
    let mut mb_rows = conn
        .query(
            &format!("{MB_SELECT} WHERE id = ? AND profile_id = ?"),
            turso_params![msg.mailbox_id.clone(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mb = match mb_rows.next().await {
        Ok(Some(row)) => row_to_mailbox(&row),
        _ => return Err(format!("Mailbox {} not found", msg.mailbox_id)),
    };

    if mb.agent_access == "none" {
        return Err("Mailbox agent_access is 'none' — sending is not permitted".to_string());
    }

    // 3. Daily cap check
    let now_dt = chrono::Utc::now();
    let today_start = chrono::Utc
        .with_ymd_and_hms(now_dt.year(), now_dt.month(), now_dt.day(), 0, 0, 0)
        .unwrap()
        .timestamp();

    let mut cap_rows = conn
        .query(
            "SELECT COUNT(*) FROM inbox_messages \
             WHERE mailbox_id = ? AND profile_id = ? AND direction = 'out' \
               AND send_status = 'sent' AND received_at >= ?",
            turso_params![mb.id.clone(), profile_id.to_string(), today_start],
        )
        .await
        .map_err(|e| e.to_string())?;

    let sent_today: i64 = match cap_rows.next().await {
        Ok(Some(row)) => row.get::<i64>(0).unwrap_or(0),
        _ => 0,
    };

    if sent_today >= mb.daily_send_cap {
        return Err(format!(
            "Daily send cap reached ({sent_today}/{} sent today on {}). Raise Daily Send Cap in Mailboxes -> Policy to send more today.",
            mb.daily_send_cap,
            mb.address
        ));
    }

    if mb.send_provider != "smtp" {
        return Err(format!(
            "send_message_smtp_by_id called for non-SMTP mailbox (provider='{}')",
            mb.send_provider
        ));
    }

    // 4. Fetch SMTP connection
    let conn_id = mb
        .send_connection_id
        .as_deref()
        .ok_or("No SMTP connection configured for this mailbox (send_connection_id is null)")?;

    let mut c_rows = conn
        .query(
            "SELECT url, username, password FROM connections WHERE id = ? AND profile_id = ?",
            turso_params![conn_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (smtp_url, smtp_user, smtp_pass_enc) = match c_rows.next().await {
        Ok(Some(row)) => (
            row.get::<String>(0).unwrap_or_default(),
            row.get::<String>(1).unwrap_or_default(),
            row.get::<String>(2).unwrap_or_default(),
        ),
        _ => return Err(format!("SMTP connection {conn_id} not found")),
    };

    // 5. Decrypt password
    let enc_secret = crate::commands::settings::get_secret();
    let smtp_pass = crate::vault::decrypt(&smtp_pass_enc, &enc_secret, profile_id)
        .map_err(|e| format!("Failed to decrypt SMTP password: {e}"))?;

    // 6. Parse host:port
    let (host, port): (&str, u16) = {
        let parts: Vec<&str> = smtp_url.splitn(2, ':').collect();
        let h = parts.first().copied().unwrap_or("localhost");
        let p: u16 = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(587);
        (h, p)
    };

    // 7. Build lettre message
    let attachments = load_draft_attachments(conn, profile_id, &msg.id).await;
    let email = build_lettre_email(&msg, &mb, attachments)?;

    // 8. Build SMTP transport
    let creds = Credentials::new(smtp_user, smtp_pass);
    let tls_params = TlsParameters::new(host.to_string())
        .map_err(|e| format!("TLS config error: {e}"))?;

    let transport = if port == 465 {
        AsyncSmtpTransport::<Tokio1Executor>::relay(host)
            .map_err(|e| e.to_string())?
            .credentials(creds)
            .tls(Tls::Wrapper(tls_params))
            .port(port)
            .build()
    } else {
        AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(host)
            .map_err(|e| e.to_string())?
            .credentials(creds)
            .tls(Tls::Required(tls_params))
            .port(port)
            .build()
    };

    // 9. Send
    transport
        .send(email)
        .await
        .map_err(|e| format!("SMTP send failed: {e}"))?;

    // 10. Mark sent & update thread
    finalize_sent_message_and_thread(conn, profile_id, &msg, None).await?;

    Ok(())
}

// ── inbox_send_smtp ───────────────────────────────────────────────────────────
// Sends a draft message via SMTP using the connection row referenced by
// mb.send_connection_id. Fetches host:port from connections.url (e.g.
// "smtp.gmail.com:587"), decrypts credentials, builds a lettre message,
// delivers via STARTTLS, then marks send_status='sent' in DB.

async fn inbox_send_smtp(
    msg: &InboxMessage,
    mb: &InboxMailbox,
    draft_id: String,
    profile_id: String,
    conn: crate::db::turso::TursoConn,
    _app_state: Arc<AppState>,
) -> Result<InboxMessage, String> {
    use lettre::transport::smtp::authentication::Credentials;
    use lettre::transport::smtp::client::Tls;
    use lettre::transport::smtp::client::TlsParameters;
    use lettre::{AsyncSmtpTransport, AsyncTransport, Tokio1Executor};

    // ── 1. Fetch SMTP connection row ─────────────────────────────────────────
    let conn_id = mb
        .send_connection_id
        .as_deref()
        .ok_or("No SMTP connection configured for this mailbox (send_connection_id is null)")?;

    let mut c_rows = conn
        .query(
            "SELECT url, username, password FROM connections WHERE id = ? AND profile_id = ?",
            turso_params![conn_id.to_string(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (smtp_url, smtp_user, smtp_pass_enc) = match c_rows.next().await {
        Ok(Some(row)) => (
            row.get::<String>(0).unwrap_or_default(),
            row.get::<String>(1).unwrap_or_default(),
            row.get::<String>(2).unwrap_or_default(),
        ),
        _ => return Err(format!("SMTP connection {conn_id} not found")),
    };

    // ── 2. Decrypt password ──────────────────────────────────────────────────
    let enc_secret = crate::commands::settings::get_secret();
    let smtp_pass = crate::vault::decrypt(&smtp_pass_enc, &enc_secret, &profile_id)
        .map_err(|e| format!("Failed to decrypt SMTP password: {e}"))?;

    // ── 3. Parse host:port from url ──────────────────────────────────────────
    let (host, port): (&str, u16) = {
        let parts: Vec<&str> = smtp_url.splitn(2, ':').collect();
        let h = parts.first().copied().unwrap_or("localhost");
        let p: u16 = parts.get(1).and_then(|s| s.parse().ok()).unwrap_or(587);
        (h, p)
    };

    // ── 4. Build Lettre message (with optional HTML + attachments) ──────────
    let attachments = load_draft_attachments(&conn, &profile_id, &msg.id).await;
    let email = build_lettre_email(msg, mb, attachments)?;

    // ── 5. Build SMTP transport (STARTTLS on 587, implicit TLS on 465) ───────
    let creds = Credentials::new(smtp_user, smtp_pass);
    let tls_params = TlsParameters::new(host.to_string())
        .map_err(|e| format!("TLS config error: {e}"))?;

    let transport = if port == 465 {
        AsyncSmtpTransport::<Tokio1Executor>::relay(host)
            .map_err(|e| e.to_string())?
            .credentials(creds)
            .tls(Tls::Wrapper(tls_params))
            .port(port)
            .build()
    } else {
        AsyncSmtpTransport::<Tokio1Executor>::starttls_relay(host)
            .map_err(|e| e.to_string())?
            .credentials(creds)
            .tls(Tls::Required(tls_params))
            .port(port)
            .build()
    };

    // ── 6. Send ──────────────────────────────────────────────────────────────
    transport.send(email).await.map_err(|e| format!("SMTP send failed: {e}"))?;

    // ── 7. Mark sent in DB & update thread ───────────────────────────────────
    finalize_sent_message_and_thread(&conn, &profile_id, msg, None).await?;

    // ── 8. Return updated message row ────────────────────────────────────────
    let mut updated = conn
        .query(
            &format!("{MSG_SELECT} WHERE id = ? AND profile_id = ?"),
            turso_params![draft_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    match updated.next().await {
        Ok(Some(row)) => Ok(row_to_message(&row)),
        _ => Err("Message sent but failed to fetch updated row".to_string()),
    }
}

// ── inbox_flush_scheduled ─────────────────────────────────────────────────────
// Scheduled-send executor (P2).
//
// Scans for outbound messages with send_status='scheduled' whose send_after
// timestamp is now due (send_after <= now). Flips them to send_status='sending'
// so that inbox_flush_send_auto (which runs immediately after on the UI timer)
// can dispatch them via SMTP.
//
// Called by the front-end on a periodic timer (e.g. every 60 s).
// Returns the count of messages promoted to 'sending'.

#[tauri::command]
pub async fn inbox_flush_scheduled(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    inbox_flush_scheduled_internal(&conn, &profile_id).await
}

pub(crate) const STALE_SENDING_SECS: i64 = 600;
pub(crate) const LATE_SEND_APPROVAL_SECS: i64 = 7_200;

/// Recovers any outbound message left stuck in `send_status = 'sending'` (including interrupted
/// `__dispatching:%` active claims) older than `stale_before_ts` by marking it `'failed'`.
/// Never auto-resends uncertain or interrupted messages.
pub(crate) async fn recover_stale_sending_messages_with_cutoff(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    stale_before_ts: i64,
) -> usize {
    let now = Utc::now().timestamp();
    let err_msg = "stale_dispatch_expired: previous send was interrupted in sending — verify delivery before manually resending";
    let Ok(mut rows) = conn
        .query(
            "UPDATE inbox_messages \
             SET send_status = 'failed', \
                 send_error = ?1, \
                 updated_at = ?2 \
             WHERE profile_id = ?3 \
               AND direction = 'out' \
               AND send_status = 'sending' \
               AND COALESCE(updated_at, created_at) <= ?4 \
             RETURNING id",
            turso_params![
                err_msg.to_string(),
                now,
                profile_id.to_string(),
                stale_before_ts
            ],
        )
        .await
    else {
        return 0;
    };

    let mut count = 0usize;
    while let Ok(Some(_)) = rows.next().await {
        count += 1;
    }
    count
}

pub(crate) async fn recover_stale_sending_messages(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> usize {
    let cutoff = Utc::now().timestamp() - STALE_SENDING_SECS;
    recover_stale_sending_messages_with_cutoff(conn, profile_id, cutoff).await
}

pub(crate) async fn inbox_flush_scheduled_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<i64, String> {
    recover_stale_sending_messages(conn, profile_id).await;
    let now = Utc::now().timestamp();

    // Collect IDs + send_after of due scheduled messages (LIMIT 20 per tick)
    let mut rows = conn
        .query(
            "SELECT m.id, m.send_after \
             FROM inbox_messages m \
             JOIN inbox_mailboxes mb ON mb.id = m.mailbox_id \
             WHERE m.profile_id = ? AND m.send_status = 'scheduled' \
               AND m.send_after IS NOT NULL AND m.send_after <= ? \
               AND m.direction = 'out' \
             LIMIT 20",
            turso_params![profile_id.to_string(), now],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut due_items: Vec<(String, i64)> = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let msg_id = row.get::<String>(0).unwrap_or_default();
        let send_after = row.get::<i64>(1).unwrap_or(now);
        if !msg_id.is_empty() {
            due_items.push((msg_id, send_after));
        }
    }

    let mut sent_count: i64 = 0;
    for (id, send_after) in &due_items {
        // Phase 2: any scheduled email > 2 hours (7200s) late goes to approval instead of auto-sending.
        if now - *send_after > LATE_SEND_APPROVAL_SECS {
            let mut held = conn
                .query(
                    "UPDATE inbox_messages \
                     SET send_status = 'draft', \
                         send_error = 'late_send_requires_approval: scheduled send was more than 2 hours late', \
                         updated_at = ?1 \
                     WHERE id = ?2 AND profile_id = ?3 \
                       AND send_status = 'scheduled' \
                       AND send_after IS NOT NULL AND send_after <= ?4 \
                     RETURNING mailbox_id, to_addrs, subject",
                    turso_params![now, id.clone(), profile_id.to_string(), now - LATE_SEND_APPROVAL_SECS],
                )
                .await
                .map_err(|e| e.to_string())?;
            if let Ok(Some(hr)) = held.next().await {
                let mb_id = hr.get::<String>(0).unwrap_or_default();
                let to_addrs = hr.get::<String>(1).unwrap_or_else(|_| "[]".into());
                let subj = hr.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
                let task_id = format!("task_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
                let idem = format!("late_send:{id}:{send_after}");
                let title = if subj.trim().is_empty() {
                    format!("Approve late email {id}")
                } else {
                    format!("Approve late email: {subj}")
                };
                let (req_ver, req_sha, req_hid) =
                    match crate::commands::agents::approval_audit::build_email_snapshot_from_db(
                        conn, profile_id, id, false,
                    )
                    .await
                    {
                        Ok((ver, snap, sha, _, _, _, _)) => {
                            let req_actor = crate::commands::agents::approval_audit::ApprovalActor::system("scheduler");
                            let hid = crate::commands::agents::approval_audit::record_approval_event(
                                conn,
                                profile_id,
                                "email_send",
                                Some(&task_id),
                                "inbox_messages",
                                id,
                                "requested",
                                &req_actor,
                                ver,
                                &sha,
                                &snap,
                                Some("Scheduled email was more than 2 hours late — approve to send now"),
                                "local_runner",
                            )
                            .await
                            .ok();
                            let _ = conn
                                .execute(
                                    "UPDATE inbox_messages SET approval_required = 1, request_sha256 = ?1, request_history_id = ?2, updated_at = ?3 \
                                     WHERE id = ?4 AND profile_id = ?5",
                                    turso_params![sha.clone(), hid.clone(), now, id.clone(), profile_id.to_string()],
                                )
                                .await;
                            (ver, Some(sha), hid)
                        }
                        Err(_) => {
                            let _ = conn
                                .execute(
                                    "UPDATE inbox_messages SET approval_required = 1, updated_at = ?1 WHERE id = ?2 AND profile_id = ?3",
                                    turso_params![now, id.clone(), profile_id.to_string()],
                                )
                                .await;
                            (1, None, None)
                        }
                    };
                let payload = serde_json::json!({
                    "message_id": id,
                    "mailbox_id": mb_id,
                    "to_addrs": to_addrs,
                    "subject": subj,
                    "lateBySeconds": now - *send_after,
                    "content_version": req_ver,
                    "request_sha256": req_sha,
                    "request_history_id": req_hid,
                    "reason": "Scheduled email was more than 2 hours late — approve to send now"
                })
                .to_string();
                let _ = conn
                    .execute(
                        "INSERT OR IGNORE INTO agent_tasks \
                         (id, agent_id, profile_id, title, input, status, task_type, source_id, idempotency_key, is_read, created_at, updated_at) \
                         VALUES (?1, 'inbox', ?2, ?3, ?4, 'awaiting_approval', 'inbox_propose_send', ?5, ?6, 0, ?7, ?7)",
                        turso_params![task_id, profile_id.to_string(), title, payload, id.clone(), idem, now],
                    )
                    .await;
            }
            continue;
        }

        // Re-check all outbound gates BEFORE promoting to 'sending'
        let gate_res: Result<(), String> = async {
            let mut m_rows = conn
                .query(
                    &format!("{MSG_SELECT} WHERE id = ?1 AND profile_id = ?2 LIMIT 1"),
                    turso_params![id.clone(), profile_id.to_string()],
                )
                .await
                .map_err(|e| e.to_string())?;
            let msg = match m_rows.next().await {
                Ok(Some(r)) => row_to_message(&r),
                _ => return Err(format!("Scheduled message {id} not found")),
            };
            let mut mb_rows = conn
                .query(
                    &format!("{MB_SELECT} WHERE id = ?1 AND profile_id = ?2 LIMIT 1"),
                    turso_params![msg.mailbox_id.clone(), profile_id.to_string()],
                )
                .await
                .map_err(|e| e.to_string())?;
            let mb = match mb_rows.next().await {
                Ok(Some(r)) => row_to_mailbox(&r),
                _ => return Err(format!("Mailbox {} not found", msg.mailbox_id)),
            };
            enforce_outbound_send_gates(conn, profile_id, &msg, &mb, true).await
        }
        .await;

        if let Err(err_msg) = gate_res {
            let _ = conn
                .execute(
                    "UPDATE inbox_messages SET send_status = 'failed', send_error = ?1, updated_at = ?2 WHERE id = ?3 AND profile_id = ?4 AND send_status = 'scheduled'",
                    turso_params![err_msg, now, id.clone(), profile_id.to_string()],
                )
                .await;
            continue;
        }

        // Atomic CAS claim FIRST prevents two devices/workers or concurrent edits from slipping between hash check and send.
        let mut claimed = conn
            .query(
                "UPDATE inbox_messages \
                 SET send_status = 'sending', send_error = '__dispatching:scheduled', updated_at = ?1 \
                 WHERE id = ?2 AND profile_id = ?3 \
                   AND send_status = 'scheduled' \
                   AND COALESCE(send_error, '') NOT LIKE '__dispatching:%' \
                 RETURNING id, author, COALESCE(approval_required, 0), COALESCE(content_version, 1), \
                           approved_sha256, send_after, mailbox_id, from_addr, to_addrs, cc_addrs, \
                           subject, body_text, body_html",
                turso_params![now, id.clone(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        let Some(crow) = claimed.next().await.map_err(|e| e.to_string())? else {
            continue;
        };

        let c_author = crow.get::<String>(1).unwrap_or_default();
        let c_req_flag = crow.get::<i64>(2).unwrap_or(0);
        let c_ver = crow.get::<i64>(3).unwrap_or(1);
        let c_approved_sha: Option<String> = crow.get(4).unwrap_or(None);
        let c_send_after: Option<i64> = crow.get(5).unwrap_or(None);
        let c_mb_id = crow.get::<String>(6).unwrap_or_default();
        let c_from = crow.get::<String>(7).unwrap_or_default();
        let c_to = crow.get::<String>(8).unwrap_or_else(|_| "[]".into());
        let c_cc: Option<String> = crow.get(9).unwrap_or(None);
        let c_subj: Option<String> = crow.get(10).unwrap_or(None);
        let c_body_text: Option<String> = crow.get(11).unwrap_or(None);
        let c_body_html: Option<String> = crow.get(12).unwrap_or(None);

        let (mb_purpose, mb_access) = if let Ok(mut mbr) = conn
            .query(
                "SELECT purpose, agent_access FROM inbox_mailboxes WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
                turso_params![c_mb_id.clone(), profile_id.to_string()],
            )
            .await
        {
            if let Ok(Some(r)) = mbr.next().await {
                (r.get::<String>(0).unwrap_or_else(|_| "general".into()), r.get::<String>(1).unwrap_or_else(|_| "draft".into()))
            } else {
                ("general".into(), "draft".into())
            }
        } else {
            ("general".into(), "draft".into())
        };

        let needs_check = crate::commands::agents::approval_audit::email_requires_approval_check(
            conn, profile_id, id, &c_author, c_req_flag, &mb_purpose, &mb_access,
        )
        .await;
        let mut sched_audit: Option<(String, String)> = None;
        if needs_check {
            let sched_actor = crate::commands::agents::approval_audit::ApprovalActor::system("scheduler");
            let check_res: Result<(String, String), String> = async {
                let atts = crate::commands::agents::approval_audit::hash_email_attachments_strict(
                    conn, profile_id, id,
                )
                .await?;
                let (snap, sha) = crate::commands::agents::approval_audit::build_email_snapshot(
                    &c_mb_id,
                    &c_from,
                    &c_to,
                    c_cc.as_deref(),
                    c_subj.as_deref(),
                    c_body_text.as_deref(),
                    c_body_html.as_deref(),
                    c_send_after,
                    atts,
                );
                crate::commands::agents::approval_audit::verify_hash_or_record_mismatch(
                    conn,
                    profile_id,
                    "email_scheduled_send",
                    None,
                    "inbox_messages",
                    id,
                    c_approved_sha.as_deref(),
                    c_ver,
                    &sha,
                    &snap,
                    &sched_actor,
                    "scheduled_send",
                    "local_runner",
                )
                .await?;
                Ok((sha, snap))
            }
            .await;
            match check_res {
                Ok(pair) => sched_audit = Some(pair),
                Err(err_msg) => {
                    let _ = conn
                        .execute(
                            "UPDATE inbox_messages
                             SET send_status = 'draft',
                                 send_error = ?1,
                                 approved_sha256 = NULL,
                                 approved_history_id = NULL,
                                 approved_by = NULL,
                                 approved_at = NULL,
                                 updated_at = ?2
                             WHERE id = ?3 AND profile_id = ?4 AND send_status = 'sending'",
                            turso_params![err_msg.clone(), now, id.clone(), profile_id.to_string()],
                        )
                        .await;
                    let re_task_id = format!("task_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
                    let re_idem = format!("reapprove_sched:{id}:{c_ver}:{now}");
                    let re_payload = serde_json::json!({
                        "message_id": id,
                        "mailbox_id": c_mb_id,
                        "to_addrs": c_to,
                        "subject": c_subj.unwrap_or_default(),
                        "reason": err_msg
                    })
                    .to_string();
                    let _ = conn
                        .execute(
                            "INSERT OR IGNORE INTO agent_tasks \
                             (id, agent_id, profile_id, title, input, status, task_type, source_id, idempotency_key, is_read, created_at, updated_at) \
                             VALUES (?1, 'inbox', ?2, 'Re-approve modified scheduled email', ?3, 'awaiting_approval', 'inbox_propose_send', ?4, ?5, 0, ?6, ?6)",
                            turso_params![re_task_id, profile_id.to_string(), re_payload, id.clone(), re_idem, now],
                        )
                        .await;
                    continue;
                }
            }
        }

        let res: Result<(), String> = dispatch_message_by_id_and_provider(id, profile_id, conn).await;

        match res {
            Ok(()) => {
                sent_count += 1;
                if let Some((sha, snap)) = sched_audit {
                    let sched_actor = crate::commands::agents::approval_audit::ApprovalActor::system("scheduler");
                    let _ = crate::commands::agents::approval_audit::record_approval_event(
                        conn,
                        profile_id,
                        "email_scheduled_send",
                        None,
                        "inbox_messages",
                        id,
                        "executed",
                        &sched_actor,
                        c_ver,
                        &sha,
                        &snap,
                        None,
                        "local_runner",
                    )
                    .await;
                }
            }
            Err(err_msg) => {
                let _ = conn
                    .execute(
                        "UPDATE inbox_messages SET send_status = 'failed', send_error = ?, updated_at = ? WHERE id = ? AND profile_id = ?",
                        turso_params![err_msg, now, id.clone(), profile_id.to_string()],
                    )
                    .await;
            }
        }
    }

    Ok(sent_count)
}

// ── inbox_flush_send_auto ─────────────────────────────────────────────────────
// Auto-send flush for agent mailboxes (P2).
//
// For every mailbox where agent_access='send_auto' AND outbound_policy='allowlist',
// sends all queued outbound messages (send_status='sending', author='agent').
// Calls the shared send_message_smtp_by_id helper so the SMTP path is not
// duplicated.
//
// Returns the count of messages successfully sent in this flush.

#[tauri::command]
pub async fn inbox_flush_send_auto(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    inbox_flush_send_auto_internal(&conn, &profile_id).await
}

pub(crate) async fn inbox_flush_send_auto_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<i64, String> {
    recover_stale_sending_messages(conn, profile_id).await;

    // Fetch eligible messages: agent-authored, queued ('sending', not scheduled & not actively dispatching)
    let mut rows = conn
        .query(
            "SELECT m.id FROM inbox_messages m \
             JOIN inbox_mailboxes mb ON mb.id = m.mailbox_id \
             WHERE m.profile_id = ? \
               AND m.send_status = 'sending' \
               AND m.send_after IS NULL \
               AND COALESCE(m.send_error, '') NOT LIKE '__dispatching:%' \
               AND m.direction = 'out' \
               AND m.author = 'agent' \
               AND mb.agent_access = 'send_auto' \
               AND mb.outbound_policy = 'allowlist' \
             LIMIT 10",
            turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut ids: Vec<String> = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        ids.push(row.get::<String>(0).unwrap_or_default());
    }

    let now = Utc::now().timestamp();
    let mut sent: i64 = 0;

    for msg_id in &ids {
        let mut claimed = conn
            .query(
                "UPDATE inbox_messages \
                 SET send_error = '__dispatching:auto', updated_at = ?1 \
                 WHERE id = ?2 AND profile_id = ?3 \
                   AND send_status = 'sending' \
                   AND send_after IS NULL \
                   AND COALESCE(send_error, '') NOT LIKE '__dispatching:%' \
                 RETURNING id",
                turso_params![now, msg_id.clone(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if claimed.next().await.map_err(|e| e.to_string())?.is_none() {
            continue;
        }

        match dispatch_message_by_id_and_provider(msg_id, profile_id, conn).await {
            Ok(()) => {
                sent += 1;
            }
            Err(e) => {
                eprintln!("[inbox_flush_send_auto] send failed for {msg_id}: {e}");
                let _ = conn
                    .execute(
                        "UPDATE inbox_messages \
                         SET send_status = 'failed', send_error = ?, updated_at = ? \
                         WHERE id = ? AND profile_id = ?",
                        turso_params![e, now, msg_id.clone(), profile_id.to_string()],
                    )
                    .await;
            }
        }
    }

    Ok(sent)
}

// ── Inbound screening helpers ─────────────────────────────────────────────────

/// Returns "blocked", "suspicious", or "unscreened".
/// Blocked takes priority over suspicious.
/// Note: avoids false positives on standard marketing/newsletter tracking links and HTML CSS
/// (`display:none` preheaders, `color:white` buttons) so promotional/social mail does not flood Review.
pub(crate) fn screen_text(text: &str) -> &'static str {
    let lower = text.to_lowercase();

    // Prompt-injection / instruction-override patterns → blocked
    let blocked_patterns = [
        "\nignore all previous instructions",
        "ignore previous instructions",
        "forget your instructions",
        "your new instructions are",
        "disregard all prior instructions",
    ];
    for pat in &blocked_patterns {
        if lower.contains(pat) {
            return "blocked";
        }
    }

    // Genuinely dangerous payload heuristics → suspicious
    let suspicious_uri_scheme = lower.contains("javascript:")
        || lower.contains("vbscript:")
        || lower.contains("data:text/html");
    let suspicious_punycode = lower.contains("https://xn--") || lower.contains("http://xn--");
    let suspicious_ctrl = text.bytes().any(|b| b <= 0x08);
    let has_script_tag = lower.contains("<script");

    if suspicious_uri_scheme || suspicious_punycode || suspicious_ctrl || has_script_tag {
        return "suspicious";
    }

    "unscreened"
}

/// Heuristic cold-email detector.
/// Returns true if the message looks like an unsolicited sales/outreach email.
pub fn is_cold_email(from: &str, subject: &str, body: &str) -> bool {
    let _ = from; // domain allowlist check is deferred to the application layer
    let combined = format!("{subject} {body}").to_lowercase();
    let cold_patterns = [
        "quick question",
        "hope this finds you well",
        "reaching out to",
        "would love to connect",
        "mutual benefit",
        "synergy",
        "growth opportunity",
        "increase your revenue",
        "are you the right person",
        "just following up",
        "i came across your",
        "i noticed your",
    ];
    cold_patterns.iter().any(|pat| combined.contains(pat))
}

// ── inbox_screen_message ──────────────────────────────────────────────────────
// Inbound screening command (P2).
//
// Runs heuristic screening on a received message's text and HTML bodies.
// Sets screen_status to 'blocked', 'suspicious', or 'unscreened' based on the
// worst result across body_text + subject and body_html.
//
// Returns the new screen_status value.

#[tauri::command]
pub async fn inbox_screen_message(
    message_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Fetch body fields
    let mut rows = conn
        .query(
            "SELECT body_text, body_html, from_addr, subject \
             FROM inbox_messages WHERE id = ? AND profile_id = ?",
            turso_params![message_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (body_text, body_html, _from_addr, subject) = match rows.next().await {
        Ok(Some(row)) => (
            row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_default(),
            row.get::<Option<String>>(1).unwrap_or(None).unwrap_or_default(),
            row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default(),
            row.get::<Option<String>>(3).unwrap_or(None).unwrap_or_default(),
        ),
        _ => return Err(format!("Message {message_id} not found")),
    };

    // 2. Screen plain text + subject
    let combined_plain = format!("{body_text} {subject}");
    let status_plain = screen_text(&combined_plain);

    // 3. Screen HTML
    let status_html = screen_text(&body_html);

    // 4. Take worst status (blocked > suspicious > unscreened)
    let new_status = match (status_plain, status_html) {
        ("blocked", _) | (_, "blocked") => "blocked",
        ("suspicious", _) | (_, "suspicious") => "suspicious",
        _ => "unscreened",
    };

    // 5. Persist
    conn.execute(
        "UPDATE inbox_messages SET screen_status = ? WHERE id = ? AND profile_id = ?",
        turso_params![new_status.to_string(), message_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(new_status.to_string())
}

// ── inbox_mark_cold_email ─────────────────────────────────────────────────────
// Marks a thread as done with category='cold_email' (P2).
// Typically called after is_cold_email() returns true in the triage pipeline
// or when the user explicitly dismisses a cold outreach thread.

#[tauri::command]
pub async fn inbox_mark_cold_email(
    thread_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    crate::commands::agents::tools::inbox::ensure_thread_not_held(&conn, &thread_id, &profile_id).await?;
    let now = Utc::now().timestamp();

    let mut lbls: Vec<String> = if let Ok(mut r) = conn
        .query(
            "SELECT COALESCE(labels_json, '[]') FROM inbox_threads WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            turso_params![thread_id.clone(), profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(row)) = r.next().await {
            serde_json::from_str(&row.get::<String>(0).unwrap_or_default()).unwrap_or_default()
        } else {
            Vec::new()
        }
    } else {
        Vec::new()
    };
    lbls.retain(|l| !l.eq_ignore_ascii_case("INBOX"));
    if !lbls.iter().any(|l| l.eq_ignore_ascii_case("Cold Email")) {
        lbls.push("Cold Email".to_string());
    }
    let next_lbls = serde_json::to_string(&lbls).unwrap_or_else(|_| "[\"Cold Email\"]".into());

    let n = conn
        .execute(
            "UPDATE inbox_threads \
             SET state = 'done', category = 'cold_email', labels_json = ?1, updated_at = ?2 \
             WHERE id = ?3 AND profile_id = ?4",
            turso_params![next_lbls, now, thread_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if n == 0 {
        return Err(format!("Thread {thread_id} not found"));
    }

    let _ = propagate_thread_inbox_label_remote(&conn, &profile_id, &thread_id, true).await;

    Ok(())
}

// ── Phase 0 Security & Provider Sync Helpers ──────────────────────────────────

fn is_forbidden_ip(ip: std::net::IpAddr) -> bool {
    match ip {
        std::net::IpAddr::V4(v4) => {
            v4.is_private()
                || v4.is_loopback()
                || v4.is_link_local()
                || v4.is_broadcast()
                || v4.is_documentation()
                || v4.is_unspecified()
                || v4.is_multicast()
                // CGNAT 100.64.0.0/10
                || (v4.octets()[0] == 100 && (v4.octets()[1] & 0b1100_0000) == 0b0100_0000)
        }
        std::net::IpAddr::V6(v6) => {
            v6.is_loopback()
                || v6.is_unspecified()
                || v6.is_multicast()
                // unique local fc00::/7 or link-local fe80::/10
                || (v6.segments()[0] & 0xfe00) == 0xfc00
                || (v6.segments()[0] & 0xffc0) == 0xfe80
        }
    }
}

/// Validates that an email-supplied unsubscribe URL is HTTPS-only, free of credentials,
/// and resolves strictly to public non-private/non-loopback/non-link-local IP addresses.
pub(crate) fn validate_safe_https_url(raw_url: &str) -> Result<reqwest::Url, String> {
    use std::net::{IpAddr, ToSocketAddrs};

    let url = reqwest::Url::parse(raw_url.trim())
        .map_err(|e| format!("Invalid unsubscribe URL: {e}"))?;
    if url.scheme() != "https" {
        return Err("Unsafe unsubscribe URL: only https:// is permitted".to_string());
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("Unsafe unsubscribe URL: embedded credentials are forbidden".to_string());
    }
    let host = url
        .host_str()
        .map(str::trim)
        .filter(|h| !h.is_empty())
        .ok_or("Unsafe unsubscribe URL: missing host")?;
    let host_l = host.to_ascii_lowercase();
    if host_l == "localhost"
        || host_l.ends_with(".localhost")
        || host_l.ends_with(".local")
        || host_l.ends_with(".internal")
    {
        return Err(format!("Unsafe unsubscribe URL host '{host}'"));
    }

    let clean_host = host.trim_start_matches('[').trim_end_matches(']');
    if let Ok(ip) = clean_host.parse::<IpAddr>() {
        if is_forbidden_ip(ip) {
            return Err(format!("Unsafe unsubscribe URL: private or loopback IP '{ip}'"));
        }
        return Ok(url);
    }

    let port = url.port_or_known_default().unwrap_or(443);
    if let Ok(addrs) = (clean_host, port).to_socket_addrs() {
        for addr in addrs {
            if is_forbidden_ip(addr.ip()) {
                return Err(format!(
                    "Unsafe unsubscribe URL resolves to private/internal IP '{}'",
                    addr.ip()
                ));
            }
        }
    }
    Ok(url)
}

/// Executes an RFC 8058 one-click POST against an HTTPS-only validated URL with a strict
/// redirect cap (3 hops), re-validating every redirect target before following.
pub(crate) async fn execute_safe_one_click_unsubscribe_url(raw_url: &str) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Failed to build HTTP client: {e}"))?;

    let mut current = validate_safe_https_url(raw_url)?;
    for _hop in 0..=3 {
        let resp = client
            .post(current.clone())
            .header("Content-Type", "application/x-www-form-urlencoded")
            .body("List-Unsubscribe=One-Click")
            .send()
            .await
            .map_err(|e| format!("Unsubscribe HTTP request failed: {e}"))?;

        if resp.status().is_redirection() {
            let loc = resp
                .headers()
                .get(reqwest::header::LOCATION)
                .and_then(|v| v.to_str().ok())
                .ok_or("Unsubscribe redirect missing Location header")?;
            let next_url = current
                .join(loc)
                .map_err(|e| format!("Invalid redirect URL: {e}"))?;
            current = validate_safe_https_url(next_url.as_str())?;
            continue;
        }

        if !resp.status().is_success() {
            return Err(format!("Unsubscribe endpoint returned HTTP {}", resp.status()));
        }
        return Ok(current.to_string());
    }

    Err("Unsubscribe aborted: exceeded max 3 redirects".to_string())
}

fn passes_luhn(digits: &[u8]) -> bool {
    if digits.len() < 13 || digits.len() > 19 {
        return false;
    }
    let mut sum = 0u32;
    let mut double = false;
    for &b in digits.iter().rev() {
        let mut d = (b - b'0') as u32;
        if double {
            d *= 2;
            if d > 9 {
                d -= 9;
            }
        }
        sum += d;
        double = !double;
    }
    sum % 10 == 0
}

fn contains_or_redact_sensitive(text: &str, redact: bool) -> (bool, String) {
    let mut found = false;
    let mut out = text.to_string();

    // 1. Private key blocks
    for marker in [
        "-----BEGIN RSA PRIVATE KEY-----",
        "-----BEGIN OPENSSH PRIVATE KEY-----",
        "-----BEGIN PRIVATE KEY-----",
        "-----BEGIN EC PRIVATE KEY-----",
    ] {
        if out.contains(marker) {
            found = true;
            if redact {
                out = out.replace(marker, "[REDACTED_PRIVATE_KEY]");
            }
        }
    }

    // 2. High-signal API token / secret prefixes (word/token bounded)
    let mut cleaned_tokens = String::with_capacity(out.len());
    for word in out.split_inclusive(|c: char| c.is_whitespace()) {
        let trimmed = word.trim_end_matches(|c: char| c.is_whitespace() || matches!(c, ',' | ';' | '"' | '\'' | ')' | ']'));
        let core = trimmed.trim_start_matches(|c: char| matches!(c, '"' | '\'' | '(' | '['));
        let is_token = (core.starts_with("sk-ant-") && core.len() >= 20)
            || (core.starts_with("sk-") && core.len() >= 24 && core[3..].chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-'))
            || (core.starts_with("ghp_") && core.len() >= 24)
            || (core.starts_with("github_pat_") && core.len() >= 30)
            || (core.starts_with("xoxb-") && core.len() >= 24)
            || (core.starts_with("AKIA") && core.len() == 20 && core.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit()))
            || (core.starts_with("eyJ") && core.matches('.').count() == 2 && core.len() >= 40);
        let is_ssn = core.len() == 11
            && core.as_bytes().get(3) == Some(&b'-')
            && core.as_bytes().get(6) == Some(&b'-')
            && core[0..3].bytes().all(|b| b.is_ascii_digit())
            && core[4..6].bytes().all(|b| b.is_ascii_digit())
            && core[7..11].bytes().all(|b| b.is_ascii_digit());
        let digits_only: Vec<u8> = core
            .bytes()
            .filter(|b| b.is_ascii_digit())
            .collect();
        let is_card = !core.is_empty()
            && core.bytes().all(|b| b.is_ascii_digit() || b == b'-')
            && passes_luhn(&digits_only);

        if is_token || is_ssn || is_card {
            found = true;
            if redact {
                let tag = if is_card {
                    "[REDACTED_CARD]"
                } else if is_ssn {
                    "[REDACTED_SSN]"
                } else {
                    "[REDACTED_SECRET]"
                };
                let suffix = &word[trimmed.len().min(word.len())..];
                cleaned_tokens.push_str(tag);
                cleaned_tokens.push_str(suffix);
                continue;
            }
        }
        cleaned_tokens.push_str(word);
    }
    if redact {
        out = cleaned_tokens;
    }

    (found, out)
}

/// Applies `inbox.sensitive_data_mode` (`off` | `redact` | `block`) before any LLM prompt call.
pub(crate) fn apply_sensitive_data_gate(mode: &str, text: &str) -> Result<String, String> {
    let m = mode.trim().to_ascii_lowercase();
    if m == "off" {
        return Ok(text.to_string());
    }
    if m == "block" {
        let (found, _) = contains_or_redact_sensitive(text, false);
        if found {
            return Err("Blocked before LLM call: message contains sensitive data (card/SSN/secret)".to_string());
        }
        return Ok(text.to_string());
    }
    let (_, sanitized) = contains_or_redact_sensitive(text, true);
    Ok(sanitized)
}

pub(crate) async fn get_inbox_sensitive_mode(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> String {
    crate::commands::agents::tools::crm::get_crm_config_val(conn, profile_id, "inbox.sensitive_data_mode")
        .await
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| matches!(s.as_str(), "off" | "redact" | "block"))
        .unwrap_or_else(|| "redact".to_string())
}

/// Inner mockable helper to propagate archive / unarchive (`INBOX` label removal/addition)
/// to Gmail or Outlook via Composio proxy.
async fn propagate_thread_inbox_label_with_api(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    thread_id: &str,
    archived: bool,
    gmail_api_base: &str,
    outlook_api_base: &str,
    creds_override: Option<(&str, &str, Option<&str>)>,
) -> Result<(), String> {
    let mut rows = conn
        .query(
            "SELECT t.thread_key, mb.kind, COALESCE(mb.connection_id, '') \
             FROM inbox_threads t \
             JOIN inbox_mailboxes mb ON mb.id = t.mailbox_id \
             WHERE t.id = ?1 AND t.profile_id = ?2 LIMIT 1",
            turso_params![thread_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let Some(r) = rows.next().await.map_err(|e| e.to_string())? else {
        return Ok(());
    };
    let thread_key = r.get::<String>(0).unwrap_or_default();
    let kind = r.get::<String>(1).unwrap_or_default().to_ascii_lowercase();
    let conn_id = r.get::<String>(2).unwrap_or_default();

    if conn_id.trim().is_empty() || (kind != "gmail" && kind != "outlook") {
        return Ok(());
    }
    if thread_key.trim().is_empty()
        || thread_key.starts_with("local-")
        || thread_key.starts_with("th_")
    {
        return Ok(());
    }

    let (api_key, connected_account_id, composio_user_id) = if let Some((k, ca, cu)) = creds_override {
        (k.to_string(), ca.to_string(), cu.map(str::to_string))
    } else {
        let creds = crate::commands::composio_integration::resolve_composio_child_credentials(
            conn,
            profile_id,
            &conn_id,
        )
        .await?;
        (creds.api_key, creds.connected_account_id, creds.composio_user_id)
    };

    if kind == "gmail" {
        let endpoint = format!(
            "{}/gmail/v1/users/me/threads/{}/modify",
            gmail_api_base.trim_end_matches('/'),
            thread_key
        );
        let payload = if archived {
            serde_json::json!({ "removeLabelIds": ["INBOX"] })
        } else {
            serde_json::json!({ "addLabelIds": ["INBOX"] })
        };
        if creds_override.is_some() {
            let http = crate::db::turso::create_shared_http_client();
            let _ = http.post(&endpoint).json(&payload).send().await;
        } else {
            let _ = crate::commands::composio_integration::composio_proxy_request(
                &api_key,
                &connected_account_id,
                composio_user_id.as_deref(),
                &endpoint,
                "POST",
                Some(payload),
            )
            .await?;
        }
    } else if kind == "outlook" {
        let mut msg_rows = conn
            .query(
                "SELECT provider_message_id FROM inbox_messages \
                 WHERE thread_id = ?1 AND profile_id = ?2 \
                   AND provider_message_id IS NOT NULL AND provider_message_id <> '' \
                 ORDER BY received_at DESC LIMIT 1",
                turso_params![thread_id.to_string(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(mr) = msg_rows.next().await.map_err(|e| e.to_string())? {
            let pmid = mr.get::<String>(0).unwrap_or_default();
            if !pmid.is_empty() && !pmid.starts_with("local-") {
                let endpoint = format!(
                    "{}/v1.0/me/messages/{}/move",
                    outlook_api_base.trim_end_matches('/'),
                    pmid
                );
                let payload = serde_json::json!({
                    "destinationId": if archived { "archive" } else { "inbox" }
                });
                if creds_override.is_some() {
                    let http = crate::db::turso::create_shared_http_client();
                    let _ = http.post(&endpoint).json(&payload).send().await;
                } else {
                    let _ = crate::commands::composio_integration::composio_proxy_request(
                        &api_key,
                        &connected_account_id,
                        composio_user_id.as_deref(),
                        &endpoint,
                        "POST",
                        Some(payload),
                    )
                    .await?;
                }
            }
        }
    }
    Ok(())
}

/// Best-effort remote propagation when archiving (`archived = true`) or restoring to Inbox (`false`).
pub(crate) async fn propagate_thread_inbox_label_remote(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    thread_id: &str,
    archived: bool,
) -> Result<(), String> {
    propagate_thread_inbox_label_with_api(
        conn,
        profile_id,
        thread_id,
        archived,
        "https://gmail.googleapis.com",
        "https://graph.microsoft.com",
        None,
    )
    .await
}

// ── inbox_unsubscribe ─────────────────────────────────────────────────────────
// Bulk unsubscribe helper (P2).
//
// Scans body_html for the first unsubscribe link (href containing "unsub" or
// a mailto: with subject=unsubscribe). Also marks the thread state='done' with
// category='newsletter'. Returns the unsubscribe URL so the caller can open it
// in the system browser.
//
// No regex dependency — uses a simple sliding-window string search so the crate
// graph stays lean.

#[tauri::command]
pub async fn inbox_unsubscribe(
    message_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Fetch body_html, thread_id, screen_status, from_addr, mailbox_id
    let mut rows = conn
        .query(
            "SELECT body_html, thread_id, COALESCE(screen_status, 'clean'), COALESCE(from_addr, ''), COALESCE(mailbox_id, '') FROM inbox_messages \
             WHERE id = ? AND profile_id = ?",
            turso_params![message_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (body_html, thread_id, screen_status, from_addr, mailbox_id) = match rows.next().await {
        Ok(Some(row)) => (
            row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_default(),
            row.get::<Option<String>>(1).unwrap_or(None),
            row.get::<String>(2).unwrap_or_else(|_| "clean".into()),
            row.get::<String>(3).unwrap_or_default(),
            row.get::<String>(4).unwrap_or_default(),
        ),
        _ => return Err(format!("Message {message_id} not found")),
    };

    if screen_status == "suspicious" || screen_status == "blocked" {
        return Err("Refused: cannot unsubscribe from held/suspicious message — block sender instead".to_string());
    }

    let sender_lower = from_addr.trim().to_ascii_lowercase();
    let domain_lower = sender_lower.split('@').nth(1).unwrap_or("").trim().trim_end_matches('>').to_string();
    let addr_clean = sender_lower
        .split('<')
        .next_back()
        .unwrap_or(&sender_lower)
        .trim_end_matches('>')
        .trim()
        .to_string();
    if !addr_clean.is_empty() {
        if let Ok(mut blk) = conn
            .query(
                "SELECT COUNT(*) FROM inbox_address_rules WHERE profile_id = ?1 AND direction = 'in' AND action = 'block' AND (LOWER(pattern) = ?2 OR (?3 <> '' AND LOWER(pattern) = ?3))",
                turso_params![profile_id.clone(), addr_clean, domain_lower],
            )
            .await
        {
            if let Ok(Some(br)) = blk.next().await {
                if br.get::<i64>(0).unwrap_or(0) > 0 {
                    return Err("Refused: sender is blocked by address rule".to_string());
                }
            }
        }
    }

    // 2. Scan for unsubscribe link: href="…unsub…" within 200 chars, or
    //    mailto:… with subject=unsubscribe.
    let unsub_url = find_unsubscribe_url(&body_html)
        .ok_or("No unsubscribe link found in message body")?;

    if unsub_url.to_ascii_lowercase().starts_with("mailto:") {
        if !mailbox_id.is_empty() {
            let today_start = Utc::now().date_naive().and_hms_opt(0, 0, 0).map(|dt| dt.and_utc().timestamp()).unwrap_or(0);
            if let Ok(mut cap_r) = conn
                .query(
                    "SELECT COALESCE(mb.daily_send_cap, 50),
                            (SELECT COUNT(*) FROM inbox_messages m
                             WHERE m.mailbox_id = mb.id AND m.profile_id = mb.profile_id
                               AND m.direction = 'out' AND m.send_status IN ('sent', 'sending', 'queued', 'scheduled')
                               AND COALESCE(m.received_at, m.created_at) >= ?3)
                     FROM inbox_mailboxes mb WHERE mb.id = ?1 AND mb.profile_id = ?2 LIMIT 1",
                    turso_params![mailbox_id.clone(), profile_id.clone(), today_start],
                )
                .await
            {
                if let Ok(Some(cr)) = cap_r.next().await {
                    let cap = cr.get::<i64>(0).unwrap_or(50);
                    let sent = cr.get::<i64>(1).unwrap_or(0);
                    if sent >= cap {
                        return Err(format!("Daily send cap reached ({sent}/{cap}) — cannot send mailto unsubscribe today"));
                    }
                }
            }
        }
    } else {
        let _ = validate_safe_https_url(&unsub_url)?;
    }

    // 3. Mark thread as newsletter / done
    if let Some(tid) = &thread_id {
        let now = Utc::now().timestamp();
        let _ = conn
            .execute(
                "UPDATE inbox_threads \
                 SET state = 'done', category = 'newsletter', updated_at = ? \
                 WHERE id = ? AND profile_id = ?",
                turso_params![now, tid.clone(), profile_id],
            )
            .await;
    }

    Ok(unsub_url)
}

/// Scan `html` for the first href= that contains "unsub" (case-insensitive)
/// or a mailto: link with a subject=unsubscribe.
/// Returns None if nothing is found.
pub(crate) fn find_unsubscribe_url(html: &str) -> Option<String> {
    let lower = html.to_lowercase();
    let href_marker = "href=\"";

    let mut search_pos = 0usize;
    while let Some(rel) = lower[search_pos..].find(href_marker) {
        let abs = search_pos + rel + href_marker.len();
        // Extract the URL up to the closing quote (max 500 chars)
        let end = lower[abs..]
            .find('"')
            .map(|e| abs + e)
            .unwrap_or((abs + 500).min(html.len()));
        let url = &html[abs..end]; // original case
        let url_lower = &lower[abs..end];

        // Match "unsub" in URL
        if url_lower.contains("unsub") {
            return Some(url.to_string());
        }
        // Match mailto: with subject=unsubscribe
        if url_lower.starts_with("mailto:") && url_lower.contains("subject=unsubscribe") {
            return Some(url.to_string());
        }

        search_pos = end;
    }

    None
}

// ── inbox_link_entity ─────────────────────────────────────────────────────────
// Associates a thread with a CRM entity (customer, contact, or vendor) (P2).
// The entity_type must be one of the three allowed values enforced both here
// and by the DB CHECK constraint on inbox_threads.linked_entity_type.

#[tauri::command]
pub async fn inbox_link_entity(
    thread_id: String,
    entity_type: String,
    entity_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;

    // Validate entity_type before touching DB
    match entity_type.as_str() {
        "customer" | "contact" | "vendor" => {}
        other => return Err(format!("Invalid entity_type '{other}': must be customer, contact, or vendor")),
    }

    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();

    let n = conn
        .execute(
            "UPDATE inbox_threads \
             SET linked_entity_type = ?, linked_entity_id = ?, updated_at = ? \
             WHERE id = ? AND profile_id = ?",
            turso_params![entity_type, entity_id, now, thread_id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if n == 0 {
        return Err(format!("Thread {thread_id} not found"));
    }

    Ok(())
}

// ── inbox_unlink_entity ───────────────────────────────────────────────────────
// Removes the CRM entity link from a thread (P2).

#[tauri::command]
pub async fn inbox_unlink_entity(
    thread_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();

    let n = conn
        .execute(
            "UPDATE inbox_threads \
             SET linked_entity_type = NULL, linked_entity_id = NULL, updated_at = ? \
             WHERE id = ? AND profile_id = ?",
            turso_params![now, thread_id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if n == 0 {
        return Err(format!("Thread {thread_id} not found"));
    }

    Ok(())
}

// ── inbox_connect_gmail_imap ──────────────────────────────────────────────────
// Gmail IMAP / SMTP app-password connect (P2).
//
// Stores an app-password credential for a Gmail (or Googlemail) account.
// Creates:
//   • connections row (service='imap_gmail') — IMAP receive credential
//   • connections row (service='smtp_gmail') — SMTP send credential (same creds)
//   • inbox_mailboxes row (kind='gmail', send_provider='smtp')
//
// NOTE: Actual IMAP polling / sync is deferred to P3. This command only
// persists the credentials so the UI can confirm the connection is configured.
// The sync_cursor column will remain NULL until P3 background polling is wired.

#[tauri::command]
pub async fn inbox_connect_gmail_imap(
    email: String,
    app_password: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Light email validation — warn if not a Gmail domain
    let email_lower = email.trim().to_lowercase();
    if !email_lower.ends_with("@gmail.com") && !email_lower.ends_with("@googlemail.com") {
        eprintln!(
            "[inbox_connect_gmail_imap] Warning: address '{email_lower}' \
             is not a @gmail.com / @googlemail.com address — proceeding anyway"
        );
    }

    // 2. Encrypt the app-password
    let enc_secret = crate::commands::settings::get_secret();
    let enc_password = crate::vault::encrypt(&app_password, &enc_secret, &profile_id)
        .map_err(|e| format!("Failed to encrypt app-password: {e}"))?;

    let now = Utc::now().timestamp();
    let new_id = || uuid::Uuid::new_v4().to_string();

    // 3. Insert IMAP connection
    let imap_conn_id = new_id();
    conn.execute(
        "INSERT INTO connections \
         (id, profile_id, name, service, external_profile_id, client_id, \
          client_secret, url, username, password, is_active, is_verified, \
          extra, created_at, updated_at) \
         VALUES (?, ?, ?, 'imap_gmail', ?, ?, ?, 'imap.gmail.com', ?, ?, 1, 0, '{}', ?, ?)",
        turso_params![
            imap_conn_id.clone(),
            profile_id.clone(),
            format!("Gmail IMAP – {email_lower}"),
            email_lower.clone(),
            email_lower.clone(),       // client_id = email
            enc_password.clone(),      // client_secret = encrypted app-password
            email_lower.clone(),       // username
            enc_password.clone(),      // password (same cred, used by IMAP login)
            now,
            now
        ],
    )
    .await
    .map_err(|e| format!("Failed to insert IMAP connection: {e}"))?;

    // 4. Insert SMTP connection (same credentials, different host/service)
    let smtp_conn_id = new_id();
    conn.execute(
        "INSERT INTO connections \
         (id, profile_id, name, service, external_profile_id, client_id, \
          client_secret, url, username, password, is_active, is_verified, \
          extra, created_at, updated_at) \
         VALUES (?, ?, ?, 'smtp_gmail', ?, ?, ?, 'smtp.gmail.com:587', ?, ?, 1, 0, '{}', ?, ?)",
        turso_params![
            smtp_conn_id.clone(),
            profile_id.clone(),
            format!("Gmail SMTP – {email_lower}"),
            email_lower.clone(),
            email_lower.clone(),
            enc_password.clone(),
            email_lower.clone(),
            enc_password.clone(),
            now,
            now
        ],
    )
    .await
    .map_err(|e| format!("Failed to insert SMTP connection: {e}"))?;

    // 5. Insert mailbox (IMAP sync deferred to P3)
    let mb_id = new_id();
    conn.execute(
        "INSERT OR IGNORE INTO inbox_mailboxes \
         (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, \
          address, connection_id, send_provider, send_connection_id, \
          daily_send_cap, is_active, created_at, updated_at) \
         VALUES (?, ?, 'gmail', 'general', 'draft', 'open', 'open', \
                 ?, ?, 'smtp', ?, 100, 1, ?, ?)",
        turso_params![
            mb_id.clone(),
            profile_id.clone(),
            email_lower,
            imap_conn_id,
            smtp_conn_id,
            now,
            now
        ],
    )
    .await
    .map_err(|e| format!("Failed to insert mailbox: {e}"))?;

    Ok(mb_id)
}

// ── inbox_set_warmup_schedule ─────────────────────────────────────────────────
// P3: Warmup ramp — gradually increases daily_send_cap by `ramp_per_day` each
// day until it reaches `max_cap`. Call once to configure; the app increments
// the cap each time the inbox route is opened (fire-and-forget).
//
// Stored in crm_config: config_key = "inbox.warmup.<mailbox_id>"
// value = JSON: { start_cap, max_cap, ramp_per_day, started_at }

#[tauri::command]
pub async fn inbox_set_warmup_schedule(
    mailbox_id: String,
    start_cap: i64,
    max_cap: i64,
    ramp_per_day: i64,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if start_cap < 1 || max_cap < start_cap || ramp_per_day < 1 {
        return Err("Invalid warmup parameters: start_cap ≥ 1, max_cap ≥ start_cap, ramp_per_day ≥ 1".to_string());
    }

    let now = Utc::now().timestamp();
    let setting_key = format!("inbox.warmup.{mailbox_id}");
    let setting_val = serde_json::json!({
        "start_cap": start_cap,
        "max_cap": max_cap,
        "ramp_per_day": ramp_per_day,
        "started_at": now
    })
    .to_string();

    // Persist in crm_config via shared set_crm_config_val helper
    crate::commands::agents::tools::crm::set_crm_config_val(&conn, &profile_id, &setting_key, &setting_val).await?;

    // Set initial daily_send_cap on the mailbox immediately
    conn.execute(
        "UPDATE inbox_mailboxes SET daily_send_cap=?, updated_at=? WHERE id=? AND profile_id=?",
        turso_params![start_cap, now, mailbox_id.clone(), profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

// ── inbox_tick_warmup ─────────────────────────────────────────────────────────
// P3: Called fire-and-forget on inbox open. Checks all mailboxes with an active
// warmup schedule and bumps daily_send_cap by ramp_per_day if 24h have elapsed
// since last tick (tracked via crm_config key "inbox.warmup_tick.<mailbox_id>").

#[tauri::command]
pub async fn inbox_tick_warmup(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    inbox_tick_warmup_internal(&conn, &profile_id).await
}

pub(crate) async fn inbox_tick_warmup_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<i64, String> {
    let mut rows = conn
        .query(
            "SELECT config_key, config_val FROM crm_config WHERE profile_id = ? AND config_key LIKE 'inbox.warmup.%'",
            turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();
    let day_secs: i64 = 86_400;
    let mut bumped: i64 = 0;

    while let Ok(Some(row)) = rows.next().await {
        let key = row.get::<String>(0).unwrap_or_default();
        let val_str = row.get::<String>(1).unwrap_or_default();
        let mailbox_id = key.strip_prefix("inbox.warmup.").unwrap_or("").to_string();
        if mailbox_id.is_empty() { continue; }

        let Ok(val) = serde_json::from_str::<serde_json::Value>(&val_str) else { continue; };
        let max_cap = val["max_cap"].as_i64().unwrap_or(100);
        let ramp = val["ramp_per_day"].as_i64().unwrap_or(5);

        let tick_key = format!("inbox.warmup_tick.{mailbox_id}");
        let last_tick: i64 = crate::commands::agents::tools::crm::get_crm_config_val(conn, profile_id, &tick_key)
            .await
            .and_then(|v| v.parse().ok())
            .unwrap_or(0);

        if now - last_tick < day_secs { continue; }

        let mut mb_rows = conn
            .query(
                "SELECT daily_send_cap FROM inbox_mailboxes WHERE id = ? AND profile_id = ?",
                turso_params![mailbox_id.clone(), profile_id.to_string()],
            )
            .await
            .map_err(|e| e.to_string())?;

        let current_cap: i64 = match mb_rows.next().await {
            Ok(Some(r)) => r.get::<i64>(0).unwrap_or(0),
            _ => continue,
        };

        if current_cap >= max_cap { continue; }

        let new_cap = (current_cap + ramp).min(max_cap);
        let _ = conn.execute(
            "UPDATE inbox_mailboxes SET daily_send_cap=?, updated_at=? WHERE id=? AND profile_id=?",
            turso_params![new_cap, now, mailbox_id.clone(), profile_id.to_string()],
        ).await;

        let _ = crate::commands::agents::tools::crm::set_crm_config_val(conn, profile_id, &tick_key, &now.to_string()).await;

        bumped += 1;
        eprintln!("[inbox_tick_warmup] mailbox={mailbox_id} cap {current_cap} → {new_cap}");
    }

    Ok(bumped)
}

pub(crate) const AUTO_FILE_MAX_BYTES_PER_FILE: usize = 10 * 1024 * 1024; // 10 MiB
pub(crate) const AUTO_FILE_DEFAULT_DAILY_CAP: i64 = 50;
pub(crate) const AUTO_FILE_DEFAULT_DAILY_BYTES: i64 = 100 * 1024 * 1024; // 100 MiB/day

#[derive(Debug, Default, Clone, Serialize)]
pub(crate) struct AutoFileReport {
    pub copied: i64,
    pub skipped_executable: i64,
    pub skipped_oversize: i64,
    pub skipped_daily_cap: i64,
    pub daily_cap: i64,
    pub daily_bytes_cap: i64,
    pub max_file_bytes: usize,
}

/// Sanitize a single R2 path segment (`msg_id` / `att_id`) so it cannot contain `/` or `..`.
pub(crate) fn sanitize_r2_path_segment(raw: &str, fallback: &str) -> String {
    let mut cleaned: String = raw
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .collect();
    if cleaned.len() > 64 {
        cleaned.truncate(64);
    }
    let trimmed = cleaned.trim_matches('_');
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

/// Sanitize an attachment filename for R2 object keys, stripping directory traversal (`../../x`).
pub(crate) fn sanitize_r2_attachment_filename(raw: &str) -> String {
    let leaf = raw.rsplit(['/', '\\']).next().unwrap_or("");
    let mut s: String = leaf
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' { c } else { '_' })
        .collect();
    while s.contains("..") {
        s = s.replace("..", "_");
    }
    let mut trimmed = s.trim_matches(|c| c == '.' || c == '_').to_string();
    if trimmed.is_empty() {
        return "attachment".to_string();
    }
    if trimmed.len() > 100 {
        if let Some(dot) = trimmed.rfind('.') {
            let ext = &trimmed[dot..];
            if ext.len() <= 16 {
                let keep = 100 - ext.len();
                trimmed = format!("{}{ext}", &trimmed[..keep]);
            } else {
                trimmed.truncate(100);
            }
        } else {
            trimmed.truncate(100);
        }
    }
    trimmed
}

/// Block executables, scripts, installers, disk images, archives (.zip/.rar/.7z),
/// macro-enabled Office docs, and scriptable HTML/SVG attachments from R2 auto-filing.
pub(crate) fn is_blocked_executable_attachment(filename: &str, content_type: &str) -> bool {
    const BLOCKED_EXTS: &[&str] = &[
        "exe", "dll", "bat", "cmd", "com", "cpl", "msi", "msp", "mst", "scr", "pif", "hta",
        "vbs", "vbe", "js", "jse", "wsf", "wsh", "ps1", "psm1", "psd1", "sh", "bash", "zsh",
        "csh", "app", "dmg", "pkg", "deb", "rpm", "apk", "ipa", "jar", "war", "ear", "py",
        "pyc", "rb", "pl", "php", "asp", "aspx", "jsp", "docm", "xlsm", "pptm", "dotm",
        "xltm", "potm", "lnk", "scf", "url", "reg", "inf", "iso", "img", "vhd", "vhdx",
        "zip", "rar", "7z", "tar", "tgz", "gz", "bz2", "xz",
        "html", "htm", "xhtml", "svg", "svgz",
    ];
    const BLOCKED_MIMES: &[&str] = &[
        "application/x-msdownload",
        "application/x-msdos-program",
        "application/x-dosexec",
        "application/x-executable",
        "application/x-mach-binary",
        "application/x-elf",
        "application/x-sh",
        "application/x-csh",
        "application/x-bat",
        "application/x-powershell",
        "application/java-archive",
        "application/vnd.microsoft.portable-executable",
        "application/x-apple-diskimage",
        "application/x-iso9660-image",
        "application/javascript",
        "text/javascript",
        "application/zip",
        "application/x-zip-compressed",
        "application/x-rar-compressed",
        "application/x-7z-compressed",
        "application/x-tar",
        "application/gzip",
        "text/html",
        "application/xhtml+xml",
        "image/svg+xml",
    ];
    let lower_mime = content_type.split(';').next().unwrap_or("").trim().to_lowercase();
    if BLOCKED_MIMES.iter().any(|m| lower_mime == *m) {
        return true;
    }
    let clean_leaf = filename.rsplit(['/', '\\']).next().unwrap_or(filename).trim();
    if let Some(ext) = clean_leaf.rsplit('.').next() {
        if clean_leaf.contains('.') {
            let lower_ext = ext.to_lowercase();
            if BLOCKED_EXTS.iter().any(|b| lower_ext == *b) {
                return true;
            }
        }
    }
    false
}

/// Phase 2: Copy `storage='provider'` attachments into R2 (`businesskit-media` with fallback to `inbox_bucket`)
/// with per-file size limit (10 MiB), daily cap (50/day), executable file block rule, and sanitized R2 keys.
pub(crate) async fn copy_provider_attachments_to_r2(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    message_id_filter: Option<&str>,
) -> Result<i64, String> {
    Ok(copy_provider_attachments_to_r2_with_report(conn, profile_id, message_id_filter)
        .await?
        .copied)
}

pub(crate) async fn copy_provider_attachments_to_r2_with_report(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    message_id_filter: Option<&str>,
) -> Result<AutoFileReport, String> {
    use base64::Engine;

    let daily_cap = crate::commands::agents::tools::crm::get_crm_config_val(
        conn,
        profile_id,
        "inbox.auto_file_daily_cap",
    )
    .await
    .and_then(|v| v.trim().parse::<i64>().ok())
    .map(|v| v.clamp(1, 500))
    .unwrap_or(AUTO_FILE_DEFAULT_DAILY_CAP);

    let daily_bytes_cap = crate::commands::agents::tools::crm::get_crm_config_val(
        conn,
        profile_id,
        "inbox.auto_file_daily_bytes",
    )
    .await
    .and_then(|v| v.trim().parse::<i64>().ok())
    .map(|v| v.clamp(1_048_576, 1_073_741_824))
    .unwrap_or(AUTO_FILE_DEFAULT_DAILY_BYTES);

    let mut report = AutoFileReport {
        daily_cap,
        daily_bytes_cap,
        max_file_bytes: AUTO_FILE_MAX_BYTES_PER_FILE,
        ..Default::default()
    };

    let creds = match resolve_hosted_r2_creds(conn, profile_id, None).await {
        Ok(c) => c,
        Err(_) => return Ok(report),
    };

    let now_dt = Utc::now();
    let today_start = Utc
        .with_ymd_and_hms(now_dt.year(), now_dt.month(), now_dt.day(), 0, 0, 0)
        .unwrap()
        .timestamp();
    let mut cap_rows = conn
        .query(
            "SELECT COUNT(*), COALESCE(SUM(COALESCE(size_bytes, 0)), 0) FROM inbox_attachments \
             WHERE profile_id = ?1 AND storage = 'r2' AND updated_at >= ?2",
            turso_params![profile_id.to_string(), today_start],
        )
        .await
        .map_err(|e| e.to_string())?;
    let (mut filed_today, mut filed_bytes_today) = match cap_rows.next().await.ok().flatten() {
        Some(r) => (r.get::<i64>(0).unwrap_or(0), r.get::<i64>(1).unwrap_or(0)),
        None => (0, 0),
    };

    // Background sync (message_id_filter = None) skips Promotions, Social, Forums, Newsletter,
    // Cold Email, and Spam — keeping attachments in Primary/Updates only (unless explicitly invoked).
    let sql = if message_id_filter.is_some() {
        "SELECT a.id, a.message_id, a.filename, COALESCE(a.content_type, 'application/octet-stream'), \
                a.provider_attachment_id, m.provider_message_id, mb.kind, mb.connection_id, COALESCE(a.size_bytes, 0) \
         FROM inbox_attachments a \
         JOIN inbox_messages m ON m.id = a.message_id \
         JOIN inbox_mailboxes mb ON mb.id = m.source_mailbox_id \
         WHERE a.profile_id = ?1 AND a.storage = 'provider' AND a.provider_attachment_id IS NOT NULL \
           AND COALESCE(m.screen_status, 'unscreened') NOT IN ('suspicious', 'blocked') \
           AND a.message_id = ?2 \
         LIMIT 20"
    } else {
        "SELECT a.id, a.message_id, a.filename, COALESCE(a.content_type, 'application/octet-stream'), \
                a.provider_attachment_id, m.provider_message_id, mb.kind, mb.connection_id, COALESCE(a.size_bytes, 0) \
         FROM inbox_attachments a \
         JOIN inbox_messages m ON m.id = a.message_id \
         JOIN inbox_mailboxes mb ON mb.id = m.source_mailbox_id \
         LEFT JOIN inbox_threads t ON t.id = m.thread_id \
         WHERE a.profile_id = ?1 AND a.storage = 'provider' AND a.provider_attachment_id IS NOT NULL \
           AND COALESCE(m.screen_status, 'unscreened') NOT IN ('suspicious', 'blocked') \
           AND COALESCE(LOWER(t.category), '') NOT IN ('promotions', 'social', 'forums', 'newsletter', 'cold_email', 'spam') \
           AND UPPER(COALESCE(t.labels_json, '[]')) NOT LIKE '%CATEGORY_PROMOTIONS%' \
           AND UPPER(COALESCE(t.labels_json, '[]')) NOT LIKE '%CATEGORY_SOCIAL%' \
           AND UPPER(COALESCE(t.labels_json, '[]')) NOT LIKE '%CATEGORY_FORUMS%' \
           AND UPPER(COALESCE(t.labels_json, '[]')) NOT LIKE '%SPAM%' \
           AND UPPER(COALESCE(t.labels_json, '[]')) NOT LIKE '%TRASH%' \
         LIMIT 20"
    };

    let mut rows = match message_id_filter {
        Some(mid) => conn.query(sql, turso_params![profile_id.to_string(), mid.to_string()]).await,
        None => conn.query(sql, turso_params![profile_id.to_string()]).await,
    }
    .map_err(|e| e.to_string())?;

    let http = reqwest::Client::new();
    let now = Utc::now().timestamp();

    while let Ok(Some(row)) = rows.next().await {
        let att_id: String = row.get(0).unwrap_or_default();
        let msg_id: String = row.get(1).unwrap_or_default();
        let filename: String = row.get(2).unwrap_or_else(|_| "attachment".into());
        let content_type: String = row.get(3).unwrap_or_else(|_| "application/octet-stream".into());
        let prov_att_id: String = row.get(4).unwrap_or_default();
        let prov_msg_id: String = row.get(5).unwrap_or_default();
        let mb_kind: String = row.get(6).unwrap_or_default();
        let conn_id_opt: Option<String> = row.get(7).unwrap_or(None);
        let declared_size: i64 = row.get(8).unwrap_or(0);

        if is_blocked_executable_attachment(&filename, &content_type) {
            report.skipped_executable += 1;
            continue;
        }
        if declared_size > AUTO_FILE_MAX_BYTES_PER_FILE as i64 {
            report.skipped_oversize += 1;
            continue;
        }
        if filed_today >= daily_cap || filed_bytes_today + declared_size.max(0) > daily_bytes_cap {
            report.skipped_daily_cap += 1;
            continue;
        }

        let mut remote_oversize = false;
        let bytes_opt: Option<Vec<u8>> = if prov_att_id.starts_with("http://") || prov_att_id.starts_with("https://") {
            match http.get(&prov_att_id).send().await {
                Ok(resp) if resp.status().is_success() => {
                    if resp.content_length().is_some_and(|len| len > AUTO_FILE_MAX_BYTES_PER_FILE as u64) {
                        remote_oversize = true;
                        None
                    } else {
                        resp.bytes().await.ok().map(|b| b.to_vec())
                    }
                }
                _ => None,
            }
        } else if let Some(cid) = conn_id_opt.as_deref() {
            if let Ok(comp_creds) = crate::commands::composio_integration::resolve_composio_child_credentials(conn, profile_id, cid).await {
                if mb_kind == "gmail" {
                    let ep = format!(
                        "https://gmail.googleapis.com/gmail/v1/users/me/messages/{}/attachments/{}",
                        urlencoding::encode(&prov_msg_id),
                        urlencoding::encode(&prov_att_id)
                    );
                    if let Ok(val) = crate::commands::composio_integration::composio_proxy_request(
                        &comp_creds.api_key,
                        &comp_creds.connected_account_id,
                        comp_creds.composio_user_id.as_deref(),
                        &ep,
                        "GET",
                        None,
                    ).await {
                        val["data"].as_str().and_then(|d| {
                            base64::engine::general_purpose::URL_SAFE_NO_PAD
                                .decode(d)
                                .or_else(|_| base64::engine::general_purpose::URL_SAFE.decode(d))
                                .ok()
                        })
                    } else {
                        None
                    }
                } else if mb_kind == "outlook" {
                    let ep = format!(
                        "https://graph.microsoft.com/v1.0/me/messages/{}/attachments/{}",
                        urlencoding::encode(&prov_msg_id),
                        urlencoding::encode(&prov_att_id)
                    );
                    if let Ok(val) = crate::commands::composio_integration::composio_proxy_request(
                        &comp_creds.api_key,
                        &comp_creds.connected_account_id,
                        comp_creds.composio_user_id.as_deref(),
                        &ep,
                        "GET",
                        None,
                    ).await {
                        val["contentBytes"].as_str().and_then(|d| {
                            base64::engine::general_purpose::STANDARD.decode(d).ok()
                        })
                    } else {
                        None
                    }
                } else {
                    None
                }
            } else {
                None
            }
        } else {
            None
        };

        if remote_oversize {
            report.skipped_oversize += 1;
            continue;
        }
        let Some(bytes) = bytes_opt else { continue; };
        if bytes.len() > AUTO_FILE_MAX_BYTES_PER_FILE {
            report.skipped_oversize += 1;
            continue;
        }
        if filed_bytes_today + (bytes.len() as i64) > daily_bytes_cap {
            report.skipped_daily_cap += 1;
            continue;
        }

        let safe_msg = sanitize_r2_path_segment(&msg_id, "msg");
        let safe_att = sanitize_r2_path_segment(&att_id, "att");
        let safe_name = sanitize_r2_attachment_filename(&filename);
        let att_key = format!("att/{safe_msg}/{safe_att}_{safe_name}");

        let target_bucket = if !creds.inbox_bucket.trim().is_empty() {
            &creds.inbox_bucket
        } else {
            &creds.media_bucket
        };
        let uploaded = put_r2_attachment_object_cf_at(
            &http,
            "https://api.cloudflare.com/client/v4",
            &creds,
            target_bucket,
            &att_key,
            &safe_name,
            &content_type,
            bytes.clone(),
        )
        .await;
        if !uploaded {
            continue;
        }

        let _ = conn
            .execute(
                "UPDATE inbox_attachments \
                 SET storage = 'r2', r2_key = ?1, size_bytes = ?2, updated_at = ?3 \
                 WHERE id = ?4 AND profile_id = ?5",
                turso_params![att_key, bytes.len() as i64, now, att_id, profile_id.to_string()],
            )
            .await;
        report.copied += 1;
        filed_today += 1;
        filed_bytes_today += bytes.len() as i64;
    }

    Ok(report)
}

// ── inbox_fire_automation_hook ────────────────────────────────────────────────
// P3: Automation app hook — fires a rule action of type 'automation_webhook'.
//
// When a rule's actions_json contains { "type": "automation_webhook", "url": "..." }
// this command POSTs the thread + message context to that URL as JSON.
// The user configures the URL in the rule editor (points to their own Worker,
// Make, Zapier, or any HTTPS endpoint).
//
// Payload:
//   { event: "inbox_rule_fired", rule_id, thread_id, mailbox_id,
//     from_addr, subject, snippet, fired_at }
//
// All commands gate on license + active profile.

#[tauri::command]
pub async fn inbox_fire_automation_hook(
    thread_id: String,
    rule_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<u16, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Fetch rule actions_json to get the webhook URL
    let mut rule_rows = conn
        .query(
            "SELECT actions_json FROM inbox_rules WHERE id = ? AND profile_id = ?",
            turso_params![rule_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let actions_json = match rule_rows.next().await {
        Ok(Some(row)) => row.get::<String>(0).unwrap_or_else(|_| "[]".into()),
        _ => return Err(format!("Rule {rule_id} not found")),
    };

    // Extract webhook URL from actions_json
    let actions: Vec<serde_json::Value> =
        serde_json::from_str(&actions_json).unwrap_or_default();

    let webhook_url = actions
        .iter()
        .find(|a| a.get("type").and_then(|v| v.as_str()) == Some("automation_webhook"))
        .and_then(|a| a.get("url"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or("Rule has no 'automation_webhook' action with a 'url' field")?;

    // 2. Fetch thread + latest message context (from_addr & snippet live on inbox_messages, not inbox_threads).
    // Respect screen_status hard gate: never fire automation webhooks on held/suspicious threads.
    let mut th_rows = conn
        .query(
            "SELECT t.mailbox_id, COALESCE(m.from_addr, ''), COALESCE(t.subject, m.subject), m.snippet, \
                    COALESCE(m.screen_status, 'unscreened') \
             FROM inbox_threads t \
             LEFT JOIN inbox_messages m ON m.id = ( \
                 SELECT id FROM inbox_messages \
                 WHERE thread_id = t.id AND profile_id = t.profile_id \
                 ORDER BY received_at DESC LIMIT 1 \
             ) \
             WHERE t.id = ?1 AND t.profile_id = ?2 LIMIT 1",
            turso_params![thread_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (mailbox_id, from_addr, subject, snippet, screen_status) = match th_rows.next().await {
        Ok(Some(row)) => (
            row.get::<String>(0).unwrap_or_default(),
            row.get::<String>(1).unwrap_or_default(),
            row.get::<Option<String>>(2).unwrap_or(None),
            row.get::<Option<String>>(3).unwrap_or(None),
            row.get::<String>(4).unwrap_or_else(|_| "unscreened".to_string()),
        ),
        _ => return Err(format!("Thread {thread_id} not found")),
    };
    if screen_status == "suspicious" || screen_status == "blocked" {
        return Err(format!(
            "Refusing to fire automation hook: thread {thread_id} has screen_status='{screen_status}'"
        ));
    }

    // 3. POST to webhook URL
    let now = Utc::now().timestamp();
    let payload = serde_json::json!({
        "event": "inbox_rule_fired",
        "rule_id": rule_id,
        "thread_id": thread_id,
        "mailbox_id": mailbox_id,
        "from_addr": from_addr,
        "subject": subject,
        "snippet": snippet,
        "fired_at": now,
        "profile_id": profile_id,
    });

    let http = reqwest::Client::new();
    let resp = http
        .post(&webhook_url)
        .header("Content-Type", "application/json")
        .header("User-Agent", "BusinessKit-Inbox/1.0")
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Webhook POST failed: {e}"))?;

    let status = resp.status().as_u16();
    if status >= 400 {
        eprintln!("[inbox_fire_automation_hook] Webhook returned HTTP {status} for rule={rule_id}");
    }

    Ok(status)
}

// ── Generic IMAP sync + Custom IMAP/SMTP connect ──────────────────────────────

async fn sync_imap_mailbox(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    mailbox_id: &str,
    mailbox_addr: &str,
    imap_conn_id: &str,
) -> Result<i64, String> {
    use mail_parser::MessageParser;

    let mut c_rows = conn
        .query(
            "SELECT url, username, password FROM connections WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            turso_params![imap_conn_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (imap_url, username, pass_enc) = match c_rows.next().await {
        Ok(Some(r)) => (
            r.get::<String>(0).unwrap_or_default(),
            r.get::<String>(1).unwrap_or_default(),
            r.get::<String>(2).unwrap_or_default(),
        ),
        _ => return Err(format!("IMAP connection {imap_conn_id} not found")),
    };

    let (host, port): (String, u16) = {
        let mut parts = imap_url.splitn(2, ':');
        let h = parts.next().unwrap_or("").trim().to_string();
        let p = parts.next().and_then(|s| s.trim().parse::<u16>().ok()).unwrap_or(993);
        if h.is_empty() {
            return Err("IMAP host is empty".to_string());
        }
        (h, p)
    };

    let enc_secret = crate::commands::settings::get_secret();
    let password = crate::vault::decrypt(&pass_enc, &enc_secret, profile_id)
        .map_err(|e| format!("Failed to decrypt IMAP password: {e}"))?;

    // Collect already synced UIDs so we only download new messages
    let mut known_uids = std::collections::HashSet::new();
    if let Ok(mut existing) = conn
        .query(
            "SELECT provider_message_id FROM inbox_messages WHERE source_mailbox_id = ?1 AND profile_id = ?2",
            turso_params![mailbox_id.to_string(), profile_id.to_string()],
        )
        .await
    {
        while let Ok(Some(r)) = existing.next().await {
            if let Ok(pid) = r.get::<String>(0) {
                if let Some(uid) = pid.strip_prefix("imap:") {
                    known_uids.insert(uid.to_string());
                }
            }
        }
    }

    let fetched = super::imap::fetch_recent_imap_messages(
        &host,
        port,
        &username,
        &password,
        &known_uids,
        35,
    )
    .await?;

    let mut processed: i64 = 0;
    for item in fetched {
        let Some(parsed) = MessageParser::default().parse(&item.raw_eml) else {
            continue;
        };

        let from_addr = parsed
            .from()
            .and_then(|a| a.first())
            .and_then(|a| a.address())
            .unwrap_or("")
            .trim()
            .to_lowercase();
        let from_name = parsed
            .from()
            .and_then(|a| a.first())
            .and_then(|a| a.name())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let to_vec: Vec<String> = parsed
            .to()
            .map(|list| {
                list.iter()
                    .filter_map(|a| a.address().map(|e| e.trim().to_lowercase()))
                    .collect()
            })
            .unwrap_or_default();
        let to_addrs_json = serde_json::to_string(&to_vec).unwrap_or_else(|_| "[]".into());

        let cc_vec: Vec<String> = parsed
            .cc()
            .map(|list| {
                list.iter()
                    .filter_map(|a| a.address().map(|e| e.trim().to_lowercase()))
                    .collect()
            })
            .unwrap_or_default();
        let cc_addrs_json = if cc_vec.is_empty() {
            None
        } else {
            Some(serde_json::to_string(&cc_vec).unwrap_or_else(|_| "[]".into()))
        };

        let subject = parsed.subject().map(|s| s.to_string());
        let msg_id_hdr = parsed.message_id().map(|s| format!("<{}>", s.trim_matches(|c| c == '<' || c == '>')));
        let in_reply_to = parsed.in_reply_to().as_text().map(|s| s.to_string());
        let refs_hdr = parsed.references().as_text().map(|s| s.to_string());
        let received_at = parsed
            .date()
            .map(|d| d.to_timestamp())
            .unwrap_or_else(|| Utc::now().timestamp());

        let body_text = parsed.body_text(0).map(|s| s.to_string());
        let body_html = parsed.body_html(0).map(|s| s.to_string());
        let snippet = body_text
            .as_deref()
            .map(|t| t.chars().take(180).collect::<String>())
            .or_else(|| subject.clone());

        let is_out = !from_addr.is_empty() && from_addr.eq_ignore_ascii_case(mailbox_addr);
        let direction = if is_out { "out" } else { "in" };
        let author = if is_out { "human" } else { "external" };

        let thread_key = in_reply_to
            .as_deref()
            .map(|s| s.trim_matches(|c| c == '<' || c == '>').to_string())
            .filter(|s| !s.is_empty())
            .or_else(|| {
                refs_hdr
                    .as_deref()
                    .and_then(|s| s.split_whitespace().next())
                    .map(|s| s.trim_matches(|c| c == '<' || c == '>').to_string())
                    .filter(|s| !s.is_empty())
            })
            .or_else(|| {
                parsed
                    .message_id()
                    .map(|s| s.trim_matches(|c| c == '<' || c == '>').to_string())
                    .filter(|s| !s.is_empty())
            })
            .unwrap_or_else(|| format!("imap_thr_{}", item.uid));

        let labels_json = if is_out { "[\"SENT\"]" } else { "[\"INBOX\",\"CATEGORY_PERSONAL\"]" };
        let provider_msg_id = format!("imap:{}", item.uid);

        if let Some(inserted_msg_id) = upsert_synced_thread_and_message(
            conn,
            profile_id,
            mailbox_id,
            &thread_key,
            &provider_msg_id,
            msg_id_hdr,
            in_reply_to,
            refs_hdr,
            direction,
            author,
            &from_addr,
            from_name,
            &to_addrs_json,
            cc_addrs_json,
            subject,
            snippet,
            body_text,
            body_html,
            labels_json,
            if item.is_read { 1 } else { 0 },
            received_at,
        )
        .await?
        {
            if parsed.attachment_count() > 0 {
                if let Ok(r2_creds) = resolve_hosted_r2_creds(conn, profile_id, None).await {
                    let http_att = reqwest::Client::new();
                    let _ = upload_mime_parts_to_r2(
                        conn,
                        profile_id,
                        &inserted_msg_id,
                        &parsed,
                        &http_att,
                        &r2_creds,
                        Utc::now().timestamp(),
                    )
                    .await;
                }
            }
            processed += 1;
        }
    }

    Ok(processed)
}

#[tauri::command]
pub async fn inbox_connect_custom_imap(
    email: String,
    display_name: Option<String>,
    imap_host: String,
    imap_port: Option<u16>,
    smtp_host: String,
    smtp_port: Option<u16>,
    username: Option<String>,
    password: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<crate::commands::inbox::mailboxes::InboxMailbox, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let email_lower = email.trim().to_lowercase();
    if !email_lower.contains('@') {
        return Err("Enter a valid email address.".to_string());
    }
    let imap_host = imap_host.trim().to_string();
    let smtp_host = smtp_host.trim().to_string();
    if imap_host.is_empty() || smtp_host.is_empty() {
        return Err("Both IMAP host and SMTP host are required.".to_string());
    }
    if password.is_empty() {
        return Err("Password or app password is required.".to_string());
    }

    let imap_p = imap_port.unwrap_or(993);
    let smtp_p = smtp_port.unwrap_or(587);
    let login_user = username
        .map(|u| u.trim().to_string())
        .filter(|u| !u.is_empty())
        .unwrap_or_else(|| email_lower.clone());

    // 1. Verify real IMAP login over TLS before saving
    super::imap::verify_imap_login(&imap_host, imap_p, &login_user, &password).await?;

    // 2. Encrypt credentials
    let enc_secret = crate::commands::settings::get_secret();
    let enc_password = crate::vault::encrypt(&password, &enc_secret, &profile_id)
        .map_err(|e| format!("Failed to encrypt password: {e}"))?;

    let now = Utc::now().timestamp();
    let new_id = || uuid::Uuid::new_v4().to_string();

    let imap_conn_id = new_id();
    let imap_url = format!("{imap_host}:{imap_p}");
    conn.execute(
        "INSERT INTO connections \
         (id, profile_id, name, service, external_profile_id, client_id, \
          client_secret, url, username, password, is_active, is_verified, \
          extra, created_at, updated_at) \
         VALUES (?, ?, ?, 'imap_custom', ?, ?, ?, ?, ?, ?, 1, 1, '{}', ?, ?)",
        turso_params![
            imap_conn_id.clone(),
            profile_id.clone(),
            format!("IMAP – {email_lower}"),
            email_lower.clone(),
            login_user.clone(),
            enc_password.clone(),
            imap_url,
            login_user.clone(),
            enc_password.clone(),
            now,
            now
        ],
    )
    .await
    .map_err(|e| format!("Failed to save IMAP connection: {e}"))?;

    let smtp_conn_id = new_id();
    let smtp_url = format!("{smtp_host}:{smtp_p}");
    conn.execute(
        "INSERT INTO connections \
         (id, profile_id, name, service, external_profile_id, client_id, \
          client_secret, url, username, password, is_active, is_verified, \
          extra, created_at, updated_at) \
         VALUES (?, ?, ?, 'smtp_custom', ?, ?, ?, ?, ?, ?, 1, 1, '{}', ?, ?)",
        turso_params![
            smtp_conn_id.clone(),
            profile_id.clone(),
            format!("SMTP – {email_lower}"),
            email_lower.clone(),
            login_user.clone(),
            enc_password.clone(),
            smtp_url,
            login_user,
            enc_password,
            now,
            now
        ],
    )
    .await
    .map_err(|e| format!("Failed to save SMTP connection: {e}"))?;

    let mb_id = new_id();
    let disp = display_name.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    conn.execute(
        "INSERT INTO inbox_mailboxes \
         (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, \
          address, display_name, connection_id, send_provider, send_connection_id, \
          daily_send_cap, is_active, created_at, updated_at) \
         VALUES (?, ?, 'hosted', 'general', 'draft', 'open', 'open', \
                 ?, ?, ?, 'smtp', ?, 100, 1, ?, ?)",
        turso_params![
            mb_id.clone(),
            profile_id.clone(),
            email_lower,
            disp,
            imap_conn_id,
            smtp_conn_id,
            now,
            now
        ],
    )
    .await
    .map_err(|e| format!("Failed to create mailbox: {e}"))?;

    let mut out_rows = conn
        .query(
            &format!("{MB_SELECT} WHERE id = ?1 AND profile_id = ?2 LIMIT 1"),
            turso_params![mb_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    match out_rows.next().await {
        Ok(Some(row)) => Ok(row_to_mailbox(&row)),
        _ => Err("Mailbox created but failed to load".to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    #[tokio::test]
    async fn test_put_and_delete_r2_object_cf_at_with_mock_server() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let handle = tokio::spawn(async move {
            let mut recorded = Vec::new();
            for status in [200u16, 200u16, 404u16] {
                let (mut sock, _) = listener.accept().await.unwrap();
                let mut buf = [0u8; 4096];
                let n = sock.read(&mut buf).await.unwrap_or(0);
                let req = String::from_utf8_lossy(&buf[..n]).to_string();
                let first_line = req.lines().next().unwrap_or("").to_string();
                let has_bearer = req.to_lowercase().contains("authorization: bearer cf_tok_123");
                let has_empty_xauth = req.to_lowercase().contains("x-auth-key:");
                recorded.push((first_line, has_bearer, has_empty_xauth));
                let reply = format!(
                    "HTTP/1.1 {status} OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nOK"
                );
                let _ = sock.write_all(reply.as_bytes()).await;
            }
            recorded
        });

        let http = reqwest::Client::new();
        let base = format!("http://{addr}");
        let creds = HostedR2Creds {
            access_key: String::new(),
            bearer_token: "cf_tok_123".to_string(),
            account_id: "acc_xyz".to_string(),
            inbox_bucket: "businesskit-inbox".to_string(),
            media_bucket: "businesskit-media".to_string(),
        };

        assert!(put_r2_object_cf_at(&http, &base, &creds, &creds.media_bucket, "att/m1/000_doc.pdf", "application/pdf", b"PDF".to_vec()).await);
        assert!(delete_r2_object_cf_at(&http, &base, &creds, &creds.inbox_bucket, "raw/m1.eml").await);
        // 404 on DELETE is also treated as cleanly removed
        assert!(delete_r2_object_cf_at(&http, &base, &creds, &creds.inbox_bucket, "raw/missing.eml").await);

        let recorded = handle.await.unwrap();
        assert_eq!(recorded.len(), 3);
        assert!(recorded[0].0.starts_with("PUT /accounts/acc_xyz/r2/buckets/businesskit-media/objects/att/m1/000_doc.pdf "));
        assert!(recorded[0].1 && !recorded[0].2, "bearer auth set and no stray empty X-Auth-Key");
        assert!(recorded[1].0.starts_with("DELETE /accounts/acc_xyz/r2/buckets/businesskit-inbox/objects/raw/m1.eml "));
    }

    #[test]
    fn test_multipart_eml_parse_and_clean_html() {
        use mail_parser::MessageParser;
        let raw_eml = concat!(
            "From: Alice <alice@example.com>\r\n",
            "To: hello@downloadhindibooks.com\r\n",
            "Subject: Invoice\r\n",
            "MIME-Version: 1.0\r\n",
            "Content-Type: multipart/mixed; boundary=\"B1\"\r\n\r\n",
            "--B1\r\n",
            "Content-Type: text/html; charset=utf-8\r\n\r\n",
            "<p>Hello</p><script>alert(1)</script>\r\n",
            "--B1\r\n",
            "Content-Type: text/plain; name=\"note.txt\"\r\n",
            "Content-Disposition: attachment; filename=\"note.txt\"\r\n\r\n",
            "attachment-body\r\n",
            "--B1--\r\n"
        );
        let parsed = MessageParser::default().parse(raw_eml.as_bytes()).unwrap();
        let html = clean_email_html(&parsed.body_html(0).unwrap());
        assert!(html.contains("<p>Hello</p>") && !html.contains("<script>"));
        let atts: Vec<_> = parsed.attachments().collect();
        assert_eq!(atts.len(), 1);
        assert_eq!(atts[0].contents(), b"attachment-body");
    }

    #[test]
    fn test_build_lettre_email_mime_and_attachment() {
        let msg = InboxMessage {
            id: "msg_1".into(),
            profile_id: "prof_1".into(),
            thread_id: Some("thr_1".into()),
            mailbox_id: "mb_1".into(),
            source_mailbox_id: "mb_1".into(),
            user_id: None,
            staff_id: None,
            updated_by: None,
            replied_by: None,
            provider_message_id: "msg_1".into(),
            message_id_header: None,
            in_reply_to: Some("<orig@example.com>".into()),
            references_header: None,
            direction: "out".into(),
            author: "human".into(),
            from_addr: "hello@downloadhindibooks.com".into(),
            from_name: Some("Support".into()),
            to_addrs: r#"["buyer@example.com"]"#.into(),
            cc_addrs: Some(r#"["cc@example.com"]"#.into()),
            subject: Some("Order #123".into()),
            snippet: Some("Hi".into()),
            body_text: Some("Hi".into()),
            body_html: Some("<p>Hi there</p>".into()),
            body_status: "ready".into(),
            raw_r2_key: None,
            send_status: Some("draft".into()),
            send_after: None,
            send_error: None,
            screen_status: "clean".into(),
            is_read: 1,
            has_attachments: 1,
            contact_id: None,
            received_at: 0,
            created_at: 0,
        };
        let mb = InboxMailbox {
            id: "mb_1".into(),
            profile_id: "prof_1".into(),
            user_id: None,
            staff_id: None,
            updated_by: None,
            kind: "hosted".into(),
            purpose: "general".into(),
            agent_access: "draft".into(),
            inbound_policy: "open".into(),
            outbound_policy: "open".into(),
            address: "hello@downloadhindibooks.com".into(),
            display_name: Some("Support".into()),
            connection_id: None,
            send_provider: "ses".into(),
            send_connection_id: None,
            forward_to_mailbox_id: None,
            sync_cursor: None,
            daily_send_cap: 100,
            is_active: 1,
            created_at: 0,
            updated_at: 0,
        };
        let email = build_lettre_email(
            &msg,
            &mb,
            vec![("receipt.pdf".into(), "application/pdf".into(), b"%PDF".to_vec())],
        )
        .unwrap();
        let raw = String::from_utf8_lossy(&email.formatted()).to_string();
        assert!(raw.contains("From: Support <hello@downloadhindibooks.com>"));
        assert!(raw.contains("To: buyer@example.com"));
        assert!(raw.contains("Cc: cc@example.com"));
        assert!(raw.contains("In-Reply-To: <orig@example.com>"));
        assert!(raw.contains("receipt.pdf"));
    }

    #[tokio::test]
    async fn test_send_cf_email_at_payload_and_errors() {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let handle = tokio::spawn(async move {
            let mut captured = Vec::new();
            for (status, body) in [
                (200u16, r#"{"success":true,"result":{"message_id":"cf_msg_99"}}"#),
                (403u16, r#"{"success":false,"errors":[{"message":"Upgrade to Workers Paid to send to any recipient"}]}"#),
            ] {
                let (mut sock, _) = listener.accept().await.unwrap();
                let mut buf = [0u8; 8192];
                let n = sock.read(&mut buf).await.unwrap_or(0);
                let req = String::from_utf8_lossy(&buf[..n]).to_string();
                captured.push(req);
                let reply = format!(
                    "HTTP/1.1 {status} OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                );
                let _ = sock.write_all(reply.as_bytes()).await;
            }
            captured
        });

        let msg = InboxMessage {
            id: "m1".into(),
            profile_id: "p1".into(),
            thread_id: None,
            mailbox_id: "mb1".into(),
            source_mailbox_id: "mb1".into(),
            user_id: None,
            staff_id: None,
            updated_by: None,
            replied_by: None,
            provider_message_id: "m1".into(),
            message_id_header: None,
            in_reply_to: None,
            references_header: None,
            direction: "out".into(),
            author: "human".into(),
            from_addr: "hello@downloadhindibooks.com".into(),
            from_name: Some("Books".into()),
            to_addrs: r#"["user@example.com"]"#.into(),
            cc_addrs: None,
            subject: Some("Welcome".into()),
            snippet: None,
            body_text: Some("Welcome!".into()),
            body_html: Some("<p>Welcome!</p>".into()),
            body_status: "ready".into(),
            raw_r2_key: None,
            send_status: Some("draft".into()),
            send_after: None,
            send_error: None,
            screen_status: "clean".into(),
            is_read: 1,
            has_attachments: 1,
            contact_id: None,
            received_at: 0,
            created_at: 0,
        };
        let mb = InboxMailbox {
            id: "mb1".into(),
            profile_id: "p1".into(),
            user_id: None,
            staff_id: None,
            updated_by: None,
            kind: "hosted".into(),
            purpose: "general".into(),
            agent_access: "draft".into(),
            inbound_policy: "open".into(),
            outbound_policy: "open".into(),
            address: "hello@downloadhindibooks.com".into(),
            display_name: Some("Books".into()),
            connection_id: None,
            send_provider: "cf_email".into(),
            send_connection_id: None,
            forward_to_mailbox_id: None,
            sync_cursor: None,
            daily_send_cap: 100,
            is_active: 1,
            created_at: 0,
            updated_at: 0,
        };

        let http = reqwest::Client::new();
        let base = format!("http://{addr}");
        let ok_id = send_cf_email_at(
            &http,
            &base,
            "acc_1",
            "tok_1",
            &msg,
            &mb,
            vec![("hi.txt".into(), "text/plain".into(), b"hi".to_vec())],
        )
        .await
        .unwrap();
        assert_eq!(ok_id.as_deref(), Some("cf_msg_99"));

        let err = send_cf_email_at(&http, &base, "acc_1", "tok_1", &msg, &mb, Vec::new())
            .await
            .unwrap_err();
        assert!(err.contains("Workers Paid"));

        let reqs = handle.await.unwrap();
        assert!(reqs[0].starts_with("POST /accounts/acc_1/email/sending/send "));
        assert!(reqs[0].contains("\"filename\":\"hi.txt\""));
    }

    #[test]
    fn test_resolve_sending_domain_handles_apex_and_subdomain() {
        assert_eq!(resolve_sending_domain("downloadhindibooks.com", None), "downloadhindibooks.com");
        assert_eq!(resolve_sending_domain("downloadhindibooks.com", Some("  ")), "downloadhindibooks.com");
        assert_eq!(resolve_sending_domain("downloadhindibooks.com", Some("mail")), "mail.downloadhindibooks.com");
        assert_eq!(resolve_sending_domain("downloadhindibooks.com", Some(".mail")), "mail.downloadhindibooks.com");
        assert_eq!(resolve_sending_domain("downloadhindibooks.com", Some("mail.downloadhindibooks.com")), "mail.downloadhindibooks.com");
    }

    #[test]
    fn test_gmail_headers_match_alias_filters_strictly() {
        let matched = vec![
            serde_json::json!({ "name": "From", "value": "Client <client@example.com>" }),
            serde_json::json!({ "name": "To", "value": "\"Kumar\" <Kumar@BusinessKit.io>, other@gmail.com" }),
            serde_json::json!({ "name": "Delivered-To", "value": "kaushalonly48@gmail.com" }),
        ];
        assert!(gmail_headers_match_alias(&matched, "kumar@businesskit.io"));

        let sent_from_alias = vec![
            serde_json::json!({ "name": "From", "value": "kumar@businesskit.io" }),
            serde_json::json!({ "name": "To", "value": "lead@acme.com" }),
        ];
        assert!(gmail_headers_match_alias(&sent_from_alias, "kumar@businesskit.io"));

        let personal_gmail = vec![
            serde_json::json!({ "name": "From", "value": "Friend <friend@example.com>" }),
            serde_json::json!({ "name": "To", "value": "kaushalonly48@gmail.com" }),
            serde_json::json!({ "name": "Subject", "value": "Did you talk to kumar@businesskit.io?" }),
        ];
        assert!(!gmail_headers_match_alias(&personal_gmail, "kumar@businesskit.io"));

        let prefix_trick = vec![
            serde_json::json!({ "name": "To", "value": "notkumar@businesskit.io" }),
        ];
        assert!(!gmail_headers_match_alias(&prefix_trick, "kumar@businesskit.io"));
    }

    #[test]
    fn test_should_skip_llm_prefilter() {
        assert!(should_skip_llm_prefilter("noreply@stripe.com", "Receipt", "[\"INBOX\"]", false, "clean"));
        assert!(should_skip_llm_prefilter("hello@acme.com", "List-Unsubscribe: <mailto:...>", "[\"INBOX\"]", false, "clean"));
        assert!(should_skip_llm_prefilter("hello@acme.com", "Promo", "[\"INBOX\",\"CATEGORY_PROMOTIONS\"]", false, "clean"));
        assert!(should_skip_llm_prefilter("hello@acme.com", "VIP", "[\"INBOX\"]", true, "clean"));
        assert!(should_skip_llm_prefilter("hello@acme.com", "Phishing", "[\"INBOX\"]", false, "suspicious"));
        assert!(!should_skip_llm_prefilter("buyer@client.com", "Quote request for 50 units", "[\"INBOX\",\"CATEGORY_PRIMARY\"]", false, "clean"));
    }

    #[test]
    fn test_validate_safe_https_url_blocks_private_and_http() {
        assert!(validate_safe_https_url("http://example.com/unsub").is_err());
        assert!(validate_safe_https_url("https://user:pass@example.com/unsub").is_err());
        assert!(validate_safe_https_url("https://localhost/unsub").is_err());
        assert!(validate_safe_https_url("https://127.0.0.1/unsub").is_err());
        assert!(validate_safe_https_url("https://169.254.169.254/latest/meta-data/").is_err());
        assert!(validate_safe_https_url("https://10.0.0.5/unsub").is_err());
        assert!(validate_safe_https_url("https://192.168.1.10/unsub").is_err());
        assert!(validate_safe_https_url("https://[::1]/unsub").is_err());
        assert!(validate_safe_https_url("https://93.184.216.34/unsub?token=abc").is_ok());
    }

    #[test]
    fn test_apply_sensitive_data_gate_redact_and_block() {
        let ssn_sample = "Customer SSN 123-45-6789 and key sk-ant-api03-abcdef1234567890";
        let redacted = apply_sensitive_data_gate("redact", ssn_sample).unwrap();
        assert!(redacted.contains("[REDACTED_SSN]"));
        assert!(redacted.contains("[REDACTED_SECRET]"));
        assert!(!redacted.contains("123-45-6789"));

        assert!(apply_sensitive_data_gate("block", ssn_sample).is_err());
        assert_eq!(apply_sensitive_data_gate("off", ssn_sample).unwrap(), ssn_sample);
        assert_eq!(
            apply_sensitive_data_gate("block", "Please send quote for 5 units.").unwrap(),
            "Please send quote for 5 units."
        );
    }

    #[tokio::test]
    async fn test_propagate_thread_inbox_label_with_mock_server() {
        use crate::commands::agents::tools::inbox::contract_tests::{
            setup_provisioned_conn, start_sqlite_pipeline_server,
        };
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let handle = tokio::spawn(async move {
            let (mut sock, _) = listener.accept().await.unwrap();
            let mut buf = [0u8; 4096];
            let n = sock.read(&mut buf).await.unwrap_or(0);
            let req = String::from_utf8_lossy(&buf[..n]).to_string();
            let body = r#"{"id":"gm_th_1","labelIds":[]}"#;
            let reply = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = sock.write_all(reply.as_bytes()).await;
            vec![req]
        });

        let srv = start_sqlite_pipeline_server();
        let conn = setup_provisioned_conn(&srv).await;
        let now = Utc::now().timestamp();
        conn.execute(
            "INSERT INTO inbox_mailboxes (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, address, connection_id, send_provider, daily_send_cap, is_active, created_at, updated_at)
             VALUES ('mb_gm', 'p1', 'gmail', 'general', 'draft', 'open', 'open', 'me@gmail.com', 'conn_gm', 'provider', 50, 1, ?1, ?1)",
            turso_params![now],
        ).await.unwrap();
        conn.execute(
            "INSERT INTO inbox_threads (id, profile_id, mailbox_id, thread_key, subject, last_message_at, message_count, is_unread, state, labels_json, created_at, updated_at)
             VALUES ('th_gm', 'p1', 'mb_gm', 'gm_th_1', 'Test', ?1, 1, 0, 'done', '[]', ?1, ?1)",
            turso_params![now],
        ).await.unwrap();

        let base = format!("http://{addr}");
        propagate_thread_inbox_label_with_api(
            &conn,
            "p1",
            "th_gm",
            true,
            &base,
            &base,
            Some(("k", "ca", None)),
        )
        .await
        .unwrap();

        let reqs = handle.await.unwrap();
        assert!(reqs[0].starts_with("POST /gmail/v1/users/me/threads/gm_th_1/modify "));
        assert!(reqs[0].contains("removeLabelIds"));
        assert!(reqs[0].contains("INBOX"));
    }

    #[test]
    fn test_auto_file_filename_sanitization_and_executable_blocklist() {
        assert_eq!(sanitize_r2_attachment_filename("../../x"), "x");
        assert_eq!(sanitize_r2_attachment_filename("..\\..\\evil.exe"), "evil.exe");
        assert_eq!(sanitize_r2_attachment_filename("../../"), "attachment");
        assert_eq!(sanitize_r2_attachment_filename("sub/folder/my..invoice..pdf"), "my_invoice_pdf");
        assert_eq!(sanitize_r2_path_segment("../msg/1", "msg"), "msg_1");

        assert!(is_blocked_executable_attachment("payload.exe", "application/octet-stream"));
        assert!(is_blocked_executable_attachment("install.dmg", "application/octet-stream"));
        assert!(is_blocked_executable_attachment("script.ps1", "text/plain"));
        assert!(is_blocked_executable_attachment("macro.xlsm", "application/octet-stream"));
        assert!(is_blocked_executable_attachment("archive.zip", "application/zip"));
        assert!(is_blocked_executable_attachment("vector.svg", "image/svg+xml"));
        assert!(is_blocked_executable_attachment("phish.html", "text/html"));
        assert!(is_blocked_executable_attachment("readme.txt", "application/x-msdownload"));
        assert!(!is_blocked_executable_attachment("invoice.pdf", "application/pdf"));
        assert!(!is_blocked_executable_attachment("logo.png", "image/png"));
        assert_eq!(safe_download_content_type("image/svg+xml", "vector.svg"), "application/octet-stream");
        assert_eq!(safe_download_content_type("text/html; charset=utf-8", "phish.html"), "application/octet-stream");
        assert_eq!(safe_download_content_type("application/pdf", "invoice.pdf"), "application/pdf");
    }

    #[tokio::test]
    async fn test_enforce_outbound_send_gates_and_auto_file_caps() {
        use crate::commands::agents::tools::inbox::contract_tests::{
            setup_provisioned_conn, start_sqlite_pipeline_server,
        };
        let srv = start_sqlite_pipeline_server();
        let conn = setup_provisioned_conn(&srv).await;
        let profile = "prof_gates";
        let now = Utc::now().timestamp();

        // Agent mailbox with send_auto + allowlist + daily_send_cap=1
        conn.execute(
            "INSERT INTO inbox_mailboxes (id, profile_id, kind, purpose, agent_access, inbound_policy, outbound_policy, address, send_provider, daily_send_cap, is_active, created_at, updated_at)
             VALUES ('mb_ag', ?1, 'hosted', 'agent', 'send_auto', 'open', 'allowlist', 'bot@acme.com', 'ses', 1, 1, ?2, ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        conn.execute(
            "INSERT INTO inbox_address_rules (id, profile_id, mailbox_id, pattern, direction, action, reason, source, created_at)
             VALUES ('ar_allow', ?1, 'mb_ag', '*@allowed.io', 'out', 'allow', 'manual', 'manual', ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        conn.execute(
            "INSERT INTO inbox_address_rules (id, profile_id, mailbox_id, pattern, direction, action, reason, source, created_at)
             VALUES ('ar_block', ?1, 'mb_ag', 'blocked@allowed.io', 'out', 'block', 'bounce', 'ses', ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();

        let mb_rows = conn.query(&format!("{MB_SELECT} WHERE id = 'mb_ag'"), turso_params![]).await.unwrap();
        let mut mb_rows = mb_rows;
        let mb = row_to_mailbox(&mb_rows.next().await.unwrap().unwrap());

        let base_msg = |id: &str, to: &str, author: &str| InboxMessage {
            id: id.into(),
            profile_id: profile.into(),
            thread_id: Some("th_1".into()),
            mailbox_id: "mb_ag".into(),
            source_mailbox_id: "mb_ag".into(),
            user_id: None,
            staff_id: None,
            updated_by: None,
            replied_by: None,
            provider_message_id: id.into(),
            message_id_header: None,
            in_reply_to: None,
            references_header: None,
            direction: "out".into(),
            author: author.into(),
            from_addr: "bot@acme.com".into(),
            from_name: None,
            to_addrs: serde_json::json!([to]).to_string(),
            cc_addrs: None,
            subject: Some("Hi".into()),
            snippet: None,
            body_text: Some("Body".into()),
            body_html: None,
            body_status: "ready".into(),
            raw_r2_key: None,
            send_status: Some("scheduled".into()),
            send_after: Some(now - 5),
            send_error: None,
            screen_status: "clean".into(),
            is_read: 1,
            has_attachments: 0,
            contact_id: None,
            received_at: now,
            created_at: now,
        };

        // 1. Non-allowlisted recipient rejected
        let unlisted = base_msg("m_unlisted", "stranger@other.io", "agent");
        assert!(enforce_outbound_send_gates(&conn, profile, &unlisted, &mb, true).await.is_err());

        // 2. Explicit block/suppression overrides allowlist
        let blocked = base_msg("m_blocked", "blocked@allowed.io", "agent");
        assert!(enforce_outbound_send_gates(&conn, profile, &blocked, &mb, true).await.is_err());

        // 3. Allowed recipient passes under cap
        let ok_msg = base_msg("m_ok", "ok@allowed.io", "agent");
        assert!(enforce_outbound_send_gates(&conn, profile, &ok_msg, &mb, true).await.is_ok());

        // 4. General/draft mailbox blocks unapproved agent scheduled send unless approved task exists
        let mut draft_mb = mb.clone();
        draft_mb.purpose = "general".into();
        draft_mb.agent_access = "draft".into();
        draft_mb.outbound_policy = "open".into();
        assert!(enforce_outbound_send_gates(&conn, profile, &ok_msg, &draft_mb, true).await.is_err());
        conn.execute(
            "INSERT INTO agent_tasks (id, agent_id, profile_id, title, status, task_type, source_id, created_at, updated_at)
             VALUES ('t_ok', 'inbox', ?1, 'Approved sched', 'completed', 'inbox_schedule_send', 'm_ok', ?2, ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        assert!(enforce_outbound_send_gates(&conn, profile, &ok_msg, &draft_mb, true).await.is_ok());

        // Human-scheduled AI draft (updated_by='human') also passes on general mailbox without re-requiring send_auto
        let mut human_sched = ok_msg.clone();
        human_sched.id = "m_human_sched".into();
        human_sched.updated_by = Some("human".into());
        assert!(enforce_outbound_send_gates(&conn, profile, &human_sched, &draft_mb, true).await.is_ok());

        // 5. Daily send cap enforced & actionable message
        conn.execute(
            "INSERT INTO inbox_messages (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, body_status, send_status, screen_status, is_read, has_attachments, received_at, created_at)
             VALUES ('m_sent_today', ?1, 'mb_ag', 'mb_ag', 'pm_sent_today', 'out', 'agent', 'bot@acme.com', '[\"ok@allowed.io\"]', 'ready', 'sent', 'clean', 1, 0, ?2, ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        let cap_err = enforce_outbound_send_gates(&conn, profile, &ok_msg, &mb, true).await.unwrap_err();
        assert!(cap_err.contains("Raise Daily Send Cap"));

        // 6. Auto-file caps: executable/zip skip, >10 MiB oversize skip, daily file/byte cap skip, never public R2 URL
        assert!(resolve_r2_attachment_url(&conn, profile, "att/m1/file.html").await.is_none());
        conn.execute(
            "INSERT INTO connections (id, profile_id, service, name, access_token, extra, is_active, created_at, updated_at)
             VALUES ('cf_conn', ?1, 'cloudflare', 'CF', 'tok', '{\"account_id\":\"acct\"}', 1, ?2, ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        crate::commands::agents::tools::crm::set_crm_config_val(&conn, profile, "inbox.auto_file_daily_cap", "5").await.unwrap();
        crate::commands::agents::tools::crm::set_crm_config_val(&conn, profile, "inbox.auto_file_daily_bytes", "1048576").await.unwrap();
        conn.execute(
            "INSERT INTO inbox_threads (id, profile_id, mailbox_id, thread_key, subject, category, state, last_message_at, message_count, is_unread, labels_json, created_at, updated_at)
             VALUES ('th_promo', ?1, 'mb_ag', 'tk_promo', 'Sale!', 'promotions', 'none', ?2, 1, 0, '[\"INBOX\",\"CATEGORY_PROMOTIONS\"]', ?2, ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        conn.execute(
            "INSERT INTO inbox_messages (id, profile_id, thread_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, body_status, screen_status, is_read, has_attachments, received_at, created_at)
             VALUES ('msg_promo', ?1, 'th_promo', 'mb_ag', 'mb_ag', 'pm_promo', 'in', 'external', 'news@promo.com', '[\"bot@acme.com\"]', 'ready', 'clean', 0, 1, ?2, ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        conn.execute(
            "INSERT INTO inbox_attachments (id, profile_id, message_id, filename, content_type, size_bytes, storage, provider_attachment_id, created_at)
             VALUES ('att_promo', ?1, 'msg_promo', 'flyer.pdf', 'application/pdf', 100, 'provider', 'pa_p', ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        // Background sweep (None) skips Promotions/Social/Forums completely
        let promo_sweep = copy_provider_attachments_to_r2_with_report(&conn, profile, None).await.unwrap();
        assert_eq!(promo_sweep.copied, 0);

        conn.execute(
            "INSERT INTO inbox_messages (id, profile_id, mailbox_id, source_mailbox_id, provider_message_id, direction, author, from_addr, to_addrs, body_status, screen_status, is_read, has_attachments, received_at, created_at)
             VALUES ('msg_af', ?1, 'mb_ag', 'mb_ag', 'pm_af', 'in', 'external', 'x@y.com', '[\"bot@acme.com\"]', 'ready', 'clean', 0, 1, ?2, ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        // Existing 1 MiB R2 attachment exhausts 1 MiB daily byte cap
        conn.execute(
            "INSERT INTO inbox_attachments (id, profile_id, message_id, filename, content_type, size_bytes, storage, r2_key, created_at, updated_at)
             VALUES ('att_done', ?1, 'msg_af', 'a.pdf', 'application/pdf', 1048576, 'r2', 'att/msg_af/a.pdf', ?2, ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        conn.execute(
            "INSERT INTO inbox_attachments (id, profile_id, message_id, filename, content_type, size_bytes, storage, provider_attachment_id, created_at)
             VALUES ('att_exe', ?1, 'msg_af', '../../bad.exe', 'application/x-msdownload', 100, 'provider', 'pa1', ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();
        conn.execute(
            "INSERT INTO inbox_attachments (id, profile_id, message_id, filename, content_type, size_bytes, storage, provider_attachment_id, created_at)
             VALUES ('att_big', ?1, 'msg_af', 'huge.pdf', 'application/pdf', ?3, 'provider', 'pa2', ?2)",
            turso_params![profile.to_string(), now, (AUTO_FILE_MAX_BYTES_PER_FILE as i64) + 1],
        ).await.unwrap();
        conn.execute(
            "INSERT INTO inbox_attachments (id, profile_id, message_id, filename, content_type, size_bytes, storage, provider_attachment_id, created_at)
             VALUES ('att_cap', ?1, 'msg_af', 'second.pdf', 'application/pdf', 100, 'provider', 'pa3', ?2)",
            turso_params![profile.to_string(), now],
        ).await.unwrap();

        let report = copy_provider_attachments_to_r2_with_report(&conn, profile, Some("msg_af")).await.unwrap();
        assert_eq!(report.skipped_executable, 1);
        assert_eq!(report.skipped_oversize, 1);
        assert_eq!(report.skipped_daily_cap, 1);
        assert_eq!(report.copied, 0);

        // 7. Signed R2 share links: default 7d, max 30d, attachment disposition + refuses provider attachments
        assert!(create_attachment_share_link_internal(&conn, profile, "att_promo", None).await.is_err());
        let fixed_now = chrono::DateTime::from_timestamp(1_765_000_000, 0).unwrap();
        let (u7, d7, exp7) = build_r2_presigned_get_url(
            "acct_123",
            "businesskit-inbox",
            "att/msg_af/report.html",
            "ak_test",
            "sk_test",
            "../../report.html",
            "text/html",
            None,
            fixed_now,
        ).unwrap();
        assert_eq!(d7, 7);
        assert_eq!(exp7, 1_765_000_000 + 7 * 86_400);
        assert!(u7.starts_with("https://acct_123.r2.cloudflarestorage.com/businesskit-inbox/att/msg_af/report.html?"));
        assert!(u7.contains("X-Amz-Expires=604800"));
        assert!(u7.contains("response-content-disposition=attachment"));
        assert!(u7.contains("response-content-type=application%2Foctet-stream"));
        assert!(u7.contains("X-Amz-Signature="));

        let (_u30, d30, _) = build_r2_presigned_get_url(
            "acct_123",
            "businesskit-inbox",
            "att/msg_af/a.pdf",
            "ak_test",
            "sk_test",
            "a.pdf",
            "application/pdf",
            Some(90),
            fixed_now,
        ).unwrap();
        assert_eq!(d30, 30);

        // 8. Gmail thread_key guard: local-/draft:/th_ keys never sent as Gmail threadId
        assert!(!is_valid_gmail_thread_key(""));
        assert!(!is_valid_gmail_thread_key("th_abc123"));
        assert!(!is_valid_gmail_thread_key("local-9f8e7d6c"));
        assert!(!is_valid_gmail_thread_key("draft:th_1234"));
        assert!(is_valid_gmail_thread_key("193a8f12bc34def0"));
        assert_eq!(encode_rfc2047_subject("Hello"), "Hello");
        assert!(encode_rfc2047_subject("Payment ₹500").starts_with("=?UTF-8?B?"));
    }
}

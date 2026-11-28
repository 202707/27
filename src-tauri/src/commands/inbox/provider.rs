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
        send_error:          row.get::<Option<String>>(27).unwrap_or(None),
        screen_status:       row.get::<String>(28).unwrap_or_else(|_| "unscreened".into()),
        is_read:             row.get::<i64>(29).unwrap_or(0),
        has_attachments:     row.get::<i64>(30).unwrap_or(0),
        received_at:         row.get::<i64>(31).unwrap_or(0),
        created_at:          row.get::<i64>(32).unwrap_or(0),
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
     screen_status, is_read, has_attachments, received_at, created_at \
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
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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

// ── inbox_setup_hosted_mailbox ────────────────────────────────────────────────
// Checks the Cloudflare zone for the given domain, verifies email routing is
// enabled, and returns a human-readable status string the UI can display.
// Steps: (1) find zone by domain name, (2) check email routing is enabled,
// (3) verify catch-all destination is configured. Does NOT deploy the Worker
// or create R2 bucket (P2) — those remain manual for now.

#[derive(Debug, Serialize)]
pub struct HostedSetupStatus {
    pub zone_found: bool,
    pub email_routing_enabled: bool,
    pub catch_all_configured: bool,
    pub zone_id: Option<String>,
    pub notes: String,
}

#[tauri::command]
pub async fn inbox_setup_hosted_mailbox(
    domain: String,
    _cf_account_id: String,
    cf_api_token: String,
    state: State<'_, Arc<AppState>>,
) -> Result<HostedSetupStatus, String> {
    state.require_license().await?;
    state.require_profile().await?;

    let http = crate::db::turso::create_shared_http_client();
    let domain = domain.trim().to_lowercase();

    // ── 1. Find zone by domain ────────────────────────────────────────────────
    let zones_url = format!(
        "https://api.cloudflare.com/client/v4/zones?name={}&status=active",
        domain
    );
    let zones_resp = http
        .get(&zones_url)
        .bearer_auth(&cf_api_token)
        .header("X-Auth-Email", "")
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

    if zone_id.is_none() {
        return Ok(HostedSetupStatus {
            zone_found: false,
            email_routing_enabled: false,
            catch_all_configured: false,
            zone_id: None,
            notes: format!("Zone for '{domain}' not found in your Cloudflare account. Add and activate the domain first."),
        });
    }

    let zone_id = zone_id.unwrap();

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

    let routing_enabled = routing_body["result"]["enabled"].as_bool().unwrap_or(false);

    if !routing_enabled {
        return Ok(HostedSetupStatus {
            zone_found: true,
            email_routing_enabled: false,
            catch_all_configured: false,
            zone_id: Some(zone_id),
            notes: "Cloudflare Email Routing is not enabled for this domain. Enable it in the Cloudflare dashboard under Email → Email Routing.".to_string(),
        });
    }

    // ── 3. Check catch-all rule exists ────────────────────────────────────────
    let rules_url = format!(
        "https://api.cloudflare.com/client/v4/zones/{}/email/routing/rules",
        zone_id
    );
    let rules_resp = http
        .get(&rules_url)
        .bearer_auth(&cf_api_token)
        .send()
        .await
        .map_err(|e| format!("CF routing rules API failed: {e}"))?;

    let rules_body: serde_json::Value = rules_resp.json().await
        .map_err(|e| format!("CF routing rules parse failed: {e}"))?;

    let catch_all = rules_body["result"]
        .as_array()
        .map(|arr| {
            arr.iter().any(|r| {
                r["matchers"]
                    .as_array()
                    .map(|m| m.iter().any(|x| x["type"].as_str() == Some("all")))
                    .unwrap_or(false)
            })
        })
        .unwrap_or(false);

    let notes = if catch_all {
        format!("✅ Domain '{domain}' is ready: Email Routing enabled, catch-all rule configured. Deploy the Email Worker (npx wrangler deploy --config wrangler.email.jsonc) to start receiving mail.")
    } else {
        format!("⚠️ Email Routing is enabled for '{domain}' but no catch-all rule found. Add a catch-all rule pointing to your Email Worker in the Cloudflare dashboard.")
    };

    Ok(HostedSetupStatus {
        zone_found: true,
        email_routing_enabled: true,
        catch_all_configured: catch_all,
        zone_id: Some(zone_id),
        notes,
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
    state: State<'_, Arc<AppState>>,
) -> Result<crate::commands::inbox::mailboxes::InboxMailbox, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<DnsCheckResult, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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

    // DKIM check (selector: mail._domainkey.<domain>)
    let dkim_domain = format!("mail._domainkey.{domain}");
    let dkim_ok = match resolver.txt_lookup(dkim_domain.clone()).await {
        Ok(txt) => {
            let found = txt.iter().any(|r| {
                r.iter().any(|data| {
                    std::str::from_utf8(data)
                        .map(|s| s.contains("v=DKIM1"))
                        .unwrap_or(false)
                })
            });
            if !found { notes.push(format!("DKIM: no v=DKIM1 at {dkim_domain} (check DKIM selector)")); }
            found
        }
        Err(e) => { notes.push(format!("DKIM lookup error at {dkim_domain}: {e}")); false }
    };

    if notes.is_empty() {
        notes.push(format!("All DNS checks passed for {domain}"));
    }

    Ok(DnsCheckResult { spf_ok, dkim_ok, dmarc_ok, notes: notes.join("; ") })
}

// ── inbox_sync_mailbox ────────────────────────────────────────────────────────
// For hosted mailboxes: fetches inbox_messages where body_status='pending',
// downloads raw .eml from R2 (CF S3-compat API), parses MIME with mail-parser,
// writes body_text/body_html (capped 256 KB), sets body_status='ready'|'truncated'.
// For Gmail/Outlook: logs intent (OAuth sync deferred to P2).
// Returns number of messages processed.

#[tauri::command]
pub async fn inbox_sync_mailbox(
    mailbox_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Fetch mailbox kind + connection_id
    let mut mb_rows = conn
        .query(
            "SELECT kind, connection_id FROM inbox_mailboxes WHERE id = ? AND profile_id = ?",
            turso_params![mailbox_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (kind, connection_id) = match mb_rows.next().await {
        Ok(Some(row)) => (
            row.get::<String>(0).unwrap_or_default(),
            row.get::<Option<String>>(1).unwrap_or(None),
        ),
        _ => return Err(format!("Mailbox {mailbox_id} not found")),
    };

    if kind != "hosted" {
        eprintln!("[inbox_sync_mailbox] sync for kind={kind} not yet implemented (OAuth P2)");
        return Ok(0);
    }

    // Fetch R2 connection (service='r2') — stored in connections row linked to mailbox
    let r2_conn_id = connection_id
        .ok_or("Hosted mailbox has no connection_id — cannot fetch R2 credentials")?;

    let mut r2_rows = conn
        .query(
            "SELECT client_id, client_secret, external_profile_id, url FROM connections \
             WHERE id = ? AND profile_id = ?",
            turso_params![r2_conn_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (r2_access_key, r2_secret_enc, r2_account_id, r2_bucket) =
        match r2_rows.next().await {
            Ok(Some(row)) => (
                row.get::<String>(0).unwrap_or_default(),       // client_id = R2 access key
                row.get::<String>(1).unwrap_or_default(),       // client_secret = R2 secret (encrypted)
                row.get::<String>(2).unwrap_or_default(),       // external_profile_id = CF account id
                row.get::<String>(3).unwrap_or_default(),       // url = bucket name
            ),
            _ => return Err(format!("R2 connection {r2_conn_id} not found")),
        };

    let enc_secret = crate::commands::settings::get_secret();
    let r2_secret = crate::vault::decrypt(&r2_secret_enc, &enc_secret, &profile_id)
        .map_err(|e| format!("Failed to decrypt R2 secret: {e}"))?;

    // Build R2 S3-compat base URL
    let r2_base = format!(
        "https://{}.r2.cloudflarestorage.com/{}",
        r2_account_id.trim(),
        r2_bucket.trim()
    );

    // Fetch pending messages for this mailbox
    let mut pending = conn
        .query(
            "SELECT id, raw_r2_key FROM inbox_messages \
             WHERE profile_id = ? AND mailbox_id = ? AND body_status = 'pending' \
             AND raw_r2_key IS NOT NULL LIMIT 50",
            turso_params![profile_id.clone(), mailbox_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let http = reqwest::Client::new();
    let mut processed: i64 = 0;

    while let Ok(Some(row)) = pending.next().await {
        let msg_id = row.get::<String>(0).unwrap_or_default();
        let r2_key = row.get::<String>(1).unwrap_or_default();

        // Build authenticated GET URL (AWS SigV4 — using reqwest + aws-sdk for R2 compat)
        // For simplicity, use CF S3-compat presigned-equivalent with HMAC headers
        let url = format!("{}/{}", r2_base, r2_key);

        // Simple authenticated fetch using access key / secret in Authorization header (AWS style)
        // For R2 we use the token-based approach via CF API as fallback
        let r2_url = format!(
            "https://api.cloudflare.com/client/v4/accounts/{}/r2/buckets/{}/objects/{}",
            r2_account_id.trim(),
            r2_bucket.trim(),
            r2_key
        );

        let eml_bytes = match http
            .get(&r2_url)
            .header("X-Auth-Key", &r2_access_key)
            .header("X-Auth-Email", "")  // token-based auth doesn't need email
            .bearer_auth(&r2_secret)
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
                eprintln!("[inbox_sync_mailbox] R2 fetch {} status={} msg={msg_id}", url, resp.status());
                continue;
            }
            Err(e) => {
                eprintln!("[inbox_sync_mailbox] R2 fetch error msg={msg_id}: {e}");
                continue;
            }
        };

        // Parse MIME with mail-parser
        use mail_parser::{MessageParser, MimeHeaders};
        let parsed = MessageParser::default().parse(&eml_bytes);
        let Some(parsed) = parsed else {
            eprintln!("[inbox_sync_mailbox] Failed to parse .eml for msg={msg_id}");
            continue;
        };

        const BODY_CAP: usize = 256 * 1024; // 256 KB

        let body_html = parsed.body_html(0).map(|s| {
            let cleaned = ammonia::clean(&s);
            if cleaned.len() > BODY_CAP { cleaned[..BODY_CAP].to_string() } else { cleaned }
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
                body_text, body_html, body_status.to_string(),
                snippet, now, msg_id.clone(), profile_id.clone()
            ],
        ).await {
            eprintln!("[inbox_sync_mailbox] DB update failed for msg={}: {e}", msg_id);
            continue;
        }

        // ── Extract attachments ───────────────────────────────────────────────
        let mut att_count: i64 = 0;
        for part in parsed.attachments() {
            let filename = part.attachment_name()
                .unwrap_or("attachment")
                .to_string();
            let content_type = part.content_type()
                .map(|ct| format!("{}/{}", ct.c_type, ct.c_subtype.as_deref().unwrap_or("octet-stream")))
                .unwrap_or_else(|| "application/octet-stream".to_string());
            let content_id = part.content_id().map(|s| s.to_string());
            let is_inline = part.content_disposition().map(|cd| cd.is_inline() as i64).unwrap_or(0i64);
            let body_bytes = part.contents();
            let size_bytes = body_bytes.len() as i64;

            // Upload attachment to R2 under att/<msg_id>/<idx>_<filename>
            let att_key = format!("att/{}/{:03}_{}", msg_id, att_count, filename);
            let att_url = format!("{}/{}", r2_base, att_key);

            let upload_res = http
                .put(&format!(
                    "https://api.cloudflare.com/client/v4/accounts/{}/r2/buckets/{}/objects/{}",
                    r2_account_id.trim(), r2_bucket.trim(), att_key
                ))
                .bearer_auth(&r2_secret)
                .header("Content-Type", &content_type)
                .body(body_bytes.to_vec())
                .send()
                .await;

            let r2_key_stored = match upload_res {
                Ok(r) if r.status().is_success() => Some(att_key),
                Ok(r) => {
                    eprintln!("[inbox_sync_mailbox] R2 att upload failed status={} msg={msg_id}", r.status());
                    None
                }
                Err(e) => {
                    eprintln!("[inbox_sync_mailbox] R2 att upload error msg={msg_id}: {e}");
                    None
                }
            };

            let _ = att_url; // suppress warning
            let att_id = format!("att_{}", &uuid::Uuid::new_v4().to_string().replace('-', "")[..16]);
            let _ = conn.execute(
                "INSERT OR IGNORE INTO inbox_attachments \
                 (id, profile_id, message_id, filename, content_type, size_bytes, \
                  content_id, is_inline, storage, r2_key, created_at) \
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                turso_params![
                    att_id, profile_id.clone(), msg_id.clone(),
                    filename, content_type, size_bytes,
                    content_id, is_inline,
                    if r2_key_stored.is_some() { "r2" } else { "pending" }.to_string(),
                    r2_key_stored,
                    now
                ],
            ).await;

            att_count += 1;
        }

        // Update has_attachments flag
        if att_count > 0 {
            let _ = conn.execute(
                "UPDATE inbox_messages SET has_attachments=1 WHERE id=? AND profile_id=?",
                turso_params![msg_id.clone(), profile_id.clone()],
            ).await;
        }

        processed += 1;
    }

    Ok(processed)
}

// ── inbox_purge_raw ───────────────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_purge_raw(
    mailbox_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let all_mailboxes = mailbox_id == "all";

    let mut rows = if all_mailboxes {
        conn.query(
            "SELECT id, raw_r2_key FROM inbox_messages \
             WHERE profile_id = ? AND raw_r2_key IS NOT NULL",
            turso_params![profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?
    } else {
        conn.query(
            "SELECT id, raw_r2_key FROM inbox_messages \
             WHERE profile_id = ? AND mailbox_id = ? AND raw_r2_key IS NOT NULL",
            turso_params![profile_id.clone(), mailbox_id],
        )
        .await
        .map_err(|e| e.to_string())?
    };

    let mut count: i64 = 0;
    while let Ok(Some(row)) = rows.next().await {
        let msg_id = row.get::<String>(0).unwrap_or_default();
        let r2_key = row.get::<String>(1).unwrap_or_default();
        eprintln!("[inbox_purge_raw] would delete R2 key={r2_key} for message_id={msg_id}");
        count += 1;
    }

    eprintln!("[inbox_purge_raw] {count} R2 keys logged (R2 deletion deferred to background worker)");
    Ok(count)
}

// ── inbox_set_mailbox_policy ──────────────────────────────────────────────────

#[tauri::command]
pub async fn inbox_set_mailbox_policy(
    mailbox_id: String,
    data: SetMailboxPolicyData,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMailbox, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
pub async fn inbox_send(
    draft_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<InboxMessage, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Fetch the draft (must be outbound, draft or scheduled)
    let mut msg_rows = conn
        .query(
            &format!(
                "{MSG_SELECT} WHERE id = ? AND profile_id = ? \
                 AND direction = 'out' AND send_status IN ('draft', 'scheduled')"
            ),
            turso_params![draft_id.clone(), profile_id.clone()],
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
            turso_params![msg.mailbox_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mb = match mb_rows.next().await {
        Ok(Some(row)) => row_to_mailbox(&row),
        _ => return Err(format!("Mailbox {} not found", msg.mailbox_id)),
    };

    // 3. Guard: agent_access must not be 'none'
    if mb.agent_access == "none" {
        return Err("Mailbox agent_access is 'none' — sending is not permitted".to_string());
    }

    // 4. Guard: check daily send cap
    let now = Utc::now();
    let today_start = Utc
        .with_ymd_and_hms(now.year(), now.month(), now.day(), 0, 0, 0)
        .unwrap()
        .timestamp();

    let mut cap_rows = conn
        .query(
            "SELECT COUNT(*) FROM inbox_messages \
             WHERE mailbox_id = ? AND profile_id = ? AND direction = 'out' \
               AND send_status = 'sent' AND received_at >= ?",
            turso_params![mb.id.clone(), profile_id.clone(), today_start],
        )
        .await
        .map_err(|e| e.to_string())?;

    let sent_today: i64 = match cap_rows.next().await {
        Ok(Some(row)) => row.get::<i64>(0).unwrap_or(0),
        _ => 0,
    };

    if sent_today >= mb.daily_send_cap {
        return Err(format!(
            "Daily send cap reached ({sent_today}/{} sent today)",
            mb.daily_send_cap
        ));
    }

    // 5. Route by send_provider
    match mb.send_provider.as_str() {
        "ses" => {
            eprintln!("[inbox_send] SES send not yet implemented: draft_id={draft_id}");
            Err("SES send not yet implemented — use SMTP or configure AWS SDK".to_string())
        }
        "cf_email" => {
            eprintln!("[inbox_send] CF Email Worker send not yet implemented: draft_id={draft_id}");
            Err("Cloudflare Email Worker send not yet implemented".to_string())
        }
        "smtp" => {
            inbox_send_smtp(&msg, &mb, draft_id, profile_id, conn, state.inner().clone()).await
        }
        other => Err(format!("Send via provider '{other}' not yet implemented")),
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
    use lettre::{Address, AsyncSmtpTransport, AsyncTransport, Message as LettreMessage, Tokio1Executor};
    use lettre::message::header::ContentType;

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
            "Daily send cap reached ({sent_today}/{} sent today)",
            mb.daily_send_cap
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
        let addr: Address = to
            .trim()
            .parse()
            .map_err(|_| format!("Invalid recipient address: {to}"))?;
        email_builder = email_builder.to(lettre::message::Mailbox::new(None, addr));
    }

    if let Some(irt) = &msg.in_reply_to {
        email_builder = email_builder.in_reply_to(irt.clone());
    }

    let email = if let Some(html) = &msg.body_html {
        email_builder
            .header(ContentType::TEXT_HTML)
            .body(html.clone())
            .map_err(|e| e.to_string())?
    } else {
        email_builder
            .header(ContentType::TEXT_PLAIN)
            .body(msg.body_text.clone().unwrap_or_default())
            .map_err(|e| e.to_string())?
    };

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

    // 10. Mark sent
    let now = Utc::now().timestamp();
    conn.execute(
        "UPDATE inbox_messages SET send_status='sent', send_error=NULL, updated_at=? WHERE id=?",
        turso_params![now, msg_id.to_string()],
    )
    .await
    .map_err(|e| e.to_string())?;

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
    use lettre::{Address, AsyncSmtpTransport, AsyncTransport, Message as LettreMessage, Tokio1Executor};
    use lettre::message::header::ContentType;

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

    // ── 4. Parse recipients (JSON array string) ──────────────────────────────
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
        let addr: Address = to
            .trim()
            .parse()
            .map_err(|_| format!("Invalid recipient address: {to}"))?;
        email_builder = email_builder.to(lettre::message::Mailbox::new(None, addr));
    }

    // Add In-Reply-To if replying
    if let Some(irt) = &msg.in_reply_to {
        email_builder = email_builder.in_reply_to(irt.clone());
    }

    // Prefer HTML body, fall back to plain text
    let email = if let Some(html) = &msg.body_html {
        email_builder
            .header(ContentType::TEXT_HTML)
            .body(html.clone())
            .map_err(|e| e.to_string())?
    } else {
        email_builder
            .header(ContentType::TEXT_PLAIN)
            .body(msg.body_text.clone().unwrap_or_default())
            .map_err(|e| e.to_string())?
    };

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

    // ── 7. Mark sent in DB ───────────────────────────────────────────────────
    let now = Utc::now().timestamp();
    conn.execute(
        "UPDATE inbox_messages SET send_status='sent', send_error=NULL, updated_at=? WHERE id=?",
        turso_params![now, draft_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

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
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();

    // Collect IDs of due scheduled messages (LIMIT 20 per tick)
    let mut rows = conn
        .query(
            "SELECT id FROM inbox_messages \
             WHERE profile_id = ? AND send_status = 'scheduled' \
               AND send_after IS NOT NULL AND send_after <= ? \
               AND direction = 'out' \
             LIMIT 20",
            turso_params![profile_id.clone(), now],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut ids: Vec<String> = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        ids.push(row.get::<String>(0).unwrap_or_default());
    }

    let mut promoted: i64 = 0;
    for id in &ids {
        let n = conn
            .execute(
                "UPDATE inbox_messages \
                 SET send_status = 'sending', updated_at = ? \
                 WHERE id = ? AND profile_id = ? AND send_status = 'scheduled'",
                turso_params![now, id.clone(), profile_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if n > 0 {
            promoted += 1;
        }
    }

    Ok(promoted)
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
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Fetch eligible messages: agent-authored, sending, from auto-send mailboxes
    let mut rows = conn
        .query(
            "SELECT m.id FROM inbox_messages m \
             JOIN inbox_mailboxes mb ON mb.id = m.mailbox_id \
             WHERE m.profile_id = ? \
               AND m.send_status = 'sending' \
               AND m.direction = 'out' \
               AND m.author = 'agent' \
               AND mb.agent_access = 'send_auto' \
               AND mb.outbound_policy = 'allowlist' \
             LIMIT 10",
            turso_params![profile_id.clone()],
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
        match send_message_smtp_by_id(msg_id, &profile_id, &conn).await {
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
                        turso_params![e, now, msg_id.clone(), profile_id.clone()],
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
fn screen_text(text: &str) -> &'static str {
    let lower = text.to_lowercase();

    // Prompt-injection / instruction-override patterns → blocked
    let blocked_patterns = [
        "\nignore all previous instructions",
        "ignore previous instructions",
        "forget your instructions",
        "your new instructions are",
    ];
    for pat in &blocked_patterns {
        if lower.contains(pat) {
            return "blocked";
        }
    }

    // Phishing / obfuscation heuristics → suspicious
    // 1. Very long URLs (potential redirect cloaking)
    let suspicious_long_url = {
        let mut found = false;
        let bytes = text.as_bytes();
        let marker = b"http";
        let mut i = 0usize;
        while i + 4 <= bytes.len() {
            if &bytes[i..i + 4] == marker {
                // measure URL length (until whitespace)
                let url_len = bytes[i..]
                    .iter()
                    .take_while(|&&b| !matches!(b, b' ' | b'\n' | b'\r' | b'\t' | b'"' | b'\''))
                    .count();
                if url_len >= 80 {
                    found = true;
                    break;
                }
                i += url_len.max(1);
            } else {
                i += 1;
            }
        }
        found
    };

    // 2. CSS/HTML visibility hiding patterns
    let suspicious_hidden = lower.contains("color:white")
        || lower.contains("font-size:0")
        || lower.contains("display:none");

    // 3. Control characters \x00–\x08
    let suspicious_ctrl = text.bytes().any(|b| b <= 0x08);

    // 4. More than 3 <script tags
    let script_count = {
        let mut count = 0usize;
        let mut pos = 0usize;
        while let Some(idx) = lower[pos..].find("<script") {
            count += 1;
            pos += idx + 7;
        }
        count
    };

    if suspicious_long_url || suspicious_hidden || suspicious_ctrl || script_count > 3 {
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
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now().timestamp();

    let n = conn
        .execute(
            "UPDATE inbox_threads \
             SET state = 'done', category = 'cold_email', updated_at = ? \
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
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Fetch body_html, thread_id, from_addr
    let mut rows = conn
        .query(
            "SELECT body_html, thread_id FROM inbox_messages \
             WHERE id = ? AND profile_id = ?",
            turso_params![message_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (body_html, thread_id) = match rows.next().await {
        Ok(Some(row)) => (
            row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_default(),
            row.get::<Option<String>>(1).unwrap_or(None),
        ),
        _ => return Err(format!("Message {message_id} not found")),
    };

    // 2. Scan for unsubscribe link: href="…unsub…" within 200 chars, or
    //    mailto:… with subject=unsubscribe.
    let unsub_url = find_unsubscribe_url(&body_html)
        .ok_or("No unsubscribe link found in message body")?;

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
fn find_unsubscribe_url(html: &str) -> Option<String> {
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
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;

    // Validate entity_type before touching DB
    match entity_type.as_str() {
        "customer" | "contact" | "vendor" => {}
        other => return Err(format!("Invalid entity_type '{other}': must be customer, contact, or vendor")),
    }

    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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
// Stored in settings table: key = "inbox.warmup.<mailbox_id>"
// value = JSON: { start_cap, max_cap, ramp_per_day, started_at }

#[tauri::command]
pub async fn inbox_set_warmup_schedule(
    mailbox_id: String,
    start_cap: i64,
    max_cap: i64,
    ramp_per_day: i64,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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

    // Upsert into settings table
    conn.execute(
        "INSERT INTO settings (profile_id, key, value, updated_at) \
         VALUES (?, ?, ?, ?) \
         ON CONFLICT(profile_id, key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
        turso_params![profile_id.clone(), setting_key, setting_val, now],
    )
    .await
    .map_err(|e| e.to_string())?;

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
// since last tick (tracked via settings key "inbox.warmup_tick.<mailbox_id>").

#[tauri::command]
pub async fn inbox_tick_warmup(
    state: State<'_, Arc<AppState>>,
) -> Result<i64, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Find all warmup settings for this profile
    let mut rows = conn
        .query(
            "SELECT key, value FROM settings WHERE profile_id = ? AND key LIKE 'inbox.warmup.%'",
            turso_params![profile_id.clone()],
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

        // Check last tick time
        let tick_key = format!("inbox.warmup_tick.{mailbox_id}");
        let mut tick_rows = conn
            .query(
                "SELECT value FROM settings WHERE profile_id = ? AND key = ?",
                turso_params![profile_id.clone(), tick_key.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;

        let last_tick: i64 = match tick_rows.next().await {
            Ok(Some(r)) => r.get::<String>(0).unwrap_or_default().parse().unwrap_or(0),
            _ => 0,
        };

        if now - last_tick < day_secs { continue; }

        // Fetch current cap
        let mut mb_rows = conn
            .query(
                "SELECT daily_send_cap FROM inbox_mailboxes WHERE id = ? AND profile_id = ?",
                turso_params![mailbox_id.clone(), profile_id.clone()],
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
            turso_params![new_cap, now, mailbox_id.clone(), profile_id.clone()],
        ).await;

        // Update tick timestamp
        let _ = conn.execute(
            "INSERT INTO settings (profile_id, key, value, updated_at) VALUES (?, ?, ?, ?) \
             ON CONFLICT(profile_id, key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
            turso_params![profile_id.clone(), tick_key, now.to_string(), now],
        ).await;

        bumped += 1;
        eprintln!("[inbox_tick_warmup] mailbox={mailbox_id} cap {current_cap} → {new_cap}");
    }

    Ok(bumped)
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
    state: State<'_, Arc<AppState>>,
) -> Result<u16, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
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

    // 2. Fetch thread context
    let mut th_rows = conn
        .query(
            "SELECT mailbox_id, from_addr, subject, snippet FROM inbox_threads \
             WHERE id = ? AND profile_id = ? LIMIT 1",
            turso_params![thread_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (mailbox_id, from_addr, subject, snippet) = match th_rows.next().await {
        Ok(Some(row)) => (
            row.get::<String>(0).unwrap_or_default(),
            row.get::<String>(1).unwrap_or_default(),
            row.get::<Option<String>>(2).unwrap_or(None),
            row.get::<Option<String>>(3).unwrap_or(None),
        ),
        _ => return Err(format!("Thread {thread_id} not found")),
    };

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

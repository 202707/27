// src-tauri/src/commands/auth.rs
//
// WorkOS AuthKit desktop authentication — loopback HTTP server (RFC 8252).
//
// PATTERN (from working reference app):
//  1. sign_in() starts tiny_http server on fixed port 4666, returns the auth URL
//  2. Frontend opens the URL in system browser (via shell:open or tauri plugin)
//  3. WorkOS redirects to http://localhost:4666/callback?code=XXX&state=YYY
//  4. tiny_http thread receives it, validates state, shows success page
//  5. complete_login() exchanges code → stores full session JSON in keychain
//  6. Emits "auth-changed" with AuthInfo  →  frontend navigates to /dashboard
//
// REGISTER in WorkOS dashboard: http://localhost:4666/callback
//
// COMMANDS:
//   sign_in      → Result<String>        (returns URL; frontend opens it)
//   auth_status  → Result<Option<AuthInfo>>  (check if logged in)
//   sign_out     → Result<()>

use crate::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};

// ── Constants ─────────────────────────────────────────────────────────────────

const KEYRING_SERVICE: &str = "io.businesskit.app";
const KEYRING_ACCOUNT: &str = "workos_session";
const CALLBACK_PORT: u16 = 4666;
const REDIRECT_URI: &str = "http://localhost:4666/callback";

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthUser {
    pub id: String,
    pub workos_id: String,
    pub email: String,
    pub name: Option<String>,
    #[serde(default)]
    pub avatar_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthInfo {
    pub user: AuthUser,
    pub has_org: bool,
    pub org_id: Option<String>,
}

#[derive(Clone, Serialize, Deserialize)]
struct StoredSession {
    user: AuthUser,
    access_token: String,
    refresh_token: Option<String>,
    has_org: bool,
    org_id: Option<String>,
}

// ── Internal helpers ──────────────────────────────────────────────────────────

fn keyring_entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT).map_err(|e| e.to_string())
}

fn session_file_paths() -> Vec<std::path::PathBuf> {
    let mut paths = Vec::new();
    if let Ok(home) = std::env::var("HOME") {
        paths.push(std::path::PathBuf::from(&home).join("files").join("workos_session.json"));
        paths.push(std::path::PathBuf::from(&home).join("workos_session.json"));
    }
    paths.push(std::path::PathBuf::from("/data/data/io.businesskit.desktop/files/workos_session.json"));
    paths.push(std::path::PathBuf::from("/data/data/io.businesskit.desktop.debug/files/workos_session.json"));
    if let Some(d) = dirs::data_dir() {
        paths.push(d.join("businesskit").join("workos_session.json"));
    }
    paths
}

fn write_session_fallback(json: &str) {
    for path in session_file_paths() {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        if let Ok(_) = std::fs::write(&path, json) {
            log::info!("Saved session to fallback file: {:?}", path);
        }
    }
}

fn read_session_fallback() -> Option<String> {
    for path in session_file_paths() {
        if let Ok(content) = std::fs::read_to_string(&path) {
            if !content.trim().is_empty() {
                log::info!("Read session from fallback file: {:?}", path);
                return Some(content);
            }
        }
    }
    log::warn!("Could not read session file from any fallback path");
    None
}

fn clear_session_fallback() {
    for path in session_file_paths() {
        let _ = std::fs::remove_file(path);
    }
}

fn urlencode(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char)
            }
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

fn parse_query(url: &str) -> std::collections::HashMap<String, String> {
    let mut map = std::collections::HashMap::new();
    if let Some(q) = url.split_once('?').map(|(_, q)| q) {
        for pair in q.split('&') {
            if let Some((k, v)) = pair.split_once('=') {
                map.insert(k.to_string(), v.replace('+', " "));
            }
        }
    }
    map
}

fn authorize_url(client_id: &str, state_param: &str, screen_hint: Option<&str>) -> String {
    let mut url = format!(
        "https://api.workos.com/user_management/authorize\
         ?response_type=code\
         &provider=authkit\
         &client_id={}\
         &redirect_uri={}\
         &state={}",
        urlencode(client_id),
        urlencode(REDIRECT_URI),
        urlencode(state_param),
    );
    if let Some(hint) = screen_hint {
        if !hint.is_empty() {
            url.push_str("&screen_hint=");
            url.push_str(&urlencode(hint));
        }
    }
    url
}

fn callback_html(message: &str) -> String {
    format!(
        r#"<!doctype html><html><head><meta charset="utf-8"><title>BusinessKit</title>
<style>body{{font-family:-apple-system,system-ui,sans-serif;background:#0f0f0f;color:#fff;
display:flex;height:100vh;margin:0;align-items:center;justify-content:center}}
.c{{text-align:center}}.icon{{font-size:48px;margin-bottom:16px}}
h2{{margin:0 0 8px;font-size:22px}}p{{color:#888;margin:0;font-size:14px}}</style>
</head><body><div class="c">
<div class="icon">✓</div>
<h2>{}</h2>
<p>You can close this tab and return to BusinessKit.</p>
</div><script>setTimeout(()=>window.close(),1500)</script></body></html>"#,
        message
    )
}

// ── Token exchange + DB upsert ────────────────────────────────────────────────

async fn complete_login(
    app: &AppHandle,
    state: &Arc<AppState>,
    client_id: &str,
    api_key: &str,
    code: &str,
) -> Result<AuthInfo, String> {
    let client = crate::db::turso::create_shared_http_client();

    let resp = client
        .post("https://api.workos.com/user_management/authenticate")
        .json(&json!({
            "client_id": client_id,
            "client_secret": api_key,
            "grant_type": "authorization_code",
            "code": code,
        }))
        .send()
        .await
        .map_err(|e| format!("WorkOS request failed: {} (details: {:?})", e, e))?;

    let status = resp.status();
    let text = resp
        .text()
        .await
        .map_err(|e| format!("Failed to read response body: {}", e))?;
    let body: Value = serde_json::from_str(&text)
        .map_err(|e| format!("WorkOS response parse failed: {}. Raw body: {}", e, text))?;

    if !status.is_success() {
        let msg = body["message"]
            .as_str()
            .or_else(|| body["error_description"].as_str())
            .unwrap_or("authentication failed");
        return Err(format!("WorkOS: {}", msg));
    }

    let wu = &body["user"];
    let workos_id = wu["id"].as_str().unwrap_or_default().to_string();
    let email = wu["email"].as_str().unwrap_or_default().to_string();
    let first = wu["first_name"].as_str().unwrap_or("").trim().to_string();
    let last = wu["last_name"].as_str().unwrap_or("").trim().to_string();
    let full = format!("{} {}", first, last).trim().to_string();
    let name = if full.is_empty() { None } else { Some(full) };
    let avatar = wu["profile_picture_url"]
        .as_str()
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());
    let access_token = body["access_token"].as_str().unwrap_or("").to_string();
    let refresh_token = body["refresh_token"].as_str().map(|s| s.to_string());

    if workos_id.is_empty() {
        return Err("WorkOS returned no user id".to_string());
    }

    log::info!("WorkOS auth OK: {} ({})", email, workos_id);

    // Fetch existing org or auto-create "Personal"
    let mut org_id = None;
    let mut has_org = false;

    // Resolve the internal users.id from the central DB.
    // This is the UUID stored in organizations.owner_user_id and profiles.user_id.
    // workos_id is only used for WorkOS auth — it is NOT stored in any app tables.
    let mut internal_user_id = workos_id.clone(); // fallback if DB not ready
    if let Ok(db) = state.cdb().await {
        // Resolve internal users.id from workos_id
        match db.get_user_id_by_workos_id(&workos_id).await {
            Ok(uid) => {
                log::info!("Resolved users.id: {} for workos_id: {}", uid, workos_id);
                internal_user_id = uid;
            }
            Err(e) => {
                log::warn!("Could not resolve users.id from workos_id {}: {} — using workos_id as fallback", workos_id, e);
            }
        }

        // Look up org by internal users.id
        if let Ok(org) = db.get_organization_by_owner(&internal_user_id).await {
            org_id = Some(org.id.clone());
            has_org = true;
            *state.organization.write().await = Some(org);
        } else {
            let new_id = uuid::Uuid::new_v4().to_string();
            if let Ok(org) = db
                .create_organization(&new_id, "Personal", &internal_user_id)
                .await
            {
                org_id = Some(org.id.clone());
                has_org = true;
                *state.organization.write().await = Some(org);
                log::info!("Auto-created Personal organization for {}", email);
            } else {
                log::error!("Failed to auto-create Personal organization for {}", email);
            }
        }
    }

    let user = AuthUser {
        id: internal_user_id.clone(), // users.id (internal UUID)
        workos_id,
        email,
        name,
        avatar_url: avatar,
    };

    let stored = StoredSession {
        user: user.clone(),
        access_token,
        refresh_token,
        has_org,
        org_id: org_id.clone(),
    };

    // Save the internal users.id (NOT workos_id) so all subsequent queries use the right ID.
    crate::license::save_user_id(&internal_user_id);

    let json_str = serde_json::to_string(&stored).map_err(|e| e.to_string())?;
    
    // Primary: Keychain
    let _ = keyring_entry()
        .and_then(|e| e.set_password(&json_str).map_err(|e| e.to_string()));
        
    // Fallback: File (always do this on all platforms using HOME/XDG fallback)
    write_session_fallback(&json_str);

    let info = AuthInfo {
        user,
        has_org,
        org_id,
    };

    // Emit to Tauri frontend
    app.emit("auth-changed", &info).map_err(|e| e.to_string())?;

    Ok(info)
}

// ── Loopback callback server (runs via tokio::task::spawn_blocking) ──────────
// Returns (code, state_param) from the browser callback, or None on timeout/error.
fn recv_callback(
    app: AppHandle,
    server: tiny_http::Server,
    expected_state: String,
) -> Option<String> {
    let request = match server.recv_timeout(Duration::from_secs(300)) {
        Ok(Some(r)) => r,
        _ => {
            let _ = app.emit("auth-error", "Sign-in timed out".to_string());
            return None;
        }
    };

    let params = parse_query(request.url());

    let respond = |req: tiny_http::Request, msg: &str| {
        let header =
            tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"text/html; charset=utf-8"[..])
                .unwrap();
        let _ = req.respond(tiny_http::Response::from_string(callback_html(msg)).with_header(header));
    };

    if let Some(err) = params.get("error") {
        respond(request, "Sign-in failed");
        let _ = app.emit("auth-error", err.clone());
        return None;
    }

    let state_param = params.get("state").cloned().unwrap_or_default();
    let code = params.get("code").cloned().unwrap_or_default();

    if state_param != expected_state {
        respond(request, "Sign-in failed");
        let _ = app.emit("auth-error", "State mismatch — possible CSRF".to_string());
        return None;
    }
    if code.is_empty() {
        respond(request, "Sign-in failed");
        let _ = app.emit("auth-error", "No authorization code returned".to_string());
        return None;
    }

    respond(request, "Signed in to BusinessKit");
    Some(code)
}

// ── Tauri Commands ────────────────────────────────────────────────────────────

/// Start loopback server on port 4666 + open browser. Returns immediately.
/// complete_login runs on Tauri's Tokio runtime via spawn_blocking so Android
/// DNS (getaddrinfo) is called from a JVM-attached Tokio worker thread.
/// Register in WorkOS dashboard: http://localhost:4666/callback
#[tauri::command]
pub async fn sign_in(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    screen_hint: Option<String>,
) -> Result<(), String> {
    let client_id = option_env!("WORKOS_CLIENT_ID")
        .map(String::from)
        .or_else(|| std::env::var("WORKOS_CLIENT_ID").ok())
        .unwrap_or_else(|| "client_01K68QM3F2JFQAFP8DJ7JJRDTY".to_string());
    let api_key = option_env!("WORKOS_API_KEY")
        .map(String::from)
        .or_else(|| std::env::var("WORKOS_API_KEY").ok())
        .unwrap_or_else(|| "sk_test_a2V5XzAxSzY4UU0yVzdSWU5WQUZaQVNORjY1UU1BLElTc2NiR2ZxZEt4bFdFenhrbTFRTWFJUmI".to_string());

    // Kill any stale process holding port 4666 (unix only, not Android)
    #[cfg(all(unix, not(target_os = "android")))]  
    {
        if let Ok(out) = std::process::Command::new("lsof")
            .args(["-ti", &format!(":{}", CALLBACK_PORT)])
            .output()
        {
            let pids = String::from_utf8_lossy(&out.stdout);
            for pid in pids.split_whitespace() {
                if let Ok(pid_num) = pid.parse::<u32>() {
                    if pid_num != std::process::id() {
                        let _ = std::process::Command::new("kill").args(["-9", pid]).output();
                        std::thread::sleep(std::time::Duration::from_millis(100));
                    }
                }
            }
        }
    }

    let mut server = tiny_http::Server::http(format!("127.0.0.1:{}", CALLBACK_PORT)).ok();
    if server.is_none() {
        std::thread::sleep(std::time::Duration::from_millis(250));
        server = tiny_http::Server::http(format!("127.0.0.1:{}", CALLBACK_PORT)).ok();
    }
    let server = server.ok_or_else(|| {
        format!("Failed to start callback server on port {} — try restarting the app.", CALLBACK_PORT)
    })?;

    let state_param = uuid::Uuid::new_v4().to_string();
    let url = authorize_url(&client_id, &state_param, screen_hint.as_deref());

    use tauri_plugin_shell::ShellExt;
    #[allow(deprecated)]
    app.shell().open(&url, None).map_err(|e| format!("Failed to open browser: {}", e))?;
    log::info!("Opened WorkOS AuthKit: {}", url);

    // KEY FIX: spawn_blocking keeps us inside Tauri's Tokio runtime.
    // The blocking tiny_http wait runs on Tokio's blocking thread pool.
    // After it returns, complete_login runs as a normal async function on
    // a Tokio worker thread — which on Android is JVM-attached, so
    // reqwest's DNS resolver (getaddrinfo) works correctly.
    let app2 = app.clone();
    let state_inner = state.inner().clone();
    tauri::async_runtime::spawn(async move {
        let app3 = app2.clone();
        let code = tokio::task::spawn_blocking(move || {
            recv_callback(app3, server, state_param)
        }).await;

        let code = match code {
            Ok(Some(c)) => c,
            Ok(None) => return, // error already emitted
            Err(e) => {
                log::error!("spawn_blocking join error: {}", e);
                let _ = app2.emit("auth-error", "Internal error during sign-in".to_string());
                return;
            }
        };

        match complete_login(&app2, &state_inner, &client_id, &api_key, &code).await {
            Ok(_) => log::info!("Login complete"),
            Err(e) => {
                log::error!("Login failed: {}", e);
                let _ = app2.emit("auth-error", e);
            }
        }
    });

    Ok(())
}

// ── Android: handle deep-link OAuth callback as a proper async Tauri command ──
// On Android we redirect to businesskit://callback?code=...&state=...
// The deep-link plugin fires a "deep-link://new-url" event; the frontend
// calls this command to complete the login from the proper Tokio runtime.
#[tauri::command]
pub async fn complete_oauth_android(
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
    url: String,
) -> Result<(), String> {
    let params = parse_query(&url);
    let code = params.get("code").cloned().unwrap_or_default();
    if code.is_empty() {
        return Err("No authorization code in callback URL".to_string());
    }

    let client_id = option_env!("WORKOS_CLIENT_ID")
        .map(String::from)
        .or_else(|| std::env::var("WORKOS_CLIENT_ID").ok())
        .ok_or_else(|| "WORKOS_CLIENT_ID not set".to_string())?;
    let api_key = option_env!("WORKOS_API_KEY")
        .map(String::from)
        .or_else(|| std::env::var("WORKOS_API_KEY").ok())
        .ok_or_else(|| "WORKOS_API_KEY not set".to_string())?;

    complete_login(&app, state.inner(), &client_id, &api_key, &code).await?;
    log::info!("Android OAuth complete");
    Ok(())
}

/// Check if a session is stored — returns full AuthInfo or None.
#[tauri::command]
pub fn auth_status() -> Result<Option<AuthInfo>, String> {
    let mut session_str = keyring_entry()
        .ok()
        .and_then(|e| e.get_password().ok());
        
    if session_str.is_none() {
        session_str = read_session_fallback();
    }

    let session = session_str.and_then(|p| serde_json::from_str::<StoredSession>(&p).ok());

    Ok(session.map(|s| AuthInfo {
        user: s.user,
        has_org: s.has_org,
        org_id: s.org_id,
    }))
}

/// Sign out — clear keychain.
#[tauri::command]
pub fn sign_out(state: State<'_, Arc<AppState>>) -> Result<(), String> {
    if let Ok(entry) = keyring_entry() {
        let _ = entry.delete_credential();
    }
    clear_session_fallback();
    
    // Wipe the cached user ID so that get_projects() doesn't fetch the previous user's profiles!
    crate::license::clear_user_id();

    let now = chrono::Utc::now().timestamp();
    tauri::async_runtime::block_on(async {
        *state.license.write().await = crate::LicenseStatus {
            status: "inactive".to_string(),
            plan: "free".to_string(),
            expires_at: None,
            checked_at: now,
            grace_until: None,
        };
        *state.organization.write().await = None;
        *state.active_profile_id.write().await = None;
    });
    log::info!("Signed out");
    Ok(())
}

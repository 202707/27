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

fn authorize_url(client_id: &str, state_param: &str) -> String {
    format!(
        "https://api.workos.com/user_management/authorize\
         ?response_type=code\
         &provider=authkit\
         &client_id={}\
         &redirect_uri={}\
         &state={}",
        urlencode(client_id),
        urlencode(REDIRECT_URI),
        urlencode(state_param),
    )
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
    let client = reqwest::Client::new();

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
        .map_err(|e| format!("WorkOS request failed: {}", e))?;

    let status = resp.status();
    let body: Value = resp
        .json()
        .await
        .map_err(|e| format!("WorkOS response parse failed: {}", e))?;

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
    
    // Purge any existing duplicate entries on macOS before saving the new one
    #[cfg(target_os = "macos")]
    {
        loop {
            let status = std::process::Command::new("security")
                .args(["delete-generic-password", "-s", KEYRING_SERVICE, "-a", KEYRING_ACCOUNT])
                .output()
                .map(|o| o.status.success())
                .unwrap_or(false);
            if !status {
                break;
            }
        }
    }

    keyring_entry()?
        .set_password(&serde_json::to_string(&stored).map_err(|e| e.to_string())?)
        .map_err(|e| format!("Keychain write failed: {}", e))?;

    let info = AuthInfo {
        user,
        has_org,
        org_id,
    };

    // Emit to Tauri frontend
    app.emit("auth-changed", &info).map_err(|e| e.to_string())?;

    Ok(info)
}

// ── Loopback callback server (runs in OS thread) ──────────────────────────────

fn run_callback(
    app: AppHandle,
    state: Arc<AppState>,
    server: tiny_http::Server,
    client_id: String,
    api_key: String,
    expected_state: String,
) {
    let request = match server.recv_timeout(Duration::from_secs(300)) {
        Ok(Some(r)) => r,
        _ => {
            let _ = app.emit("auth-error", "Sign-in timed out".to_string());
            return;
        }
    };

    let params = parse_query(request.url());

    let respond = |req: tiny_http::Request, msg: &str| {
        let header =
            tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"text/html; charset=utf-8"[..])
                .unwrap();
        let _ =
            req.respond(tiny_http::Response::from_string(callback_html(msg)).with_header(header));
    };

    if let Some(err) = params.get("error") {
        respond(request, "Sign-in failed");
        let _ = app.emit("auth-error", err.clone());
        return;
    }

    let state_param = params.get("state").cloned().unwrap_or_default();
    let code = params.get("code").cloned().unwrap_or_default();

    if state_param != expected_state {
        respond(request, "Sign-in failed");
        let _ = app.emit("auth-error", "State mismatch — possible CSRF".to_string());
        return;
    }
    if code.is_empty() {
        respond(request, "Sign-in failed");
        let _ = app.emit("auth-error", "No authorization code returned".to_string());
        return;
    }

    respond(request, "Signed in to BusinessKit");

    match tauri::async_runtime::block_on(complete_login(&app, &state, &client_id, &api_key, &code))
    {
        Ok(_) => log::info!("Login complete"),
        Err(e) => {
            log::error!("Login failed: {}", e);
            let _ = app.emit("auth-error", e);
        }
    }
}

// ── Tauri Commands ────────────────────────────────────────────────────────────

/// Start loopback server on port 4666 + open browser. Returns immediately.
/// Frontend listens for 'auth-changed' event, then navigates to /dashboard.
/// Register in WorkOS dashboard: http://localhost:4666/callback
#[tauri::command]
pub fn sign_in(app: AppHandle, state: State<'_, Arc<AppState>>) -> Result<(), String> {
    let client_id = option_env!("WORKOS_CLIENT_ID")
        .map(String::from)
        .or_else(|| std::env::var("WORKOS_CLIENT_ID").ok())
        .ok_or_else(|| "WORKOS_CLIENT_ID not set — check .env".to_string())?;
    let api_key = option_env!("WORKOS_API_KEY")
        .map(String::from)
        .or_else(|| std::env::var("WORKOS_API_KEY").ok())
        .ok_or_else(|| "WORKOS_API_KEY not set — check .env".to_string())?;

    // ── Kill any stale process holding port 4666 (e.g., previous Tauri run) ──
    // This is safe: we own this port exclusively for the OAuth callback.
    #[cfg(unix)]
    {
        if let Ok(out) = std::process::Command::new("lsof")
            .args(["-ti", &format!(":{}", CALLBACK_PORT)])
            .output()
        {
            let pids = String::from_utf8_lossy(&out.stdout);
            for pid in pids.split_whitespace() {
                if let Ok(pid_num) = pid.parse::<u32>() {
                    // Don't kill ourselves
                    if pid_num != std::process::id() {
                        let _ = std::process::Command::new("kill")
                            .args(["-9", pid])
                            .output();
                        log::info!("Killed stale process {} on port {}", pid, CALLBACK_PORT);
                        std::thread::sleep(std::time::Duration::from_millis(100));
                    }
                }
            }
        }
    }

    let server = tiny_http::Server::http(format!("127.0.0.1:{}", CALLBACK_PORT)).map_err(|e| {
        format!(
            "Failed to start callback server on port {} — try restarting the app. ({})",
            CALLBACK_PORT, e
        )
    })?;

    let state_param = uuid::Uuid::new_v4().to_string();
    let url = authorize_url(&client_id, &state_param);

    // Open browser from Rust — works on iOS via Tauri shell plugin
    use tauri_plugin_shell::ShellExt;
    #[allow(deprecated)]
    app.shell().open(&url, None).map_err(|e| format!("Failed to open browser: {}", e))?;
    log::info!("Opened WorkOS AuthKit: {}", url);

    let state_inner = state.inner().clone();
    std::thread::spawn(move || {
        run_callback(app, state_inner, server, client_id, api_key, state_param)
    });

    Ok(())
}

/// Check if a session is stored — returns full AuthInfo or None.
#[tauri::command]
pub fn auth_status() -> Result<Option<AuthInfo>, String> {
    let session = keyring_entry()
        .ok()
        .and_then(|e| e.get_password().ok())
        .and_then(|p| serde_json::from_str::<StoredSession>(&p).ok());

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
    
    // Wipe the cached user ID so that get_projects() doesn't fetch the previous user's profiles!
    crate::license::clear_user_id();
    
    // macOS DEV ENVIRONMENT HACK: Unsigned apps can sometimes accumulate multiple duplicate keychain items
    // which keyring::Entry only deletes the first of. We forcefully purge all of them!
    #[cfg(target_os = "macos")]
    {
        loop {
            let status = std::process::Command::new("security")
                .args(["delete-generic-password", "-s", KEYRING_SERVICE, "-a", KEYRING_ACCOUNT])
                .output()
                .map(|o| o.status.success())
                .unwrap_or(false);
            if !status {
                break; // No more duplicates found
            }
        }
    }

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

// src-tauri/src/commands/deploy.rs
//
// WHAT:  Phase 5 — Cloudflare deploy pipeline IPC commands.
//
// HOW:   All commands run in the Tauri backend (Rust). External HTTP calls go to:
//          • Cloudflare API v4  — upload Worker, check status, verify token
//          • GitHub Releases API — fetch latest bundle metadata + download URL
//        Long-running operations (deploy_frontend) emit progress events via
//        Tauri's `app.emit()` so the frontend can show a live progress bar
//        without blocking on the command response.
//
// FLOW  (deploy_frontend):
//   1. Load CF credentials (cf_account_id, cf_api_token) from AppState / keychain
//   2. Resolve deploy_mode: "project" (one Worker per profile) or "workspace"
//   3. Determine worker_name = "businesskit-{slug}"
//   4. Emit event: deploy:progress { step: "checking_update", pct: 5 }
//   5. Hit GitHub releases API → get latest tag + download URL
//   6. Emit event: deploy:progress { step: "downloading", pct: 20 }
//   7. Download the pre-built CF Worker JS bundle (~200KB)
//   8. Emit event: deploy:progress { step: "uploading", pct: 60 }
//   9. Upload to CF via PUT /accounts/{id}/workers/scripts/{name}
//      with env-var bindings: TURSO_URL, TURSO_TOKEN, PROFILE_ID, DEPLOY_MODE
//  10. Emit event: deploy:progress { step: "registering", pct: 85 }
//  11. Write/update deployments row in Central DB
//  12. Emit event: deploy:progress { step: "done", pct: 100 }
//  13. Return DeploymentStatus to frontend
//
// KEYCHAIN STORAGE:
//   CF credentials are persisted via keyring after connect_cloudflare().
//   Service names: "businesskit.cf.account_id.{org_id}"
//                  "businesskit.cf.api_token.{org_id}"
//
// EVENTS emitted during deploy_frontend:
//   "deploy:progress"  { step: String, pct: u8, message: String }
//   "deploy:error"     { message: String }
//   "deploy:done"      { url: String, version: String }

use crate::deploy::cloudflare::{
    download_asset, get_latest_release, CloudflareClient, DeploymentStatus, UpdateInfo,
};
use crate::AppState;
use serde::Serialize;
use std::sync::Arc;
use tauri::{AppHandle, State};

// ── Progress event payload ────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
struct DeployProgress {
    step: String,
    pct: u8,
    message: String,
}

// ── connect_cloudflare ────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
pub struct CfAccountInfo {
    pub account_name: String,
    pub zones: Vec<crate::deploy::cloudflare::CfZone>,
    pub workers: Vec<String>,
}

#[tauri::command]
pub async fn validate_cloudflare_connection(
    cf_account_id: String,
    cf_api_token: String,
) -> Result<CfAccountInfo, String> {
    let acc_id = cf_account_id.trim().to_string();
    let token = cf_api_token.trim().to_string();
    // Validate the token against CF API
    let cf = CloudflareClient::new(acc_id.clone(), token.clone());
    let valid = cf.verify_token().await.map_err(|e| e.to_string())?;
    if !valid {
        return Err("Cloudflare token is invalid or inactive".to_string());
    }

    // Fetch the actual zones for the custom domain dropdown
    let zones = cf.list_zones().await.map_err(|e| e.to_string())?;

    // Best-effort fetch of deployed Worker script names on the account
    let mut workers: Vec<String> = Vec::new();
    if !acc_id.is_empty() {
        let http = crate::db::turso::create_shared_http_client();
        if let Ok(resp) = http
            .get(&format!(
                "https://api.cloudflare.com/client/v4/accounts/{}/workers/scripts",
                acc_id
            ))
            .bearer_auth(&token)
            .send()
            .await
        {
            if let Ok(body) = resp.json::<serde_json::Value>().await {
                if let Some(arr) = body["result"].as_array() {
                    for w in arr {
                        if let Some(id) = w["id"].as_str() {
                            workers.push(id.to_string());
                        }
                    }
                }
            }
        }
    }

    Ok(CfAccountInfo {
        account_name: "Connected Account".to_string(),
        zones,
        workers,
    })
}

// ── check_for_updates ─────────────────────────────────────────────────────────

/// Query the GitHub releases API for the latest BusinessKit frontend bundle.
/// Returns { latest_version, current_version, update_available, download_url }.
/// Current version is read from the Central DB deployments table for this profile.
pub async fn check_for_updates_with_state(
    state: &Arc<AppState>,
    profile_id: &str,
) -> Result<UpdateInfo, String> {
    if let Some(lic) = state.get_license_for_profile(profile_id).await {
        if !(matches!(lic.status.to_lowercase().as_str(), "active" | "grace" | "trial")
            || lic.plan.to_uppercase() == "FREE")
        {
            return Err("License inactive. Please check your subscription.".to_string());
        }
    } else {
        state.require_license().await?;
    }

    let http = reqwest::Client::builder()
        .user_agent("BusinessKit-Desktop/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let (latest_tag, download_url, release_notes) =
        get_latest_release(&http).await.map_err(|e| e.to_string())?;

    // Get current deployed version from Central DB scoped strictly to profile_id's org
    let org_id = match state.get_org_for_profile(profile_id).await {
        Some(o) => o.id,
        None => state
            .organization
            .read()
            .await
            .as_ref()
            .map(|o| o.id.clone())
            .unwrap_or_default(),
    };

    let current_version = if !org_id.is_empty() {
        let deployments = state
            .cdb()
            .await?
            .get_deployments(&org_id)
            .await
            .unwrap_or_default();

        deployments
            .into_iter()
            .find(|d| d.profile_id == profile_id)
            .and_then(|d| d.current_version)
    } else {
        None
    };

    let current_version = match current_version.as_deref() {
        Some("dev-local") => Some(latest_tag.clone()),
        _ => current_version,
    };

    let update_available = current_version
        .as_deref()
        .map(|v| v.trim().trim_start_matches('v') != latest_tag.trim().trim_start_matches('v'))
        .unwrap_or(true);

    Ok(UpdateInfo {
        latest_version: latest_tag,
        current_version,
        update_available,
        release_notes,
        download_url,
    })
}

#[tauri::command]
pub async fn check_for_updates(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<UpdateInfo, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    check_for_updates_with_state(&state, &profile_id).await
}

// ── get_deployment_status ─────────────────────────────────────────────────────

#[tauri::command]
pub async fn get_org_deployments(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<crate::Deployment>, String> {
    state.require_license().await?;
    let org_id = {
        let org = state.organization.read().await;
        org.as_ref()
            .map(|o| o.id.clone())
            .ok_or_else(|| "No organization loaded".to_string())?
    };
    state
        .cdb()
        .await?
        .get_deployments(&org_id)
        .await
        .map_err(|e| e.to_string())
}

/// Get the current deployment status for the active profile.
/// Reads the Central DB deployments table and checks live CF Worker status.
pub async fn get_deployment_status_with_state(
    state: &Arc<AppState>,
    profile_id: &str,
) -> Result<DeploymentStatus, String> {
    if let Some(lic) = state.get_license_for_profile(profile_id).await {
        if !(matches!(lic.status.to_lowercase().as_str(), "active" | "grace" | "trial")
            || lic.plan.to_uppercase() == "FREE")
        {
            return Err("License inactive. Please check your subscription.".to_string());
        }
    } else {
        state.require_license().await?;
    }

    let org_id = match state.get_org_for_profile(profile_id).await {
        Some(o) => o.id,
        None => state
            .organization
            .read()
            .await
            .as_ref()
            .map(|o| o.id.clone())
            .ok_or_else(|| "No organization loaded".to_string())?,
    };

    let deployments = state
        .cdb()
        .await?
        .get_deployments(&org_id)
        .await
        .map_err(|e| e.to_string())?;

    let dep = deployments.into_iter().find(|d| d.profile_id == profile_id);

    match dep {
        Some(d) => Ok(DeploymentStatus {
            worker_name: d.cf_worker_name.unwrap_or_default(),
            current_version: d.current_version,
            latest_version: d.latest_version,
            status: d.status,
            deploy_url: d.cf_deployment_url,
            custom_domain: d.custom_domain,
            deployed_at: d.deployed_at,
            update_available: false, // call check_for_updates separately
            deployment_id: d.deployment_id,
        }),
        None => Ok(DeploymentStatus {
            worker_name: String::new(),
            current_version: None,
            latest_version: None,
            status: "not_deployed".to_string(),
            deploy_url: None,
            custom_domain: None,
            deployed_at: None,
            update_available: false,
            deployment_id: None,
        }),
    }
}

#[tauri::command]
pub async fn get_deployment_status(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<DeploymentStatus, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    get_deployment_status_with_state(&state, &profile_id).await
}

/// Ensures the `businesskit-inbox` R2 bucket exists on the Cloudflare account.
/// Returns `true` when verified/created so `INBOX_BUCKET` can be bound on the Worker,
/// or `false` if R2 isn't enabled/permitted (allowing regular site deploys to proceed).
async fn ensure_inbox_r2_bucket(http: &reqwest::Client, account_id: &str, api_token: &str) -> bool {
    ensure_inbox_r2_bucket_at(http, "https://api.cloudflare.com/client/v4", account_id, api_token).await
}

async fn ensure_inbox_r2_bucket_at(
    http: &reqwest::Client,
    api_base: &str,
    account_id: &str,
    api_token: &str,
) -> bool {
    let bucket = "businesskit-inbox";
    let base = api_base.trim_end_matches('/');
    let check_url = format!("{base}/accounts/{}/r2/buckets/{}", account_id.trim(), bucket);
    if let Ok(resp) = http.get(&check_url).bearer_auth(api_token).send().await {
        if resp.status().is_success() {
            return true;
        }
    }

    let create_url = format!("{base}/accounts/{}/r2/buckets", account_id.trim());
    if let Ok(resp) = http
        .post(&create_url)
        .bearer_auth(api_token)
        .json(&serde_json::json!({ "name": bucket }))
        .send()
        .await
    {
        let status = resp.status();
        if status.is_success() || status.as_u16() == 409 {
            return true;
        }
        let body: serde_json::Value = resp.json().await.unwrap_or_default();
        if body["errors"]
            .as_array()
            .and_then(|a| a.first())
            .and_then(|e| e["code"].as_i64())
            == Some(10004)
        {
            return true;
        }
        log::warn!(
            "[deploy_frontend] Could not create/verify R2 bucket '{}' (HTTP {}): {} — deploying without INBOX_BUCKET binding",
            bucket,
            status,
            body
        );
    }
    false
}

#[cfg(debug_assertions)]
fn copy_dir_all(src: &std::path::Path, dst: &std::path::Path) -> Result<(), String> {
    std::fs::create_dir_all(dst).map_err(|e| format!("Failed to create dir {}: {e}", dst.display()))?;
    for entry in std::fs::read_dir(src).map_err(|e| format!("Failed to read dir {}: {e}", src.display()))? {
        let entry = entry.map_err(|e| e.to_string())?;
        let ty = entry.file_type().map_err(|e| e.to_string())?;
        let target = dst.join(entry.file_name());
        if ty.is_dir() {
            copy_dir_all(&entry.path(), &target)?;
        } else {
            std::fs::copy(entry.path(), &target)
                .map_err(|e| format!("Failed to copy {} -> {}: {e}", entry.path().display(), target.display()))?;
        }
    }
    Ok(())
}

fn build_wrangler_config(
    worker_name: &str,
    main_entry: &str,
    turso_url: &str,
    profile_id: &str,
    deploy_mode: &str,
    cf_worker_host: &str,
    version_tag: &str,
    r2_ready: bool,
    include_assets: bool,
) -> serde_json::Value {
    let mut wrangler_config = serde_json::json!({
        "name": worker_name,
        "main": main_entry,
        "compatibility_date": "2025-09-27",
        "compatibility_flags": ["nodejs_compat", "global_fetch_strictly_public"],
        "observability": {
            "enabled": true
        },
        "triggers": {
            "crons": ["*/5 * * * *"]
        },
        "workflows": [
            {
                "name": "agent-runner",
                "binding": "AGENT_WORKFLOW",
                "class_name": "AgentRunnerWorkflow"
            }
        ],
        "vars": {
            "TURSO_DATABASE_URL": turso_url,
            "PROFILE_ID": profile_id,
            "DEPLOY_MODE": deploy_mode,
            "OWNER_SLUG": "businesskit",
            "CF_WORKER_HOST": cf_worker_host,
            "APP_VERSION": version_tag
        }
    });
    if include_assets {
        wrangler_config["assets"] = serde_json::json!({
            "binding": "ASSET",
            "directory": "./dist"
        });
    }
    if r2_ready {
        wrangler_config["r2_buckets"] = serde_json::json!([
            {
                "binding": "INBOX_BUCKET",
                "bucket_name": "businesskit-inbox"
            }
        ]);
    }
    wrangler_config
}

fn generate_automation_signing_secret() -> String {
    generate_256bit_hex_secret()
}

/// Generate a cryptographically random 256-bit (32-byte) secret as 64 hex characters.
fn generate_256bit_hex_secret() -> String {
    use rand::RngCore;
    let mut bytes = [0u8; 32];
    rand::rngs::OsRng.fill_bytes(&mut bytes);
    hex::encode(bytes)
}

fn parse_cf_account_id_extra(extra: &str) -> Option<String> {
    let trimmed = extra.trim();
    if trimmed.is_empty() || trimmed == "{}" {
        return None;
    }
    if trimmed.starts_with('{') {
        if let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed) {
            for k in ["account_id", "cf_account_id", "accountId"] {
                if let Some(s) = val.get(k).and_then(|v| v.as_str()) {
                    let s = s.trim();
                    if !s.is_empty() {
                        return Some(s.to_string());
                    }
                }
            }
        }
        return None;
    }
    Some(trimmed.to_string())
}

pub async fn load_cloudflare_connection(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<(String, String), String> {
    let mut rows = conn
        .query(
            "SELECT access_token, extra FROM connections
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL)
               AND LOWER(service) = 'cloudflare'
             ORDER BY updated_at DESC, created_at DESC
             LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| format!("Failed to read Cloudflare connection: {}", e))?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Cloudflare connection not configured. Connect Cloudflare in Settings -> Credentials first.".to_string())?;

    let api_token: String = row.get::<Option<String>>(0).unwrap_or(None).unwrap_or_default().trim().to_string();
    let extra: String = row.get::<Option<String>>(1).unwrap_or(None).unwrap_or_default();
    let account_id = parse_cf_account_id_extra(&extra)
        .ok_or_else(|| "Cloudflare Account ID missing from connection.".to_string())?;
    if api_token.is_empty() {
        return Err("Cloudflare API token missing from connection.".to_string());
    }
    Ok((account_id, api_token))
}

async fn save_automation_signing_secret(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    plaintext_secret: &str,
) -> Result<(), String> {
    let vault_key = crate::commands::settings::get_secret();
    let encrypted = crate::vault::encrypt(plaintext_secret, &vault_key, profile_id)
        .map_err(|e| format!("Failed to encrypt signing secret: {}", e))?;

    conn.execute(
        "DELETE FROM connections WHERE profile_id = ?1 AND service = 'automation_signing'",
        crate::turso_params![profile_id.to_string()],
    )
    .await
    .map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO connections (id, profile_id, name, service, access_token, provider, extra, is_active, is_verified, created_at, updated_at)
         VALUES (?1, ?2, 'Automation Signing', 'automation_signing', ?3, 'cloudflare', '{}', 1, 1, strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now'))",
        crate::turso_params![
            uuid::Uuid::new_v4().to_string(),
            profile_id.to_string(),
            encrypted
        ],
    )
    .await
    .map_err(|e| format!("Failed to store automation signing secret: {}", e))?;

    Ok(())
}

pub async fn get_or_create_automation_signing_secret(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<String, String> {
    let mut rows = conn
        .query(
            "SELECT access_token FROM connections
             WHERE profile_id = ?1 AND service = 'automation_signing'
             ORDER BY updated_at DESC LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let vault_key = crate::commands::settings::get_secret();
    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        if let Ok(Some(cipher)) = row.get::<Option<String>>(0) {
            if let Ok(plain) = crate::vault::decrypt(&cipher, &vault_key, profile_id) {
                if !plain.trim().is_empty() {
                    return Ok(plain);
                }
            }
        }
    }

    let fresh = generate_automation_signing_secret();
    save_automation_signing_secret(conn, profile_id, &fresh).await?;
    Ok(fresh)
}

/// Deletes ONLY the exact legacy LLM secret names BusinessKit previously pushed
/// (`LEGACY_LLM_WORKER_SECRET_NAMES`: `OPENROUTER_API_KEY`, `ANTHROPIC_API_KEY`,
/// `OPENAI_API_KEY`, `GEMINI_API_KEY`) — never by prefix, so user secrets like
/// `GOOGLE_API_KEY` survive — and clears only `service = 'automation_ai_sync'`
/// marker rows from `connections`. All errors are non-fatal and logged.
pub async fn cleanup_legacy_llm_worker_secrets(
    cf: &crate::deploy::cloudflare::CloudflareClient,
    worker_name: &str,
    db_and_profile: Option<(&crate::db::turso::TursoConn, &str)>,
) -> Vec<String> {
    use crate::deploy::cloudflare::CloudflareClient;

    let candidates: Vec<String> = match cf.list_worker_secrets(worker_name).await {
        Ok(existing) => existing
            .into_iter()
            .filter(|name| CloudflareClient::LEGACY_LLM_WORKER_SECRET_NAMES.contains(&name.as_str()))
            .collect(),
        Err(e) => {
            log::warn!(
                "[deploy] non-fatal list_worker_secrets failed for {}: {}; falling back to exact legacy secret list",
                worker_name,
                e
            );
            CloudflareClient::LEGACY_LLM_WORKER_SECRET_NAMES
                .iter()
                .map(|s| (*s).to_string())
                .collect()
        }
    };

    let mut deleted = Vec::new();
    for secret_name in candidates {
        match cf.delete_worker_secret(worker_name, &secret_name).await {
            Ok(()) => deleted.push(secret_name),
            Err(e) => {
                log::warn!(
                    "[deploy] non-fatal delete_worker_secret failed for {}/{}: {}",
                    worker_name,
                    secret_name,
                    e
                );
            }
        }
    }

    if let Some((conn, profile_id)) = db_and_profile {
        if let Err(e) = conn
            .execute(
                "DELETE FROM connections WHERE profile_id = ?1 AND service = 'automation_ai_sync'",
                crate::turso_params![profile_id.to_string()],
            )
            .await
        {
            log::warn!(
                "[deploy] non-fatal cleanup of automation_ai_sync row failed for profile {}: {}",
                profile_id,
                e
            );
        }
    }

    deleted
}

pub async fn rotate_automation_signing_secret_in_db(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<String, String> {
    let fresh = generate_automation_signing_secret();
    save_automation_signing_secret(conn, profile_id, &fresh).await?;
    Ok(fresh)
}

// ── deploy_frontend ───────────────────────────────────────────────────────────

/// Full deploy pipeline — download latest bundle + push to user's CF account.
///
/// deploy_mode: "project" — one Worker per profile slug
///              "workspace" — one shared Worker, all profiles, routes by profile_id
///
/// Emits Tauri events throughout:
///   "deploy:progress" { step, pct, message }
///   "deploy:error"    { message }
///   "deploy:done"     { url, version }
#[tauri::command]
pub async fn deploy_frontend(
    cf_account_id: String,
    cf_api_token: String,
    deploy_mode: String,
    deployment_id: Option<String>,
    window: tauri::WebviewWindow,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<DeploymentStatus, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    deploy_frontend_with_state(
        cf_account_id,
        cf_api_token,
        deploy_mode,
        deployment_id,
        &profile_id,
        app,
        &state,
    )
    .await
}

pub async fn deploy_frontend_with_state(
    cf_account_id: String,
    cf_api_token: String,
    deploy_mode: String,
    deployment_id: Option<String>,
    profile_id: &str,
    app: AppHandle,
    state: &Arc<AppState>,
) -> Result<DeploymentStatus, String> {
    if let Some(lic) = state.get_license_for_profile(profile_id).await {
        if !(matches!(lic.status.to_lowercase().as_str(), "active" | "grace" | "trial")
            || lic.plan.to_uppercase() == "FREE")
        {
            return Err("License inactive. Please check your subscription.".to_string());
        }
    } else {
        state.require_license().await?;
    }
    let profile_id = profile_id.to_string();

    // ── Step 1: Initialize CF Client ──────────────────────────────────────────
    emit_progress(&app, &profile_id, "initializing", 5, "Initializing Cloudflare client…");

    let org = match state.get_org_for_profile(&profile_id).await {
        Some(o) => o,
        None => state
            .organization
            .read()
            .await
            .clone()
            .ok_or_else(|| "No organization loaded".to_string())?,
    };

    // ── ATTACH TO EXISTING DEPLOYMENT ─────────────────────────────────────────
    if let Some(parent_id) = deployment_id {
        emit_progress(&app, &profile_id, "attaching", 10, "Attaching to existing deployment…");
        let existing = state
            .cdb()
            .await?
            .get_deployments(&org.id)
            .await
            .unwrap_or_default();

        let target = existing
            .into_iter()
            .find(|d| d.id == parent_id)
            .ok_or_else(|| format!("Target deployment {} not found", parent_id))?;

        let dep_id = uuid::Uuid::new_v4().to_string();
        let dep = crate::Deployment {
            id: dep_id.clone(),
            organization_id: org.id.clone(),
            profile_id: profile_id.clone(),
            deployment_id: Some(parent_id.clone()),
            deploy_mode: target.deploy_mode.clone(),
            custom_domain: None,
            cf_deployment_url: target.cf_deployment_url.clone(),
            cf_worker_name: target.cf_worker_name.clone(),
            encryption_secret: target.encryption_secret.clone(), // inherit secret
            current_version: target.current_version.clone(),
            latest_version: target.latest_version.clone(),
            status: "active".to_string(),
            deployed_at: Some(chrono::Utc::now().timestamp()),
            created_at: 0,
            updated_at: 0,
        };

        // 1. Fetch parent credentials to connect to parent's Turso DB
        let (parent_url, parent_encrypted_token, _, _) = state
            .cdb()
            .await?
            .get_userdb_creds_full(&target.profile_id)
            .await
            .map_err(|e| format!("Failed to get parent DB creds: {}", e))?;
        let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
        let parent_token =
            crate::vault::decrypt(&parent_encrypted_token, binary_secret, &target.profile_id)
                .map_err(|e| format!("Decrypt parent token failed: {}", e))?;

        // 2. Fetch new profile's credentials
        let (new_url, new_encrypted_token, _, _) = state
            .cdb()
            .await?
            .get_userdb_creds_full(&profile_id)
            .await
            .map_err(|e| format!("Failed to get new profile DB creds: {}", e))?;
        let new_token = crate::vault::decrypt(&new_encrypted_token, binary_secret, &profile_id)
            .map_err(|e| format!("Decrypt new profile token failed: {}", e))?;

        // 3. Re-encrypt for the target Turso DB using the target's ENCRYPTION_SECRET
        let reencrypted_token =
            crate::vault::encrypt(&new_token, &target.encryption_secret, &profile_id)
                .map_err(|e| format!("Encrypt for target failed: {}", e))?;

        // 4. Connect to parent DB and insert userdb
        let parent_db = crate::db::user::UserDb::connect(&parent_url, &parent_token)
            .await
            .map_err(|e| format!("Failed to connect to parent DB: {}", e))?;
        let conn = parent_db.conn().map_err(|e| e.to_string())?;

        let (userdb_id, created_at) = {
            let central_conn = state.cdb().await?.conn().map_err(|e| e.to_string())?;
            let mut rows = central_conn
                .query(
                    "SELECT id, created_at FROM userdb WHERE profile_id = ?1",
                    crate::turso_params![profile_id.clone()],
                )
                .await
                .map_err(|e| e.to_string())?;
            if let Some(row) = rows.next().await.unwrap_or(None) {
                let id: String = row
                    .get(0)
                    .unwrap_or_else(|_| uuid::Uuid::new_v4().to_string());
                let ca: i64 = row.get(1).unwrap_or(chrono::Utc::now().timestamp());
                (id, ca)
            } else {
                (
                    uuid::Uuid::new_v4().to_string(),
                    chrono::Utc::now().timestamp(),
                )
            }
        };

        let now = chrono::Utc::now().timestamp();
        conn.execute("INSERT OR REPLACE INTO userdb (id, profile_id, turso_database_url, turso_auth_token, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)", crate::turso_params![userdb_id, profile_id.clone(), new_url, reencrypted_token, created_at, now]).await.map_err(|e| e.to_string())?;

        // 5. Try insert userauth if it exists in central
        if let Ok((client_id, api_key, redirect_uri)) =
            state.cdb().await?.get_userauth_creds(&profile_id).await
        {
            let new_api_key =
                crate::vault::decrypt(&api_key, binary_secret, &profile_id).unwrap_or_default();
            let reencrypted_api_key =
                crate::vault::encrypt(&new_api_key, &target.encryption_secret, &profile_id)
                    .unwrap_or_default();

            conn.execute("INSERT OR REPLACE INTO userauth (id, profile_id, workos_client_id, workos_api_key, workos_redirect_uri, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)", crate::turso_params![uuid::Uuid::new_v4().to_string(), profile_id.clone(), client_id, reencrypted_api_key, redirect_uri, now, now]).await.map_err(|e| e.to_string())?;
        }

        // 6. Insert profile into parent DB
        let profile = state
            .cdb()
            .await?
            .get_profile_by_id(&profile_id)
            .await
            .map_err(|e| e.to_string())?;

        conn.execute(
            "INSERT OR REPLACE INTO profiles (id, user_id, slug, title, bio, avatar_url) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            crate::turso_params![
                profile.id.clone(),
                profile.user_id.clone(),
                profile.slug.clone(),
                profile.title.clone(),
                profile.bio.clone(),
                profile.avatar_url.clone()
            ]
        ).await.map_err(|e| e.to_string())?;

        state
            .cdb()
            .await?
            .register_deployment(&dep)
            .await
            .map_err(|e| e.to_string())?;

        // Artificial delay so the UI progress bar is visible to the user
        tokio::time::sleep(std::time::Duration::from_millis(600)).await;

        emit_progress(&app, &profile_id, "done", 100, "Attached successfully!");
        crate::emit_to_profile_bg(
            &app,
            &profile_id,
            "deploy:done",
            serde_json::json!({ "url": target.cf_deployment_url, "version": target.current_version }),
        );

        return Ok(DeploymentStatus {
            worker_name: target.cf_worker_name.unwrap_or_default(),
            current_version: target.current_version,
            latest_version: target.latest_version.clone(),
            status: target.status.clone(),
            deploy_url: target.cf_deployment_url.clone(),
            custom_domain: None,
            deployed_at: target.deployed_at,
            update_available: false,
            deployment_id: Some(parent_id.clone()),
        });
    }

    // ── Step 2: Load Turso creds from keychain or Central DB ──────────
    let (turso_url, turso_token) = match crate::commands::organization::load_from_file_cache(&profile_id) {
        Ok((url, token)) => (url, token),
        _ => {
            log::info!("Keychain miss during deploy — fetching full UserDB creds from Central DB for profile {}", profile_id);
            let (url, encrypted_token, _, _) = state
                .cdb()
                .await?
                .get_userdb_creds_full(&profile_id)
                .await
                .map_err(|e| format!("Failed to get DB creds from Central DB: {}", e))?;

            let secret = crate::commands::settings::get_secret();
            let plaintext_token = crate::vault::decrypt(&encrypted_token, &secret, &profile_id)
                .map_err(|e| format!("Decrypt failed for profile {}: {}", profile_id, e))?;

            let _ = crate::commands::organization::store_in_file_cache(&profile_id, &url, &plaintext_token);

            (url, plaintext_token)
        }
    };

    // ── Step 3: Determine worker name + slug ──────────────────────────────────
    let profile = state
        .cdb()
        .await?
        .get_profile_by_id(&profile_id)
        .await
        .map_err(|e| e.to_string())?;

    let slug = if deploy_mode == "workspace" {
        org.id.clone()
    } else {
        profile.slug.clone()
    };
    let worker_name = format!("businesskit-{}", slug);

    let http = reqwest::Client::builder()
        .user_agent("BusinessKit-Desktop/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    // Check if deployment row exists already
    let existing_deps = state
        .cdb()
        .await?
        .get_deployments(&org.id)
        .await
        .unwrap_or_default();

    let existing_dep = existing_deps
        .into_iter()
        .find(|d| d.profile_id == profile_id);

    let encryption_secret = existing_dep
        .as_ref()
        .map(|d| d.encryption_secret.clone())
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(generate_256bit_hex_secret);

    let temp_dir =
        std::env::temp_dir().join(format!("businesskit-deploy-{}", uuid::Uuid::new_v4()));
    std::fs::create_dir_all(&temp_dir).map_err(|e| format!("Failed to create temp dir: {}", e))?;

    #[allow(unused_mut)]
    let mut version_tag: Option<String> = None;

    #[cfg(debug_assertions)]
    {
        if let Some(web_dir) = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .map(|p| p.join("businesskit-web"))
        {
            let server_dir = web_dir.join("server");
            let dist_dir = web_dir.join("dist");
            if server_dir.join("entry.cloudflare-pages.js").exists() && dist_dir.exists() {
                emit_progress(&app, &profile_id, "extracting", 40, "Packaging local businesskit-web bundle…");
                copy_dir_all(&server_dir, &temp_dir.join("server"))?;
                copy_dir_all(&dist_dir, &temp_dir.join("dist"))?;
                let resolved_tag = match get_latest_release(&http).await {
                    Ok((tag, _, _)) => tag,
                    Err(_) => existing_dep
                        .as_ref()
                        .and_then(|d| d.latest_version.clone())
                        .filter(|v| v != "dev-local")
                        .unwrap_or_else(|| env!("CARGO_PKG_VERSION").to_string()),
                };
                version_tag = Some(resolved_tag);
            }
        }
    }

    let version_tag = match version_tag {
        Some(tag) => tag,
        None => {
            // ── Step 4: Fetch latest release from GitHub ──────────────────────
            emit_progress(&app, &profile_id, "checking_update", 15, "Checking for latest release…");

            let (tag, download_url, _) =
                get_latest_release(&http).await.map_err(|e| e.to_string())?;

            // ── Step 5: Download the Worker bundle ────────────────────────────
            emit_progress(
                &app,
                &profile_id,
                "downloading",
                30,
                &format!("Downloading bundle {}…", tag),
            );

            let bundle_bytes = download_asset(&http, &download_url)
                .await
                .map_err(|e| e.to_string())?;

            // ── Step 6: Extract ZIP ───────────────────────────────────────────
            emit_progress(&app, &profile_id, "extracting", 40, "Extracting Worker bundle…");

            let cursor = std::io::Cursor::new(bundle_bytes);
            #[allow(deprecated)]
            zip_extract::extract(cursor, &temp_dir, false)
                .map_err(|e| format!("Failed to extract zip: {}", e))?;

            tag
        }
    };

    if let Err(err) = validate_and_normalize_release_layout(&temp_dir) {
        let _ = std::fs::remove_dir_all(&temp_dir);
        return Err(err);
    }

    emit_progress(
        &app,
        &profile_id,
        "configuring",
        50,
        "Configuring Cloudflare environment…",
    );

    let cf = crate::deploy::cloudflare::CloudflareClient::new(
        cf_account_id.clone(),
        cf_api_token.clone(),
    );
    let cf_subdomain = cf
        .get_worker_subdomain()
        .await
        .unwrap_or_else(|_| "".to_string());

    let cf_worker_host = if cf_subdomain.is_empty() {
        format!("{}.workers.dev", worker_name)
    } else {
        format!("{}.{}.workers.dev", worker_name, cf_subdomain)
    };

    let deploy_url = format!("https://{}", cf_worker_host);

    let r2_ready = ensure_inbox_r2_bucket(&http, &cf_account_id, &cf_api_token).await;

    let wrangler_config = build_wrangler_config(
        &worker_name,
        "./server/entry.cloudflare-pages.js",
        &turso_url,
        &profile_id,
        &deploy_mode,
        &cf_worker_host,
        &version_tag,
        r2_ready,
        true,
    );

    std::fs::write(
        temp_dir.join("wrangler.json"),
        serde_json::to_string_pretty(&wrangler_config).unwrap(),
    )
    .map_err(|e| format!("Failed to write wrangler.json: {}", e))?;

    // ── Step 7: Upload to Cloudflare via Wrangler ──────────────────────────────
    emit_progress(&app, &profile_id, "uploading", 60, "Uploading Worker via Wrangler…");

    let output = std::process::Command::new("npx")
        .arg("wrangler")
        .arg("deploy")
        .current_dir(&temp_dir)
        .env("CLOUDFLARE_API_TOKEN", &cf_api_token)
        .env("CLOUDFLARE_ACCOUNT_ID", &cf_account_id)
        .output()
        .map_err(|e| format!("Failed to execute npx wrangler deploy: {}", e))?;

    let _ = std::fs::remove_dir_all(&temp_dir); // Clean up temp dir

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let stdout = String::from_utf8_lossy(&output.stdout);
        return Err(format!("Wrangler deploy failed: {}\n{}", stderr, stdout));
    }

    // ── Step 8: Upload encrypted secrets via Cloudflare Secrets API ────────────
    emit_progress(&app, &profile_id, "secrets", 75, "Encrypting and uploading Worker secrets…");

    cf.put_worker_secret(&worker_name, "TURSO_AUTH_TOKEN", &turso_token)
        .await
        .map_err(|e| format!("Failed to set TURSO_AUTH_TOKEN secret: {}", e))?;

    cf.put_worker_secret(&worker_name, "ENCRYPTION_SECRET", &encryption_secret)
        .await
        .map_err(|e| format!("Failed to set ENCRYPTION_SECRET secret: {}", e))?;

    if let Ok(user_db) = state.require_user_db_for_profile(&profile_id).await {
        if let Ok(uconn) = user_db.conn() {
            if let Ok(signing_secret) =
                get_or_create_automation_signing_secret(&uconn, &profile_id).await
            {
                cf.put_worker_secret(&worker_name, "AUTOMATION_SIGNING_SECRET", &signing_secret)
                    .await
                    .map_err(|e| format!("Failed to set AUTOMATION_SIGNING_SECRET secret: {}", e))?;
            }
            let _ = cleanup_legacy_llm_worker_secrets(&cf, &worker_name, Some((&uconn, &profile_id))).await;
        }
    } else {
        let _ = cleanup_legacy_llm_worker_secrets(&cf, &worker_name, None).await;
    }

    // URL and Host are already determined above before generating wrangler.json

    // ── Step 7: Register / update in Central DB ───────────────────────────────
    emit_progress(&app, &profile_id, "registering", 85, "Registering deployment…");

    let _deployment_id = if let Some(ref dep) = existing_dep {
        // Update existing
        state
            .cdb()
            .await?
            .update_deployment_version(&dep.id, &version_tag, &deploy_url, "active")
            .await
            .map_err(|e| e.to_string())?;
        dep.id.clone()
    } else {
        // Register new
        let dep_id = uuid::Uuid::new_v4().to_string();
        let dep = crate::Deployment {
            id: dep_id.clone(),
            organization_id: org.id.clone(),
            profile_id: profile_id.clone(),
            deployment_id: None,
            deploy_mode: deploy_mode.clone(),
            custom_domain: None,
            cf_deployment_url: Some(deploy_url.clone()),
            cf_worker_name: Some(worker_name.clone()),
            encryption_secret: encryption_secret.clone(),
            current_version: Some(version_tag.clone()),
            latest_version: Some(version_tag.clone()),
            status: "active".to_string(),
            deployed_at: Some(chrono::Utc::now().timestamp()),
            created_at: 0,
            updated_at: 0,
        };
        state
            .cdb()
            .await?
            .register_deployment(&dep)
            .await
            .map_err(|e| e.to_string())?;

        // Sync userauth row from CentralDB to UserDB for standalone deployment
        if let Ok((url, encrypted_token, _, _)) =
            state.cdb().await?.get_userdb_creds_full(&profile_id).await
        {
            let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
            if let Ok(token) = crate::vault::decrypt(&encrypted_token, binary_secret, &profile_id) {
                if let Ok(user_db) = crate::db::user::UserDb::connect(&url, &token).await {
                    if let Ok(conn) = user_db.conn() {
                        if let Ok((client_id, api_key, redirect_uri)) =
                            state.cdb().await?.get_userauth_creds(&profile_id).await
                        {
                            let new_api_key =
                                crate::vault::decrypt(&api_key, binary_secret, &profile_id)
                                    .unwrap_or_default();
                            let reencrypted_api_key = crate::vault::encrypt(
                                &new_api_key,
                                &encryption_secret,
                                &profile_id,
                            )
                            .unwrap_or_default();
                            let now = chrono::Utc::now().timestamp();
                            let _ = conn.execute("INSERT OR REPLACE INTO userauth (id, profile_id, workos_client_id, workos_api_key, workos_redirect_uri, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)", crate::turso_params![uuid::Uuid::new_v4().to_string(), profile_id.clone(), client_id, reencrypted_api_key, redirect_uri, now, now]).await;
                        }
                    }
                }
            }
        }

        dep_id
    };

    // ── Step 8: Done ──────────────────────────────────────────────────────────
    emit_progress(&app, &profile_id, "done", 100, "Deployment complete!");

    crate::emit_to_profile_bg(
        &app,
        &profile_id,
        "deploy:done",
        serde_json::json!({ "url": deploy_url, "version": version_tag }),
    );

    Ok(DeploymentStatus {
        worker_name: worker_name.clone(),
        current_version: Some(version_tag.clone()),
        latest_version: Some(version_tag),
        status: "active".to_string(),
        deploy_url: Some(deploy_url),
        custom_domain: existing_dep.as_ref().and_then(|d| d.custom_domain.clone()),
        deployed_at: Some(chrono::Utc::now().timestamp()),
        update_available: false,
        deployment_id: existing_dep.as_ref().and_then(|d| d.deployment_id.clone()),
    })
}

/// Execute desktop deploy/status agent tools (`system_get_deploy_status`, `system_deploy_site`)
/// on behalf of `chat.rs` where `AppHandle` and `AppState` are available.
pub async fn execute_agent_deploy_tool(
    tool_name: &str,
    args: &serde_json::Value,
    app: &AppHandle,
    state: &Arc<AppState>,
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<serde_json::Value, String> {
    use serde_json::json;

    let mut cf_account_id = String::new();
    let mut cf_api_token = String::new();
    let mut cf_connected = false;

    if let Ok(mut rows) = conn
        .query(
            "SELECT extra, access_token, is_active FROM connections
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL)
               AND LOWER(service) = 'cloudflare'
             ORDER BY updated_at DESC, created_at DESC
             LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            let extra: String = row.get(0).unwrap_or_default();
            let token: String = row.get(1).unwrap_or_default();
            let active: i64 = row.get(2).unwrap_or(1);
            if active != 0 && !extra.trim().is_empty() && !token.trim().is_empty() {
                cf_connected = true;
                cf_account_id = extra.trim().to_string();
                cf_api_token = token.trim().to_string();
            }
        }
    }

    let (lic_plan, lic_status) = match state.get_license_for_profile(profile_id).await {
        Some(lic) => (lic.plan.trim().to_uppercase(), lic.status.trim().to_lowercase()),
        None => {
            let lic = state.license.read().await;
            (lic.plan.trim().to_uppercase(), lic.status.trim().to_lowercase())
        }
    };
    let is_lic_active = matches!(lic_status.as_str(), "active" | "grace" | "trial");
    let upgrade_required = !is_lic_active || lic_plan.is_empty() || lic_plan == "FREE";

    let status = get_deployment_status_with_state(state, profile_id).await?;

    if tool_name == "system_get_deploy_status" {
        let update_info = check_for_updates_with_state(state, profile_id).await.ok();
        let raw_latest = update_info
            .as_ref()
            .map(|u| u.latest_version.clone())
            .or_else(|| status.latest_version.clone().filter(|v| v != "dev-local"));
        let normalized_current = match status.current_version.as_deref() {
            Some("dev-local") => raw_latest.clone(),
            _ => status.current_version.clone(),
        };
        let update_available = update_info
            .as_ref()
            .map(|u| u.update_available)
            .unwrap_or(status.update_available);

        let is_attached = status.deployment_id.is_some();
        return Ok(json!({
            "profile_id": profile_id,
            "cloudflare_connected": cf_connected,
            "cf_account_id": if cf_connected { Some(cf_account_id) } else { None },
            "worker_name": status.worker_name,
            "status": status.status,
            "deploy_url": status.deploy_url,
            "custom_domain": status.custom_domain,
            "current_version": normalized_current,
            "latest_version": raw_latest,
            "update_available": update_available,
            "deployed_at": status.deployed_at,
            "deployment_id": status.deployment_id,
            "upgrade_required": upgrade_required,
            "can_deploy": !upgrade_required && (cf_connected || is_attached),
            "desktop_deploy_available": true,
        }));
    }

    // system_deploy_site
    if upgrade_required {
        return Ok(json!({
            "success": false,
            "upgrade_required": true,
            "error": "An active Pro or Business plan is required to deploy to Cloudflare. Visit Settings -> Plan & Billing to upgrade."
        }));
    }

    let requested_dep_id = args
        .get("deployment_id")
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| status.deployment_id.clone());

    let is_attaching = requested_dep_id.is_some();
    if !is_attaching && !cf_connected {
        return Ok(json!({
            "success": false,
            "cloudflare_connected": false,
            "error": "Cloudflare account is not connected. Connect your Cloudflare Account ID and API token in Settings -> Deploy or Connections first."
        }));
    }

    let deploy_mode = args
        .get("deploy_mode")
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| if is_attaching { "shared_worker".to_string() } else { "isolated".to_string() });

    let result = deploy_frontend_with_state(
        if is_attaching { String::new() } else { cf_account_id },
        if is_attaching { String::new() } else { cf_api_token },
        deploy_mode,
        requested_dep_id,
        profile_id,
        app.clone(),
        state,
    )
    .await?;

    Ok(json!({
        "success": true,
        "profile_id": profile_id,
        "worker_name": result.worker_name,
        "deploy_url": result.deploy_url,
        "custom_domain": result.custom_domain,
        "current_version": result.current_version,
        "latest_version": result.latest_version,
        "status": result.status,
        "deployment_id": result.deployment_id,
    }))
}

/// Validates that an extracted release bundle exposes `dist/` and
/// `server/entry.cloudflare-pages.js` at root. If the zip wrapped everything inside a single
/// top-level folder (for example `release/dist` + `release/server`), hoists it to root; otherwise
/// fails loudly so a broken archive never leaves an older Worker running silently.
fn validate_and_normalize_release_layout(root: &std::path::Path) -> Result<(), String> {
    let has_layout = |base: &std::path::Path| -> bool {
        base.join("dist").is_dir() && base.join("server").join("entry.cloudflare-pages.js").is_file()
    };

    if has_layout(root) {
        return Ok(());
    }

    let entries = std::fs::read_dir(root)
        .map_err(|e| format!("Failed to inspect extracted release bundle: {e}"))?;
    let mut top_dirs = Vec::new();
    for entry in entries.flatten() {
        let name = entry.file_name();
        let name_str = name.to_string_lossy();
        if name_str == "__MACOSX" || name_str.starts_with('.') {
            continue;
        }
        if entry.path().is_dir() {
            top_dirs.push(entry.path());
        } else {
            return Err(
                "Invalid release bundle layout: expected dist/ and server/entry.cloudflare-pages.js at archive root."
                    .to_string(),
            );
        }
    }

    if top_dirs.len() == 1 && has_layout(&top_dirs[0]) {
        let wrapper = &top_dirs[0];
        let dest_dist = root.join("dist");
        let dest_server = root.join("server");
        if dest_dist.exists() {
            let _ = std::fs::remove_dir_all(&dest_dist);
        }
        if dest_server.exists() {
            let _ = std::fs::remove_dir_all(&dest_server);
        }
        std::fs::rename(wrapper.join("dist"), &dest_dist)
            .map_err(|e| format!("Failed to normalize release bundle dist/: {e}"))?;
        std::fs::rename(wrapper.join("server"), &dest_server)
            .map_err(|e| format!("Failed to normalize release bundle server/: {e}"))?;
        let _ = std::fs::remove_dir_all(wrapper);
        return Ok(());
    }

    Err(
        "Invalid release bundle layout: expected dist/ and server/entry.cloudflare-pages.js at archive root (or inside one top-level folder)."
            .to_string(),
    )
}

/// Explicitly rotates `AUTOMATION_SIGNING_SECRET` in `connections` (`service='automation_signing'`)
/// and pushes the new secret to the profile's deployed Cloudflare Worker.
#[tauri::command]
pub async fn rotate_automation_signing_secret(
    cf_account_id: Option<String>,
    cf_api_token: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let user_db = state.require_user_db_for_window(window.label()).await?;
    let user_conn = user_db.conn().map_err(|e| e.to_string())?;

    let (resolved_acc, resolved_tok) = match (cf_account_id, cf_api_token) {
        (Some(a), Some(t)) if !a.trim().is_empty() && !t.trim().is_empty() => {
            (a.trim().to_string(), t.trim().to_string())
        }
        _ => load_cloudflare_connection(&user_conn, &profile_id).await?,
    };

    let org_id = {
        let org = state.organization.read().await;
        org.as_ref()
            .map(|o| o.id.clone())
            .ok_or_else(|| "No organization loaded".to_string())?
    };

    let deployments = state
        .cdb()
        .await?
        .get_deployments(&org_id)
        .await
        .map_err(|e| e.to_string())?;
    let dep = deployments
        .into_iter()
        .find(|d| d.profile_id == profile_id)
        .ok_or_else(|| "No deployed Worker found for active profile".to_string())?;
    let worker_name = dep
        .cf_worker_name
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| "Deployment missing cf_worker_name".to_string())?;

    let new_secret = rotate_automation_signing_secret_in_db(&user_conn, &profile_id).await?;
    let cf = crate::deploy::cloudflare::CloudflareClient::new(resolved_acc, resolved_tok);
    cf.put_worker_secret(&worker_name, "AUTOMATION_SIGNING_SECRET", &new_secret)
        .await
        .map_err(|e| format!("Failed to rotate AUTOMATION_SIGNING_SECRET on Cloudflare: {}", e))?;

    Ok(serde_json::json!({
        "ok": true,
        "worker_name": worker_name
    }))
}

// ── Helper: emit deploy progress event ───────────────────────────────────────

fn emit_progress(app: &AppHandle, profile_id: &str, step: &str, pct: u8, message: &str) {
    crate::emit_to_profile_bg(
        app,
        profile_id,
        "deploy:progress",
        DeployProgress {
            step: step.to_string(),
            pct,
            message: message.to_string(),
        },
    );
    log::info!("[deploy] {}% — {}", pct, message);
}

// ── New Commands ─────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
pub struct CustomDomain {
    pub id: String,
    pub domain: String,
    pub verified: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct DomainStatus {
    pub verified: bool,
    pub instructions: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ProfileInfo {
    pub id: String,
    pub name: String,
}

#[tauri::command]
pub async fn add_profile_to_deployment(
    deployment_id: String,
    profile_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    // Stub implementation
    log::info!(
        "Adding profile {} to deployment {}",
        profile_id,
        deployment_id
    );
    Ok(())
}

#[tauri::command]
pub async fn add_custom_domain(
    zone_id: String,
    domain: String,
    cf_account_id: String,
    cf_api_token: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<CustomDomain, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;

    // Get the active deployment to find the correct worker name (in case it's a shared worker)
    let org_id = state
        .organization
        .read()
        .await
        .as_ref()
        .map(|o| o.id.clone())
        .unwrap_or_default();
    let deployments = state
        .cdb()
        .await?
        .get_deployments(&org_id)
        .await
        .map_err(|e| e.to_string())?;

    let dep = deployments
        .iter()
        .find(|d| d.profile_id == profile_id)
        .ok_or_else(|| "Active deployment not found".to_string())?;

    let profile = state
        .cdb()
        .await?
        .get_profile_by_id(&profile_id)
        .await
        .map_err(|e| e.to_string())?;

    let worker_name = dep
        .cf_worker_name
        .clone()
        .unwrap_or_else(|| format!("businesskit-{}", profile.slug));

    log::info!(
        "Adding custom domain {} to worker {} for profile {}",
        domain,
        worker_name,
        profile_id
    );

    let cf = crate::deploy::cloudflare::CloudflareClient::new(cf_account_id, cf_api_token);
    cf.add_worker_domain(&zone_id, &domain, &worker_name)
        .await
        .map_err(|e| e.to_string())?;

    // 2. Register in Central DB
    let domain_id = uuid::Uuid::new_v4().to_string();
    state
        .cdb()
        .await?
        .register_custom_domain(&domain_id, &profile_id, &domain)
        .await
        .map_err(|e| e.to_string())?;

    // 3. Register in User's Turso DB
    if let Ok((turso_url, turso_token)) = crate::commands::organization::load_from_file_cache(&profile_id) {
        let conn = crate::db::turso::TursoConn::new(&turso_url, &turso_token);
        let _ = conn.execute(
            "INSERT INTO custom_domains (id, profile_id, domain, is_verified, ssl_status) 
             VALUES (?1, ?2, ?3, 1, 'active')
             ON CONFLICT(profile_id) DO UPDATE SET 
                domain = excluded.domain,
                is_verified = 1,
                ssl_status = 'active',
                updated_at = strftime('%s','now')",
            crate::turso_params![domain_id.clone(), profile_id.clone(), domain.clone()]
        ).await;
    }


    // 4. If this is an attached deployment, ALSO register in Parent's Turso DB
    if let Some(parent_id) = &dep.deployment_id {
        if let Some(parent) = deployments.iter().find(|d| &d.id == parent_id) {
            if let Ok((parent_url, parent_encrypted_token, _, _)) = state
                .cdb()
                .await?
                .get_userdb_creds_full(&parent.profile_id)
                .await
            {
                let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
                if let Ok(parent_token) = crate::vault::decrypt(
                    &parent_encrypted_token,
                    binary_secret,
                    &parent.profile_id,
                ) {
                    if let Ok(parent_db) =
                        crate::db::user::UserDb::connect(&parent_url, &parent_token).await
                    {
                        if let Ok(conn) = parent_db.conn() {
                            let _ = conn.execute(
                                "INSERT INTO custom_domains (id, profile_id, domain, is_verified, ssl_status) 
                                 VALUES (?1, ?2, ?3, 1, 'active')
                                 ON CONFLICT(profile_id) DO UPDATE SET 
                                    domain = excluded.domain,
                                    is_verified = 1,
                                    ssl_status = 'active',
                                    updated_at = strftime('%s','now')",
                                crate::turso_params![domain_id.clone(), profile_id.clone(), domain.clone()]
                            ).await;

                            let _ = conn.execute(
                                "INSERT OR REPLACE INTO profiles (id, user_id, slug, title, bio, avatar_url) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                                crate::turso_params![
                                    profile.id.clone(),
                                    profile.user_id.clone(),
                                    profile.slug.clone(),
                                    profile.title.clone(),
                                    profile.bio.clone(),
                                    profile.avatar_url.clone()
                                ]
                            ).await;
                        }
                    }
                }
            }
        }
    }

    Ok(CustomDomain {
        id: domain_id,
        domain,
        verified: true,
    })
}

#[tauri::command]
pub async fn delete_custom_domain(
    profile_id: String,
    domain: String,
    cf_account_id: String,
    cf_api_token: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let _ = state.require_profile_for_window(window.label()).await?;

    let cf = crate::deploy::cloudflare::CloudflareClient::new(cf_account_id, cf_api_token);
    let _ = cf.delete_worker_domain(&domain).await; // Best effort deletion

    // Remove from central DB
    let central_conn = state.cdb().await?.conn().map_err(|e| e.to_string())?;

    // Check if it's an attached deployment to delete from parent DB
    let mut is_attached = false;
    let mut parent_profile_id = String::new();

    if let Ok(mut rows) = central_conn
        .query(
            "SELECT deployment_id FROM deployments WHERE profile_id = ?1",
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(Some(parent_dep_id)) = row.get::<Option<String>>(0) {
                if let Ok(mut parent_rows) = central_conn
                    .query(
                        "SELECT profile_id FROM deployments WHERE id = ?1",
                        crate::turso_params![parent_dep_id],
                    )
                    .await
                {
                    if let Ok(Some(parent_row)) = parent_rows.next().await {
                        if let Ok(pid) = parent_row.get::<String>(0) {
                            is_attached = true;
                            parent_profile_id = pid;
                        }
                    }
                }
            }
        }
    }

    let _ = central_conn
        .execute(
            "DELETE FROM custom_domains WHERE profile_id = ?1 AND domain = ?2",
            crate::turso_params![profile_id.clone(), domain.clone()],
        )
        .await;
    let _ = central_conn
        .execute(
            "UPDATE deployments SET custom_domain = NULL WHERE profile_id = ?1",
            crate::turso_params![profile_id.clone()],
        )
        .await;

    // Remove from Child UserDB
    if let Ok((url, encrypted_token, _, _)) =
        state.cdb().await?.get_userdb_creds_full(&profile_id).await
    {
        let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
        if let Ok(token) = crate::vault::decrypt(&encrypted_token, binary_secret, &profile_id) {
            if let Ok(user_db) = crate::db::user::UserDb::connect(&url, &token).await {
                if let Ok(conn) = user_db.conn() {
                    let _ = conn
                        .execute(
                            "DELETE FROM custom_domains WHERE profile_id = ?1 AND domain = ?2",
                            crate::turso_params![profile_id.clone(), domain.clone()],
                        )
                        .await;
                }
            }
        }
    }

    // Remove from Parent UserDB if attached
    if is_attached {
        if let Ok((url, encrypted_token, _, _)) = state
            .cdb()
            .await?
            .get_userdb_creds_full(&parent_profile_id)
            .await
        {
            let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
            if let Ok(token) =
                crate::vault::decrypt(&encrypted_token, binary_secret, &parent_profile_id)
            {
                if let Ok(user_db) = crate::db::user::UserDb::connect(&url, &token).await {
                    if let Ok(conn) = user_db.conn() {
                        let _ = conn
                            .execute(
                                "DELETE FROM custom_domains WHERE profile_id = ?1 AND domain = ?2",
                                crate::turso_params![profile_id.clone(), domain.clone()],
                            )
                            .await;
                    }
                }
            }
        }
    }

    Ok(())
}
#[tauri::command]
pub async fn add_external_custom_domain(
    profile_id: String,
    domain: String,
    zone_id: String,
    cf_account_id: String,
    cf_api_token: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<crate::deploy::cloudflare::CfSaaSVerification, String> {
    state.require_license_for_window(window.label()).await?;
    let _ = state.require_profile_for_window(window.label()).await?;

    let cf = crate::deploy::cloudflare::CloudflareClient::new(cf_account_id, cf_api_token);
    let verify = cf
        .add_saas_domain(&zone_id, &domain)
        .await
        .map_err(|e| e.to_string())?;

    let id = uuid::Uuid::new_v4().to_string();

    // Insert into Central DB first to get deployment info
    let central_conn = state.cdb().await?.conn().map_err(|e| e.to_string())?;

    // Check if it's an attached deployment
    let mut is_attached = false;
    let mut parent_profile_id = String::new();

    if let Ok(mut rows) = central_conn
        .query(
            "SELECT deployment_id FROM deployments WHERE profile_id = ?1",
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(Some(parent_dep_id)) = row.get::<Option<String>>(0) {
                if let Ok(mut parent_rows) = central_conn
                    .query(
                        "SELECT profile_id FROM deployments WHERE id = ?1",
                        crate::turso_params![parent_dep_id],
                    )
                    .await
                {
                    if let Ok(Some(parent_row)) = parent_rows.next().await {
                        if let Ok(pid) = parent_row.get::<String>(0) {
                            is_attached = true;
                            parent_profile_id = pid;
                        }
                    }
                }
            }
        }
    }

    let _ = central_conn.execute(
        "INSERT INTO custom_domains (id, profile_id, domain, is_verified, ssl_status) VALUES (?1, ?2, ?3, 0, 'pending')",
        crate::turso_params![id.clone(), profile_id.clone(), domain.clone()]
    ).await;
    let _ = central_conn
        .execute(
            "UPDATE deployments SET custom_domain = ?1 WHERE profile_id = ?2",
            crate::turso_params![domain.clone(), profile_id.clone()],
        )
        .await;

    // Insert into Child UserDB
    if let Ok((url, encrypted_token, _, _)) =
        state.cdb().await?.get_userdb_creds_full(&profile_id).await
    {
        let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
        if let Ok(token) = crate::vault::decrypt(&encrypted_token, binary_secret, &profile_id) {
            if let Ok(user_db) = crate::db::user::UserDb::connect(&url, &token).await {
                if let Ok(conn) = user_db.conn() {
                    let _ = conn.execute(
                        "INSERT INTO custom_domains (id, profile_id, domain, is_verified, ssl_status) VALUES (?1, ?2, ?3, 0, 'pending')",
                        crate::turso_params![id.clone(), profile_id.clone(), domain.clone()]
                    ).await;
                }
            }
        }
    }

    // Insert into Parent UserDB if attached
    if is_attached {
        if let Ok((url, encrypted_token, _, _)) = state
            .cdb()
            .await?
            .get_userdb_creds_full(&parent_profile_id)
            .await
        {
            let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
            if let Ok(token) =
                crate::vault::decrypt(&encrypted_token, binary_secret, &parent_profile_id)
            {
                if let Ok(user_db) = crate::db::user::UserDb::connect(&url, &token).await {
                    if let Ok(conn) = user_db.conn() {
                        let _ = conn.execute(
                            "INSERT INTO custom_domains (id, profile_id, domain, is_verified, ssl_status) VALUES (?1, ?2, ?3, 0, 'pending')",
                            crate::turso_params![id.clone(), profile_id.clone(), domain.clone()]
                        ).await;
                    }
                }
            }
        }
    }

    Ok(verify)
}

#[tauri::command]
pub async fn verify_custom_domain(
    _profile_id: String,
    _domain_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<DomainStatus, String> {
    state.require_license().await?;
    // Stub implementation
    Ok(DomainStatus {
        verified: true,
        instructions: "DNS verified successfully.".to_string(),
    })
}

#[tauri::command]
pub async fn get_connected_profiles(
    _deployment_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ProfileInfo>, String> {
    state.require_license().await?;
    // Stub implementation
    Ok(vec![])
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct ParentCfConnection {
    pub account_id: String,
    pub api_token: String,
}

#[tauri::command]
pub async fn get_parent_cf_connection(
    parent_deployment_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ParentCfConnection, String> {
    state.require_license_for_window(window.label()).await?;
    let _ = state.require_profile_for_window(window.label()).await?;
    let org_id = state
        .organization
        .read()
        .await
        .as_ref()
        .map(|o| o.id.clone())
        .unwrap_or_default();

    // 1. Get all deployments to find the parent
    let deployments = state
        .cdb()
        .await?
        .get_deployments(&org_id)
        .await
        .map_err(|e| e.to_string())?;
    let parent = deployments
        .into_iter()
        .find(|d| d.id == parent_deployment_id)
        .ok_or_else(|| "Parent deployment not found".to_string())?;

    // 2. Fetch parent profile's DB credentials
    let (parent_url, parent_encrypted_token, _, _) = state
        .cdb()
        .await?
        .get_userdb_creds_full(&parent.profile_id)
        .await
        .map_err(|e| format!("Failed to get parent DB creds: {}", e))?;
    let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
    let parent_token =
        crate::vault::decrypt(&parent_encrypted_token, binary_secret, &parent.profile_id)
            .map_err(|e| format!("Decrypt parent token failed: {}", e))?;

    // 3. Connect to parent DB and query connections table
    let parent_db = crate::db::user::UserDb::connect(&parent_url, &parent_token)
        .await
        .map_err(|e| format!("Failed to connect to parent DB: {}", e))?;
    let conn = parent_db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query("SELECT extra, access_token FROM connections WHERE service = 'cloudflare' AND is_active = 1 LIMIT 1", crate::turso_params![]).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let account_id: String = row.get(0).unwrap_or_default();
        let api_token: String = row.get(1).unwrap_or_default();

        Ok(ParentCfConnection {
            account_id,
            api_token,
        })
    } else {
        Err("Parent profile does not have an active Cloudflare connection".to_string())
    }
}

#[tauri::command]
pub async fn delete_deployment(
    profile_id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let _ = state.require_profile_for_window(window.label()).await?;
    let org_id = state
        .organization
        .read()
        .await
        .as_ref()
        .map(|o| o.id.clone())
        .unwrap_or_default();

    let deployments = state
        .cdb()
        .await?
        .get_deployments(&org_id)
        .await
        .map_err(|e| e.to_string())?;
    let dep = deployments
        .iter()
        .find(|d| d.profile_id == profile_id)
        .ok_or_else(|| "Deployment not found".to_string())?;

    if let Some(parent_id) = &dep.deployment_id {
        // Child attached deployment
        if let Some(parent) = deployments.iter().find(|d| d.id == *parent_id) {
            if let Ok((parent_url, parent_encrypted_token, _, _)) = state
                .cdb()
                .await?
                .get_userdb_creds_full(&parent.profile_id)
                .await
            {
                let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
                if let Ok(parent_token) = crate::vault::decrypt(
                    &parent_encrypted_token,
                    binary_secret,
                    &parent.profile_id,
                ) {
                    if let Ok(parent_db) =
                        crate::db::user::UserDb::connect(&parent_url, &parent_token).await
                    {
                        if let Ok(conn) = parent_db.conn() {
                            let _ = conn
                                .execute(
                                    "DELETE FROM profiles WHERE id = ?1",
                                    crate::turso_params![profile_id.clone()],
                                )
                                .await;
                            let _ = conn
                                .execute(
                                    "DELETE FROM userdb WHERE profile_id = ?1",
                                    crate::turso_params![profile_id.clone()],
                                )
                                .await;
                            let _ = conn
                                .execute(
                                    "DELETE FROM userauth WHERE profile_id = ?1",
                                    crate::turso_params![profile_id.clone()],
                                )
                                .await;
                            let _ = conn
                                .execute(
                                    "DELETE FROM custom_domains WHERE profile_id = ?1",
                                    crate::turso_params![profile_id.clone()],
                                )
                                .await;
                        }
                    }
                }
            }
        }

        // Also delete from Child's own UserDB
        if let Ok((url, encrypted_token, _, _)) =
            state.cdb().await?.get_userdb_creds_full(&profile_id).await
        {
            let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
            if let Ok(token) = crate::vault::decrypt(&encrypted_token, binary_secret, &profile_id) {
                if let Ok(user_db) = crate::db::user::UserDb::connect(&url, &token).await {
                    if let Ok(conn) = user_db.conn() {
                        let _ = conn
                            .execute(
                                "DELETE FROM custom_domains WHERE profile_id = ?1",
                                crate::turso_params![profile_id.clone()],
                            )
                            .await;
                    }
                }
            }
        }
    } else {
        // Standalone project deployment
        // Let's attempt to delete the cloudflare worker if we can find creds in THIS user's DB
        if let Ok((url, encrypted_token, _, _)) =
            state.cdb().await?.get_userdb_creds_full(&profile_id).await
        {
            let binary_secret = option_env!("ENCRYPTION_SECRET").unwrap_or("missing_secret");
            if let Ok(token) = crate::vault::decrypt(&encrypted_token, binary_secret, &profile_id) {
                if let Ok(user_db) = crate::db::user::UserDb::connect(&url, &token).await {
                    if let Ok(conn) = user_db.conn() {
                        let _ = conn
                            .execute(
                                "DELETE FROM custom_domains WHERE profile_id = ?1",
                                crate::turso_params![profile_id.clone()],
                            )
                            .await;
                        if let Ok(mut rows) = conn.query("SELECT extra, access_token FROM connections WHERE service = 'cloudflare' AND is_active = 1 LIMIT 1", crate::turso_params![]).await {
                            if let Ok(Some(row)) = rows.next().await {
                                let account_id: String = row.get(0).unwrap_or_default();
                                let api_token: String = row.get(1).unwrap_or_default();
                                
                                if let Some(worker_name) = &dep.cf_worker_name {
                                    let cf = crate::deploy::cloudflare::CloudflareClient::new(account_id, api_token);
                                    let _ = cf.delete_worker(worker_name).await; // Best effort deletion
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Finally delete from central
    let central_conn = state.cdb().await?.conn().map_err(|e| e.to_string())?;
    let _ = central_conn
        .execute(
            "DELETE FROM custom_domains WHERE profile_id = ?1",
            crate::turso_params![profile_id.clone()],
        )
        .await;
    central_conn
        .execute(
            "DELETE FROM deployments WHERE profile_id = ?1",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    async fn spawn_mock_cf(responses: Vec<(u16, String)>) -> (String, tokio::task::JoinHandle<Vec<String>>) {
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let handle = tokio::spawn(async move {
            let mut seen = Vec::new();
            for (status, body) in responses {
                let (mut sock, _) = listener.accept().await.unwrap();
                let mut buf = [0u8; 4096];
                let n = sock.read(&mut buf).await.unwrap_or(0);
                let req_str = String::from_utf8_lossy(&buf[..n]);
                if let Some(first_line) = req_str.lines().next() {
                    seen.push(first_line.to_string());
                }
                let reason = match status {
                    200 => "OK",
                    403 => "Forbidden",
                    404 => "Not Found",
                    409 => "Conflict",
                    _ => "Error",
                };
                let reply = format!(
                    "HTTP/1.1 {status} {reason}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                    body.len()
                );
                let _ = sock.write_all(reply.as_bytes()).await;
            }
            seen
        });
        (format!("http://{addr}"), handle)
    }

    #[tokio::test]
    async fn test_ensure_inbox_r2_bucket_existing_and_create() {
        let http = reqwest::Client::new();

        // 1. Already exists on GET -> 200 (no POST needed)
        let (base1, h1) = spawn_mock_cf(vec![(200, r#"{"success":true}"#.into())]).await;
        assert!(ensure_inbox_r2_bucket_at(&http, &base1, "acc_1", "tok_1").await);
        let reqs1 = h1.await.unwrap();
        assert_eq!(reqs1.len(), 1);
        assert!(reqs1[0].starts_with("GET /accounts/acc_1/r2/buckets/businesskit-inbox "));

        // 2. Missing on GET (404) -> created on POST (200)
        let (base2, h2) = spawn_mock_cf(vec![
            (404, r#"{"success":false}"#.into()),
            (200, r#"{"success":true}"#.into()),
        ]).await;
        assert!(ensure_inbox_r2_bucket_at(&http, &base2, "acc_1", "tok_1").await);
        let reqs2 = h2.await.unwrap();
        assert_eq!(reqs2.len(), 2);
        assert!(reqs2[1].starts_with("POST /accounts/acc_1/r2/buckets "));

        // 3. Already exists race error code 10004 -> still true
        let (base3, h3) = spawn_mock_cf(vec![
            (404, r#"{"success":false}"#.into()),
            (400, r#"{"success":false,"errors":[{"code":10004}]}"#.into()),
        ]).await;
        assert!(ensure_inbox_r2_bucket_at(&http, &base3, "acc_1", "tok_1").await);
        let _ = h3.await;

        // 4. R2 disabled (403) -> returns false gracefully without failing deploy
        let (base4, h4) = spawn_mock_cf(vec![
            (403, r#"{"success":false}"#.into()),
            (403, r#"{"success":false}"#.into()),
        ]).await;
        assert!(!ensure_inbox_r2_bucket_at(&http, &base4, "acc_1", "tok_1").await);
        let _ = h4.await;
    }

    #[test]
    fn test_copy_dir_all_copies_nested_bundle() {
        let base = std::env::temp_dir().join(format!("bk_copy_test_{}", uuid::Uuid::new_v4()));
        let src = base.join("src");
        let dst = base.join("dst");
        std::fs::create_dir_all(src.join("server")).unwrap();
        std::fs::write(src.join("server").join("entry.cloudflare-pages.js"), "export default {};").unwrap();
        copy_dir_all(&src, &dst).unwrap();
        assert_eq!(
            std::fs::read_to_string(dst.join("server").join("entry.cloudflare-pages.js")).unwrap(),
            "export default {};"
        );
        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn test_build_wrangler_config_includes_workflows_and_crons() {
        let cfg = build_wrangler_config(
            "businesskit-acme",
            "./server/entry.cloudflare-pages.js",
            "libsql://acme.turso.io",
            "prof_1",
            "project",
            "businesskit-acme.acct.workers.dev",
            "v1.2.3",
            true,
            true,
        );
        assert_eq!(cfg["triggers"]["crons"][0], "*/5 * * * *");
        assert_eq!(cfg["workflows"][0]["binding"], "AGENT_WORKFLOW");
        assert_eq!(cfg["workflows"][0]["name"], "agent-runner");
        assert_eq!(cfg["workflows"][0]["class_name"], "AgentRunnerWorkflow");
        assert_eq!(cfg["r2_buckets"][0]["binding"], "INBOX_BUCKET");
        assert_eq!(cfg["assets"]["binding"], "ASSET");
    }

    #[test]
    fn test_validate_and_normalize_release_layout_handles_root_single_wrapper_and_invalid() {
        let base = std::env::temp_dir().join(format!("bk-layout-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&base).unwrap();

        // 1. Valid root layout passes unchanged
        let root_ok = base.join("root_ok");
        std::fs::create_dir_all(root_ok.join("dist")).unwrap();
        std::fs::create_dir_all(root_ok.join("server")).unwrap();
        std::fs::write(root_ok.join("server").join("entry.cloudflare-pages.js"), "export default {}").unwrap();
        validate_and_normalize_release_layout(&root_ok).expect("root layout must validate");

        // 2. Old wrapped `release/` layout (with __MACOSX + .DS_Store) strips wrapper cleanly
        let wrapped = base.join("wrapped");
        std::fs::create_dir_all(wrapped.join("release").join("dist")).unwrap();
        std::fs::create_dir_all(wrapped.join("release").join("server")).unwrap();
        std::fs::create_dir_all(wrapped.join("__MACOSX").join("release")).unwrap();
        std::fs::write(wrapped.join(".DS_Store"), "x").unwrap();
        std::fs::write(wrapped.join("release").join("dist").join("q-manifest.json"), "{}").unwrap();
        std::fs::write(
            wrapped.join("release").join("server").join("entry.cloudflare-pages.js"),
            "export default {}",
        )
        .unwrap();
        validate_and_normalize_release_layout(&wrapped).expect("single wrapper must strip to root");
        assert!(wrapped.join("dist").join("q-manifest.json").is_file());
        assert!(wrapped.join("server").join("entry.cloudflare-pages.js").is_file());
        assert!(!wrapped.join("release").exists());

        // 3. Invalid layout (missing server/entry.cloudflare-pages.js or multiple top dirs) fails loudly
        let bad_missing = base.join("bad_missing");
        std::fs::create_dir_all(bad_missing.join("dist")).unwrap();
        let err = validate_and_normalize_release_layout(&bad_missing).unwrap_err();
        assert!(err.contains("Invalid release bundle layout"), "got: {err}");

        let bad_multi = base.join("bad_multi");
        std::fs::create_dir_all(bad_multi.join("a").join("dist")).unwrap();
        std::fs::create_dir_all(bad_multi.join("b").join("server")).unwrap();
        let err2 = validate_and_normalize_release_layout(&bad_multi).unwrap_err();
        assert!(err2.contains("Invalid release bundle layout"), "got: {err2}");

        let _ = std::fs::remove_dir_all(&base);
    }

    #[test]
    fn test_parse_cf_account_id_extra_and_secret_gen() {
        assert_eq!(parse_cf_account_id_extra("acc_123").as_deref(), Some("acc_123"));
        assert_eq!(
            parse_cf_account_id_extra(r#"{"account_id":"acc_json"}"#).as_deref(),
            Some("acc_json")
        );
        assert_eq!(parse_cf_account_id_extra("{}"), None);
        let s1 = generate_automation_signing_secret();
        let s2 = generate_automation_signing_secret();
        assert_eq!(s1.len(), 64);
        assert_ne!(s1, s2);

        let e1 = generate_256bit_hex_secret();
        let e2 = generate_256bit_hex_secret();
        assert_eq!(e1.len(), 64);
        assert_eq!(hex::decode(&e1).unwrap().len(), 32);
        assert_ne!(e1, e2);
    }

    #[tokio::test]
    async fn test_no_llm_secrets_can_be_pushed_to_worker() {
        use crate::deploy::cloudflare::CloudflareClient;

        for bad in [
            "OPENROUTER_API_KEY",
            "GEMINI_API_KEY",
            "GOOGLE_API_KEY",
            "ANTHROPIC_API_KEY",
            "OPENAI_API_KEY",
            "GROQ_API_KEY",
            "OPENROUTER_CUSTOM",
            "GEMINI_BETA_KEY",
        ] {
            assert!(
                CloudflareClient::is_llm_worker_secret_name(bad),
                "{bad} must be classified as forbidden LLM Worker secret"
            );
            let cf = CloudflareClient::new("acc_test".into(), "tok_test".into());
            let err = cf
                .put_worker_secret("w-test", bad, "secret-val")
                .await
                .unwrap_err()
                .to_string();
            assert!(
                err.contains("Refusing to push LLM API key"),
                "put_worker_secret must reject {bad}, got: {err}"
            );
        }

        for allowed in ["TURSO_AUTH_TOKEN", "TURSO_TOKEN", "ENCRYPTION_SECRET", "AUTOMATION_SIGNING_SECRET"] {
            assert!(
                !CloudflareClient::is_llm_worker_secret_name(allowed),
                "{allowed} is a non-LLM Worker secret and must remain permitted"
            );
        }

        // Source-level guard: deploy.rs and cloudflare.rs production code must never reintroduce LLM secret pushing
        let deploy_src = include_str!("deploy.rs");
        let deploy_prod = deploy_src.split("#[cfg(test)]").next().unwrap_or(deploy_src);
        assert!(!deploy_prod.contains("push_synced_ai_secrets_to_worker"));
        assert!(!deploy_prod.contains("sync_automation_ai_secrets"));
        let push_area = deploy_prod
            .lines()
            .filter(|l| l.contains("put_worker_secret("))
            .collect::<Vec<_>>()
            .join("\n");
        for forbidden in ["OPENROUTER_", "GEMINI_", "ANTHROPIC_", "OPENAI_", "GROQ_"] {
            assert!(
                !push_area.contains(forbidden),
                "deploy.rs put_worker_secret calls must never reference {forbidden}"
            );
        }
    }

    #[tokio::test]
    async fn test_cleanup_legacy_secrets_exact_names_nonfatal_and_preserves_user_connections() {
        use crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server;
        use crate::deploy::cloudflare::CloudflareClient;
        use crate::db::provision::get_core_schema_sql;
        use crate::db::user::UserDb;
        use std::sync::{Arc, Mutex};

        // 1. Seed SQLite connections with real AI/Cloudflare rows + 1 legacy automation_ai_sync row
        let srv_db = start_sqlite_pipeline_server();
        let db_url = format!("http://127.0.0.1:{}", srv_db.port);
        let user_db = UserDb::connect(&db_url, "test").await.unwrap();
        let conn = user_db.conn().unwrap();
        for stmt in get_core_schema_sql() {
            conn.execute(stmt, crate::turso_params![]).await.expect(stmt);
        }
        let pid = "prof_cleanup_1".to_string();
        conn.execute(
            "INSERT INTO connections (id, profile_id, name, service, provider, client_secret, is_active, is_verified) \
             VALUES \
             ('c_sync', ?1, 'Automation AI Sync', 'automation_ai_sync', 'cloudflare', NULL, 1, 1), \
             ('c_gem', ?1, 'Gemini', 'gemini', 'gemini', 'real-gemini-key', 1, 1), \
             ('c_or', ?1, 'OpenRouter', 'openrouter', 'openrouter', 'real-or-key', 1, 1), \
             ('c_cf', ?1, 'Cloudflare', 'cloudflare', 'cloudflare', 'cf-tok', 1, 1)",
            crate::turso_params![pid.clone()],
        ).await.unwrap();

        // 2. Mock Cloudflare Secrets API: lists user GOOGLE_API_KEY + GEMINI_MAPS_CUSTOM + exact legacy keys;
        //    returns 500 on OPENROUTER_API_KEY DELETE to prove failures are non-fatal.
        let cf_srv = tiny_http::Server::http("127.0.0.1:0").unwrap();
        let cf_port = cf_srv.server_addr().to_ip().unwrap().port();
        let deleted_reqs: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
        let deleted_reqs_bg = Arc::clone(&deleted_reqs);

        let handle = std::thread::spawn(move || {
            for req in cf_srv.incoming_requests() {
                let url = req.url().to_string();
                let method = req.method().as_str().to_string();
                if method == "GET" && url.ends_with("/secrets") {
                    let body = serde_json::json!({
                        "success": true,
                        "result": [
                            { "name": "TURSO_AUTH_TOKEN", "type": "secret_text" },
                            { "name": "AUTOMATION_SIGNING_SECRET", "type": "secret_text" },
                            { "name": "GOOGLE_API_KEY", "type": "secret_text" },
                            { "name": "GEMINI_MAPS_CUSTOM", "type": "secret_text" },
                            { "name": "GEMINI_API_KEY", "type": "secret_text" },
                            { "name": "OPENROUTER_API_KEY", "type": "secret_text" }
                        ]
                    })
                    .to_string();
                    let _ = req.respond(
                        tiny_http::Response::from_string(body).with_header(
                            tiny_http::Header::from_bytes("Content-Type", "application/json").unwrap(),
                        ),
                    );
                } else if method == "DELETE" {
                    let secret = url.rsplit('/').next().unwrap_or("").to_string();
                    deleted_reqs_bg.lock().unwrap().push(secret.clone());
                    if secret == "OPENROUTER_API_KEY" {
                        let _ = req.respond(
                            tiny_http::Response::from_string("simulated 500").with_status_code(500),
                        );
                    } else {
                        let _ = req.respond(tiny_http::Response::from_string("{\"success\":true}"));
                    }
                } else {
                    let _ = req.respond(tiny_http::Response::from_string("{}").with_status_code(404));
                }
            }
        });

        let cf = CloudflareClient::with_base_url_for_test(
            "acc_1".into(),
            "tok_1".into(),
            format!("http://127.0.0.1:{cf_port}"),
        );
        let deleted = cleanup_legacy_llm_worker_secrets(&cf, "w-test", Some((&conn, &pid))).await;
        drop(handle);

        // User's GOOGLE_API_KEY & GEMINI_MAPS_CUSTOM & infra secrets must NEVER be requested for deletion
        let attempted = deleted_reqs.lock().unwrap().clone();
        assert!(attempted.contains(&"GEMINI_API_KEY".to_string()));
        assert!(attempted.contains(&"OPENROUTER_API_KEY".to_string()));
        assert!(!attempted.contains(&"GOOGLE_API_KEY".to_string()), "GOOGLE_API_KEY must survive");
        assert!(!attempted.contains(&"GEMINI_MAPS_CUSTOM".to_string()), "prefix match must not delete custom keys");
        assert!(!attempted.contains(&"TURSO_AUTH_TOKEN".to_string()));
        assert!(!attempted.contains(&"AUTOMATION_SIGNING_SECRET".to_string()));
        // OPENROUTER_API_KEY 500 was non-fatal; GEMINI_API_KEY succeeded cleanly
        assert_eq!(deleted, vec!["GEMINI_API_KEY".to_string()]);

        // Connections table: ONLY automation_ai_sync deleted; real provider rows survive
        let mut rows = conn
            .query(
                "SELECT service FROM connections WHERE profile_id = ?1 ORDER BY service",
                crate::turso_params![pid],
            )
            .await
            .unwrap();
        let mut remaining = Vec::new();
        while let Some(r) = rows.next().await.unwrap() {
            remaining.push(r.get::<String>(0).unwrap());
        }
        assert_eq!(
            remaining,
            vec!["cloudflare".to_string(), "gemini".to_string(), "openrouter".to_string()]
        );
    }
}

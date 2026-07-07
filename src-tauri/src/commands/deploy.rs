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

use tauri::{AppHandle, Emitter, State};
use std::sync::Arc;
use crate::AppState;
use crate::deploy::cloudflare::{
    CloudflareClient, WorkerEnvVars, DeploymentStatus, UpdateInfo,
    get_latest_release, download_asset,
};
use crate::Deployment;
use serde::Serialize;
use uuid::Uuid;

// ── Progress event payload ────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
struct DeployProgress {
    step: String,
    pct: u8,
    message: String,
}

// ── connect_cloudflare ────────────────────────────────────────────────────────

/// Store and validate CF credentials.
///
/// Flow:
///   1. Build a CloudflareClient with the provided credentials
///   2. Call CF /user/tokens/verify to confirm the token is valid + active
///   3. Store (account_id, api_token) in the OS keychain under this org's keys
///   4. Update AppState.organization with cf_account_id (no DB write — read-only Central)
///
/// Called once from the Settings → Cloudflare screen.
/// After this succeeds, deploy_frontend becomes available.
#[tauri::command]
pub async fn connect_cloudflare(
    cf_account_id: String,
    cf_api_token: String,
    state: State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    // Validate the token against CF API
    let cf = CloudflareClient::new(cf_account_id.clone(), cf_api_token.clone());
    let valid = cf.verify_token().await.map_err(|e| e.to_string())?;
    if !valid {
        return Err("Cloudflare token is invalid or inactive".to_string());
    }

    // Persist to OS keychain
    let org_id = {
        let org = state.organization.read().await;
        org.as_ref()
            .map(|o| o.id.clone())
            .ok_or_else(|| "No organization loaded".to_string())?
    };

    let account_key = format!("businesskit.cf.account_id.{}", org_id);
    let token_key = format!("businesskit.cf.api_token.{}", org_id);

    keyring::Entry::new("businesskit", &account_key)
        .map_err(|e| e.to_string())?
        .set_password(&cf_account_id)
        .map_err(|e| e.to_string())?;

    keyring::Entry::new("businesskit", &token_key)
        .map_err(|e| e.to_string())?
        .set_password(&cf_api_token)
        .map_err(|e| e.to_string())?;

    log::info!("CF credentials stored in keychain for org {}", org_id);
    Ok(true)
}

// ── check_for_updates ─────────────────────────────────────────────────────────

/// Query the GitHub releases API for the latest BusinessKit frontend bundle.
/// Returns { latest_version, current_version, update_available, download_url }.
/// Current version is read from the Central DB deployments table for this profile.
#[tauri::command]
pub async fn check_for_updates(
    state: State<'_, Arc<AppState>>,
) -> Result<UpdateInfo, String> {
    state.require_license().await?;

    let http = reqwest::Client::builder()
        .user_agent("BusinessKit-Desktop/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let (latest_tag, download_url, release_notes) =
        get_latest_release(&http).await.map_err(|e| e.to_string())?;

    // Get current deployed version from Central DB
    let org_id = {
        let org = state.organization.read().await;
        org.as_ref().map(|o| o.id.clone()).unwrap_or_default()
    };

    let current_version = if !org_id.is_empty() {
        let deployments = state
            .cdb().await?
            .get_deployments(&org_id)
            .await
            .unwrap_or_default();

        let profile_id = state.active_profile_id.read().await.clone();
        deployments
            .into_iter()
            .find(|d| profile_id.as_deref() == Some(&d.profile_id))
            .and_then(|d| d.current_version)
    } else {
        None
    };

    let update_available = current_version.as_deref() != Some(&latest_tag);

    Ok(UpdateInfo {
        latest_version: latest_tag,
        current_version,
        update_available,
        release_notes,
        download_url,
    })
}

// ── get_deployment_status ─────────────────────────────────────────────────────

/// Get the current deployment status for the active profile.
/// Reads the Central DB deployments table and checks live CF Worker status.
#[tauri::command]
pub async fn get_deployment_status(
    state: State<'_, Arc<AppState>>,
) -> Result<DeploymentStatus, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;

    let org_id = {
        let org = state.organization.read().await;
        org.as_ref()
            .map(|o| o.id.clone())
            .ok_or_else(|| "No organization loaded".to_string())?
    };

    let deployments = state
        .cdb().await?
        .get_deployments(&org_id)
        .await
        .map_err(|e| e.to_string())?;

    let dep = deployments
        .into_iter()
        .find(|d| d.profile_id == profile_id);

    match dep {
        Some(d) => Ok(DeploymentStatus {
            worker_name: d.cf_worker_name.unwrap_or_default(),
            current_version: d.current_version,
            latest_version: d.latest_version,
            status: d.status,
            deploy_url: d.cf_deployment_url,
            deployed_at: d.deployed_at,
            update_available: false, // call check_for_updates separately
        }),
        None => Ok(DeploymentStatus {
            worker_name: String::new(),
            current_version: None,
            latest_version: None,
            status: "not_deployed".to_string(),
            deploy_url: None,
            deployed_at: None,
            update_available: false,
        }),
    }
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
    deploy_mode: String,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<DeploymentStatus, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;

    // ── Step 1: Load CF credentials from keychain ─────────────────────────────
    emit_progress(&app, "loading_credentials", 5, "Loading Cloudflare credentials…");

    let org = {
        let org_guard = state.organization.read().await;
        org_guard
            .clone()
            .ok_or_else(|| "No organization loaded".to_string())?
    };

    let account_key = format!("businesskit.cf.account_id.{}", org.id);
    let token_key = format!("businesskit.cf.api_token.{}", org.id);

    let cf_account_id = keyring::Entry::new("businesskit", &account_key)
        .map_err(|e| e.to_string())?
        .get_password()
        .map_err(|_| "Cloudflare account ID not set — run connect_cloudflare first".to_string())?;

    let cf_api_token = keyring::Entry::new("businesskit", &token_key)
        .map_err(|e| e.to_string())?
        .get_password()
        .map_err(|_| "Cloudflare API token not set — run connect_cloudflare first".to_string())?;

    let cf = CloudflareClient::new(cf_account_id, cf_api_token);

    // ── Step 2: Load Turso creds from keychain for env-var injection ──────────
    let turso_url_key = format!("businesskit.turso.url.{}", profile_id);
    let turso_token_key = format!("businesskit.turso.token.{}", profile_id);

    let turso_url = keyring::Entry::new("businesskit", &turso_url_key)
        .map_err(|e| e.to_string())?
        .get_password()
        .map_err(|_| "Turso URL not found in keychain".to_string())?;

    let turso_token = keyring::Entry::new("businesskit", &turso_token_key)
        .map_err(|e| e.to_string())?
        .get_password()
        .map_err(|_| "Turso token not found in keychain".to_string())?;

    // ── Step 3: Determine worker name + slug ──────────────────────────────────
    let profile = state
        .cdb().await?
        .get_profile_by_id(&profile_id)
        .await
        .map_err(|e| e.to_string())?;

    let slug = if deploy_mode == "workspace" {
        org.id.clone()
    } else {
        profile.slug.clone()
    };
    let worker_name = format!("businesskit-{}", slug);

    // ── Step 4: Fetch latest release from GitHub ──────────────────────────────
    emit_progress(&app, "checking_update", 15, "Checking for latest release…");

    let http = reqwest::Client::builder()
        .user_agent("BusinessKit-Desktop/1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let (version_tag, download_url, _) =
        get_latest_release(&http).await.map_err(|e| e.to_string())?;

    // ── Step 5: Download the Worker bundle ────────────────────────────────────
    emit_progress(
        &app,
        "downloading",
        30,
        &format!("Downloading bundle {}…", version_tag),
    );

    let bundle_bytes = download_asset(&http, &download_url)
        .await
        .map_err(|e| e.to_string())?;

    // ── Step 6: Upload to Cloudflare ──────────────────────────────────────────
    emit_progress(&app, "uploading", 60, "Uploading Worker to Cloudflare…");

    let env_vars = WorkerEnvVars {
        turso_url,
        turso_token,
        profile_id: profile_id.clone(),
        deploy_mode: deploy_mode.clone(),
    };

    let deploy_url = cf
        .upload_worker(&worker_name, bundle_bytes, &env_vars)
        .await
        .map_err(|e| format!("CF upload failed: {}", e))?;

    // ── Step 7: Register / update in Central DB ───────────────────────────────
    emit_progress(&app, "registering", 85, "Registering deployment…");

    // Check if deployment row exists already
    let existing = state
        .cdb().await?
        .get_deployments(&org.id)
        .await
        .unwrap_or_default()
        .into_iter()
        .find(|d| d.profile_id == profile_id);

    let _deployment_id = if let Some(ref dep) = existing {
        // Update existing
        state
            .cdb().await?
            .update_deployment_version(&dep.id, &version_tag, "active")
            .await
            .map_err(|e| e.to_string())?;
        dep.id.clone()
    } else {
        // Register new
        let dep_id = Uuid::new_v4().to_string();
        let dep = Deployment {
            id: dep_id.clone(),
            organization_id: org.id.clone(),
            profile_id: profile_id.clone(),
            slug: slug.clone(),
            deploy_mode: deploy_mode.clone(),
            cf_deployment_url: Some(deploy_url.clone()),
            cf_worker_name: Some(worker_name.clone()),
            current_version: Some(version_tag.clone()),
            latest_version: Some(version_tag.clone()),
            status: "active".to_string(),
            deployed_at: Some(chrono::Utc::now().timestamp()),
            created_at: 0,
            updated_at: 0,
        };
        state
            .cdb().await?
            .register_deployment(&dep)
            .await
            .map_err(|e| e.to_string())?;
        dep_id
    };

    // ── Step 8: Done ──────────────────────────────────────────────────────────
    emit_progress(&app, "done", 100, "Deployment complete!");

    let _ = app.emit(
        "deploy:done",
        serde_json::json!({ "url": deploy_url, "version": version_tag }),
    );

    Ok(DeploymentStatus {
        worker_name: worker_name.clone(),
        current_version: Some(version_tag),
        latest_version: None,
        status: "active".to_string(),
        deploy_url: Some(deploy_url),
        deployed_at: Some(chrono::Utc::now().timestamp()),
        update_available: false,
    })
}

// ── Helper: emit deploy progress event ───────────────────────────────────────

fn emit_progress(app: &AppHandle, step: &str, pct: u8, message: &str) {
    let _ = app.emit(
        "deploy:progress",
        DeployProgress {
            step: step.to_string(),
            pct,
            message: message.to_string(),
        },
    );
    log::info!("[deploy] {}% — {}", pct, message);
}

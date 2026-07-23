// src-tauri/src/license/mod.rs
// License validation: on-launch check + 24hr background recheck.
// Fallback: if Central DB unreachable, uses cached state (48hr grace).

use crate::{AppState, LicenseStatus};
use anyhow::Result;
use std::sync::Arc;

const GRACE_SECONDS: i64 = 48 * 3600; // 48hr offline grace
const CACHE_FILE: &str = "license_cache.json";

/// Called once at app launch — tries Central DB, falls back to cache.
pub async fn check_on_launch(state: Arc<AppState>) {
    match load_cached_org_id() {
        Some(org_id) => {
            log::info!("License: checking org {}", org_id);
            match check_license(&state, &org_id).await {
                Ok(status) => {
                    log::info!("License status: {}", status.status);
                    *state.license.write().await = status;
                }
                Err(e) => {
                    log::warn!("License check failed: {} — checking cache", e);
                    apply_cached_or_grace(&state).await;
                }
            }
        }
        None => {
            log::info!("License: no org configured yet");
        }
    }
}

/// Fetch license from Central DB and update cache.
pub async fn check_license(state: &Arc<AppState>, org_id: &str) -> Result<LicenseStatus> {
    let status = state
        .cdb()
        .await
        .map_err(|e| anyhow::anyhow!(e))?
        .get_license_status(org_id)
        .await?;
    save_license_cache(org_id, &status);
    Ok(status)
}

/// Start background task: recheck every 24 hours.
pub async fn start_background_recheck(state: Arc<AppState>, _app: tauri::AppHandle) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(tokio::time::Duration::from_secs(24 * 3600));
        interval.tick().await; // first tick fires immediately — skip
        loop {
            interval.tick().await;
            if let Some(org_id) = load_cached_org_id() {
                log::info!("License: 24hr background recheck for {}", org_id);
                match check_license(&state, &org_id).await {
                    Ok(status) => {
                        let active = status.is_active();
                        *state.license.write().await = status;
                        if !active {
                            log::warn!("License became inactive during recheck");
                            // Frontend will see this on next command call
                        }
                    }
                    Err(e) => {
                        log::warn!("Background license recheck failed: {}", e);
                        apply_cached_or_grace(&state).await;
                    }
                }
            }
        }
    });
}

/// Apply cached license with grace period if Central DB is unreachable.
async fn apply_cached_or_grace(state: &Arc<AppState>) {
    let now = chrono::Utc::now().timestamp();

    if let Some(cached) = load_license_cache() {
        let age = now - cached.checked_at;
        if age < GRACE_SECONDS {
            log::info!(
                "License: using cached status '{}' ({}s old)",
                cached.status,
                age
            );
            *state.license.write().await = LicenseStatus {
                status: cached.status,
                plan: cached.plan,
                expires_at: cached.expires_at,
                checked_at: cached.checked_at,
                grace_until: Some(cached.checked_at + GRACE_SECONDS),
            };
        } else {
            log::warn!(
                "License: cache expired ({}s > {}s grace), marking inactive",
                age,
                GRACE_SECONDS
            );
            *state.license.write().await = LicenseStatus {
                status: "inactive".to_string(),
                plan: "starter".to_string(),
                expires_at: None,
                checked_at: now,
                grace_until: None,
            };
        }
    }
}

// ── Simple JSON cache in app data dir ────────────────────────────────────────

#[derive(serde::Serialize, serde::Deserialize)]
pub struct LicenseCache {
    pub org_id: String,
    pub status: String,
    pub plan: String,
    pub expires_at: Option<i64>,
    pub checked_at: i64,
}

fn cache_path() -> Option<std::path::PathBuf> {
    dirs::data_local_dir().map(|d| d.join("businesskit").join(CACHE_FILE))
}

fn org_id_path() -> Option<std::path::PathBuf> {
    dirs::data_local_dir().map(|d| d.join("businesskit").join("org_id.txt"))
}

fn profile_id_path() -> Option<std::path::PathBuf> {
    dirs::data_local_dir().map(|d| d.join("businesskit").join("profile_id.txt"))
}

pub fn save_profile_id(profile_id: &str) {
    if let Some(path) = profile_id_path() {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = std::fs::write(path, profile_id);
    }
}

pub fn load_cached_profile_id() -> Option<String> {
    if let Some(path) = profile_id_path() {
        if let Ok(content) = std::fs::read_to_string(path) {
            let trimmed = content.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

pub fn save_org_id(org_id: &str) {
    if let Some(path) = org_id_path() {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let _ = std::fs::write(path, org_id);
    }
}

pub fn load_cached_org_id() -> Option<String> {
    if let Some(path) = org_id_path() {
        if let Ok(content) = std::fs::read_to_string(path) {
            let trimmed = content.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }

    // Fallback to the secure session org_id if the cache file is missing
    if let Ok(Some(auth)) = crate::commands::auth::auth_status() {
        if let Some(org_id) = auth.org_id {
            return Some(org_id);
        }
    }

    None
}

fn save_license_cache(org_id: &str, status: &LicenseStatus) {
    let cache = LicenseCache {
        org_id: org_id.to_string(),
        status: status.status.clone(),
        plan: status.plan.clone(),
        expires_at: status.expires_at,
        checked_at: status.checked_at,
    };
    if let Some(path) = cache_path() {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        if let Ok(json) = serde_json::to_string(&cache) {
            let _ = std::fs::write(path, json);
        }
    }
}

pub fn load_license_cache() -> Option<LicenseCache> {
    let path = cache_path()?;
    let json = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(&json).ok()
}

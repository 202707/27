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
    match load_cached_user_id() {
        Some(user_id) => {
            log::info!("License: checking user {}", user_id);
            match check_license(&state, &user_id).await {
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
            log::info!("License: no user configured yet");
        }
    }
}

/// Fetch license from Central DB and update cache.
pub async fn check_license(state: &Arc<AppState>, user_id: &str) -> Result<LicenseStatus> {
    let status = state
        .cdb()
        .await
        .map_err(|e| anyhow::anyhow!(e))?
        .get_license_status(user_id)
        .await?;
    save_license_cache(user_id, &status);
    Ok(status)
}

/// Start background task: recheck every 24 hours.
pub async fn start_background_recheck(state: Arc<AppState>, _app: tauri::AppHandle) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(tokio::time::Duration::from_secs(24 * 3600));
        interval.tick().await; // first tick fires immediately — skip
        loop {
            interval.tick().await;
            if let Some(user_id) = load_cached_user_id() {
                log::info!("License: 24hr background recheck for {}", user_id);
                match check_license(&state, &user_id).await {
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
                cached.status.status,
                age
            );
            let mut status = cached.status.clone();
            status.grace_until = Some(cached.checked_at + GRACE_SECONDS);
            *state.license.write().await = status;
        } else {
            log::warn!(
                "License: cache expired ({}s > {}s grace), marking inactive",
                age,
                GRACE_SECONDS
            );
            *state.license.write().await = LicenseStatus {
                status: "inactive".to_string(),
                plan: "free".to_string(),
                expires_at: None,
                checked_at: now,
                grace_until: None,
            };
        }
    }
}

// ── Simple JSON cache in app data dir ────────────────────────────────────────

#[derive(serde::Serialize, serde::Deserialize)]
pub struct CachedLicense {
    pub user_id: String,
    pub status: LicenseStatus,
    pub checked_at: i64,
}

fn get_base_dirs() -> Vec<std::path::PathBuf> {
    let mut dirs = Vec::new();
    if let Ok(home) = std::env::var("HOME") {
        dirs.push(std::path::PathBuf::from(&home).join("files"));
        dirs.push(std::path::PathBuf::from(&home));
    }
    dirs.push(std::path::PathBuf::from("/data/data/io.businesskit.desktop/files"));
    dirs.push(std::path::PathBuf::from("/data/data/io.businesskit.desktop.debug/files"));
    if let Some(d) = dirs::data_local_dir() {
        dirs.push(d.join("businesskit"));
    }
    dirs
}

pub fn save_profile_id(profile_id: &str) {
    for dir in get_base_dirs() {
        let _ = std::fs::create_dir_all(&dir);
        let _ = std::fs::write(dir.join("profile_id.txt"), profile_id);
    }
}

pub fn load_cached_profile_id() -> Option<String> {
    for dir in get_base_dirs() {
        if let Ok(content) = std::fs::read_to_string(dir.join("profile_id.txt")) {
            let trimmed = content.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

pub fn save_user_id(user_id: &str) {
    for dir in get_base_dirs() {
        let _ = std::fs::create_dir_all(&dir);
        let _ = std::fs::write(dir.join("user_id.txt"), user_id);
    }
}

pub fn clear_user_id() {
    for dir in get_base_dirs() {
        let _ = std::fs::remove_file(dir.join("user_id.txt"));
    }
}

pub fn load_cached_user_id() -> Option<String> {
    for dir in get_base_dirs() {
        if let Ok(content) = std::fs::read_to_string(dir.join("user_id.txt")) {
            let trimmed = content.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn save_license_cache(user_id: &str, status: &LicenseStatus) {
    let cached = CachedLicense {
        user_id: user_id.to_string(),
        status: status.clone(),
        checked_at: chrono::Utc::now().timestamp(),
    };
    if let Ok(json) = serde_json::to_string(&cached) {
        for dir in get_base_dirs() {
            let _ = std::fs::create_dir_all(&dir);
            let _ = std::fs::write(dir.join(CACHE_FILE), &json);
        }
    }
}

pub fn load_license_cache() -> Option<CachedLicense> {
    for dir in get_base_dirs() {
        if let Ok(json) = std::fs::read_to_string(dir.join(CACHE_FILE)) {
            if let Ok(cached) = serde_json::from_str(&json) {
                return Some(cached);
            }
        }
    }
    None
}

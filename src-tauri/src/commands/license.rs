// src-tauri/src/commands/license.rs
// Tauri IPC commands — license status and refresh.
// Not gated by license check (exempt commands per spec).

use tauri::State;
use std::sync::Arc;
use crate::{AppState, LicenseStatus};

/// Returns current in-memory license status — instant, no DB call.
#[tauri::command]
pub async fn get_license_status(
    state: State<'_, Arc<AppState>>,
) -> Result<LicenseStatus, String> {
    let mut status = state.license.read().await.clone();
    
    // If it's the default "inactive" state, maybe check_on_launch hasn't finished.
    // Try to quickly apply the grace cache so the frontend can boot.
    if status.status == "inactive" {
        if let Some(cached) = crate::license::load_license_cache() {
            let age = chrono::Utc::now().timestamp() - cached.checked_at;
            // GRACE_SECONDS is 48 * 3600
            if age < 48 * 3600 {
                status = LicenseStatus {
                    status: cached.status,
                    plan: cached.plan,
                    expires_at: cached.expires_at,
                    checked_at: cached.checked_at,
                    grace_until: Some(cached.checked_at + 48 * 3600),
                };
                *state.license.write().await = status.clone();
            }
        }
    }
    
    Ok(status)
}

/// Forces a fresh license check against Central DB.
/// Updates in-memory state and cache.
#[tauri::command]
pub async fn refresh_license(
    state: State<'_, Arc<AppState>>,
) -> Result<LicenseStatus, String> {
    let org_id = crate::license::load_cached_org_id()
        .ok_or_else(|| "No organization configured".to_string())?;

    let status = crate::license::check_license(&state, &org_id)
        .await
        .map_err(|e| e.to_string())?;

    *state.license.write().await = status.clone();
    Ok(status)
}

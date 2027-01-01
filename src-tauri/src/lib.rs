#![recursion_limit = "512"]
// src-tauri/src/lib.rs
// Shared types, AppState, error handling

use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, AtomicI64, Ordering};
use std::sync::{Arc, OnceLock};
use tauri::Manager;
use tokio::sync::RwLock;

static BOOT_DB_READY: AtomicBool = AtomicBool::new(false);
static LAST_CATCHUP_TRIGGER_TS: AtomicI64 = AtomicI64::new(0);
static DOMAIN_BG_TICK_LOCK: OnceLock<tokio::sync::Mutex<()>> = OnceLock::new();
static KEEP_RUNNING_IN_BACKGROUND: AtomicBool = AtomicBool::new(false);
#[cfg(not(any(target_os = "android", target_os = "ios")))]
static ALLOW_APP_QUIT: AtomicBool = AtomicBool::new(false);

const BG_PREF_FILE: &str = "keep_running_in_background.txt";

#[cfg(any(test, not(any(target_os = "android", target_os = "ios"))))]
pub(crate) fn should_hide_on_close(
    keep_in_background: bool,
    allow_quit: bool,
    open_window_count: usize,
) -> bool {
    keep_in_background && !allow_quit && open_window_count <= 1
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub(crate) fn load_keep_running_in_background_pref() -> bool {
    let path = crate::license::get_app_storage_dir().join(BG_PREF_FILE);
    let enabled = std::fs::read_to_string(path)
        .ok()
        .map(|s| matches!(s.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes"))
        .unwrap_or(false);
    KEEP_RUNNING_IN_BACKGROUND.store(enabled, Ordering::Release);
    enabled
}

pub(crate) fn get_keep_running_in_background_pref() -> bool {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        return false;
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        load_keep_running_in_background_pref()
    }
}

pub(crate) fn set_keep_running_in_background_pref(app: &tauri::AppHandle, enabled: bool) {
    let path = crate::license::get_app_storage_dir().join(BG_PREF_FILE);
    let _ = crate::license::write_secure_file(&path, if enabled { "true" } else { "false" });
    KEEP_RUNNING_IN_BACKGROUND.store(enabled, Ordering::Release);
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        sync_desktop_tray(app, enabled);
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    let _ = app;
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn show_main_or_first_window(app: &tauri::AppHandle) {
    if let Some(window) = app
        .get_webview_window("main")
        .or_else(|| app.webview_windows().values().next().cloned())
    {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn sync_desktop_tray(app: &tauri::AppHandle, enabled: bool) {
    use tauri::menu::{Menu, MenuItem};
    use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

    const TRAY_ID: &str = "bk-bg-tray";
    if let Some(existing) = app.tray_by_id(TRAY_ID) {
        let _ = existing.set_visible(enabled);
        return;
    }
    if !enabled {
        return;
    }

    let Ok(show_item) = MenuItem::with_id(app, "tray_show", "Show BusinessKit", true, None::<&str>) else {
        return;
    };
    let Ok(quit_item) = MenuItem::with_id(app, "tray_quit", "Quit BusinessKit", true, None::<&str>) else {
        return;
    };
    let Ok(menu) = Menu::with_items(app, &[&show_item, &quit_item]) else {
        return;
    };

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&menu)
        .tooltip("BusinessKit (running in background)")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            if event.id() == "tray_show" {
                show_main_or_first_window(app);
            } else if event.id() == "tray_quit" {
                ALLOW_APP_QUIT.store(true, Ordering::Release);
                app.exit(0);
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_or_first_window(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }
    if let Err(e) = builder.build(app) {
        log::warn!("[tray] Failed to build desktop tray icon: {}", e);
    }
}

/// Runs the CRM/Inbox/Social background tick once across active or all authorized profiles.
/// Protected by `DOMAIN_BG_TICK_LOCK.try_lock()` so boot, resume, and interval ticks never overlap.
pub(crate) async fn tick_domain_background_jobs_if_due_scoped(
    state: &Arc<AppState>,
    active_only: bool,
) -> bool {
    let lock = DOMAIN_BG_TICK_LOCK.get_or_init(|| tokio::sync::Mutex::new(()));
    let Ok(_guard) = lock.try_lock() else {
        return false;
    };
    let targets = if active_only {
        commands::onboarding::resolve_active_profile_db(state).await
    } else {
        commands::onboarding::resolve_all_user_profile_dbs(state).await
    };
    for (profile_id, db) in targets {
        if !active_only
            && !commands::onboarding::should_sweep_bg_profile(state, "domain", &profile_id, 1800).await
        {
            continue;
        }
        if let Ok(conn) = db.conn() {
            crate::commands::crm_agent::tick_crm_jobs_if_due(&conn, &profile_id).await;
            crate::commands::inbox::agent::tick_inbox_jobs_if_due(&conn, &profile_id).await;
            crate::commands::social::agent::tick_social_jobs_if_due(&conn, &profile_id).await;
        }
    }
    true
}

#[allow(dead_code)]
pub(crate) async fn tick_domain_background_jobs_if_due(state: &Arc<AppState>) -> bool {
    tick_domain_background_jobs_if_due_scoped(state, false).await
}

#[cfg(test)]
pub(crate) fn domain_bg_tick_lock_for_test() -> &'static tokio::sync::Mutex<()> {
    DOMAIN_BG_TICK_LOCK.get_or_init(|| tokio::sync::Mutex::new(()))
}

/// Non-blocking catch-up trigger used on boot (`min_debounce_secs = 0`, `active_only = true`)
/// and foreground resume (`FOREGROUND_CATCHUP_DEBOUNCE_SECS`, `active_only = false`).
/// Spawns background tasks and returns immediately so it never blocks UI or window events.
pub(crate) fn spawn_catchup_tick(
    app_handle: tauri::AppHandle,
    state: Arc<AppState>,
    min_debounce_secs: i64,
    active_only: bool,
) -> bool {
    if min_debounce_secs > 0 {
        let now = chrono::Utc::now().timestamp();
        let prev = LAST_CATCHUP_TRIGGER_TS.load(Ordering::Acquire);
        if now - prev < min_debounce_secs {
            return false;
        }
        if LAST_CATCHUP_TRIGGER_TS
            .compare_exchange(prev, now, Ordering::AcqRel, Ordering::Acquire)
            .is_err()
        {
            return false;
        }
    } else {
        LAST_CATCHUP_TRIGGER_TS.store(chrono::Utc::now().timestamp(), Ordering::Release);
    }

    let domain_state = state.clone();
    tauri::async_runtime::spawn(async move {
        tick_domain_background_jobs_if_due_scoped(&domain_state, active_only).await;
    });

    tauri::async_runtime::spawn(async move {
        crate::commands::agents::bots::tick_local_agent_routines_if_due_scoped(
            Some(&app_handle),
            &state,
            active_only,
        )
        .await;
    });
    true
}

const FOREGROUND_CATCHUP_DEBOUNCE_SECS: i64 = 600;

pub(crate) fn trigger_catchup_from_command(app: tauri::AppHandle, state: Arc<AppState>) {
    if !BOOT_DB_READY.load(Ordering::Acquire) {
        return;
    }
    let _ = spawn_catchup_tick(app, state, FOREGROUND_CATCHUP_DEBOUNCE_SECS, true);
}

pub mod commands;
pub mod db;
pub mod deploy;
pub mod license;
pub mod rbac;
pub mod vault;

// ── Error type ────────────────────────────────────────────────────────────────

pub type Result<T> = std::result::Result<T, AppError>;

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Database error: {0}")]
    Database(String),

    #[error("License expired or inactive")]
    LicenseInactive,

    #[error("Not connected: {0}")]
    NotConnected(String),

    #[error("Keyring error: {0}")]
    Keyring(String),

    #[error("Encryption error: {0}")]
    Encryption(String),

    #[error("HTTP error: {0}")]
    Http(#[from] reqwest::Error),

    #[error("Serialization error: {0}")]
    Serialization(#[from] serde_json::Error),

    #[error("{0}")]
    Other(String),
}

impl From<anyhow::Error> for AppError {
    fn from(e: anyhow::Error) -> Self {
        AppError::Other(e.to_string())
    }
}

// Tauri commands require Result<T, String>
impl From<AppError> for String {
    fn from(e: AppError) -> Self {
        e.to_string()
    }
}

// ── Domain types ──────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Organization {
    pub id: String,
    pub name: String,
    pub slug: Option<String>,
    pub owner_user_id: String,
    pub plan: Option<String>,
    pub subscription_status: Option<String>,
    pub subscription_expires_at: Option<i64>,
    pub cf_account_id: Option<String>,
    pub cf_api_token: Option<String>, // encrypted in DB
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Profile {
    pub id: String,
    pub user_id: String,
    pub slug: String,
    pub title: String,
    pub bio: Option<String>,
    pub avatar_url: Option<String>,
    pub organization_id: Option<String>,
    pub created_at: Option<i64>,
    pub updated_at: Option<i64>,
    pub allocated_plan: Option<String>,
    pub plan_allocated_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LicenseStatus {
    pub status: String, // active | inactive | cancelled | grace
    pub plan: String,
    pub expires_at: Option<i64>,
    pub checked_at: i64,
    pub grace_until: Option<i64>,
}

impl LicenseStatus {
    pub fn is_active(&self) -> bool {
        matches!(self.status.to_lowercase().as_str(), "active" | "grace" | "trial") || self.plan.to_uppercase() != "FREE"
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Deployment {
    pub id: String,
    pub organization_id: String,
    pub profile_id: String,
    pub deployment_id: Option<String>,
    pub deploy_mode: String, // project | workspace
    pub custom_domain: Option<String>,
    pub cf_deployment_url: Option<String>,
    pub cf_worker_name: Option<String>,
    pub encryption_secret: String,
    pub current_version: Option<String>,
    pub latest_version: Option<String>,
    pub status: String, // pending | active | failed
    pub deployed_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserDbCredentials {
    pub turso_url: String,
    pub turso_token: String,
}

// ── AppState ──────────────────────────────────────────────────────────────────

pub struct AppState {
    pub central_db: Arc<RwLock<Option<db::central::CentralDb>>>, // None until connected
    /// Per-window active profile ID keyed by Tauri `window.label()`.
    pub window_profiles: Arc<RwLock<std::collections::HashMap<String, String>>>,
    /// Connected UserDB handles keyed by `profile_id` (shared across windows on the same client).
    pub user_dbs: Arc<RwLock<std::collections::HashMap<String, db::user::UserDb>>>,
    /// Organization resolved per `profile_id` (never overwritten across windows).
    pub profile_orgs: Arc<RwLock<std::collections::HashMap<String, Organization>>>,
    /// License status keyed by `org_id` (never overwritten across orgs/windows).
    pub org_licenses: Arc<RwLock<std::collections::HashMap<String, LicenseStatus>>>,
    /// Maps active chat/CLI `session_id` -> `profile_id` so streamed events target only that client's windows.
    pub session_profiles: Arc<RwLock<std::collections::HashMap<String, String>>>,
    /// Fallback auth-level license & organization (used only before a window binds a profile).
    pub license: Arc<RwLock<LicenseStatus>>,
    pub organization: Arc<RwLock<Option<Organization>>>,
    /// Profiles fully connected this session — skip guard queries on re-switch.
    pub ready_profiles: Arc<RwLock<std::collections::HashSet<String>>>,
    /// Per-profile schema cache (tables/indexes/triggers/views) with 5-min TTL.
    /// Keyed by profile_id. Avoids re-querying Turso on every status page visit.
    pub schema_cache:
        Arc<RwLock<std::collections::HashMap<String, (serde_json::Value, std::time::Instant)>>>,
    /// Last setup_app error — None if setup completed successfully
    pub setup_error: Arc<RwLock<Option<String>>>,
    /// Cached auth session in RAM to avoid expensive disk/keychain reads on every call
    pub auth_session: Arc<RwLock<Option<crate::commands::auth::AuthInfo>>>,
    pub chat_cancels: Arc<crate::commands::agents::ChatCancelState>,
    pub job_manager: Arc<crate::commands::shop::intake::jobs::JobManager>,
}

impl AppState {
    pub fn new_empty() -> Self {
        let now = chrono::Utc::now().timestamp();
        Self {
            central_db: Arc::new(RwLock::new(None)),
            window_profiles: Arc::new(RwLock::new(std::collections::HashMap::new())),
            user_dbs: Arc::new(RwLock::new(std::collections::HashMap::new())),
            profile_orgs: Arc::new(RwLock::new(std::collections::HashMap::new())),
            org_licenses: Arc::new(RwLock::new(std::collections::HashMap::new())),
            session_profiles: Arc::new(RwLock::new(std::collections::HashMap::new())),
            license: Arc::new(RwLock::new(LicenseStatus {
                status: "active".to_string(),
                plan: "FREE".to_string(),
                expires_at: None,
                checked_at: now,
                grace_until: None,
            })),
            organization: Arc::new(RwLock::new(None)),
            ready_profiles: Arc::new(RwLock::new(std::collections::HashSet::new())),
            schema_cache: Arc::new(RwLock::new(std::collections::HashMap::new())),
            setup_error: Arc::new(RwLock::new(None)),
            auth_session: Arc::new(RwLock::new(None)),
            chat_cancels: Arc::new(crate::commands::agents::ChatCancelState::default()),
            job_manager: Arc::new(crate::commands::shop::intake::jobs::JobManager::default()),
        }
    }

    /// Binds a specific Tauri window label to `profile_id` without disturbing other windows.
    pub async fn bind_window_profile(&self, window_label: &str, profile_id: String) {
        self.window_profiles
            .write()
            .await
            .insert(window_label.to_string(), profile_id);
    }

    /// Stores a connected `UserDb` handle keyed by `profile_id` without disturbing other clients.
    pub async fn set_profile_user_db(&self, profile_id: &str, db: db::user::UserDb) {
        self.user_dbs
            .write()
            .await
            .insert(profile_id.to_string(), db);
    }

    /// Records the organization (and optionally license) for `profile_id` without disturbing other profiles.
    pub async fn set_profile_org(&self, profile_id: &str, org: Organization) {
        self.profile_orgs
            .write()
            .await
            .insert(profile_id.to_string(), org);
    }

    /// Records the license status keyed by `org_id` without disturbing other organizations.
    pub async fn set_org_license(&self, org_id: &str, lic: LicenseStatus) {
        self.org_licenses
            .write()
            .await
            .insert(org_id.to_string(), lic);
    }

    /// Returns the organization bound to `profile_id`, if cached.
    pub async fn get_org_for_profile(&self, profile_id: &str) -> Option<Organization> {
        self.profile_orgs.read().await.get(profile_id).cloned()
    }

    /// Returns the organization for `window_label`'s bound profile (falling back to auth org only if unbound).
    pub async fn get_org_for_window(&self, window_label: &str) -> Option<Organization> {
        if let Some(pid) = self.get_profile_for_window(window_label).await {
            if let Some(org) = self.get_org_for_profile(&pid).await {
                return Some(org);
            }
        }
        self.organization.read().await.clone()
    }

    /// Returns the license status for `profile_id`'s organization (if known).
    pub async fn get_license_for_profile(&self, profile_id: &str) -> Option<LicenseStatus> {
        if let Some(org) = self.get_org_for_profile(profile_id).await {
            if let Some(lic) = self.org_licenses.read().await.get(&org.id).cloned() {
                return Some(lic);
            }
        }
        None
    }

    /// Returns the license status for `window_label`'s bound profile/org (falling back to auth license only if uncached).
    pub async fn get_license_for_window(&self, window_label: &str) -> LicenseStatus {
        if let Some(pid) = self.get_profile_for_window(window_label).await {
            if let Some(lic) = self.get_license_for_profile(&pid).await {
                return lic;
            }
        }
        self.license.read().await.clone()
    }

    /// Returns true if `profile_id` is currently bound in any open window.
    pub async fn is_profile_open(&self, profile_id: &str) -> bool {
        self.window_profiles
            .read()
            .await
            .values()
            .any(|pid| pid == profile_id)
    }

    /// Records which client `profile_id` owns a chat/CLI `session_id` for scoped event delivery.
    pub async fn bind_session_profile(&self, session_id: &str, profile_id: &str) {
        self.session_profiles
            .write()
            .await
            .insert(session_id.to_string(), profile_id.to_string());
    }

    /// Removes a closed window's profile binding so stale labels cannot leak.
    pub async fn unbind_window(&self, window_label: &str) {
        self.window_profiles.write().await.remove(window_label);
    }

    /// Returns the profile bound to `window_label`, or None (never falls back to another window).
    pub async fn get_profile_for_window(&self, window_label: &str) -> Option<String> {
        self.window_profiles
            .read()
            .await
            .get(window_label)
            .cloned()
    }

    /// Returns the active profile id for `window_label`, or Err if unbound (never falls back to another window).
    pub async fn require_profile_for_window(
        &self,
        window_label: &str,
    ) -> std::result::Result<String, String> {
        self.get_profile_for_window(window_label)
            .await
            .ok_or_else(|| format!("No active project selected for window '{}'.", window_label))
    }

    /// Returns the `UserDb` for `profile_id`, lazily connecting from file cache if needed.
    pub async fn require_user_db_for_profile(
        &self,
        profile_id: &str,
    ) -> std::result::Result<db::user::UserDb, String> {
        if let Some(db) = self.user_dbs.read().await.get(profile_id).cloned() {
            return Ok(db);
        }
        if let Ok(creds) = commands::organization::load_from_keychain(profile_id) {
            if let Ok(db) = db::user::UserDb::connect(&creds.0, &creds.1).await {
                self.user_dbs
                    .write()
                    .await
                    .insert(profile_id.to_string(), db.clone());
                return Ok(db);
            }
        }
        Err(format!("Not connected to project database for profile '{}'.", profile_id))
    }

    /// Returns the `UserDb` bound to `window_label` (strictly isolated to that window's profile).
    pub async fn require_user_db_for_window(
        &self,
        window_label: &str,
    ) -> std::result::Result<db::user::UserDb, String> {
        let profile_id = self.require_profile_for_window(window_label).await?;
        self.require_user_db_for_profile(&profile_id).await
    }

    /// License check scoped strictly to `window_label`'s bound profile & organization.
    pub async fn require_license_for_window(
        &self,
        window_label: &str,
    ) -> std::result::Result<(), String> {
        let pid = self.get_profile_for_window(window_label).await;
        if let Some(ref prof_id) = pid {
            if let Some(lic) = self.get_license_for_profile(prof_id).await {
                if matches!(lic.status.to_lowercase().as_str(), "active" | "grace" | "trial")
                    || lic.plan.to_uppercase() == "FREE"
                {
                    return Ok(());
                }
            }
            if let Ok(cdb) = self.cdb().await {
                if let Ok(profile) = cdb.get_profile_by_id(prof_id).await {
                    if let Some(ref plan) = profile.allocated_plan {
                        let p = plan.trim().to_uppercase();
                        if p == "PRO" || p == "BASIC" || p == "BUSINESS" || p == "ENTERPRISE" {
                            if let Some(ref org_id) = profile.organization_id {
                                self.set_org_license(
                                    org_id,
                                    LicenseStatus {
                                        status: "active".to_string(),
                                        plan: p,
                                        expires_at: None,
                                        checked_at: chrono::Utc::now().timestamp(),
                                        grace_until: None,
                                    },
                                )
                                .await;
                            }
                            return Ok(());
                        }
                    }
                }
            }
        }
        self.require_license().await
    }

    /// Returns deduplicated `(profile_id, UserDb)` pairs for all profiles bound to open windows.
    pub async fn all_bound_profile_dbs(&self) -> Vec<(String, db::user::UserDb)> {
        let mut seen = std::collections::HashSet::new();
        let pids: Vec<String> = self
            .window_profiles
            .read()
            .await
            .values()
            .filter(|pid| !pid.trim().is_empty() && seen.insert((*pid).clone()))
            .cloned()
            .collect();
        let mut out = Vec::new();
        for pid in pids {
            if let Ok(db) = self.require_user_db_for_profile(&pid).await {
                out.push((pid, db));
            }
        }
        out
    }

    /// Returns Err if auth-level license is not active (prefer `require_license_for_window`)
    pub async fn require_license(&self) -> std::result::Result<(), String> {
        let lic = self.license.read().await;
        if matches!(lic.status.to_lowercase().as_str(), "active" | "grace" | "trial") || lic.plan.to_uppercase() == "FREE" {
            return Ok(());
        }
        drop(lic);

        // Self-healing fallback: if user has a valid cached session or user_id, re-check Central DB
        let user_id = self.get_current_user_id().await;
        if user_id != "owner" && !user_id.is_empty() {
            if let Ok(cdb) = self.cdb().await {
                if let Ok(fresh) = cdb.get_license_status(&user_id).await {
                    if matches!(fresh.status.to_lowercase().as_str(), "active" | "grace" | "trial") || fresh.plan.to_uppercase() != "FREE" {
                        *self.license.write().await = fresh;
                        return Ok(());
                    }
                }
            }
        }

        Err("License inactive. Please check your subscription.".to_string())
    }

    /// Returns the currently logged in user ID, or cached user ID, or 'owner' as fallback
    pub async fn get_current_user_id(&self) -> String {
        if let Some(ref session) = *self.auth_session.read().await {
            return session.user.id.clone();
        }
        if let Ok(Some(auth_info)) = commands::auth::auth_status_native(self).await {
            return auth_info.user.id;
        }
        if let Some(uid) = license::load_cached_user_id() {
            return uid;
        }
        "owner".to_string()
    }

    /// Returns the authenticated human actor (user_id, name, email) for approval audit logs.
    /// Reads `auth_session` directly — never queries `users ORDER BY created_at ASC`.
    pub async fn get_current_approval_actor(
        &self,
    ) -> commands::agents::approval_audit::ApprovalActor {
        if let Some(ref session) = *self.auth_session.read().await {
            return commands::agents::approval_audit::ApprovalActor::from_auth_info(Some(session));
        }
        if let Ok(Some(auth_info)) = commands::auth::auth_status_native(self).await {
            return commands::agents::approval_audit::ApprovalActor::from_auth_info(Some(
                &auth_info,
            ));
        }
        commands::agents::approval_audit::ApprovalActor::from_auth_info(None)
    }

    /// Returns active organization, self-healing from Central DB if state.organization is None.
    pub async fn require_organization(&self) -> std::result::Result<Organization, String> {
        let mut org_opt = self.organization.read().await.clone();
        if org_opt.is_none() {
            let auth_info = commands::auth::auth_status_native(self).await.ok().flatten();
            let workos_id = auth_info.as_ref().map(|a| a.user.workos_id.clone());
            let cached_uid = license::load_cached_user_id();

            let mut users_id = String::new();
            if let Some(ref w_id) = workos_id {
                if let Ok(db) = self.cdb().await {
                    if let Ok(res_id) = db.get_user_id_by_workos_id(w_id).await {
                        users_id = res_id;
                    }
                }
            }
            if users_id.is_empty() {
                if let Some(ref c_id) = cached_uid {
                    users_id = c_id.clone();
                }
            }
            if users_id.is_empty() {
                let curr = self.get_current_user_id().await;
                if curr != "owner" {
                    users_id = curr;
                }
            }

            if !users_id.is_empty() {
                if let Ok(db) = self.cdb().await {
                    if let Ok(orgs) = db.get_user_and_invited_organizations(&users_id).await {
                        if let Some(fetched) = orgs.into_iter().next() {
                            *self.organization.write().await = Some(fetched.clone());
                            org_opt = Some(fetched);
                        }
                    }

                    if org_opt.is_none() {
                        let new_id = uuid::Uuid::new_v4().to_string();
                        match db.create_organization(&new_id, "Personal", &users_id).await {
                            Ok(new_org) => {
                                log::info!("Auto-created Personal organization {} for user {}", new_id, users_id);
                                *self.organization.write().await = Some(new_org.clone());
                                org_opt = Some(new_org);
                            }
                            Err(e) => {
                                log::error!("Failed to create Personal organization for user {}: {}", users_id, e);
                            }
                        }
                    }
                }
            }
        }

        org_opt.ok_or_else(|| "No organization loaded — please sign in".to_string())
    }

    /// Returns true if Central DB is connected (after async setup)
    pub async fn has_central_db(&self) -> bool {
        self.central_db.read().await.is_some()
    }

    /// Returns Err if Central DB not connected yet (still starting up).
    /// Use: let db = state.cdb().await?; db.get_xxx().await
    pub async fn cdb(&self) -> std::result::Result<db::central::CentralDbRef<'_>, String> {
        let guard = self.central_db.read().await;
        if guard.is_some() {
            Ok(db::central::CentralDbRef(guard))
        } else {
            Err("Central DB not connected yet — app is still starting up.".to_string())
        }
    }
}

// ── Tauri app entry ───────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // ── Load .env — must be before ANY std::env::var() call ───────────────────
    // CARGO_MANIFEST_DIR = /Users/2.o/businesskit/src-tauri  (set at compile time)
    // Project root .env  = /Users/2.o/businesskit/.env
    // We try two locations so it works regardless of CWD:
    let manifest_dir = env!("CARGO_MANIFEST_DIR"); // src-tauri/
    let project_env = std::path::Path::new(manifest_dir).join("../.env");
    dotenvy::from_path(&project_env).ok(); // preferred: absolute project root
    dotenvy::dotenv().ok(); // fallback: CWD (production .app bundle)

    // ── Clear stale dev-bypass token when real WorkOS creds are now set ─────────
    // Without this: a previous dev-bypass run stores "dev-session-token" in
    // keychain → check_session() returns true → login screen is forever skipped.
    let client_id = option_env!("WORKOS_CLIENT_ID")
        .map(String::from)
        .or_else(|| std::env::var("WORKOS_CLIENT_ID").ok())
        .unwrap_or_default();
    if !client_id.is_empty() {
        // Real WorkOS configured — dev-bypass is disabled
    }
    #[allow(unused_mut)]
    let mut builder = tauri::Builder::default();

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            use tauri::{Manager, Emitter};
            
            // Re-register links inside the single instance context
            let _ = tauri_plugin_deep_link::DeepLinkExt::deep_link(app).register_all();

            // Bring the main window to the front when a second instance (or deep link) tries to open
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
            
            // If the deep-link was passed as an argument, we emit it manually so the frontend hears it
            // The deep-link plugin usually handles this, but on some OS versions single-instance intercepts it
            if let Some(url) = args.iter().find(|a| a.starts_with("businesskit://")) {
                let _ = app.emit("scheme-request-received", url);
            }
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .on_menu_event(|app, event| {
            use tauri::Emitter;
            if event.id() == "app_undo" {
                let _ = app.emit("app:undo", ());
            } else if event.id() == "app_redo" {
                let _ = app.emit("app:redo", ());
            } else if event.id() == "app_quit" {
                ALLOW_APP_QUIT.store(true, Ordering::Release);
                app.exit(0);
            }
        });
    }

    builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_log::Builder::new().build())
        .setup(|app| {
            use tauri::Listener;

            #[cfg(target_os = "macos")]
            {
                use tauri::menu::{AboutMetadata, Menu, MenuItem, PredefinedMenuItem, Submenu, WINDOW_SUBMENU_ID, HELP_SUBMENU_ID};
                let handle = app.handle();
                let pkg_name = handle.package_info().name.clone();
                let about_meta = AboutMetadata::default();
                let undo_item = MenuItem::with_id(handle, "app_undo", "Undo", true, Some("CmdOrCtrl+Z"))?;
                let redo_item = MenuItem::with_id(handle, "app_redo", "Redo", true, Some("CmdOrCtrl+Shift+Z"))?;

                let app_menu = Submenu::with_items(
                    handle,
                    pkg_name.clone(),
                    true,
                    &[
                        &PredefinedMenuItem::about(handle, None, Some(about_meta))?,
                        &PredefinedMenuItem::separator(handle)?,
                        &PredefinedMenuItem::services(handle, None)?,
                        &PredefinedMenuItem::separator(handle)?,
                        &PredefinedMenuItem::hide(handle, None)?,
                        &PredefinedMenuItem::hide_others(handle, None)?,
                        &PredefinedMenuItem::separator(handle)?,
                        &MenuItem::with_id(handle, "app_quit", format!("Quit {pkg_name}"), true, Some("CmdOrCtrl+Q"))?,
                    ],
                )?;
                let file_menu = Submenu::with_items(
                    handle,
                    "File",
                    true,
                    &[&PredefinedMenuItem::close_window(handle, None)?],
                )?;
                let edit_menu = Submenu::with_items(
                    handle,
                    "Edit",
                    true,
                    &[
                        &undo_item,
                        &redo_item,
                        &PredefinedMenuItem::separator(handle)?,
                        &PredefinedMenuItem::cut(handle, None)?,
                        &PredefinedMenuItem::copy(handle, None)?,
                        &PredefinedMenuItem::paste(handle, None)?,
                        &PredefinedMenuItem::select_all(handle, None)?,
                    ],
                )?;
                let view_menu = Submenu::with_items(
                    handle,
                    "View",
                    true,
                    &[&PredefinedMenuItem::fullscreen(handle, None)?],
                )?;
                let window_menu = Submenu::with_id_and_items(
                    handle,
                    WINDOW_SUBMENU_ID,
                    "Window",
                    true,
                    &[
                        &PredefinedMenuItem::minimize(handle, None)?,
                        &PredefinedMenuItem::maximize(handle, None)?,
                        &PredefinedMenuItem::separator(handle)?,
                        &PredefinedMenuItem::close_window(handle, None)?,
                    ],
                )?;
                let help_menu = Submenu::with_id_and_items(handle, HELP_SUBMENU_ID, "Help", true, &[])?;
                let mac_menu = Menu::with_items(
                    handle,
                    &[&app_menu, &file_menu, &edit_menu, &view_menu, &window_menu, &help_menu],
                )?;
                app.set_menu(mac_menu)?;
            }
            
            // Force macOS to bring the app to the front when a deep link is received
            let app_handle = app.handle().clone();
            app_handle.clone().listen("deep-link://new-url", move |_| {
                if let Some(window) = app_handle.get_webview_window("main") {
                    #[cfg(not(any(target_os = "android", target_os = "ios")))]
                    {
                        let _ = window.unminimize();
                    }
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            });

            #[cfg(any(target_os = "windows", target_os = "linux"))]
            if let Some(window) = app.get_webview_window("main") {
                #[cfg(target_os = "windows")]
                {
                    if crate::commands::updater::is_windows_7() {
                        let _ = window.set_decorations(true);
                    } else {
                        let _ = window.set_decorations(false);
                    }
                }
                #[cfg(not(target_os = "windows"))]
                {
                    let _ = window.set_decorations(false);
                }
            }

            // Cleanup any legacy exposed ~/creds or ~/files/creds directories
            crate::license::cleanup_legacy_exposed_dirs();

            // ── CRITICAL: manage() MUST be called synchronously in setup()
            // before invoke_handler can inject State<AppState>.
            let central_url = std::env::var("TURSO_DATABASE_URL")
                .or_else(|_| std::env::var("CENTRAL_TURSO_URL"))
                .unwrap_or_else(|_| {
                    let val = option_env!("TURSO_DATABASE_URL").unwrap_or("");
                    if val.is_empty() {
                        "https://qwik-linkinbio-2o-fromcreator.aws-ap-south-1.turso.io".to_string()
                    } else {
                        val.to_string()
                    }
                });
            let central_token = std::env::var("TURSO_AUTH_TOKEN")
                .or_else(|_| std::env::var("CENTRAL_TURSO_TOKEN"))
                .unwrap_or_else(|_| {
                    let val = option_env!("TURSO_AUTH_TOKEN").unwrap_or("");
                    if val.is_empty() {
                        "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3ODM4Njc5MzMsImlkIjoiZWY3M2ViZmUtYTM0NS00NDhjLWE0YzItMzZmMWJmYTAzYzgxIiwia2lkIjoiVmIzeEZWWDAxeTBoSHJOVl9zaFFIeWVUdGpyd1BVRHcwRENycmw3Q3F4RSIsInJpZCI6Ijk0YmYxNTlhLTQ1ZWYtNGNkYy05NGNhLTgxZjY5OTU5NWJlNSJ9.joilZhh_0pmYThrNFSyS14gHkDoR-9FAMqP3vIZzZezNAAt__58K6st9IywPowaCe70uzFCxXcwCMVG1weZ4AA".to_string()
                    } else {
                        val.to_string()
                    }
                });

            if central_url.is_empty() {
                log::warn!("TURSO_DATABASE_URL is empty at runtime and compile-time!");
            } else {
                log::info!("CentralDB URL is configured.");
            }

            // Build empty AppState — manage() called SYNCHRONOUSLY before spawn
            let state = Arc::new(AppState::new_empty());
            app.manage(state.clone());

            // PTY SessionManager — desktop builds only (no PTY on iOS/Android)
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            app.manage(crate::commands::agents::pty::PtySessionManager::default());

            // Async: connect real DB + run license check + check for updates
            let app_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                // 1. Run standard setup FIRST (connect Central DB & UserDB immediately)
                match setup_app(app_handle.clone(), state.clone(), central_url, central_token).await {
                    Ok(_) => {
                        log::info!("BusinessKit ready");
                        BOOT_DB_READY.store(true, Ordering::Release);
                        // Phase 2 boot catch-up tick immediately after setup_app connects (active profile only)
                        let _ = spawn_catchup_tick(app_handle.clone(), state.clone(), 0, true);
                    }
                    Err(e) => {
                        let msg = format!("{}", e);
                        log::error!("Setup failed: {}", msg);
                        *state.setup_error.write().await = Some(msg);
                        BOOT_DB_READY.store(true, Ordering::Release);
                    }
                }

                // 1b. App-open CRM/Inbox/Social background scheduler (ticks every 15 minutes across ALL orgs -> ALL profiles while app is open)
                let crm_timer_state = state.clone();
                tauri::async_runtime::spawn(async move {
                    let mut interval = tokio::time::interval(std::time::Duration::from_secs(900));
                    interval.tick().await; // initial catch-up already triggered above after setup_app
                    loop {
                        interval.tick().await;
                        tick_domain_background_jobs_if_due(&crm_timer_state).await;
                    }
                });

                // 1c. App-open local Bot & Routine cron scheduler (ticks every 10 minutes while app is open)
                let routine_timer_state = state.clone();
                let routine_app_handle = app_handle.clone();
                tauri::async_runtime::spawn(async move {
                    let mut interval = tokio::time::interval(std::time::Duration::from_secs(600));
                    interval.tick().await; // skip immediate tick right at boot
                    loop {
                        interval.tick().await;
                        crate::commands::agents::bots::tick_local_agent_routines_if_due(
                            Some(&routine_app_handle),
                            &routine_timer_state,
                        )
                        .await;
                    }
                });

                // 2. Check for app updates in the background (NON-BLOCKING after DB is ready)
                #[cfg(not(any(target_os = "android", target_os = "ios")))]
                {
                    use tauri_plugin_updater::UpdaterExt;
                    if let Ok(Some(update)) = app_handle
                        .updater()
                        .expect("Updater plugin missing")
                        .check()
                        .await
                    {
                        log::info!("Update found: {}. Downloading...", update.version);
                        if let Ok(_) = update.download_and_install(|_, _| {}, || {}).await {
                            log::info!("Update installed. Restarting...");
                            app_handle.restart();
                        }
                    }
                }
            });
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            sync_desktop_tray(app.handle(), load_keep_running_in_background_pref());

            Ok(())
        })
        .on_window_event(|window, event| {
            match event {
                tauri::WindowEvent::Focused(true) => {
                    if BOOT_DB_READY.load(Ordering::Acquire) {
                        let app = window.app_handle();
                        if let Some(state) = app.try_state::<Arc<AppState>>() {
                            let _ = spawn_catchup_tick(app.clone(), state.inner().clone(), FOREGROUND_CATCHUP_DEBOUNCE_SECS, true);
                        }
                    }
                }
                #[cfg(not(any(target_os = "android", target_os = "ios")))]
                tauri::WindowEvent::CloseRequested { api, .. } => {
                    let open_windows = window.app_handle().webview_windows().len();
                    if should_hide_on_close(
                        KEEP_RUNNING_IN_BACKGROUND.load(Ordering::Acquire),
                        ALLOW_APP_QUIT.load(Ordering::Acquire),
                        open_windows,
                    ) {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
                tauri::WindowEvent::Destroyed => {
                    let app = window.app_handle();
                    if let Some(state) = app.try_state::<Arc<AppState>>() {
                        let label = window.label().to_string();
                        let st = state.inner().clone();
                        tauri::async_runtime::spawn(async move {
                            st.unbind_window(&label).await;
                        });
                    }
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::window::trigger_foreground_catchup,
            commands::window::get_keep_running_in_background,
            commands::window::set_keep_running_in_background,
            // Window controls
            commands::window::app_minimize_window,
            commands::window::app_toggle_maximize_window,
            commands::window::app_close_window,
            commands::window::app_is_maximized,
            commands::window::app_is_windows_7,
            // App Updates & Direct OS Downloads
            commands::updater::get_update_download_info,
            commands::updater::start_update_download,
            // Auth (exempt from license gate)
            commands::auth::sign_in,
            commands::auth::auth_status,
            commands::auth::sign_out,
            commands::auth::delete_account,
            commands::team::invite_member,
            commands::team::get_pending_invites,
            commands::team::get_team_members,
            commands::team::update_team_member,
            commands::team::remove_team_member,
            commands::team::get_my_pending_invites,
            commands::team::get_my_invited_profiles,
            commands::team::get_my_owned_profiles,
            commands::team::accept_my_invite,
            commands::team::delete_invite,
            rbac::get_my_access,
            // License (exempt from license gate)
            commands::license::get_license_status,
            commands::license::refresh_license,
            // Organization (partially exempt)
            commands::organization::is_central_db_ready,
            commands::organization::get_active_profile_id,
            commands::organization::get_app_debug,
            commands::organization::get_organization,
            commands::organization::get_user_organizations,
            commands::organization::switch_organization,
            commands::organization::get_projects,
            commands::organization::switch_project,
            commands::organization::create_project,
            commands::organization::create_new_organization,
            commands::organization::get_plan_allocations,
            commands::organization::assign_profile_plan,
            // Onboarding, Provisioning & DB Status
            commands::onboarding::connect_user_db,
            commands::onboarding::get_userdb_status,
            commands::onboarding::get_provision_status,
            commands::onboarding::provision_user_db_now,
            commands::onboarding::provision_migrations_now,
            commands::onboarding::recreate_user_table,
            commands::onboarding::recreate_user_triggers,
            commands::onboarding::recreate_single_trigger,
            commands::onboarding::recreate_user_indexes,
            commands::onboarding::recreate_single_index,
            commands::onboarding::execute_raw_sql,
            // Phase 2 — Profile
            commands::profile::get_profile,
            commands::profile::update_profile,
            // Phase 2 - Connections
            commands::connections::list_connections,
            commands::connections::create_connection,
            commands::connections::update_connection,
            commands::connections::delete_connection,
            commands::connections::fetch_external_profiles,
            commands::connections::fetch_openrouter_models,
            commands::composio_integration::composio_create_link,
            commands::composio_integration::composio_sync_connections,
            // Phase 2 — Links
            commands::links::get_links,
            commands::links::create_link,
            commands::links::update_link,
            commands::links::delete_link,
            commands::links::reorder_links,
            // Phase 2 — Pages
            commands::pages::get_pages_by_profile,
            commands::pages::get_page_by_id,
            commands::pages::get_page_by_slug,
            commands::pages::create_page,
            commands::pages::update_page,
            commands::pages::delete_page,
            commands::pages::get_user_components,
            // Artifacts (slides, report, video, carousel)
            commands::artifacts::list_artifacts,
            commands::artifacts::get_artifact,
            commands::artifacts::create_artifact,
            commands::artifacts::update_artifact,
            commands::artifacts::archive_artifact,
            commands::artifacts::delete_artifact,
            commands::artifacts::revert_artifact,
            commands::artifacts::publish_artifact,
            commands::artifacts::unpublish_artifact,
            commands::artifacts::get_artifact_share_info,
            commands::artifacts::render_artifact_video,
            commands::artifacts::open_artifact_in_studio,
            commands::artifacts::pull_artifact_from_studio,
            commands::artifacts::check_hyperframes_setup,
            // Phase 2 — Page Settings
            commands::profile::get_page_settings,
            commands::profile::update_page_settings,
            commands::profile::get_link_page,
            commands::profile::upsert_link_page,
            // Phase 2 — Products
            commands::profile::get_products,
            commands::profile::get_product,
            commands::profile::create_product,
            commands::profile::update_product,
            commands::sales::get_product_purchases,
            // Phase 2 — Analytics
            commands::profile::get_analytics_summary,
            // Phase 3 — CRM Contacts
            commands::crm::list_contacts,
            commands::crm::get_contact,
            commands::crm::create_contact,
            commands::crm::update_contact,
            commands::crm::archive_contact,
            // Phase 3 — CRM Deals
            commands::crm::list_deals,
            commands::crm::create_deal,
            commands::crm::update_deal_stage,
            // Phase 3 — CRM Activities
            commands::crm::log_activity,
            commands::crm::list_activities,
            commands::crm::list_pending_approvals,
            commands::crm::approve_activity,
            commands::crm::reject_activity,
            commands::crm::mark_activity_read,
            // Phase 3 — CRM Tasks
            commands::crm::list_tasks,
            commands::crm::create_task,
            commands::crm::complete_task,
            // Phase 3 — CRM Notes
            commands::crm::list_notes,
            commands::crm::create_note,
            commands::crm::delete_note,
            // Phase 3 — CRM Groups
            commands::crm::get_crm_analytics,
            commands::crm::aggregate_crm_analytics,
            commands::crm::list_crm_groups,
            commands::crm::create_crm_group,
            // Phase 3 — CRM Templates
            commands::crm::list_crm_templates,
            commands::crm::create_crm_template,
            commands::crm::increment_template_use_count,
            // Phase 7 — CRM Campaigns
            commands::crm::list_crm_campaigns,
            commands::crm::create_crm_campaign,
            commands::crm::update_crm_campaign_status,
            // CRM Agent — Today, Capture, Approvals, Proactive Jobs & Config
            commands::crm_agent::crm_list_activities,
            commands::crm_agent::crm_list_tasks,
            commands::crm_agent::crm_update_task,
            commands::crm_agent::crm_list_notes,
            commands::crm_agent::crm_list_approvals,
            commands::crm_agent::crm_resolve_approval,
            commands::crm_agent::crm_get_today,
            commands::crm_agent::crm_log_meeting_notes,
            commands::crm_agent::crm_run_job_now,
            commands::crm_agent::crm_get_config,
            commands::crm_agent::crm_set_config,
            // Phase 4 — Subscribers
            commands::subscribers::list_subscribers,
            commands::subscribers::get_subscriber,
            commands::subscribers::import_subscribers,
            commands::subscribers::block_subscriber,
            commands::subscribers::unsubscribe_subscriber,
            commands::subscribers::count_active_subscribers,
            commands::subscribers::get_subscriber_events,
            // Media & Sliders Commands
            commands::media::media_list,
            commands::media::media_create,
            commands::media::media_update,
            commands::media::media_get,
            commands::media::media_delete,
            commands::media::media_get_r2_config,
            commands::media::media_get_webflow_config,
            commands::media::validate_r2_connection,
            commands::media::create_r2_bucket,
            commands::media::enable_r2_managed_domain,
            commands::media::attach_r2_custom_domain,
            commands::media::fetch_r2_bucket_domains,
            commands::sliders::sliders_list,
            commands::sliders::sliders_get,
            commands::sliders::sliders_create,
            commands::sliders::sliders_update,
            commands::sliders::sliders_delete,
            // Phase 4 — Email Health
            commands::subscribers::get_email_health,
            // Phase 4 — Newsletter Topics
            commands::subscribers::list_newsletter_topics,
            commands::subscribers::create_newsletter_topic,
            // Phase 4 — Credentials / API Keys
            commands::subscribers::get_credentials,
            commands::subscribers::save_credentials,
            // Phase 5 — Deploy pipeline
            commands::deploy::validate_cloudflare_connection,
            commands::deploy::check_for_updates,
            commands::deploy::get_org_deployments,
            commands::deploy::get_deployment_status,
            commands::deploy::deploy_frontend,
            commands::deploy::rotate_automation_signing_secret,
            commands::deploy::add_profile_to_deployment,
            commands::deploy::add_custom_domain,
            commands::deploy::add_external_custom_domain,
            commands::deploy::verify_custom_domain,
            commands::deploy::delete_custom_domain,
            commands::deploy::get_connected_profiles,
            commands::deploy::get_parent_cf_connection,
            commands::deploy::delete_deployment,
            // Phase 6 — Social media
            commands::social::list_social_accounts,
            commands::social::upsert_social_account,
            commands::social::disconnect_social_account,
            commands::social::delete_social_account,
            commands::social::list_social_posts,
            commands::social::sync_social_posts,
            commands::social::create_social_post,
            commands::social::update_social_post,
            commands::social::delete_social_post,
            commands::social::schedule_post,
            commands::social::zernio_list_inbox_conversations,
            commands::social::zernio_get_inbox_messages,
            commands::social::zernio_sync_inbox_messages,
            commands::social::list_inbox_conversations,
            commands::social::zernio_send_inbox_message,
            commands::social::get_social_analytics_view,
            commands::social::get_social_post_analytics,
            commands::social::get_single_post_analytics,
            commands::social::sync_social_analytics,
            commands::social::sync_social_posts_analytics,
            commands::social::social_get_today,
            commands::social::social_get_agent_config,
            commands::social::social_set_agent_config,
            commands::social::social_draft_post_with_agent,
            commands::social::social_approve_post_draft,
            commands::social::social_reject_post_draft,
            commands::social::social_draft_reply_with_agent,
            commands::social::social_approve_reply_draft,
            commands::social::social_reject_reply_draft,
            commands::social::social_run_triage_now,
            commands::social::social_list_approvals,
            commands::social::social_resolve_approval,
            commands::social::social_list_queue_slots,
            commands::social::social_save_queue_slot,
            commands::social::social_delete_queue_slot,
            commands::social::social_sync_queue_slots,
            commands::social::social_list_repurpose_sources,
            commands::social::social_list_competitors,
            commands::social::social_upsert_competitor,
            commands::social::social_delete_competitor,
            commands::social::social_list_competitor_posts,
            commands::social::social_upsert_competitor_post,
            commands::social::social_analyze_competitor_post,
            commands::social::social_list_sequences,
            commands::social::social_upsert_sequence,
            commands::social::social_set_sequence_status,
            commands::social::social_delete_sequence,
            commands::social::social_save_sequence_step,
            commands::social::social_delete_sequence_step,
            commands::social::social_list_sequence_enrollments,
            commands::social::social_opt_out_sequence_enrollment,
            commands::social::social_list_broadcasts,
            commands::social::social_upsert_broadcast,
            commands::social::social_approve_broadcast,
            commands::social::social_delete_broadcast,
            // Phase 6 — Content / CMS
            commands::content::list_cms,
            commands::content::update_cms,
            commands::content::list_content,
            commands::content::get_content,
            commands::content::create_content,
            commands::content::update_content,
            commands::content::delete_content,
            commands::content::publish_content,
            commands::content::unpublish_content,
            commands::content::archive_content,
            commands::content::reorder_content,
            commands::content::get_content_analytics,
            commands::content::create_collection,
            commands::content::update_collection,
            commands::content::list_collections,
            commands::content::reorder_collections,
            commands::content::list_categories,
            // Phase 6 — Community
            commands::community::list_communities,
            commands::community::update_community,
            commands::community::get_community_members,
            commands::community::update_community_member_profile,
            commands::community::approve_member,
            commands::community::ban_member,
            commands::community::list_community_posts,
            commands::community::get_community_leaderboard,
            commands::community::list_community_events,
            commands::community::get_community,
            commands::community::update_community,
            commands::community::delete_community,
            commands::community::publish_community,
            commands::community::get_community_analytics,
            commands::community::aggregate_community_analytics,
            commands::community::create_community_category,
            commands::community::list_community_categories,
            commands::community::create_post,
            commands::community::delete_post,
            commands::community::pin_post,
            // Phase 6 — Analytics
            commands::analytics::get_profile_analytics,
            commands::analytics::get_link_analytics,
            commands::analytics::get_single_link_analytics,
            commands::analytics::get_category_analytics,
            commands::analytics::get_single_category_analytics,
            commands::analytics::get_cms_analytics,
            commands::analytics::get_all_cms_analytics,
            commands::analytics::get_product_analytics,
            commands::analytics::get_all_content_analytics,
            commands::analytics::aggregate_analytics,
            commands::analytics::aggregate_content_analytics,
            commands::analytics::get_job_analytics,
            commands::analytics::aggregate_job_analytics,
            commands::analytics::get_page_analytics,
            // Phase 6 — Affiliate
            commands::affiliate::get_affiliate_program,
            commands::affiliate::update_affiliate_program,
            commands::affiliate::list_referrers,
            commands::affiliate::list_commissions,
            commands::affiliate::approve_commission,
            commands::affiliate::reject_commission,
            commands::affiliate::list_payouts,
            commands::affiliate::create_payout,
            // Phase 6 — AI Agents & In-App Chat
            commands::agents::list_agents,
            commands::agents::create_agent,
            commands::agents::list_agent_tasks,
            commands::agents::create_agent_task,
            commands::agents::update_task_result,
            commands::agents::list_agent_notifications,
            commands::agents::mark_agent_notification_read,
            commands::agents::resolve_agent_approval,
            commands::agents::reject_all_agent_approvals,
            commands::agents::list_approval_history,
            commands::agents::export_approval_history,
            commands::agents::get_approval_retention_days,
            commands::agents::set_approval_retention_days,
            commands::agents::check_automation_cf_status,
            commands::agents::list_automations,
            commands::agents::create_automation,
            commands::agents::update_automation,
            commands::agents::activate_automation,
            commands::agents::delete_automation,
            commands::agents::list_automation_runs,
            commands::agents::trigger_automation_run,
            commands::agents::fire_automation_event,
            commands::agents::generate_automation_webhook_token,
            commands::agents::revoke_automation_webhook_token,
            commands::agents::describe_automation_flow,
            commands::agents::list_bots,
            commands::agents::create_bot,
            commands::agents::update_bot,
            commands::agents::clear_bot_memory,
            commands::agents::mark_bot_routines_read,
            commands::agents::delete_bot,
            commands::agents::open_bot_session,
            commands::agents::new_bot_session,
            commands::agents::check_worker_bot_publish_ready,
            commands::agents::list_bot_sessions,
            commands::agents::update_chat_session_summary,
            commands::agents::list_bot_groups,
            commands::agents::create_bot_group,
            commands::agents::update_bot_group,
            commands::agents::delete_bot_group,
            commands::agents::open_bot_group_session,
            commands::agents::new_bot_group_session,
            commands::agents::list_bot_group_sessions,
            commands::agents::seed_starter_bots,
            commands::agents::start_chat_session,
            commands::agents::list_chat_sessions,
            commands::agents::get_chat_history,
            commands::agents::send_chat_message,
            commands::agents::stop_chat_session,
            commands::agents::get_openrouter_pricing,
            commands::agents::get_brand_foundation,
            commands::agents::save_brand_foundation,
            commands::agents::get_agent_analytics,
            commands::agents::aggregate_agent_analytics_cmd,
            commands::agents::rename_chat_session,
            commands::agents::toggle_pin_chat_session,
            commands::agents::toggle_save_chat_session,
            commands::agents::delete_chat_session,
            commands::agents::get_active_cli_models,
            commands::agents::set_cli_active_model,
            commands::agents::get_agent_workspace_path,
            commands::agents::open_path_in_app,
            commands::agents::list_agent_commands,
            commands::agents::create_agent_command,
            commands::agents::update_agent_command,
            commands::agents::delete_agent_command,
            commands::agents::list_agent_tools,
            commands::agents::sync_agent_workspace,
            // Phase 9 — Terminal Mode (PTY) — desktop only
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            commands::agents::start_terminal_session,
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            commands::agents::write_terminal_input,
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            commands::agents::resize_terminal_session,
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            commands::agents::stop_terminal_session,
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            commands::agents::list_terminal_sessions,
            // Phase 6 — Ads
            commands::ads::list_ad_accounts,
            commands::ads::upsert_ad_account,
            commands::ads::disconnect_ad_account,
            commands::ads::list_campaigns,
            commands::ads::create_campaign,
            commands::ads::pause_campaign,
            commands::ads::activate_campaign,
            commands::ads::archive_campaign,
            // Phase 6 — Forms
            commands::forms::list_forms,
            commands::forms::create_form,
            commands::forms::update_form,
            commands::forms::delete_form,
            commands::forms::toggle_form_published,
            commands::forms::list_form_questions,
            commands::forms::update_form_questions,
            commands::forms::list_submissions,
            commands::forms::get_form_analytics,
            // Phase 6 — Jobs
            commands::jobs::get_job_listings,
            commands::jobs::create_job_listing,
            commands::jobs::update_job_listing,
            commands::jobs::delete_job_listing,
            commands::jobs::get_job_applications,
            commands::jobs::update_job_application_status,
            // Phase 6 — Feedback
            commands::feedback::list_feedback_boards,
            commands::feedback::create_feedback_board,
            commands::feedback::list_feedback_posts,
            commands::feedback::change_post_status,
            commands::feedback::toggle_pin_post,
            commands::feedback::add_to_roadmap,
            commands::feedback::get_roadmap_posts,
            commands::feedback::list_changelog,
            // Phase 6 — GSC / GA4
            commands::gsc::get_gsc_sync_config,
            commands::gsc::save_gsc_sync_config,
            commands::gsc::get_gsc_summary,
            commands::gsc::list_gsc_queries,
            commands::gsc::list_gsc_pages,
            commands::gsc::get_ga4_summary,
            commands::gsc::list_ga4_sources,
            // Phase 6 — Settings
            commands::settings::get_settings,
            commands::settings::update_settings,
            commands::settings::save_api_key,
            commands::settings::get_central_credentials,
            commands::settings::update_turso_creds,
            commands::settings::update_workos_creds,
            commands::settings::save_api_key,
            commands::settings::get_api_key,
            commands::settings::delete_api_key,
            commands::settings::get_billing_portal_url,
            commands::settings::get_user_settings,
            commands::settings::update_user_settings,
            // Phase 6 — Email Tracking
            commands::email_tracking::get_email_health_stats,
            commands::email_tracking::get_newsletter_stats,
            commands::email_tracking::list_newsletter_stats,
            commands::email_tracking::get_subscriber_analytics,
            // Window management (platform-aware fullscreen & multi-window workspaces)
            commands::window::toggle_fullscreen,
            commands::window::open_profile_window,
            // App install system
            commands::app_commands::get_profile_apps,
            commands::app_commands::get_installed_apps,
            commands::app_commands::install_app,
            commands::app_commands::uninstall_app,
            commands::app_commands::toggle_hidden_app,
            // Inbox
            commands::inbox::inbox_list_mailboxes,
            commands::inbox::inbox_create_mailbox,
            commands::inbox::inbox_update_mailbox,
            commands::inbox::inbox_create_agent_mailbox,
            commands::inbox::inbox_delete_mailbox,
            commands::inbox::inbox_list_threads,
            commands::inbox::inbox_get_thread,
            commands::inbox::inbox_update_thread,
            commands::inbox::inbox_list_messages,
            commands::inbox::inbox_save_draft,
            commands::inbox::inbox_update_message_status,
            commands::inbox::inbox_approve_draft,
            commands::inbox::inbox_reject_draft,
            commands::inbox::inbox_delete_draft,
            commands::inbox::inbox_schedule_send,
            commands::inbox::inbox_list_agent_drafts,
            commands::inbox::inbox_list_rules,
            commands::inbox::inbox_create_rule,
            commands::inbox::inbox_update_rule,
            commands::inbox::inbox_delete_rule,
            commands::inbox::inbox_list_address_rules,
            commands::inbox::inbox_add_address_rule,
            commands::inbox::inbox_remove_address_rule,
            // Inbox — Provider, DNS, Send
            commands::inbox::inbox_connect_gmail,
            commands::inbox::inbox_connect_outlook,
            commands::inbox::inbox_connect_from_connection,
            commands::inbox::inbox_setup_hosted_mailbox,
            commands::inbox::inbox_activate_cf_sending_dns,
            commands::inbox::inbox_create_alias,
            commands::inbox::inbox_check_dns,
            commands::inbox::inbox_sync_mailbox,
            commands::inbox::inbox_purge_raw,
            commands::inbox::inbox_set_mailbox_policy,
            commands::inbox::inbox_release_held,
            commands::inbox::inbox_send,
            commands::inbox::inbox_flush_scheduled,
            commands::inbox::inbox_flush_send_auto,
            commands::inbox::inbox_screen_message,
            commands::inbox::inbox_mark_cold_email,
            commands::inbox::inbox_unsubscribe,
            commands::inbox::inbox_link_entity,
            commands::inbox::inbox_unlink_entity,
            commands::inbox::inbox_run_rule_agent,
            commands::inbox::inbox_extract_verification_code,
            commands::inbox::inbox_connect_gmail_imap,
            commands::inbox::inbox_connect_custom_imap,
            commands::inbox::inbox_set_warmup_schedule,
            commands::inbox::inbox_tick_warmup,
            commands::inbox::inbox_fire_automation_hook,
            commands::inbox::inbox_get_today,
            commands::inbox::inbox_get_agent_config,
            commands::inbox::inbox_set_agent_config,
            commands::inbox::inbox_list_approvals,
            commands::inbox::inbox_resolve_approval,
            commands::inbox::inbox_run_triage_now,
            commands::inbox::inbox_draft_with_agent,
            commands::inbox::inbox_run_rule_now,
            commands::inbox::inbox_list_rule_runs,
            commands::inbox::inbox_extract_proposals_now,
            commands::inbox::inbox_test_rule_dry_run,
            commands::inbox::inbox_test_all_rules_dry_run,
            commands::inbox::inbox_list_rule_executions,
            commands::inbox::inbox_fix_rule_execution,
            commands::inbox::inbox_list_subscriptions,
            commands::inbox::inbox_unsubscribe_sender,
            commands::inbox::inbox_set_sender_subscription_mode,
            commands::inbox::inbox_get_cold_blocker_config,
            commands::inbox::inbox_upsert_cold_blocker_config,
            commands::inbox::inbox_mark_not_cold,
            commands::inbox::inbox_get_assistant_profile,
            commands::inbox::inbox_set_assistant_profile,
            commands::inbox::inbox_refresh_voice_style_card,
            commands::inbox::inbox_record_draft_edit,
            commands::inbox::inbox_list_aging_reminders,
            commands::inbox::inbox_generate_digest_now,
            commands::inbox::inbox_generate_primary_brief_now,
            commands::inbox::inbox_auto_file_thread_attachments,
            commands::inbox::inbox_list_thread_attachments,
            commands::inbox::inbox_update_draft,
            commands::inbox::inbox_download_attachment,
            commands::inbox::inbox_create_attachment_share_link,
            commands::inbox::inbox_get_analytics,
            commands::inbox::inbox_generate_meeting_brief,
            commands::inbox::inbox_list_meeting_briefs,
            commands::inbox::inbox_get_warmup_status,
            // Domains
            commands::domains::domains_list,
            commands::domains::domains_add,
            commands::domains::domains_refresh,
            commands::domains::domains_sync_cloudflare,
            commands::domains::domains_update,
            commands::domains::domains_delete,
            commands::domains::domains_check_availability,
            commands::domains::domains_registrar_options,
            commands::domains::domains_open_url,
            commands::domains::domains_rdap_lookup,
            // Shop — Phase 1: Items
            commands::shop::items::shop_list_items,
            commands::shop::items::shop_get_item,
            commands::shop::items::shop_create_item,
            commands::shop::items::shop_update_item,
            commands::shop::items::shop_delete_item,
            commands::shop::items::shop_list_item_batches,
            commands::shop::items::shop_list_all_active_batches,
            // Shop — Phase 1: Affiliates
            commands::shop::affiliates::shop_list_affiliates,
            commands::shop::affiliates::shop_create_affiliate,
            commands::shop::affiliates::shop_update_affiliate,
            commands::shop::affiliates::shop_delete_affiliate,
            // Shop — Phase 1: Brands
            commands::shop::brands::shop_list_brands,
            commands::shop::brands::shop_get_brand,
            commands::shop::brands::shop_create_brand,
            commands::shop::brands::shop_update_brand,
            commands::shop::brands::shop_delete_brand,
            // Shop — Phase 1: Categories
            commands::shop::categories::shop_list_categories,
            commands::shop::categories::shop_seed_categories,
            commands::shop::categories::shop_create_category,
            commands::shop::categories::shop_update_category,
            commands::shop::categories::shop_set_default_category,
            commands::shop::categories::shop_delete_category,
            // Shop — Phase 1: Collections
            commands::shop::collections::shop_list_collections,
            commands::shop::collections::shop_create_collection,
            commands::shop::collections::shop_update_collection,
            commands::shop::collections::shop_set_default_collection,
            commands::shop::collections::shop_delete_collection,
            // Shop — Phase 1: Units
            commands::shop::units::shop_list_units,
            commands::shop::units::shop_seed_units,
            commands::shop::units::shop_create_unit,
            commands::shop::units::shop_update_unit,
            commands::shop::units::shop_set_default_unit,
            commands::shop::units::shop_delete_unit,
            // Shop — Phase 1: Item Variants
            commands::shop::variants::shop_list_variants,
            commands::shop::variants::shop_list_all_active_variants,
            commands::shop::variants::shop_create_variant,
            commands::shop::variants::shop_update_variant,
            commands::shop::variants::shop_delete_variant,
            commands::shop::variants::shop_save_item_variants,
            // Shop — Phase 1: Billing
            commands::shop::billing::shop_create_invoice,
            commands::shop::billing::shop_update_invoice,
            commands::shop::billing::shop_get_invoice,
            commands::shop::billing::shop_list_invoices,
            commands::shop::billing::shop_list_sales_orders,
            commands::shop::billing::shop_convert_sales_order_to_invoice,
            commands::shop::billing::shop_reject_sales_order,
            commands::shop::billing::shop_get_item_rate_history,
            commands::shop::billing::shop_today_profit,
            commands::shop::billing::shop_delete_invoice,
            commands::shop::billing::shop_open_pdf,
            commands::shop::billing::shop_download_pdf,
            commands::shop::billing::shop_download_file,
            commands::shop::billing::shop_open_url,
            commands::shop::billing::shop_reveal_file,
            commands::shop::demo::shop_save_demo_bill,
            commands::shop::demo::shop_list_demo_bills,
            commands::shop::shop_analytics::shop_get_billing_analytics,
            commands::shop::shop_analytics::shop_aggregate_billing_analytics,
            commands::shop::shop_analytics::shop_get_item_billing_analytics,
            commands::shop::shop_analytics::shop_aggregate_item_billing_analytics,
            commands::shop::shop_analytics::shop_aggregate_daily_analytics,
            commands::shop::shop_analytics::shop_aggregate_monthly_analytics,
            commands::shop::shop_analytics::shop_get_service_mode_analytics,
            // Shop — Phase 1: Payments
            commands::shop::payments::shop_record_payment,
            commands::shop::payments::shop_record_vendor_payment,
            commands::shop::payments::shop_get_payment_status,
            // Shop — POS Shift Register & Z-Report
            commands::shop::shift::shop_get_active_shift,
            commands::shop::shift::shop_open_shift,
            commands::shop::shift::shop_close_shift,
            commands::shop::shift::shop_list_shifts,
            // Shop — Phase 2: Stock / Inventory
            commands::shop::stock::shop_list_warehouses,
            commands::shop::stock::shop_seed_warehouses,
            commands::shop::stock::shop_create_warehouse,
            commands::shop::stock::shop_update_warehouse,
            commands::shop::stock::shop_delete_warehouse,
            commands::shop::stock::shop_get_stock_position,
            commands::shop::stock::shop_get_b2b_hold_stats,
            commands::shop::stock::shop_receive_stock,
            commands::shop::stock::shop_list_goods_receipts,
            commands::shop::stock::shop_get_goods_receipt,
            commands::shop::stock::shop_update_receive_stock,
            commands::shop::stock::shop_adjust_stock,
            commands::shop::stock::shop_transfer_stock,
            commands::shop::stock::shop_get_low_stock_items,
            commands::shop::stock::shop_get_all_reorder_rules,
            commands::shop::stock::shop_get_reorder_rule,
            commands::shop::stock::shop_delete_reorder_rule,
            commands::shop::stock::shop_set_reorder_rule,
            commands::shop::stock::shop_find_item_by_barcode,
            commands::shop::stock::shop_get_stock_ledger,
            // Shop — Phase 3: Customers & CRM
            commands::shop::customers::shop_create_customer,
            commands::shop::customers::shop_list_customers,
            commands::shop::customers::shop_search_customers,
            commands::shop::customers::shop_get_customer_detail,
            commands::shop::customers::shop_get_customer_billing_context,
            commands::shop::customers::shop_update_customer,
            commands::shop::customers::shop_update_customer_preferences,
            commands::shop::customers::shop_adjust_customer_credit,
            commands::shop::customers::shop_get_customer_credit_ledger,
            commands::shop::customers::shop_adjust_customer_loyalty,
            commands::shop::customers::shop_get_customer_loyalty_ledger,
            commands::shop::customers::shop_redeem_loyalty_points,
            commands::shop::customers::shop_topup_customer_wallet,
            commands::shop::customers::shop_redeem_customer_wallet,
            commands::shop::customers::shop_get_campaign_audience,
            commands::shop::customers::shop_get_loyalty_config,
            commands::shop::customers::shop_update_loyalty_config,
            commands::shop::customers::shop_get_config,
            commands::shop::customers::shop_set_config,
            // Shop — PO Desk Foundation (Phase 1)
            commands::shop::doc_core::shop_get_doc_policy,
            commands::shop::doc_core::shop_set_doc_policy,
            commands::shop::doc_core::shop_get_po_desk_flags,
            commands::shop::doc_core::shop_set_po_desk_flags,
            commands::shop::doc_core::shop_void_document,
            commands::shop::doc_core::shop_backfill_purchase_journals,
            commands::shop::doc_core::shop_list_doc_events,
            // Shop — PO Desk Purchase Chain (Phase 2)
            commands::shop::purchasing::shop_create_purchase_order,
            commands::shop::purchasing::shop_update_purchase_order,
            commands::shop::purchasing::shop_list_purchase_orders,
            commands::shop::purchasing::shop_get_purchase_order,
            commands::shop::purchasing::shop_submit_purchase_order,
            commands::shop::purchasing::shop_approve_purchase_order,
            commands::shop::purchasing::shop_send_purchase_order,
            commands::shop::purchasing::shop_cancel_purchase_order,
            commands::shop::purchasing::shop_receive_against_po,
            commands::shop::purchasing::shop_create_vendor_bill,
            commands::shop::purchasing::shop_match_vendor_bill,
            commands::shop::purchasing::shop_post_vendor_bill,
            commands::shop::purchasing::shop_list_vendor_bills,
            commands::shop::purchasing::shop_get_vendor_bill,
            commands::shop::purchasing::shop_get_ap_aging,
            // Shop — PO Desk Sales Chain & Customer Part Numbers (Phase 3)
            commands::shop::sales_orders::shop_create_sales_order,
            commands::shop::sales_orders::shop_confirm_sales_order,
            commands::shop::sales_orders::shop_cancel_sales_order,
            commands::shop::sales_orders::shop_list_customer_items,
            commands::shop::sales_orders::shop_upsert_customer_item,
            commands::shop::sales_orders::shop_delete_customer_item,
            // Shop — PO Desk Document Intake (Phase 4)
            commands::shop::intake::intake_fail_stuck_jobs,
            commands::shop::intake::job_cancel,
            commands::shop::intake::intake_upload_chunk,
            commands::shop::intake::intake_upload,
            commands::shop::intake::intake_list,
            commands::shop::intake::intake_get,
            commands::shop::intake::intake_update_prepared,
            commands::shop::intake::intake_correct_match,
            commands::shop::intake::intake_approve,
            commands::shop::intake::intake_reject,
            commands::shop::intake::intake_prepare,
            commands::shop::intake::intake_from_attachment,
            // Shop — PO Desk Phase 7: Bulk Import & Export
            commands::shop::import_export::shop_preview_import_file,
            commands::shop::import_export::shop_import_dry_run,
            commands::shop::import_export::shop_import_commit,
            commands::shop::import_export::shop_list_import_batches,
            commands::shop::import_export::shop_get_import_error_csv,
            commands::shop::import_export::shop_get_import_mappings,
            commands::shop::import_export::shop_save_import_mapping,
            commands::shop::import_export::shop_export_list_csv,
            commands::shop::customers::shop_list_tags,
            commands::shop::customers::shop_create_tag,
            // Shop — Phase 3: Vendors
            commands::shop::vendors::shop_create_vendor,
            commands::shop::vendors::shop_list_vendors,
            commands::shop::vendors::shop_get_vendor_detail,
            commands::shop::vendors::shop_update_vendor,
            commands::shop::vendors::shop_link_vendor_item,
            commands::shop::vendors::shop_list_vendors_for_item,
            commands::shop::vendors::shop_fetch_vendor_b2b_portal,
            commands::shop::vendors::shop_fetch_vendor_b2b_doc_detail,
            commands::shop::vendors::shop_submit_vendor_b2b_order,
            // Shop — Phase 3: Price Lists
            commands::shop::price_lists::shop_create_price_list,
            commands::shop::price_lists::shop_list_price_lists,
            commands::shop::price_lists::shop_update_price_list,
            commands::shop::price_lists::shop_assign_customer_price_list,
            commands::shop::price_lists::shop_resolve_item_price,
            // Shop — Discounts & Coupons
            commands::shop::discounts::shop_list_discount_codes,
            commands::shop::discounts::shop_create_discount_code,
            commands::shop::discounts::shop_update_discount_code,
            commands::shop::discounts::shop_delete_discount_code,
            commands::shop::discounts::shop_validate_discount_code,
            commands::shop::discounts::shop_redeem_discount_code,
            // Shop — Phase 5: Restaurant
            commands::shop::restaurant::shop_list_restaurant_tables,
            commands::shop::restaurant::shop_create_restaurant_table,
            commands::shop::restaurant::shop_update_table_status,
            commands::shop::restaurant::shop_delete_restaurant_table,
            commands::shop::restaurant::shop_check_table_availability,
            commands::shop::restaurant::shop_list_restaurant_reservations,
            commands::shop::restaurant::shop_create_table_reservation,
            commands::shop::restaurant::shop_update_reservation_status,
            commands::shop::restaurant::shop_send_kot,
            commands::shop::restaurant::shop_list_kots,
            commands::shop::restaurant::shop_update_kot_status,
            commands::shop::restaurant::shop_update_kot_line,
            commands::shop::restaurant::shop_delete_kot_line,
            commands::shop::restaurant::shop_list_recipes,
            commands::shop::restaurant::shop_save_recipe,
            commands::shop::restaurant::shop_delete_recipe,
            commands::shop::restaurant::shop_list_staff,
            commands::shop::restaurant::shop_create_staff,
            commands::shop::restaurant::shop_update_staff,
            commands::shop::restaurant::shop_delete_staff,
            commands::shop::restaurant::shop_update_table_waiter,
            commands::shop::restaurant::shop_ingest_aggregator_order,
            commands::shop::restaurant::shop_cancel_aggregator_order,
            // Shop — Phase 5: Hotel / Stays
            commands::shop::stays::shop_list_stay_rooms,
            commands::shop::stays::shop_create_stay_room,
            commands::shop::stays::shop_update_stay_room,
            commands::shop::stays::shop_update_room_status,
            commands::shop::stays::shop_delete_stay_room,
            commands::shop::stays::shop_check_room_availability,
            commands::shop::stays::shop_list_stay_reservations,
            commands::shop::stays::shop_create_stay_reservation,
            commands::shop::stays::shop_update_stay_reservation_status,
            commands::shop::stays::shop_add_booking_guest,
            commands::shop::stays::shop_list_booking_guests,
            commands::shop::stays::shop_list_all_stay_guests,
            commands::shop::stays::shop_check_in_guest,
            commands::shop::stays::shop_list_open_folios,
            commands::shop::stays::shop_add_folio_charge,
            commands::shop::stays::shop_settle_folio,
            commands::shop::stays::shop_list_todays_arrivals,
            commands::shop::stays::shop_list_todays_departures,
            commands::shop::stays::shop_get_stay_analytics,
            commands::shop::stays::shop_sync_ota_ical,
            commands::shop::stays::shop_export_stay_ical,
            commands::shop::stays::shop_calculate_stay_pricing,
            commands::shop::stays::shop_update_stay_rate_calendar,
            commands::shop::stays::shop_update_stay_booking_rules,
            // ── Phase 8: Reviews & Ratings ────────────────────────────────────
            commands::shop::reviews::shop_create_review,
            commands::shop::reviews::shop_list_reviews,
            commands::shop::reviews::shop_update_review_published,
            commands::shop::reviews::shop_reply_to_review,
            commands::shop::reviews::shop_delete_review,
            // ── Phase 4: Money Matters — Tax ───────────────────────────────────
            commands::fin::tax::fin_get_tax_config,
            commands::fin::tax::fin_set_tax_regime,
            commands::fin::tax::fin_list_tax_rates,
            commands::fin::tax::fin_create_tax_rate,
            commands::fin::tax::fin_delete_tax_rate,
            commands::fin::tax::fin_assign_tax_rate_to_item,
            commands::fin::tax::fin_get_item_tax_rate,
            commands::fin::tax::fin_seed_gst_rates,
            commands::fin::tax::fin_set_default_tax_rate,
            commands::fin::tax::fin_get_default_tax_rate,
            commands::fin::tax::fin_get_tax_analytics,
            commands::fin::tax::fin_aggregate_tax_analytics,
            // ── Phase 4: Money Matters — Chart of Accounts ────────────────────
            commands::fin::accounts::fin_seed_default_accounts,
            commands::fin::accounts::fin_list_accounts,
            commands::fin::accounts::fin_create_account,
            // ── Phase 4: Money Matters — Journal Entries ──────────────────────
            commands::fin::journal::fin_list_journal_entries,
            commands::fin::journal::fin_get_journal_entry,
            commands::fin::journal::fin_post_document,
            commands::fin::journal::fin_sync_shop_documents,
            // ── Phase 4: Money Matters — Bank Reconciliation ──────────────────
            commands::fin::bank::fin_create_bank_account,
            commands::fin::bank::fin_list_bank_accounts,
            commands::fin::bank::fin_import_bank_statement,
            commands::fin::bank::fin_import_bank_statement_from_path,
            commands::fin::bank::fin_list_bank_transactions,
            commands::fin::bank::fin_match_transaction,
            commands::fin::bank::fin_unmatch_transaction,
            // ── Phase 4: Money Matters — Expenses ────────────────────────────
            commands::fin::expenses::fin_create_expense,
            commands::fin::expenses::fin_list_expenses,
            // ── Phase 4: Money Matters — Reports ─────────────────────────────
            commands::fin::reports::fin_get_profit_and_loss,
            commands::fin::reports::fin_get_balance_sheet,
            commands::fin::reports::fin_get_trial_balance,
            commands::fin::reports::fin_get_accounts_analytics,
            commands::fin::reports::fin_aggregate_accounts_analytics,
            // ── Phase 4: Money Matters — Currency Rates ─────────────────────
            commands::fin::currency::fin_list_currency_rates,
            commands::fin::currency::fin_set_currency_rate,
            commands::fin::currency::fin_seed_currency_rates,
            // ── Phase 4: Money Matters — India Compliance & GST ───────────────
            commands::fin::gst::fin_get_gst_return_summary,
            commands::fin::gst::fin_get_vendor_itc_summary,
            commands::fin::gst::fin_mark_return_filed,
            commands::fin::einvoice::fin_generate_einvoice,
            commands::fin::einvoice::fin_get_einvoice_status,
            commands::fin::einvoice::fin_list_einvoices,
            commands::fin::eway::fin_generate_eway_bill,
            commands::fin::eway::fin_list_eway_bills,
            commands::fin::tds::fin_log_tds_entry,
            commands::fin::tds::fin_log_tcs_entry,
            commands::fin::tds::fin_list_tds_entries,
            // ── Phase 4B: Payment Gateways & Reconciliation ──────────────────
            commands::fin::gateway::fin_record_gateway_transaction,
            commands::fin::gateway::fin_list_gateway_transactions,
            commands::fin::gateway::fin_match_gateway_transaction,
            commands::fin::gateway::fin_reconcile_gateway_transactions,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen {
                has_visible_windows: false,
                ..
            } = event
            {
                show_main_or_first_window(app);
            }
            #[cfg(not(target_os = "macos"))]
            {
                let _ = (app, event);
            }
        });
}

async fn setup_app(
    app: tauri::AppHandle,
    state: Arc<AppState>,
    central_url: String,
    central_token: String,
) -> anyhow::Result<()> {
    if central_url.is_empty() {
        log::warn!("TURSO_DATABASE_URL not set — running in dev mode without central DB");
        return Ok(());
    }

    // Connect real Central DB and write into the RwLock
    let central_db = db::central::CentralDb::connect(&central_url, &central_token).await?;
    *state.central_db.write().await = Some(central_db);
    log::info!("Central DB connected: {}", central_url);

    // ── Migrate stale cached user_id if it is still a workos_id ─────────────
    // Old sessions cached the WorkOS ID (e.g. "user_01K...") instead of the
    // internal users.id UUID. Detect and fix this once so all subsequent queries
    // (org lookup, license check, profile fetch) use the correct primary key.
    if let Some(cached_id) = license::load_cached_user_id() {
        // WorkOS IDs always start with "user_"; internal UUIDs contain hyphens.
        if cached_id.starts_with("user_") {
            log::info!("Stale workos_id detected in cache ({}), resolving to users.id", cached_id);
            if let Ok(db) = state.cdb().await {
                match db.get_user_id_by_workos_id(&cached_id).await {
                    Ok(real_id) if real_id != cached_id => {
                        log::info!("Cache migrated: workos_id {} → users.id {}", cached_id, real_id);
                        license::save_user_id(&real_id);
                    }
                    Ok(_) => log::warn!("get_user_id_by_workos_id returned same id — no users row?"),
                    Err(e) => log::warn!("Failed to resolve cached workos_id: {}", e),
                }
            }
        }
    }

    // Attempt initial license check (also loads license into state)
    license::check_on_launch(state.clone()).await;

    // Eagerly load organization into state so get_organization() IPC calls
    // succeed immediately on reload without a second round-trip from the frontend.
    if let Some(user_id) = license::load_cached_user_id() {
        if let Ok(db) = state.cdb().await {
            match db.get_organization_by_owner(&user_id).await {
                Ok(org) => {
                    log::info!("Loaded organization '{}' into state on startup", org.name);
                    *state.organization.write().await = Some(org);
                }
                Err(e) => log::warn!("Could not pre-load org for user {}: {}", user_id, e),
            }
        }
    }

    // ── Connect User DB ───────────────────────────────────────────────────────
    // Try to restore the user DB connection from a previous session.
    // Keychain hit → instant offline connect.
    // Keychain miss → calls /api/user/db-token (requires network + login).
    // Errors are non-fatal — user can trigger reconnect via UI if needed.
    if let Some(profile_id) = license::load_cached_profile_id() {
        let cached_uid = license::load_cached_user_id();
        let mut is_valid = true;

        if let Ok(db) = state.cdb().await {
            if let Ok(profile) = db.get_profile_by_id(&profile_id).await {
                if let Some(ref uid) = cached_uid {
                    if &profile.user_id != uid {
                        log::warn!("Boot: cached profile {} does not belong to cached user {}", profile_id, uid);
                        is_valid = false;
                        license::clear_profile_id();
                    }
                }
                if is_valid {
                    if let Some(ref org_id) = profile.organization_id {
                        if let Ok(org) = db.get_organization_by_id(org_id).await {
                            if let Ok(license) = db.get_license_status(&org.owner_user_id).await {
                                *state.license.write().await = license;
                            }
                            *state.organization.write().await = Some(org.clone());
                            log::info!("Pre-loaded organization '{}' for profile {}", org.name, profile_id);
                        }
                    }
                }
            } else {
                is_valid = false;
                license::clear_profile_id();
            }
        }

        if is_valid {
            state.bind_window_profile("main", profile_id.clone()).await;
            match commands::organization::connect_from_keychain_pub(state.clone(), &profile_id).await {
                Ok(()) => log::info!("User DB connected at boot for profile {}", profile_id),
                Err(e) => log::warn!("Could not connect User DB at boot: {}", e),
            }
        }
    }

    // Start background 24hr recheck
    license::start_background_recheck(state, app).await;

    Ok(())
}
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Session {
    pub id: String,
    pub user_id: String,
    pub expires_at: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Category {
    pub id: String,
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub created_at: i64,
    pub order: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Subscriber {
    pub id: String,
    pub profile_id: String,
    pub email: String,
    pub name: Option<String>,
    pub referrer_domain: Option<String>,
    pub timezone: Option<String>,
    pub browser_name: Option<String>,
    pub os_name: Option<String>,
    pub device_type: Option<String>,
    pub ip_address: Option<String>,
    pub country: Option<String>,
    pub city: Option<String>,
    pub signup_timestamp: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Plan {
    pub id: String,
    pub name: String,
    pub display_name: String,
    pub price_cents: i64,
    pub stripe_price_id: Option<String>,
    pub paddle_product_id: Option<String>,
    pub paddle_price_id_monthly: Option<String>,
    pub paddle_price_id_yearly: Option<String>,
    pub features: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Subscription {
    pub id: String,
    pub user_id: String,
    pub profile_id: Option<String>,
    pub plan_id: Option<String>,
    pub provider: String,
    pub external_customer_id: Option<String>,
    pub external_subscription_id: Option<String>,
    pub paddle_customer_id: Option<String>,
    pub paddle_subscription_id: Option<String>,
    pub paddle_transaction_id: Option<String>,
    pub status: String,
    pub current_period_end: Option<i64>,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomDomain {
    pub id: String,
    pub profile_id: String,
    pub domain: String,
    pub is_verified: i64,
    pub verified_at: Option<i64>,
    pub ssl_status: Option<String>,
    pub cf_hostname_id: Option<String>,
    pub cf_dns_record_id: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct User {
    pub id: String,
    pub workos_id: String,
    pub email: String,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub username: Option<String>,
    pub bio: Option<String>,
    pub social_links: String,
    pub profile_picture_url: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
    pub last_login: Option<i64>,
    pub is_active: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Team {
    pub id: String,
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub profile_id: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TeamMember {
    pub id: String,
    pub team_id: String,
    pub user_id: String,
    pub role: String,
    pub invited_by: Option<String>,
    pub invited_at: i64,
    pub joined_at: Option<i64>,
    pub status: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TeamInvite {
    pub id: String,
    pub team_id: String,
    pub email: String,
    pub role: String,
    pub invited_by: String,
    pub token: String,
    pub expires_at: i64,
    pub status: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PayoutAccount {
    pub id: String,
    pub user_id: String,
    pub label: Option<String>,
    pub method: String,
    pub email: Option<String>,
    pub stripe_account_id: Option<String>,
    pub account_holder: Option<String>,
    pub bank_name: Option<String>,
    pub bank_country: Option<String>,
    pub currency: Option<String>,
    pub iban: Option<String>,
    pub swift_bic: Option<String>,
    pub routing_number: Option<String>,
    pub account_number: Option<String>,
    pub sort_code: Option<String>,
    pub ifsc_code: Option<String>,
    pub is_default: i64,
    pub is_verified: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

/// Returns the window labels bound to `profile_id` (pure helper for event routing & tests).
pub fn window_labels_for_profile(
    window_profiles: &std::collections::HashMap<String, String>,
    profile_id: &str,
) -> Vec<String> {
    window_profiles
        .iter()
        .filter(|(_, pid)| pid.as_str() == profile_id)
        .map(|(label, _)| label.clone())
        .collect()
}

/// Emits an event strictly to one originating window label.
pub fn emit_to_window<S: serde::Serialize + Clone>(
    app: &tauri::AppHandle,
    window_label: &str,
    event: &str,
    payload: S,
) {
    use tauri::Emitter;
    let _ = app.emit_to(
        tauri::EventTarget::webview_window(window_label.to_string()),
        event,
        payload,
    );
}

/// Emits a client-specific event strictly to windows bound to `profile_id`.
/// Uses `try_read` for in-order synchronous delivery; falls back to async spawn if locked.
pub fn emit_to_profile_bg<S: serde::Serialize + Clone + Send + 'static>(
    app: &tauri::AppHandle,
    profile_id: &str,
    event: &str,
    payload: S,
) {
    use tauri::Emitter;
    if let Some(state) = app.try_state::<Arc<AppState>>() {
        if let Ok(map) = state.window_profiles.try_read() {
            for label in window_labels_for_profile(&map, profile_id) {
                let _ = app.emit_to(
                    tauri::EventTarget::webview_window(label),
                    event,
                    payload.clone(),
                );
            }
            return;
        }
    }
    let app_c = app.clone();
    let pid = profile_id.to_string();
    let ev = event.to_string();
    tauri::async_runtime::spawn(async move {
        if let Some(state) = app_c.try_state::<Arc<AppState>>() {
            let map = state.window_profiles.read().await;
            for label in window_labels_for_profile(&map, &pid) {
                let _ = app_c.emit_to(
                    tauri::EventTarget::webview_window(label),
                    &ev,
                    payload.clone(),
                );
            }
        }
    });
}

/// Emits a chat/CLI event strictly to the window(s) viewing the profile that owns `session_id`.
/// Drops silently if `session_id` has no bound profile (never broadcasts to other clients' windows).
pub fn emit_to_session_bg<S: serde::Serialize + Clone + Send + 'static>(
    app: &tauri::AppHandle,
    session_id: &str,
    event: &str,
    payload: S,
) {
    use tauri::Emitter;
    if let Some(state) = app.try_state::<Arc<AppState>>() {
        if let (Ok(smap), Ok(wmap)) = (
            state.session_profiles.try_read(),
            state.window_profiles.try_read(),
        ) {
            if let Some(pid) = smap.get(session_id) {
                for label in window_labels_for_profile(&wmap, pid) {
                    let _ = app.emit_to(
                        tauri::EventTarget::webview_window(label),
                        event,
                        payload.clone(),
                    );
                }
            }
            return;
        }
    }
    let app_c = app.clone();
    let sid = session_id.to_string();
    let ev = event.to_string();
    tauri::async_runtime::spawn(async move {
        if let Some(state) = app_c.try_state::<Arc<AppState>>() {
            let pid_opt = state.session_profiles.read().await.get(&sid).cloned();
            if let Some(pid) = pid_opt {
                let map = state.window_profiles.read().await;
                for label in window_labels_for_profile(&map, &pid) {
                    let _ = app_c.emit_to(
                        tauri::EventTarget::webview_window(label),
                        &ev,
                        payload.clone(),
                    );
                }
            }
        }
    });
}

#[cfg(test)]
mod bg_tray_tests {
    use super::should_hide_on_close;

    #[test]
    fn test_should_hide_only_when_opt_in_last_window_and_not_quitting() {
        assert!(!should_hide_on_close(false, false, 1));
        assert!(!should_hide_on_close(true, false, 2));
        assert!(should_hide_on_close(true, false, 1));
        assert!(should_hide_on_close(true, false, 0));
        assert!(!should_hide_on_close(true, true, 1));
    }
}

#[cfg(test)]
mod multi_window_isolation_tests {
    use super::*;

    #[tokio::test]
    async fn test_two_windows_switching_one_does_not_change_other() {
        let state = AppState::new_empty();
        let db_a = db::user::UserDb::connect("http://127.0.0.1:9", "tok_a").await.unwrap();
        let db_b = db::user::UserDb::connect("http://127.0.0.1:9", "tok_b").await.unwrap();

        // Bind Window A to Client A
        state.bind_window_profile("win-a", "prof_a".to_string()).await;
        state.set_profile_user_db("prof_a", db_a).await;

        // Bind & switch Window B to Client B
        state.bind_window_profile("win-b", "prof_b".to_string()).await;
        state.set_profile_user_db("prof_b", db_b).await;

        // Window A must remain strictly on prof_a, Window B on prof_b
        assert_eq!(state.require_profile_for_window("win-a").await.unwrap(), "prof_a");
        assert_eq!(state.require_profile_for_window("win-b").await.unwrap(), "prof_b");
        assert!(state.require_user_db_for_window("win-a").await.is_ok());
        assert!(state.require_user_db_for_window("win-b").await.is_ok());

        // Switching Window B to Client C must not affect Window A
        state.bind_window_profile("win-b", "prof_c".to_string()).await;
        assert_eq!(state.require_profile_for_window("win-a").await.unwrap(), "prof_a");
        assert_eq!(state.require_profile_for_window("win-b").await.unwrap(), "prof_c");

        // An unbound window must fail closed instead of falling back to another window
        assert!(state.require_profile_for_window("win-unbound").await.is_err());
        assert!(state.require_user_db_for_window("win-unbound").await.is_err());

        // Closing Window B unbinds only Window B
        state.unbind_window("win-b").await;
        assert!(state.get_profile_for_window("win-b").await.is_none());
        assert_eq!(state.require_profile_for_window("win-a").await.unwrap(), "prof_a");

        // all_bound_profile_dbs includes all open windows (deduplicated)
        let db_c = db::user::UserDb::connect("http://127.0.0.1:9", "tok_c").await.unwrap();
        state.bind_window_profile("win-b", "prof_c".to_string()).await;
        state.set_profile_user_db("prof_c", db_c).await;
        state.bind_window_profile("win-a2", "prof_a".to_string()).await;
        let bound: std::collections::HashSet<String> = state
            .all_bound_profile_dbs()
            .await
            .into_iter()
            .map(|(pid, _)| pid)
            .collect();
        assert_eq!(bound.len(), 2);
        assert!(bound.contains("prof_a"));
        assert!(bound.contains("prof_c"));
    }

    #[tokio::test]
    async fn test_two_windows_deploy_social_rbac_org_license_and_single_window_switch() {
        use crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server;
        use crate::db::turso::TursoConn;

        let srv_a = start_sqlite_pipeline_server();
        let srv_b = start_sqlite_pipeline_server();
        let url_a = format!("http://127.0.0.1:{}", srv_a.port);
        let url_b = format!("http://127.0.0.1:{}", srv_b.port);
        let db_a = db::user::UserDb::connect(&url_a, "tok_a").await.unwrap();
        let db_b = db::user::UserDb::connect(&url_b, "tok_b").await.unwrap();

        // Seed distinct fake Cloudflare accounts and RBAC roles per client DB
        let conn_a = TursoConn::new(&url_a, "tok_a");
        let conn_b = TursoConn::new(&url_b, "tok_b");
        for conn in [&conn_a, &conn_b] {
            conn.execute("CREATE TABLE social_posts (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, content TEXT NOT NULL)", vec![]).await.unwrap();
            conn.execute("CREATE TABLE connections (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, service TEXT NOT NULL, extra TEXT)", vec![]).await.unwrap();
            conn.execute("CREATE TABLE team_access (profile_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, app_access TEXT NOT NULL)", vec![]).await.unwrap();
        }
        conn_a.execute(
            "INSERT INTO connections (id, profile_id, service, extra) VALUES ('c_a', 'prof_a', 'cloudflare', 'acc_a')",
            vec![],
        ).await.unwrap();
        conn_b.execute(
            "INSERT INTO connections (id, profile_id, service, extra) VALUES ('c_b', 'prof_b', 'cloudflare', 'acc_b')",
            vec![],
        ).await.unwrap();
        conn_a.execute(
            "INSERT INTO team_access (profile_id, user_id, role, app_access) VALUES ('prof_a', 'u_1', 'editor', '[\"shop\"]')",
            vec![],
        ).await.unwrap();
        conn_b.execute(
            "INSERT INTO team_access (profile_id, user_id, role, app_access) VALUES ('prof_b', 'u_1', 'viewer', '[]')",
            vec![],
        ).await.unwrap();

        let state = AppState::new_empty();
        let org_a = Organization {
            id: "org_a".into(),
            name: "Org A".into(),
            slug: Some("org-a".into()),
            owner_user_id: "owner_a".into(),
            cf_account_id: Some("acc_a".into()),
            cf_api_token: None,
            plan: Some("PRO".into()),
            subscription_status: Some("active".into()),
            subscription_expires_at: None,
            created_at: 0,
            updated_at: 0,
        };
        let org_b = Organization {
            id: "org_b".into(),
            name: "Org B".into(),
            slug: Some("org-b".into()),
            owner_user_id: "owner_b".into(),
            cf_account_id: Some("acc_b".into()),
            cf_api_token: None,
            plan: Some("FREE".into()),
            subscription_status: Some("active".into()),
            subscription_expires_at: None,
            created_at: 0,
            updated_at: 0,
        };
        let lic_a = LicenseStatus {
            status: "active".into(),
            plan: "PRO".into(),
            expires_at: None,
            checked_at: 0,
            grace_until: None,
        };
        let lic_b = LicenseStatus {
            status: "active".into(),
            plan: "FREE".into(),
            expires_at: None,
            checked_at: 0,
            grace_until: None,
        };

        // Window A -> Client A (Org A / PRO), Window B -> Client B (Org B / FREE)
        state.bind_window_profile("win-a", "prof_a".into()).await;
        state.set_profile_user_db("prof_a", db_a).await;
        state.set_profile_org("prof_a", org_a).await;
        state.set_org_license("org_a", lic_a).await;

        state.bind_window_profile("win-b", "prof_b".into()).await;
        state.set_profile_user_db("prof_b", db_b).await;
        state.set_profile_org("prof_b", org_b).await;
        state.set_org_license("org_b", lic_b).await;

        // 1. Organization & License isolation per window
        assert_eq!(state.get_org_for_window("win-a").await.unwrap().id, "org_a");
        assert_eq!(state.get_org_for_window("win-b").await.unwrap().id, "org_b");
        assert_eq!(state.get_license_for_window("win-a").await.plan, "PRO");
        assert_eq!(state.get_license_for_window("win-b").await.plan, "FREE");

        // 2. Social post isolation (fake DB write via window A never touches client B)
        let pid_a = state.require_profile_for_window("win-a").await.unwrap();
        let wdb_a = state.require_user_db_for_window("win-a").await.unwrap();
        wdb_a.conn().unwrap().execute(
            "INSERT INTO social_posts (id, profile_id, content) VALUES ('sp_1', ?1, 'Hello A')",
            turso_params![pid_a],
        ).await.unwrap();
        let cnt_a = conn_a.query("SELECT COUNT(*) FROM social_posts", vec![]).await.unwrap()
            .next().await.unwrap().unwrap().get::<i64>(0).unwrap();
        let cnt_b = conn_b.query("SELECT COUNT(*) FROM social_posts", vec![]).await.unwrap()
            .next().await.unwrap().unwrap().get::<i64>(0).unwrap();
        assert_eq!(cnt_a, 1);
        assert_eq!(cnt_b, 0);

        // 3. Deploy target isolation (fake Cloudflare account ID per window)
        let dep_acc_a = state.require_user_db_for_window("win-a").await.unwrap()
            .conn().unwrap()
            .query("SELECT extra FROM connections WHERE service = 'cloudflare' LIMIT 1", vec![])
            .await.unwrap().next().await.unwrap().unwrap().get::<String>(0).unwrap();
        let dep_acc_b = state.require_user_db_for_window("win-b").await.unwrap()
            .conn().unwrap()
            .query("SELECT extra FROM connections WHERE service = 'cloudflare' LIMIT 1", vec![])
            .await.unwrap().next().await.unwrap().unwrap().get::<String>(0).unwrap();
        assert_eq!(dep_acc_a, "acc_a");
        assert_eq!(dep_acc_b, "acc_b");

        // 4. RBAC isolation (reads each client's own team_access row via require_user_db_for_profile)
        let role_a = state.require_user_db_for_profile("prof_a").await.unwrap()
            .conn().unwrap()
            .query("SELECT role FROM team_access WHERE profile_id = 'prof_a' AND user_id = 'u_1'", vec![])
            .await.unwrap().next().await.unwrap().unwrap().get::<String>(0).unwrap();
        let role_b = state.require_user_db_for_profile("prof_b").await.unwrap()
            .conn().unwrap()
            .query("SELECT role FROM team_access WHERE profile_id = 'prof_b' AND user_id = 'u_1'", vec![])
            .await.unwrap().next().await.unwrap().unwrap().get::<String>(0).unwrap();
        assert_eq!(role_a, "editor");
        assert_eq!(role_b, "viewer");

        // 5. Single window switching from Client A -> Client B leaves no stale Client A state
        state.bind_window_profile("main", "prof_a".into()).await;
        assert_eq!(state.require_profile_for_window("main").await.unwrap(), "prof_a");
        assert_eq!(state.get_org_for_window("main").await.unwrap().id, "org_a");
        assert_eq!(state.get_license_for_window("main").await.plan, "PRO");

        state.bind_window_profile("main", "prof_b".into()).await;
        assert_eq!(state.require_profile_for_window("main").await.unwrap(), "prof_b");
        assert_eq!(state.get_org_for_window("main").await.unwrap().id, "org_b");
        assert_eq!(state.get_license_for_window("main").await.plan, "FREE");
        let switched_acc = state.require_user_db_for_window("main").await.unwrap()
            .conn().unwrap()
            .query("SELECT extra FROM connections WHERE service = 'cloudflare' LIMIT 1", vec![])
            .await.unwrap().next().await.unwrap().unwrap().get::<String>(0).unwrap();
        assert_eq!(switched_acc, "acc_b");
    }

    #[test]
    fn test_window_labels_for_profile_event_routing() {
        let mut map = std::collections::HashMap::new();
        map.insert("win-a1".to_string(), "prof_a".to_string());
        map.insert("win-a2".to_string(), "prof_a".to_string());
        map.insert("win-b".to_string(), "prof_b".to_string());

        let mut a_labels = window_labels_for_profile(&map, "prof_a");
        a_labels.sort();
        assert_eq!(a_labels, vec!["win-a1", "win-a2"]);

        let b_labels = window_labels_for_profile(&map, "prof_b");
        assert_eq!(b_labels, vec!["win-b"]);

        // Unknown / closed profile receives zero targets (never broadcasts to other clients)
        assert!(window_labels_for_profile(&map, "prof_c").is_empty());

        // Switching win-b to prof_c removes it from prof_b and never includes prof_a
        map.insert("win-b".to_string(), "prof_c".to_string());
        assert!(window_labels_for_profile(&map, "prof_b").is_empty());
        assert_eq!(window_labels_for_profile(&map, "prof_c"), vec!["win-b"]);
        let mut a_after = window_labels_for_profile(&map, "prof_a");
        a_after.sort();
        assert_eq!(a_after, vec!["win-a1", "win-a2"]);
    }
}
// force rebuild lib.rs

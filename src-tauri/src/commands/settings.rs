// src-tauri/src/commands/settings.rs
//
// WHAT:  Profile-level settings management and billing portal.
//
// HOW:   Reads/writes settings-related tables. Credentials (API keys, tokens)
//        are stored in the OS keychain — not in the DB. Settings like theme,
//        timezone, SEO defaults, notification prefs are stored in a
//        `profile_settings` JSON blob or flat columns in the UserDB.
//
// FLOW:
//   get_settings       → reads profile_settings row (or returns defaults)
//   update_settings    → UPSERT profile_settings
//   save_api_key       → stores key in OS keychain (keyring)
//   get_api_key        → reads key from OS keychain
//   delete_api_key     → removes key from OS keychain
//   get_billing_portal → returns Paddle customer portal URL (from Central DB)
//
// TABLES TOUCHED:
//   profile_settings  — flat settings table (1 row per profile)
//
// KEYCHAIN KEYS (service = "businesskit"):
//   "openai.{profile_id}"        — OpenAI API key
//   "anthropic.{profile_id}"     — Anthropic API key
//   "resend.{profile_id}"        — Resend email API key
//   "google_oauth.{profile_id}"  — Google OAuth access token (GSC/GA4)
//   "paddle.{profile_id}"        — Paddle API key
//
// REFERENCE: src/lib/settings-service.ts

use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProfileSettings {
    pub profile_id: String,
    pub timezone: String,
    pub locale: String,
    pub theme: String, // light | dark | system
    pub seo_title_suffix: Option<String>,
    pub seo_default_image: Option<String>,
    pub email_from_name: Option<String>,
    pub email_from_address: Option<String>,
    pub reply_to_address: Option<String>,
    pub notification_email: Option<String>,
    pub social_icons_enabled: bool,
    pub analytics_enabled: bool,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateSettingsData {
    pub timezone: Option<String>,
    pub locale: Option<String>,
    pub theme: Option<String>,
    pub seo_title_suffix: Option<String>,
    pub seo_default_image: Option<String>,
    pub email_from_name: Option<String>,
    pub email_from_address: Option<String>,
    pub reply_to_address: Option<String>,
    pub notification_email: Option<String>,
    pub social_icons_enabled: Option<bool>,
    pub analytics_enabled: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CentralCredentialsResponse {
    pub has_user_db: bool,
    pub has_workos: bool,
    pub turso_url: String,
    pub turso_token_masked: String,
    pub workos_client_id: String,
    pub workos_api_key_masked: String,
    pub workos_redirect_uri: String,
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// Get profile settings (auto-creates defaults if missing).
#[tauri::command]
pub async fn get_settings(state: State<'_, Arc<AppState>>) -> Result<ProfileSettings, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Auto-insert defaults
    conn.execute(
        "INSERT OR IGNORE INTO profile_settings
           (profile_id, timezone, locale, theme,
            social_icons_enabled, analytics_enabled, updated_at)
         VALUES (?1,'UTC','en','system',1,1, unixepoch())",
        libsql::params![profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT profile_id, timezone, locale, theme,
                seo_title_suffix, seo_default_image,
                email_from_name, email_from_address, reply_to_address,
                notification_email, social_icons_enabled, analytics_enabled, updated_at
         FROM profile_settings WHERE profile_id=?1 LIMIT 1",
            libsql::params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        Ok(ProfileSettings {
            profile_id: row.get(0).map_err(|e| e.to_string())?,
            timezone: row.get::<String>(1).unwrap_or_else(|_| "UTC".into()),
            locale: row.get::<String>(2).unwrap_or_else(|_| "en".into()),
            theme: row.get::<String>(3).unwrap_or_else(|_| "system".into()),
            seo_title_suffix: row.get(4).map_err(|e| e.to_string())?,
            seo_default_image: row.get(5).map_err(|e| e.to_string())?,
            email_from_name: row.get(6).map_err(|e| e.to_string())?,
            email_from_address: row.get(7).map_err(|e| e.to_string())?,
            reply_to_address: row.get(8).map_err(|e| e.to_string())?,
            notification_email: row.get(9).map_err(|e| e.to_string())?,
            social_icons_enabled: row.get::<i64>(10).unwrap_or(1) != 0,
            analytics_enabled: row.get::<i64>(11).unwrap_or(1) != 0,
            updated_at: row.get::<i64>(12).unwrap_or(0),
        })
    } else {
        Err("Settings not found after insert".to_string())
    }
}

/// Update profile settings (only provided fields change).
#[tauri::command]
pub async fn update_settings(
    data: UpdateSettingsData,
    state: State<'_, Arc<AppState>>,
) -> Result<ProfileSettings, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE profile_settings SET
           timezone             = COALESCE(?1, timezone),
           locale               = COALESCE(?2, locale),
           theme                = COALESCE(?3, theme),
           seo_title_suffix     = COALESCE(?4, seo_title_suffix),
           seo_default_image    = COALESCE(?5, seo_default_image),
           email_from_name      = COALESCE(?6, email_from_name),
           email_from_address   = COALESCE(?7, email_from_address),
           reply_to_address     = COALESCE(?8, reply_to_address),
           notification_email   = COALESCE(?9, notification_email),
           social_icons_enabled = COALESCE(?10, social_icons_enabled),
           analytics_enabled    = COALESCE(?11, analytics_enabled),
           updated_at           = unixepoch()
         WHERE profile_id=?12",
        libsql::params![
            data.timezone,
            data.locale,
            data.theme,
            data.seo_title_suffix,
            data.seo_default_image,
            data.email_from_name,
            data.email_from_address,
            data.reply_to_address,
            data.notification_email,
            data.social_icons_enabled.map(|v| v as i64),
            data.analytics_enabled.map(|v| v as i64),
            profile_id.clone()
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    get_settings(state).await
}

/// Store a named API key in the OS keychain.
/// key_name: "openai" | "anthropic" | "resend" | "google_oauth" | "paddle"
#[tauri::command]
pub async fn save_api_key(
    key_name: String,
    key_value: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;

    let keychain_key = format!("{}.{}", key_name, profile_id);
    keyring::Entry::new("businesskit", &keychain_key)
        .map_err(|e| e.to_string())?
        .set_password(&key_value)
        .map_err(|e| e.to_string())?;

    log::info!("API key '{}' stored for profile {}", key_name, profile_id);
    Ok(())
}

/// Retrieve a named API key from the OS keychain.
/// Returns None if the key doesn't exist (instead of error).
#[tauri::command]
pub async fn get_api_key(
    key_name: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Option<String>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;

    let keychain_key = format!("{}.{}", key_name, profile_id);
    match keyring::Entry::new("businesskit", &keychain_key)
        .map_err(|e| e.to_string())?
        .get_password()
    {
        Ok(val) => Ok(Some(val)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Delete a named API key from the OS keychain.
#[tauri::command]
pub async fn delete_api_key(
    key_name: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;

    let keychain_key = format!("{}.{}", key_name, profile_id);
    keyring::Entry::new("businesskit", &keychain_key)
        .map_err(|e| e.to_string())?
        .delete_credential()
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Get the Paddle billing portal URL for the current organization.
/// Returns a short-lived URL — frontend opens it in the system browser.
/// Actual portal is hosted on businesskit.io / Paddle — we just retrieve the URL.
#[tauri::command]
pub async fn get_billing_portal_url(state: State<'_, Arc<AppState>>) -> Result<String, String> {
    state.require_license().await?;
    let org_id = {
        let org = state.organization.read().await;
        org.as_ref()
            .map(|o| o.id.clone())
            .ok_or_else(|| "No organization loaded".to_string())?
    };

    // Billing portal URL pattern — Central DB stores the Paddle customer ID
    // The frontend then opens:  https://businesskit.io/billing?org={org_id}
    // which redirects to the Paddle customer portal.
    Ok(format!("https://businesskit.io/billing?org={}", org_id))
}

fn mask(value: &str) -> String {
    if value.is_empty() {
        return "".into();
    }
    if value.len() <= 8 {
        return "••••••••".into();
    }
    format!("••••••••{}", &value[value.len() - 4..])
}

#[tauri::command]
pub async fn get_central_credentials(
    state: State<'_, Arc<AppState>>,
) -> Result<CentralCredentialsResponse, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let cdb_ref = state.cdb().await.map_err(|e| e.to_string())?;

    let secret = option_env!("ENCRYPTION_SECRET");

    // Fetch userdb
    let (turso_url, turso_token_masked, has_user_db) =
        match cdb_ref.get_userdb_creds_full(&profile_id).await {
            Ok((url, enc_token, _, _)) => {
                let masked = if let Some(sec) = secret {
                    match crate::vault::decrypt(&enc_token, sec, &profile_id) {
                        Ok(raw) => mask(&raw),
                        Err(_) => "••••(decrypt error)".into(),
                    }
                } else {
                    "••••••••".into()
                };
                (url, masked, true)
            }
            Err(_) => ("".into(), "".into(), false),
        };

    // Fetch userauth
    let (workos_client_id, workos_api_key_masked, workos_redirect_uri, has_workos) =
        match cdb_ref.get_userauth_creds(&profile_id).await {
            Ok((client_id, enc_key, redirect_uri)) => {
                let masked = if let Some(sec) = secret {
                    match crate::vault::decrypt(&enc_key, sec, &profile_id) {
                        Ok(raw) => mask(&raw),
                        Err(_) => "••••(decrypt error)".into(),
                    }
                } else {
                    "••••••••".into()
                };
                (client_id, masked, redirect_uri, true)
            }
            Err(_) => ("".into(), "".into(), "".into(), false),
        };

    Ok(CentralCredentialsResponse {
        has_user_db,
        has_workos,
        turso_url,
        turso_token_masked,
        workos_client_id,
        workos_api_key_masked,
        workos_redirect_uri,
    })
}

#[tauri::command]
pub async fn update_turso_creds(
    turso_url: String,
    turso_token: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let cdb_ref = state.cdb().await.map_err(|e| e.to_string())?;

    let secret = option_env!("ENCRYPTION_SECRET").ok_or("ENCRYPTION_SECRET not set")?;

    // Test the connection
    let db = libsql::Builder::new_remote(turso_url.clone(), turso_token.clone())
        .build()
        .await
        .map_err(|e| format!("Failed to build connection: {}", e))?;
    let conn = db
        .connect()
        .map_err(|e| format!("Connection error: {}", e))?;

    // Verify write permissions explicitly since read-only tokens cause errors later
    conn.execute("CREATE TABLE IF NOT EXISTS _bk_write_test (id INTEGER)", ())
        .await
        .map_err(|e| {
            format!(
                "Database connection test failed (write permission required): {}",
                e
            )
        })?;

    conn.execute("DROP TABLE IF EXISTS _bk_write_test", ())
        .await
        .ok(); // Ignore drop errors

    let encrypted = crate::vault::encrypt(&turso_token, secret, &profile_id)
        .map_err(|e| format!("Encryption error: {}", e))?;

    cdb_ref
        .update_userdb_creds(&profile_id, &turso_url, &encrypted)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub async fn update_workos_creds(
    client_id: String,
    api_key: String,
    redirect_uri: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let cdb_ref = state.cdb().await.map_err(|e| e.to_string())?;

    let secret = option_env!("ENCRYPTION_SECRET").ok_or("ENCRYPTION_SECRET not set")?;
    let encrypted = crate::vault::encrypt(&api_key, secret, &profile_id)
        .map_err(|e| format!("Encryption error: {}", e))?;

    let id = uuid::Uuid::new_v4().to_string();
    cdb_ref
        .upsert_userauth_creds(&id, &profile_id, &client_id, &encrypted, &redirect_uri)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}

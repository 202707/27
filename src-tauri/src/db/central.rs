// src-tauri/src/db/central.rs
// Central Turso DB client — uses reqwest + Turso HTTP API for iOS compatibility.
//
// WHY reqwest instead of libsql:
//   libsql's HTTP client uses rustls-native-certs → "no valid native root CA certificates found"
//   on iOS (physical device). reqwest with rustls-tls uses bundled webpki-roots → works everywhere.
//
// IMPORTANT: organizations.owner_user_id = users.id (NOT workos_id).
// Always look up users.id via get_user_id_by_workos_id() before querying orgs.

use crate::{Deployment, LicenseStatus, Organization};
use crate::db::turso::{TursoConn, TursoRow};
use anyhow::{anyhow, Result};
use std::ops::Deref;
use tokio::sync::RwLockReadGuard;

/// Newtype wrapper so callers can write `state.cdb().await?.get_xxx()`
/// without dealing with RwLock guard lifetimes directly.
pub struct CentralDbRef<'a>(pub RwLockReadGuard<'a, Option<CentralDb>>);

impl<'a> Deref for CentralDbRef<'a> {
    type Target = CentralDb;
    fn deref(&self) -> &Self::Target {
        self.0
            .as_ref()
            .expect("CentralDb is Some — checked in cdb()")
    }
}

pub struct CentralDb {
    inner: TursoConn,
}

impl CentralDb {
    /// Create a new CentralDb connection.
    /// Uses reqwest (webpki-roots bundled) — no network call until first query.
    pub async fn connect(url: &str, token: &str) -> Result<Self> {
        if url.is_empty() {
            return Err(anyhow!("CentralDb: TURSO_DATABASE_URL is not configured"));
        }
        Ok(Self {
            inner: TursoConn::new(url, token),
        })
    }

    /// Get a connection handle (cheap clone of Arc-backed reqwest client).
    pub fn conn(&self) -> Result<TursoConn> {
        Ok(self.inner.clone())
    }

    // ── Users ────────────────────────────────────────────────────────────────

    /// Look up users.id by workos_id. The web app creates users with a separate
    /// users.id (TEXT PRIMARY KEY) that may differ from workos_id.
    /// organizations.owner_user_id = users.id — NOT the raw workos_id.
    pub async fn get_user_id_by_workos_id(&self, workos_id: &str) -> Result<String> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id FROM users WHERE workos_id = ?1 LIMIT 1",
                crate::turso_params![workos_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(row.get::<String>(0)?)
        } else {
            // Fallback: if no users row, workos_id might be used directly as owner_user_id
            // (older records created before the users table was added)
            Ok(workos_id.to_string())
        }
    }

    /// Upsert user in Central DB users table upon auth callback.
    /// Populates first_name, last_name, profile_picture_url, and last_login.
    /// Returns the internal users.id (UUID).
    pub async fn upsert_user(
        &self,
        workos_id: &str,
        email: &str,
        first_name: Option<&str>,
        last_name: Option<&str>,
        profile_picture_url: Option<&str>,
    ) -> Result<String> {
        let conn = self.conn()?;
        let now = chrono::Utc::now().timestamp();

        // 1. Check if user already exists by workos_id
        let mut rows = conn
            .query(
                "SELECT id, COALESCE(is_active, 1) FROM users WHERE workos_id = ?1 LIMIT 1",
                crate::turso_params![workos_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            let existing_id: String = row.get(0)?;
            let is_active: i64 = row.get(1).unwrap_or(1);
            if is_active == 0 {
                return Err(anyhow!("ACCOUNT_DELETED"));
            }
            conn.execute(
                "UPDATE users SET 
                    email = ?1,
                    first_name = COALESCE(?2, first_name),
                    last_name = COALESCE(?3, last_name),
                    profile_picture_url = COALESCE(?4, profile_picture_url),
                    last_login = ?5,
                    updated_at = ?5
                 WHERE id = ?6",
                crate::turso_params![
                    email,
                    first_name,
                    last_name,
                    profile_picture_url,
                    now,
                    &existing_id
                ],
            )
            .await?;
            return Ok(existing_id);
        }

        // 2. Check if user exists by email (e.g. pre-invited)
        let mut email_rows = conn
            .query(
                "SELECT id, COALESCE(is_active, 1) FROM users WHERE email = ?1 LIMIT 1",
                crate::turso_params![email],
            )
            .await?;

        if let Some(row) = email_rows.next().await? {
            let existing_id: String = row.get(0)?;
            let is_active: i64 = row.get(1).unwrap_or(1);
            if is_active == 0 {
                return Err(anyhow!("ACCOUNT_DELETED"));
            }
            conn.execute(
                "UPDATE users SET 
                    workos_id = ?1,
                    first_name = COALESCE(?2, first_name),
                    last_name = COALESCE(?3, last_name),
                    profile_picture_url = COALESCE(?4, profile_picture_url),
                    last_login = ?5,
                    updated_at = ?5
                 WHERE id = ?6",
                crate::turso_params![
                    workos_id,
                    first_name,
                    last_name,
                    profile_picture_url,
                    now,
                    &existing_id
                ],
            )
            .await?;
            return Ok(existing_id);
        }

        // 3. New user signup — insert full row
        let new_user_id = uuid::Uuid::new_v4().to_string();
        conn.execute(
            "INSERT INTO users (
                id, workos_id, email, first_name, last_name, username, bio,
                social_links, profile_picture_url, created_at, updated_at, last_login, is_active
            ) VALUES (?1, ?2, ?3, ?4, ?5, NULL, NULL, '[]', ?6, ?7, ?7, ?7, 1)",
            crate::turso_params![
                &new_user_id,
                workos_id,
                email,
                first_name,
                last_name,
                profile_picture_url,
                now
            ],
        )
        .await?;

        log::info!("Created Central DB user row: {} ({})", email, new_user_id);
        Ok(new_user_id)
    }

    pub async fn get_user_by_id(&self, user_id: &str) -> Result<crate::User> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, workos_id, email, first_name, last_name, username, bio, social_links, profile_picture_url, created_at, updated_at, last_login, is_active FROM users WHERE id = ?1 LIMIT 1",
                crate::turso_params![user_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(row_to_user(&row)?)
        } else {
            Err(anyhow!("No user found for id: {}", user_id))
        }
    }

    // ── Organization ──────────────────────────────────────────────────────────

    pub async fn get_organization_by_id(&self, org_id: &str) -> Result<Organization> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, name, slug, owner_user_id, plan, subscription_status, subscription_expires_at,
                        cf_account_id, cf_api_token, created_at, updated_at
                 FROM organizations WHERE id = ?1",
                crate::turso_params![org_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(row_to_org(&row)?)
        } else {
            Err(anyhow!("Organization not found: {}", org_id))
        }
    }

    /// Find org by owner. Automatically resolves workos_id ("user_...") to users.id if needed.
    pub async fn get_organization_by_owner(&self, owner_id: &str) -> Result<Organization> {
        let internal_id = if owner_id.starts_with("user_") {
            self.get_user_id_by_workos_id(owner_id).await.unwrap_or_else(|_| owner_id.to_string())
        } else {
            owner_id.to_string()
        };

        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, name, slug, owner_user_id, plan, subscription_status, subscription_expires_at,
                        cf_account_id, cf_api_token, created_at, updated_at
                 FROM organizations WHERE owner_user_id = ?1 LIMIT 1",
                crate::turso_params![internal_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(row_to_org(&row)?)
        } else {
            Err(anyhow!("Organization not found for owner: {}", owner_id))
        }
    }

    pub async fn get_user_organizations(&self, owner_id: &str) -> Result<Vec<Organization>> {
        let internal_id = if owner_id.starts_with("user_") {
            self.get_user_id_by_workos_id(owner_id).await.unwrap_or_else(|_| owner_id.to_string())
        } else {
            owner_id.to_string()
        };

        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, name, slug, owner_user_id, plan, subscription_status, subscription_expires_at,
                        cf_account_id, cf_api_token, created_at, updated_at
                 FROM organizations WHERE owner_user_id = ?1 ORDER BY created_at ASC",
                crate::turso_params![internal_id],
            )
            .await?;

        let mut orgs = Vec::new();
        while let Some(row) = rows.next().await? {
            if let Ok(org) = row_to_org(&row) {
                orgs.push(org);
            }
        }
        Ok(orgs)
    }

    pub async fn get_user_and_invited_organizations(&self, user_id: &str) -> Result<Vec<Organization>> {
        let internal_id = if user_id.starts_with("user_") {
            self.get_user_id_by_workos_id(user_id).await.unwrap_or_else(|_| user_id.to_string())
        } else {
            user_id.to_string()
        };

        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT DISTINCT o.id, o.name, o.slug, o.owner_user_id, o.plan, o.subscription_status, o.subscription_expires_at,
                        o.cf_account_id, o.cf_api_token, o.created_at, o.updated_at
                 FROM organizations o
                 LEFT JOIN profiles p ON p.organization_id = o.id
                 LEFT JOIN team_members tm ON tm.team_id = p.id
                 WHERE o.owner_user_id = ?1
                    OR (tm.user_id = ?1 AND tm.status = 'accepted')
                 ORDER BY o.created_at ASC",
                crate::turso_params![internal_id],
            )
            .await?;

        let mut orgs = Vec::new();
        while let Some(row) = rows.next().await? {
            if let Ok(org) = row_to_org(&row) {
                orgs.push(org);
            }
        }
        Ok(orgs)
    }

    pub async fn create_organization(
        &self,
        id: &str,
        name: &str,
        owner_id: &str,
    ) -> Result<Organization> {
        let conn = self.conn()?;
        let now = chrono::Utc::now().timestamp();
        let slug = format!("{:08}", rand::Rng::gen_range(&mut rand::thread_rng(), 10000000..=99999999));
        let expires_at = now + (7 * 24 * 60 * 60); // 7 Days Trial

        conn.execute(
            "INSERT INTO organizations (
                id, name, slug, owner_user_id, plan, subscription_status, subscription_expires_at, created_at, updated_at
            ) VALUES (?1, ?2, ?3, ?4, 'free', 'active', ?5, ?6, ?7)",
            crate::turso_params![id, name, slug, owner_id, expires_at, now, now],
        )
        .await?;

        // Automatically provision a 7-day trial subscription (PRO tier) for the new user without provider
        let sub_id = uuid::Uuid::new_v4().to_string();
        let _ = conn
            .execute(
                "INSERT INTO subscriptions (
                id, user_id, plan_id, status, current_period_end, created_at, updated_at
            ) 
            SELECT ?1, ?2, 'pro', 'trial', ?3, ?4, ?5
            WHERE NOT EXISTS (SELECT 1 FROM subscriptions WHERE user_id = ?2)",
                crate::turso_params![sub_id, owner_id, expires_at, now, now],
            )
            .await;

        self.get_organization_by_id(id).await
    }

    // ── License ───────────────────────────────────────────────────────────────

    pub async fn get_license_status(&self, user_id: &str) -> Result<LicenseStatus> {
        let conn = self.conn()?;
        let now = chrono::Utc::now().timestamp();

        // 1. Query subscriptions matching user_id OR any profile owned by the user,
        // prioritizing active/trial/grace statuses and most recently updated.
        let mut rows = conn
            .query(
                "SELECT s.status, s.current_period_end, p.name, s.id, s.plan_id 
                 FROM subscriptions s
                 LEFT JOIN plans p ON s.plan_id = p.id
                 WHERE s.user_id = ?1 OR s.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1)
                 ORDER BY 
                   CASE 
                     WHEN LOWER(COALESCE(s.status, '')) IN ('active', 'trial', 'grace') THEN 0 
                     ELSE 1 
                   END,
                   COALESCE(s.updated_at, 0) DESC,
                   COALESCE(s.created_at, 0) DESC
                 LIMIT 1",
                crate::turso_params![user_id],
            )
            .await?;

        let (mut sub_status, current_period_end, mut plan_name, sub_id) =
            if let Some(row) = rows.next().await? {
                let s: String = row.get::<String>(0).unwrap_or_else(|_| "active".to_string());
                let end: Option<i64> = row.get(1).ok().flatten();
                let p_name: Option<String> = row.get(2).ok().flatten();
                let sid: String = row.get::<String>(3).unwrap_or_default();
                let plan_id_col: Option<String> = row.get(4).ok().flatten();

                let resolved_plan = if let Some(name) = p_name {
                    if !name.trim().is_empty() {
                        name.to_uppercase()
                    } else {
                        "FREE".to_string()
                    }
                } else if let Some(pid) = plan_id_col {
                    if pid.to_lowercase() == "pro" {
                        "PRO".to_string()
                    } else if pid.to_lowercase() == "basic" {
                        "BASIC".to_string()
                    } else if pid.to_lowercase() == "business" {
                        "BUSINESS".to_string()
                    } else {
                        pid.to_uppercase()
                    }
                } else if s.to_lowercase() == "trial" {
                    "PRO".to_string()
                } else {
                    "FREE".to_string()
                };

                (s, end, resolved_plan, sid)
            } else {
                // Check if user has any profile with allocated_plan = 'PRO' or 'BUSINESS'
                if let Ok(mut prof_rows) = conn
                    .query(
                        "SELECT p.allocated_plan, o.subscription_expires_at, o.subscription_status
                         FROM profiles p
                         LEFT JOIN organizations o ON p.organization_id = o.id
                         WHERE p.user_id = ?1 AND p.allocated_plan IS NOT NULL AND p.allocated_plan != 'FREE' 
                         LIMIT 1",
                        crate::turso_params![user_id],
                    )
                    .await
                {
                    if let Ok(Some(p_row)) = prof_rows.next().await {
                        if let Ok(alloc) = p_row.get::<String>(0) {
                            if !alloc.trim().is_empty() && alloc.to_uppercase() != "FREE" {
                                let org_exp = normalize_unix_secs(p_row.get::<Option<i64>>(1).ok().flatten());
                                let org_status = p_row
                                    .get::<Option<String>>(2)
                                    .ok()
                                    .flatten()
                                    .filter(|s| !s.trim().is_empty())
                                    .unwrap_or_else(|| "active".to_string());
                                return Ok(LicenseStatus {
                                    status: org_status,
                                    plan: alloc.to_uppercase(),
                                    expires_at: org_exp,
                                    checked_at: now,
                                    grace_until: None,
                                });
                            }
                        }
                    }
                }

                // Default to FREE if no subscription found
                return Ok(LicenseStatus {
                    status: "active".to_string(),
                    plan: "FREE".to_string(),
                    expires_at: None,
                    checked_at: now,
                    grace_until: None,
                });
            };

        // Normalize millisecond timestamps to seconds if > 100_000_000_000
        let mut norm_current_period_end = normalize_unix_secs(current_period_end);

        // If inactive (no active subscription), check if any profile has an allocated paid plan
        if sub_status.to_lowercase() == "inactive" {
            if let Ok(mut prof_rows) = conn
                .query(
                    "SELECT p.allocated_plan, o.subscription_expires_at
                     FROM profiles p
                     LEFT JOIN organizations o ON p.organization_id = o.id
                     WHERE p.user_id = ?1 AND p.allocated_plan IS NOT NULL AND p.allocated_plan != 'FREE' 
                     LIMIT 1",
                    crate::turso_params![user_id],
                )
                .await
            {
                if let Ok(Some(p_row)) = prof_rows.next().await {
                    if let Ok(alloc) = p_row.get::<String>(0) {
                        if !alloc.trim().is_empty() && alloc.to_uppercase() != "FREE" {
                            plan_name = alloc.to_uppercase();
                            sub_status = "active".to_string();
                            if norm_current_period_end.is_none() {
                                norm_current_period_end =
                                    normalize_unix_secs(p_row.get::<Option<i64>>(1).ok().flatten());
                            }
                        }
                    }
                }
            }
        }

        // 7-Day Trial Fallback Engine
        if sub_status.to_lowercase() == "trial" {
            if let Some(exp) = norm_current_period_end {
                if exp < now {
                    // Trial expired -> Fallback to FREE across subscriptions, organizations, and profiles
                    // Preserve current_period_end / subscription_expires_at so the Plans tab can display when the trial ended.
                    let _ = conn.execute(
                        "UPDATE subscriptions SET plan_id = 'free', status = 'expired' WHERE id = ?1",
                        crate::turso_params![sub_id],
                    ).await;
                    let _ = conn.execute(
                        "UPDATE organizations SET plan = 'free', subscription_status = 'expired' WHERE owner_user_id = ?1",
                        crate::turso_params![user_id],
                    ).await;
                    let _ = conn.execute(
                        "UPDATE profiles SET allocated_plan = 'FREE', plan_allocated_at = 0 WHERE user_id = ?1 OR organization_id IN (SELECT id FROM organizations WHERE owner_user_id = ?1)",
                        crate::turso_params![user_id],
                    ).await;
                    plan_name = "FREE".to_string();
                    sub_status = "expired".to_string();
                }
            }
        }

        let status = match sub_status.to_lowercase().as_str() {
            "active" => {
                // If marked active in DB, keep active unless expired > 7 days ago
                if let Some(exp) = norm_current_period_end {
                    if exp > 0 && exp < (now - 7 * 86400) {
                        "inactive".to_string()
                    } else {
                        "active".to_string()
                    }
                } else {
                    "active".to_string()
                }
            }
            "trial" => "trial".to_string(), // Active during trial period
            "cancelled" => {
                if let Some(exp) = norm_current_period_end {
                    if exp >= now {
                        "grace".to_string()
                    } else {
                        "cancelled".to_string()
                    }
                } else {
                    "cancelled".to_string()
                }
            }
            "grace" => "grace".to_string(),
            other => {
                if plan_name != "FREE" && (other.is_empty() || other == "active") {
                    "active".to_string()
                } else {
                    other.to_string()
                }
            }
        };

        Ok(LicenseStatus {
            status,
            plan: plan_name,
            expires_at: norm_current_period_end,
            checked_at: now,
            grace_until: if sub_status.to_lowercase() == "cancelled" {
                norm_current_period_end
            } else {
                None
            },
        })
    }

    /// Returns the Unix timestamp (seconds) when the user's current/latest subscription or trial started.
    pub async fn get_subscription_started_at(&self, user_id: &str) -> Option<i64> {
        let conn = self.conn().ok()?;
        let order_clause = "ORDER BY
            CASE
              WHEN LOWER(COALESCE(s.status, '')) IN ('active', 'trial', 'grace') THEN 0
              ELSE 1
            END,
            COALESCE(s.updated_at, 0) DESC,
            COALESCE(s.created_at, 0) DESC
            LIMIT 1";

        let query_with_period_start = format!(
            "SELECT s.current_period_start, s.created_at
             FROM subscriptions s
             WHERE s.user_id = ?1 OR s.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1)
             {}",
            order_clause
        );

        if let Ok(mut rows) = conn.query(&query_with_period_start, crate::turso_params![user_id]).await {
            if let Ok(Some(row)) = rows.next().await {
                let period_start = normalize_unix_secs(row.get::<Option<i64>>(0).ok().flatten());
                let created_at = normalize_unix_secs(row.get::<Option<i64>>(1).ok().flatten());
                return period_start.or(created_at);
            }
            return None;
        }

        let fallback_query = format!(
            "SELECT s.created_at
             FROM subscriptions s
             WHERE s.user_id = ?1 OR s.profile_id IN (SELECT id FROM profiles WHERE user_id = ?1)
             {}",
            order_clause
        );
        if let Ok(mut rows) = conn.query(&fallback_query, crate::turso_params![user_id]).await {
            if let Ok(Some(row)) = rows.next().await {
                return normalize_unix_secs(row.get::<Option<i64>>(0).ok().flatten());
            }
        }
        None
    }

    // ── Deployments ───────────────────────────────────────────────────────────

    pub async fn get_deployments(&self, org_id: &str) -> Result<Vec<Deployment>> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, organization_id, profile_id, deployment_id, deploy_mode,
                        cf_deployment_url, cf_worker_name, encryption_secret, custom_domain, current_version,
                        latest_version, status, deployed_at, created_at, updated_at
                 FROM deployments WHERE organization_id = ?1
                 ORDER BY created_at DESC",
                crate::turso_params![org_id],
            )
            .await?;

        let mut deployments = Vec::new();
        while let Some(row) = rows.next().await? {
            deployments.push(row_to_deployment(&row)?);
        }
        Ok(deployments)
    }

    pub async fn register_deployment(&self, d: &Deployment) -> Result<()> {
        let conn = self.conn()?;
        conn.execute(
            "INSERT INTO deployments
               (id, organization_id, profile_id, deployment_id, deploy_mode, custom_domain,
                cf_deployment_url, cf_worker_name, encryption_secret, status, current_version, latest_version, deployed_at, created_at, updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13, unixepoch(), unixepoch())",
            crate::turso_params![
                d.id.clone(), d.organization_id.clone(), d.profile_id.clone(),
                d.deployment_id.clone(), d.deploy_mode.clone(), d.custom_domain.clone(),
                d.cf_deployment_url.clone(), d.cf_worker_name.clone(), d.encryption_secret.clone(), d.status.clone(),
                d.current_version.clone(), d.latest_version.clone(), d.deployed_at.unwrap_or_else(|| chrono::Utc::now().timestamp())
            ],
        )
        .await?;
        Ok(())
    }

    pub async fn update_deployment_version(
        &self,
        deployment_id: &str,
        version: &str,
        cf_deployment_url: &str,
        status: &str,
    ) -> Result<()> {
        let conn = self.conn()?;
        conn.execute(
            "UPDATE deployments
             SET current_version = ?1, status = ?2, cf_deployment_url = ?3,
                 deployed_at = unixepoch(), updated_at = unixepoch()
             WHERE id = ?4",
            crate::turso_params![version, status, cf_deployment_url, deployment_id],
        )
        .await?;
        Ok(())
    }

    pub async fn register_custom_domain(
        &self,
        domain_id: &str,
        profile_id: &str,
        domain: &str,
    ) -> Result<()> {
        let conn = self.conn()?;
        // Upsert custom domain for the profile
        conn.execute(
            "INSERT INTO custom_domains (id, profile_id, domain, is_verified, ssl_status)
             VALUES (?1, ?2, ?3, 1, 'active')
             ON CONFLICT(profile_id) DO UPDATE SET
                domain = excluded.domain,
                is_verified = 1,
                ssl_status = 'active',
                updated_at = strftime('%s','now')",
            crate::turso_params![domain_id, profile_id, domain],
        )
        .await?;

        // Also update the deployments table
        conn.execute(
            "UPDATE deployments SET custom_domain = ?1, updated_at = strftime('%s','now') WHERE profile_id = ?2",
            crate::turso_params![domain, profile_id],
        ).await?;

        Ok(())
    }

    /// Fetch raw UserDB credentials for a profile from the central DB.
    ///
    /// NOTE: turso_auth_token is AES-256-GCM encrypted with ENCRYPTION_SECRET.
    /// Decryption happens server-side (Cloudflare Worker) — never client-side.
    /// Call `get_userdb_creds_decrypted()` which hits the /api/user/db-token endpoint.
    /// Returns (turso_url, encrypted_token, last_provisioned_at) in one query.
    /// last_provisioned_at = None means UserDB has never been provisioned.
    pub async fn get_userdb_creds_full(
        &self,
        profile_id: &str,
    ) -> Result<(String, String, Option<i64>, Option<String>)> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT turso_database_url, turso_auth_token, last_provisioned_at, schema_version
                 FROM userdb WHERE profile_id = ?1",
                crate::turso_params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            Ok((row.get(0)?, row.get(1)?, row.get(2).ok().flatten(), row.get(3).ok().flatten()))
        } else {
            Err(anyhow!("No UserDB credentials for profile: {}", profile_id))
        }
    }

    /// Stamps last_provisioned_at = now() after successful provision.
    pub async fn mark_provisioned(&self, profile_id: &str) -> Result<()> {
        let conn = self.conn()?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;
        let version = crate::db::schema_version::SCHEMA_VERSION;
        conn.execute(
            "UPDATE userdb SET last_provisioned_at = ?1, schema_version = ?2, updated_at = ?1 WHERE profile_id = ?3",
            crate::turso_params![now, version, profile_id],
        )
        .await?;
        Ok(())
    }

    /// Update the schema_version in the Central DB after successful migrations
    pub async fn update_schema_version(&self, profile_id: &str, version: &str) -> Result<()> {
        let conn = self.conn()?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;
        conn.execute(
            "UPDATE userdb SET schema_version = ?1, updated_at = ?2 WHERE profile_id = ?3",
            crate::turso_params![version, now, profile_id],
        )
        .await?;
        Ok(())
    }

    pub async fn update_userdb_creds(
        &self,
        profile_id: &str,
        url: &str,
        token: &str,
    ) -> Result<()> {
        let conn = self.conn()?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;
        let mut rows = conn
            .query("SELECT id FROM userdb WHERE profile_id = ?1 LIMIT 1", crate::turso_params![profile_id])
            .await?;
        if rows.next().await?.is_some() {
            conn.execute(
                "UPDATE userdb SET turso_database_url = ?1, turso_auth_token = ?2, updated_at = ?3 WHERE profile_id = ?4",
                crate::turso_params![url, token, now, profile_id],
            )
            .await?;
        } else {
            let id = uuid::Uuid::new_v4().to_string();
            conn.execute(
                "INSERT INTO userdb (id, profile_id, turso_database_url, turso_auth_token, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
                crate::turso_params![id, profile_id, url, token, now],
            )
            .await?;
        }
        Ok(())
    }

    pub async fn get_userauth_creds(&self, profile_id: &str) -> Result<(String, String, String)> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT workos_client_id, workos_api_key, workos_redirect_uri
                 FROM userauth WHERE profile_id = ?1",
                crate::turso_params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            Ok((row.get(0)?, row.get(1)?, row.get(2)?))
        } else {
            Err(anyhow!("No userauth row for profile: {}", profile_id))
        }
    }

    pub async fn upsert_userauth_creds(
        &self,
        id: &str,
        profile_id: &str,
        client_id: &str,
        api_key: &str,
        redirect_uri: &str,
    ) -> Result<()> {
        let conn = self.conn()?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;
        conn.execute(
            "INSERT INTO userauth (id, profile_id, workos_client_id, workos_api_key, workos_redirect_uri, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(profile_id) DO UPDATE SET
               workos_client_id = excluded.workos_client_id,
               workos_api_key = excluded.workos_api_key,
               workos_redirect_uri = excluded.workos_redirect_uri,
               updated_at = excluded.updated_at",
            crate::turso_params![id, profile_id, client_id, api_key, redirect_uri, now, now]
        ).await?;
        Ok(())
    }

    /// Lightweight provision-status check — only fetches last_provisioned_at and schema_version.
    pub async fn get_provision_status_light(
        &self,
        profile_id: &str,
    ) -> Result<(Option<i64>, Option<String>)> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT last_provisioned_at, schema_version, turso_database_url FROM userdb WHERE profile_id = ?1",
                crate::turso_params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            let url: Option<String> = row.get(2).ok().flatten();
            if let Some(u) = url {
                if !u.trim().is_empty() {
                    return Ok((row.get(0).ok().flatten(), row.get(1).ok().flatten()));
                }
            }
            Err(anyhow!("UserDB url empty for profile: {}", profile_id))
        } else {
            Err(anyhow!("No userdb row for profile: {}", profile_id))
        }
    }

    /// Single round-trip: turso_database_url + last_provisioned_at together.
    pub async fn get_url_and_provision_status(
        &self,
        profile_id: &str,
    ) -> Result<(String, Option<i64>, Option<String>)> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT turso_database_url, last_provisioned_at, schema_version FROM userdb WHERE profile_id = ?1",
                crate::turso_params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            let url: String = row.get(0).unwrap_or_default();
            let lpa: Option<i64> = row.get(1).ok().flatten();
            let sv: Option<String> = row.get(2).ok().flatten();
            Ok((url, lpa, sv))
        } else {
            Err(anyhow!("No userdb row for profile: {}", profile_id))
        }
    }

    /// Fetch only the turso_database_url column — no encrypted token transfer.
    pub async fn get_turso_url(&self, profile_id: &str) -> Result<String> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT turso_database_url FROM userdb WHERE profile_id = ?1",
                crate::turso_params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            Ok(row.get::<String>(0).unwrap_or_default())
        } else {
            Err(anyhow!("No userdb row for profile: {}", profile_id))
        }
    }

    // ── Profiles list & soft-delete ──────────────────────────────────────────

    /// Ensures the `is_active` column exists on Central DB `profiles` table.
    /// Cached per process so PRAGMA table_info runs at most once after succeeding.
    pub async fn ensure_profiles_is_active_column(&self) -> Result<()> {
        static ENSURED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
        if ENSURED.load(std::sync::atomic::Ordering::Acquire) {
            return Ok(());
        }
        let conn = self.conn()?;
        let mut has_col = false;
        if let Ok(mut rows) = conn
            .query("PRAGMA table_info(profiles)", crate::turso_params![])
            .await
        {
            while let Ok(Some(row)) = rows.next().await {
                if let Ok(name) = row.get::<String>(1) {
                    if name == "is_active" {
                        has_col = true;
                        break;
                    }
                }
            }
        }
        if !has_col {
            if let Err(e) = conn
                .execute(
                    "ALTER TABLE profiles ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1",
                    crate::turso_params![],
                )
                .await
            {
                let msg = e.to_string().to_lowercase();
                if !msg.contains("duplicate column") {
                    return Err(e);
                }
            }
        }
        ENSURED.store(true, std::sync::atomic::Ordering::Release);
        Ok(())
    }

    /// Returns false if the profile has been soft-deleted (`is_active = 0`).
    pub async fn is_profile_active(&self, profile_id: &str) -> Result<bool> {
        let _ = self.ensure_profiles_is_active_column().await;
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT COALESCE(is_active, 1) FROM profiles WHERE id = ?1 LIMIT 1",
                crate::turso_params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            let active: i64 = row.get(0).unwrap_or(1);
            Ok(active != 0)
        } else {
            Ok(false)
        }
    }

    /// Soft-deletes a user account in Central DB (Option B):
    /// 1. Ensures `profiles.is_active` exists.
    /// 2. Marks all owned profiles `is_active = 0` (no hard delete).
    /// 3. Deletes `userdb` rows for all owned profiles.
    /// 4. Marks `users.is_active = 0` (no hard delete).
    /// Returns the deactivated profile IDs.
    pub async fn deactivate_user_account(&self, user_id: &str) -> Result<Vec<String>> {
        self.ensure_profiles_is_active_column().await?;
        let conn = self.conn()?;
        let now = chrono::Utc::now().timestamp();

        let mut profile_ids = Vec::new();
        let mut rows = conn
            .query(
                "SELECT id FROM profiles
                 WHERE user_id = ?1
                    OR organization_id IN (SELECT id FROM organizations WHERE owner_user_id = ?1)",
                crate::turso_params![user_id],
            )
            .await?;
        while let Some(row) = rows.next().await? {
            if let Ok(pid) = row.get::<String>(0) {
                profile_ids.push(pid);
            }
        }

        conn.execute(
            "DELETE FROM userdb
             WHERE profile_id IN (
                 SELECT id FROM profiles
                 WHERE user_id = ?1
                    OR organization_id IN (SELECT id FROM organizations WHERE owner_user_id = ?1)
             )",
            crate::turso_params![user_id],
        )
        .await?;

        conn.execute(
            "UPDATE profiles
             SET is_active = 0, updated_at = ?2
             WHERE user_id = ?1
                OR organization_id IN (SELECT id FROM organizations WHERE owner_user_id = ?1)",
            crate::turso_params![user_id, now],
        )
        .await?;

        conn.execute(
            "UPDATE users SET is_active = 0, updated_at = ?2 WHERE id = ?1",
            crate::turso_params![user_id, now],
        )
        .await?;

        Ok(profile_ids)
    }

    /// Primary: fetch all active profiles for a user by user_id.
    /// profiles.user_id = users.id (internal UUID). Pass users.id, NOT workos_id.
    pub async fn get_profiles_for_user(&self, user_id: &str) -> Result<Vec<crate::Profile>> {
        let _ = self.ensure_profiles_is_active_column().await;
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT DISTINCT p.id, p.user_id, p.slug, p.title, p.bio, p.avatar_url, p.organization_id,
                        p.created_at, p.updated_at, p.allocated_plan, p.plan_allocated_at
                 FROM profiles p
                 LEFT JOIN organizations o ON o.id = p.organization_id
                 LEFT JOIN team_members tm ON tm.team_id = p.id
                 WHERE COALESCE(p.is_active, 1) = 1
                   AND (p.user_id = ?1 OR o.owner_user_id = ?1 OR (tm.user_id = ?1 AND tm.status = 'accepted'))
                 ORDER BY p.created_at ASC",
                crate::turso_params![user_id],
            )
            .await?;

        let mut profiles = Vec::new();
        while let Some(row) = rows.next().await? {
            if let Ok(p) = row_to_profile(&row) {
                profiles.push(p);
            }
        }
        Ok(profiles)
    }

    /// Fallback: fetch active profiles by organization_id (used when user_id unavailable).
    pub async fn get_profiles_for_org(&self, org_id: &str) -> Result<Vec<crate::Profile>> {
        let _ = self.ensure_profiles_is_active_column().await;
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, user_id, slug, title, bio, avatar_url, organization_id,
                        created_at, updated_at, allocated_plan, plan_allocated_at
                 FROM profiles
                 WHERE organization_id = ?1 AND COALESCE(is_active, 1) = 1
                 ORDER BY created_at ASC",
                crate::turso_params![org_id],
            )
            .await?;

        let mut profiles = Vec::new();
        while let Some(row) = rows.next().await? {
            if let Ok(p) = row_to_profile(&row) {
                profiles.push(p);
            }
        }
        Ok(profiles)
    }

    /// Get active profiles for an org plus any team-member profiles the user has access to within that org.
    /// org_id = organizations.id, user_id = users.id (internal UUID, NOT workos_id).
    pub async fn get_profiles_for_org_and_invites(&self, org_id: &str, user_id: &str) -> Result<Vec<crate::Profile>> {
        let _ = self.ensure_profiles_is_active_column().await;
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT DISTINCT p.id, p.user_id, p.slug, p.title, p.bio, p.avatar_url, p.organization_id,
                        p.created_at, p.updated_at, p.allocated_plan, p.plan_allocated_at
                 FROM profiles p
                 LEFT JOIN organizations o ON o.id = p.organization_id
                 LEFT JOIN team_members tm ON tm.team_id = p.id
                 WHERE COALESCE(p.is_active, 1) = 1
                   AND ((p.organization_id = ?1 AND (p.user_id = ?2 OR o.owner_user_id = ?2 OR (tm.user_id = ?2 AND tm.status = 'accepted')))
                        OR p.user_id = ?2)
                 ORDER BY p.created_at ASC",
                crate::turso_params![org_id, user_id],
            )
            .await?;

        let mut profiles = Vec::new();
        while let Some(row) = rows.next().await? {
            if let Ok(p) = row_to_profile(&row) {
                profiles.push(p);
            }
        }
        Ok(profiles)
    }

    pub async fn create_profile(
        &self,
        id: &str,
        user_id: &str,
        slug: &str,
        title: &str,
        org_id: &str,
        allocated_plan: &str,
        plan_allocated_at: i64,
    ) -> Result<crate::Profile> {
        let conn = self.conn()?;
        conn.execute(
            "INSERT INTO profiles (id, user_id, slug, title, organization_id, created_at, updated_at, allocated_plan, plan_allocated_at, home_page, enabled_categories)
             VALUES (?1,?2,?3,?4,?5, unixepoch(), unixepoch(), ?6, ?7, '/home', '[\"all\", \"links\", \"about\"]')",
            crate::turso_params![id, user_id, slug, title, org_id, allocated_plan, plan_allocated_at],
        )
        .await?;
        self.get_profile_by_id(id).await
    }

    pub async fn get_profile_by_id(&self, profile_id: &str) -> Result<crate::Profile> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, user_id, slug, title, bio, avatar_url, organization_id,
                        created_at, updated_at, allocated_plan, plan_allocated_at
                 FROM profiles WHERE id = ?1",
                crate::turso_params![profile_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(row_to_profile(&row)?)
        } else {
            Err(anyhow!("Profile not found: {}", profile_id))
        }
    }

    // ── Registrars & TLD Catalog (Domains App) ───────────────────────────────────

    pub async fn ensure_registrars_tables(&self) -> Result<()> {
        let conn = self.conn()?;
        conn.execute(
            "CREATE TABLE IF NOT EXISTS registrars (
                id TEXT PRIMARY KEY,
                slug TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                iana_id INTEGER UNIQUE,
                match_names TEXT,
                dashboard_url TEXT,
                renew_url TEXT,
                affiliate_url TEXT,
                logo_url TEXT,
                supports_api INTEGER NOT NULL DEFAULT 0,
                updated_at INTEGER NOT NULL
            )",
            crate::turso_params![],
        )
        .await?;

        let _ = conn.execute("ALTER TABLE registrars ADD COLUMN logo_url TEXT", crate::turso_params![]).await;

        conn.execute(
            "CREATE TABLE IF NOT EXISTS registrar_tld_prices (
                registrar_id TEXT NOT NULL,
                tld TEXT NOT NULL,
                currency TEXT NOT NULL,
                register_price INTEGER,
                renew_price INTEGER,
                transfer_price INTEGER,
                source TEXT NOT NULL,
                updated_at INTEGER NOT NULL,
                PRIMARY KEY (registrar_id, tld, currency)
            )",
            crate::turso_params![],
        )
        .await?;

        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_registrars_api_name ON registrars (supports_api, name)",
            crate::turso_params![],
        )
        .await?;

        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_registrar_tld_prices_tld ON registrar_tld_prices (tld, register_price)",
            crate::turso_params![],
        )
        .await?;

        Ok(())
    }

    pub async fn seed_registrars_catalog(&self) -> Result<()> {
        let _ = self.ensure_registrars_tables().await;
        let conn = self.conn()?;

        let registrars = [
            ("reg_cf", "cloudflare", "Cloudflare, Inc.", Some(1910i64), r#"["cloudflare"]"#, "https://dash.cloudflare.com", "https://dash.cloudflare.com/?to=/:account/domains/{domain}", "https://dash.cloudflare.com", "https://cdn.brandfetch.io/cloudflare.com/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG", 1),
            ("reg_nc", "namecheap", "Namecheap", Some(1068i64), r#"["namecheap"]"#, "https://www.namecheap.com", "https://ap.www.namecheap.com/domains/domaincontrolpanel/{domain}/domain", "https://www.namecheap.com/domains/registration/results/?domain={domain}", "https://cdn.brandfetch.io/namecheap.com/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG", 0),
            ("reg_pb", "porkbun", "Porkbun LLC", Some(1861i64), r#"["porkbun"]"#, "https://porkbun.com", "https://porkbun.com/checkout/renew/{domain}", "https://porkbun.com/checkout/search?q={domain}", "https://cdn.brandfetch.io/porkbun.com/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG", 0),
            ("reg_gd", "godaddy", "GoDaddy.com, LLC", Some(146i64), r#"["godaddy"]"#, "https://dcc.godaddy.com", "https://dcc.godaddy.com/manage/{domain}/dns", "https://www.godaddy.com/domainsearch/find?checkAvail=1&domainToCheck={domain}", "https://cdn.brandfetch.io/godaddy.com/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG", 0),
            ("reg_dd", "dynadot", "Dynadot Inc", Some(472i64), r#"["dynadot"]"#, "https://www.dynadot.com", "https://www.dynadot.com/account/domain/manage.html", "https://www.dynadot.com/domain/search.html?domain={domain}", "https://cdn.brandfetch.io/dynadot.com/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG", 0),
            ("reg_sq", "squarespace", "Squarespace Domains LLC", Some(895i64), r#"["squarespace","google domains"]"#, "https://account.squarespace.com/domains", "https://account.squarespace.com/domains/managed/{domain}", "https://domains.squarespace.com/", "https://cdn.brandfetch.io/squarespace.com/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG", 0),
            ("reg_ht", "hostinger", "Hostinger, UAB", Some(1636i64), r#"["hostinger"]"#, "https://hpanel.hostinger.com", "https://hpanel.hostinger.com/domain/{domain}", "https://www.hostinger.com/domain-checker?domain={domain}", "https://cdn.brandfetch.io/hostinger.com/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG", 0),
            ("reg_gn", "gandi", "Gandi SAS", Some(81i64), r#"["gandi"]"#, "https://admin.gandi.net", "https://admin.gandi.net/domain/{domain}", "https://www.gandi.net/domain?domain={domain}", "https://cdn.brandfetch.io/gandi.net/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG", 0),
        ];

        let now = chrono::Utc::now().timestamp();
        for (id, slug, name, iana, match_names, dash, renew, affil, logo, api) in registrars {
            let _ = conn.execute(
                "INSERT INTO registrars (id, slug, name, iana_id, match_names, dashboard_url, renew_url, affiliate_url, logo_url, supports_api, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
                 ON CONFLICT(slug) DO UPDATE SET
                   name = excluded.name,
                   iana_id = excluded.iana_id,
                   match_names = excluded.match_names,
                   dashboard_url = excluded.dashboard_url,
                   renew_url = excluded.renew_url,
                   affiliate_url = excluded.affiliate_url,
                   logo_url = excluded.logo_url,
                   supports_api = excluded.supports_api,
                   updated_at = excluded.updated_at",
                crate::turso_params![id, slug, name, iana, match_names, dash, renew, affil, logo, api, now],
            ).await;
        }

        // Popular TLD sample prices in minor units (USD cents: 977 = $9.77, 1048 = $10.48)
        let sample_prices = [
            ("reg_cf", "com", "USD", 977, 977, 977),
            ("reg_cf", "net", "USD", 1148, 1148, 1148),
            ("reg_cf", "org", "USD", 1011, 1011, 1011),
            ("reg_cf", "io", "USD", 4200, 4200, 4200),
            ("reg_cf", "dev", "USD", 1200, 1200, 1200),
            ("reg_cf", "app", "USD", 1400, 1400, 1400),
            ("reg_cf", "ai", "USD", 7500, 7500, 7500),
            ("reg_cf", "in", "USD", 850, 850, 850),
            ("reg_cf", "co.in", "USD", 650, 650, 650),

            ("reg_pb", "com", "USD", 1037, 1037, 1037),
            ("reg_pb", "net", "USD", 1215, 1215, 1215),
            ("reg_pb", "org", "USD", 1098, 1098, 1098),
            ("reg_pb", "io", "USD", 3998, 4498, 3998),
            ("reg_pb", "ai", "USD", 7298, 7298, 7298),
            ("reg_pb", "dev", "USD", 1285, 1285, 1285),
            ("reg_pb", "app", "USD", 1485, 1485, 1485),

            ("reg_nc", "com", "USD", 1048, 1588, 1048),
            ("reg_nc", "net", "USD", 1298, 1698, 1298),
            ("reg_nc", "org", "USD", 998, 1498, 998),
            ("reg_nc", "io", "USD", 4298, 4898, 4298),
            ("reg_nc", "ai", "USD", 7998, 7998, 7998),

            ("reg_gd", "com", "USD", 1299, 2199, 1299),
            ("reg_gd", "net", "USD", 1499, 2399, 1499),
            ("reg_gd", "org", "USD", 1199, 2299, 1199),
        ];

        for (reg_id, tld, curr, reg_p, ren_p, xfer_p) in sample_prices {
            let _ = conn.execute(
                "INSERT INTO registrar_tld_prices (registrar_id, tld, currency, register_price, renew_price, transfer_price, source, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'manual', ?7)
                 ON CONFLICT(registrar_id, tld, currency) DO UPDATE SET
                   register_price = excluded.register_price,
                   renew_price = excluded.renew_price,
                   transfer_price = excluded.transfer_price,
                   updated_at = excluded.updated_at",
                crate::turso_params![reg_id, tld, curr, reg_p, ren_p, xfer_p, now],
            ).await;
        }

        Ok(())
    }

    pub async fn find_registrar_by_iana_or_name(
        &self,
        iana_id: Option<i64>,
        name_hints: &[&str],
    ) -> Result<Option<RegistrarRow>> {
        let _ = self.ensure_registrars_tables().await;
        let conn = self.conn()?;

        if let Some(iana) = iana_id {
            if iana > 0 {
                let mut rows = conn
                    .query(
                        "SELECT id, slug, name, iana_id, match_names, dashboard_url, renew_url, affiliate_url, logo_url, supports_api, updated_at
                         FROM registrars WHERE iana_id = ?1 LIMIT 1",
                        crate::turso_params![iana],
                    )
                    .await?;
                if let Some(row) = rows.next().await? {
                    return Ok(Some(row_to_registrar(&row)?));
                }
            }
        }

        // Fallback: match name hints against name or match_names
        let mut rows = conn
            .query(
                "SELECT id, slug, name, iana_id, match_names, dashboard_url, renew_url, affiliate_url, logo_url, supports_api, updated_at
                 FROM registrars",
                crate::turso_params![],
            )
            .await?;

        let mut all_regs = Vec::new();
        while let Some(row) = rows.next().await? {
            all_regs.push(row_to_registrar(&row)?);
        }

        for hint in name_hints {
            let clean = hint.trim().to_lowercase();
            if clean.is_empty() {
                continue;
            }
            for reg in &all_regs {
                if reg.name.to_lowercase().contains(&clean) || reg.slug.to_lowercase().contains(&clean) {
                    return Ok(Some(reg.clone()));
                }
                if let Some(ref mn) = reg.match_names {
                    if let Ok(frags) = serde_json::from_str::<Vec<String>>(mn) {
                        for frag in frags {
                            if clean.contains(&frag.to_lowercase()) || frag.to_lowercase().contains(&clean) {
                                return Ok(Some(reg.clone()));
                            }
                        }
                    }
                }
            }
        }

        Ok(None)
    }

    pub async fn get_registrar_tld_price(
        &self,
        registrar_id: &str,
        tld: &str,
    ) -> Result<Option<RegistrarTldPriceRow>> {
        let _ = self.ensure_registrars_tables().await;
        let conn = self.conn()?;
        let clean_tld = tld.trim().trim_start_matches('.').to_lowercase();

        let mut rows = conn
            .query(
                "SELECT registrar_id, tld, currency, register_price, renew_price, transfer_price, source, updated_at
                 FROM registrar_tld_prices
                 WHERE registrar_id = ?1 AND LOWER(tld) = ?2
                 LIMIT 1",
                crate::turso_params![registrar_id, clean_tld],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(Some(RegistrarTldPriceRow {
                registrar_id: row.get(0)?,
                tld: row.get(1)?,
                currency: row.get(2)?,
                register_price: row.get(3).ok().flatten(),
                renew_price: row.get(4).ok().flatten(),
                transfer_price: row.get(5).ok().flatten(),
                source: row.get(6)?,
                updated_at: row.get(7)?,
            }))
        } else {
            Ok(None)
        }
    }

    pub async fn get_registrars_for_tld(&self, tld: &str) -> Result<Vec<RegistrarOption>> {
        let _ = self.ensure_registrars_tables().await;
        let conn = self.conn()?;
        let clean_tld = tld.trim().trim_start_matches('.').to_lowercase();

        let mut rows = conn
            .query(
                "SELECT r.id, r.slug, r.name, p.tld, p.currency, p.register_price, p.renew_price, p.transfer_price, r.renew_url, r.affiliate_url, r.logo_url
                 FROM registrars r
                 JOIN registrar_tld_prices p ON r.id = p.registrar_id
                 WHERE LOWER(p.tld) = ?1
                 ORDER BY (p.register_price IS NULL), p.register_price ASC, r.name ASC",
                crate::turso_params![clean_tld.clone()],
            )
            .await?;

        let mut list = Vec::new();
        while let Some(row) = rows.next().await? {
            list.push(RegistrarOption {
                registrar_id: row.get(0)?,
                slug: row.get(1)?,
                name: row.get(2)?,
                tld: row.get(3)?,
                currency: row.get(4)?,
                register_price: row.get(5).ok().flatten(),
                renew_price: row.get(6).ok().flatten(),
                transfer_price: row.get(7).ok().flatten(),
                renew_url: row.get(8).ok().flatten(),
                affiliate_url: row.get(9).ok().flatten(),
                logo_url: row.get(10).ok().flatten(),
            });
        }

        if list.is_empty() {
            // Fallback: return popular registrars without explicit prices for this uncommon TLD
            let mut reg_rows = conn
                .query(
                    "SELECT id, slug, name, iana_id, match_names, dashboard_url, renew_url, affiliate_url, logo_url, supports_api, updated_at
                     FROM registrars ORDER BY supports_api DESC, name ASC LIMIT 6",
                    crate::turso_params![],
                )
                .await?;

            while let Some(row) = reg_rows.next().await? {
                let reg = row_to_registrar(&row)?;
                list.push(RegistrarOption {
                    registrar_id: reg.id,
                    slug: reg.slug,
                    name: reg.name,
                    tld: clean_tld.clone(),
                    currency: "USD".to_string(),
                    register_price: None,
                    renew_price: None,
                    transfer_price: None,
                    renew_url: reg.renew_url,
                    affiliate_url: reg.affiliate_url,
                    logo_url: reg.logo_url,
                });
            }
        }

        Ok(list)
    }

    pub async fn sync_profile_to_central(&self, row: &crate::db::user::ProfileRow) -> Result<()> {
        let conn = self.conn()?;
        // Sync the fields from UserDB's ProfileRow to CentralDB's profiles table.
        // We only sync fields that exist in the CentralDB profiles schema (schema.ts).
        conn.execute(
            "UPDATE profiles SET 
                slug = ?1,
                title = ?2,
                bio = ?3,
                about = ?4,
                avatar_url = ?5,
                navigation_menu = ?6,
                enabled_categories = ?7,
                category_visibility = ?8,
                home_visibility = ?9,
                about_visibility = ?10,
                landing_visibility = ?11,
                info_visibility = ?12,
                cover_images = ?13,
                collect_emails = ?14,
                profile_theme = ?15,
                social_links = ?16,
                footer_menu = ?17,
                support_email = ?18,
                is_primary = ?19,
                welcome_video_url = ?20,
                form_id = ?21,
                home_page = ?22,
                updated_at = unixepoch()
             WHERE id = ?23",
            crate::turso_params![
                row.slug.clone(),
                row.title.clone(),
                row.bio.clone(),
                row.about.clone(),
                row.avatar_url.clone(),
                row.navigation_menu
                    .clone()
                    .unwrap_or_else(|| "[]".to_string()),
                row.enabled_categories
                    .clone()
                    .unwrap_or_else(|| "[\"all\", \"links\", \"about\"]".to_string()),
                row.category_visibility
                    .clone()
                    .unwrap_or_else(|| "{}".to_string()),
                row.home_visibility
                    .clone()
                    .unwrap_or_else(|| "{}".to_string()),
                row.about_visibility
                    .clone()
                    .unwrap_or_else(|| "{}".to_string()),
                row.landing_visibility
                    .clone()
                    .unwrap_or_else(|| "{}".to_string()),
                row.info_visibility
                    .clone()
                    .unwrap_or_else(|| "{}".to_string()),
                row.cover_images.clone().unwrap_or_else(|| "[]".to_string()),
                row.collect_emails
                    .clone()
                    .unwrap_or_else(|| "{}".to_string()),
                row.profile_theme
                    .clone()
                    .unwrap_or_else(|| "{}".to_string()),
                row.social_links.clone().unwrap_or_else(|| "[]".to_string()),
                row.footer_menu.clone().unwrap_or_else(|| "[]".to_string()),
                row.support_email.clone(),
                if row.is_primary { 1i64 } else { 0i64 },
                row.welcome_video_url.clone(),
                row.form_id.clone(),
                row.home_page.clone().unwrap_or_else(|| "/home".to_string()),
                row.id.clone()
            ],
        )
        .await?;

        Ok(())
    }
}

// ── Row mappers ───────────────────────────────────────────────────────────────

fn normalize_unix_secs(ts: Option<i64>) -> Option<i64> {
    ts.and_then(|v| {
        if v <= 0 {
            None
        } else if v > 100_000_000_000 {
            Some(v / 1000)
        } else {
            Some(v)
        }
    })
}

fn row_to_org(row: &TursoRow) -> Result<Organization> {
    Ok(Organization {
        id: row.get(0)?,
        name: row.get(1)?,
        slug: row.get(2).ok().flatten(),
        owner_user_id: row.get(3)?,
        plan: row.get(4).ok().flatten(),
        subscription_status: row.get(5).ok().flatten(),
        subscription_expires_at: normalize_unix_secs(row.get(6).ok().flatten()),
        cf_account_id: row.get(7).ok().flatten(),
        cf_api_token: row.get(8).ok().flatten(),
        created_at: row.get(9)?,
        updated_at: row.get(10)?,
    })
}

fn row_to_deployment(row: &TursoRow) -> Result<Deployment> {
    Ok(Deployment {
        id: row.get(0)?,
        organization_id: row.get(1)?,
        profile_id: row.get(2)?,
        deployment_id: row.get(3).ok().flatten(),
        deploy_mode: row.get(4)?,
        cf_deployment_url: row.get(5)?,
        cf_worker_name: row.get(6)?,
        encryption_secret: row.get(7)?,
        custom_domain: row.get(8)?,
        current_version: row.get(9)?,
        latest_version: row.get(10)?,
        status: row.get(11)?,
        deployed_at: row.get(12)?,
        created_at: row.get(13)?,
        updated_at: row.get(14)?,
    })
}

fn row_to_profile(row: &TursoRow) -> Result<crate::Profile> {
    Ok(crate::Profile {
        id: row.get(0)?,
        user_id: row.get(1)?,
        slug: row.get(2)?,
        title: row.get(3)?,
        bio: row.get(4).ok().flatten(),
        avatar_url: row.get(5).ok().flatten(),
        organization_id: row.get(6).ok().flatten(),
        created_at: row.get(7)?,
        updated_at: row.get(8)?,
        allocated_plan: row.get(9).ok().flatten(),
        plan_allocated_at: row.get(10).ok().flatten(),
    })
}

// ── Generated Mappers ─────────────────────────────────────────────────────────

#[allow(dead_code)]
fn row_to_session(row: &TursoRow) -> crate::Result<crate::Session> {
    Ok(crate::Session {
        id: row.get(0)?,
        user_id: row.get(1)?,
        expires_at: row.get(2)?,
        created_at: row.get(3)?,
    })
}

#[allow(dead_code)]
fn row_to_category(row: &TursoRow) -> crate::Result<crate::Category> {
    Ok(crate::Category {
        id: row.get(0)?,
        name: row.get(1)?,
        slug: row.get(2)?,
        description: row.get(3).ok().flatten(),
        created_at: row.get(4)?,
        order: row.get(5).ok().flatten(),
    })
}

#[allow(dead_code)]
fn row_to_subscriber(row: &TursoRow) -> crate::Result<crate::Subscriber> {
    Ok(crate::Subscriber {
        id: row.get(0)?,
        profile_id: row.get(1)?,
        email: row.get(2)?,
        name: row.get(3).ok().flatten(),
        referrer_domain: row.get(4).ok().flatten(),
        timezone: row.get(5).ok().flatten(),
        browser_name: row.get(6).ok().flatten(),
        os_name: row.get(7).ok().flatten(),
        device_type: row.get(8).ok().flatten(),
        ip_address: row.get(9).ok().flatten(),
        country: row.get(10).ok().flatten(),
        city: row.get(11).ok().flatten(),
        signup_timestamp: row.get(12)?,
    })
}

#[allow(dead_code)]
fn row_to_plan(row: &TursoRow) -> crate::Result<crate::Plan> {
    Ok(crate::Plan {
        id: row.get(0)?,
        name: row.get(1)?,
        display_name: row.get(2)?,
        price_cents: row.get(3)?,
        stripe_price_id: row.get(4).ok().flatten(),
        paddle_product_id: row.get(5).ok().flatten(),
        paddle_price_id_monthly: row.get(6).ok().flatten(),
        paddle_price_id_yearly: row.get(7).ok().flatten(),
        features: row.get(8).ok().flatten(),
        created_at: row.get(9)?,
    })
}

#[allow(dead_code)]
fn row_to_subscription(row: &TursoRow) -> crate::Result<crate::Subscription> {
    Ok(crate::Subscription {
        id: row.get(0)?,
        user_id: row.get(1)?,
        plan_id: row.get(2).ok().flatten(),
        provider: row.get(3)?,
        external_customer_id: row.get(4).ok().flatten(),
        external_subscription_id: row.get(5).ok().flatten(),
        paddle_customer_id: row.get(6).ok().flatten(),
        paddle_subscription_id: row.get(7).ok().flatten(),
        paddle_transaction_id: row.get(8).ok().flatten(),
        status: row.get(9)?,
        current_period_end: row.get(10).ok().flatten(),
        updated_at: row.get(11)?,
        profile_id: row.get(12).ok().flatten(),
    })
}

#[allow(dead_code)]
fn row_to_custom_domain(row: &TursoRow) -> crate::Result<crate::CustomDomain> {
    Ok(crate::CustomDomain {
        id: row.get(0)?,
        profile_id: row.get(1)?,
        domain: row.get(2)?,
        is_verified: row.get(3)?,
        verified_at: row.get(4).ok().flatten(),
        ssl_status: row.get(5).ok().flatten(),
        cf_hostname_id: row.get(6).ok().flatten(),
        cf_dns_record_id: row.get(7).ok().flatten(),
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

#[allow(dead_code)]
fn row_to_user(row: &TursoRow) -> crate::Result<crate::User> {
    Ok(crate::User {
        id: row.get(0)?,
        workos_id: row.get(1)?,
        email: row.get(2)?,
        first_name: row.get(3).ok().flatten(),
        last_name: row.get(4).ok().flatten(),
        username: row.get(5).ok().flatten(),
        bio: row.get(6).ok().flatten(),
        social_links: row.get(7)?,
        profile_picture_url: row.get(8).ok().flatten(),
        created_at: row.get(9)?,
        updated_at: row.get(10)?,
        last_login: row.get(11).ok().flatten(),
        is_active: row.get(12)?,
    })
}

#[allow(dead_code)]
fn row_to_team(row: &TursoRow) -> crate::Result<crate::Team> {
    Ok(crate::Team {
        id: row.get(0)?,
        name: row.get(1)?,
        slug: row.get(2)?,
        description: row.get(3).ok().flatten(),
        profile_id: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

#[allow(dead_code)]
fn row_to_team_member(row: &TursoRow) -> crate::Result<crate::TeamMember> {
    Ok(crate::TeamMember {
        id: row.get(0)?,
        team_id: row.get(1)?,
        user_id: row.get(2)?,
        role: row.get(3)?,
        invited_by: row.get(4).ok().flatten(),
        invited_at: row.get(5)?,
        joined_at: row.get(6).ok().flatten(),
        status: row.get(7)?,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

#[allow(dead_code)]
fn row_to_team_invite(row: &TursoRow) -> crate::Result<crate::TeamInvite> {
    Ok(crate::TeamInvite {
        id: row.get(0)?,
        team_id: row.get(1)?,
        email: row.get(2)?,
        role: row.get(3)?,
        invited_by: row.get(4)?,
        token: row.get(5)?,
        expires_at: row.get(6)?,
        status: row.get(7)?,
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

#[allow(dead_code)]
fn row_to_payout_account(row: &TursoRow) -> crate::Result<crate::PayoutAccount> {
    Ok(crate::PayoutAccount {
        id: row.get(0)?,
        user_id: row.get(1)?,
        label: row.get(2).ok().flatten(),
        method: row.get(3)?,
        email: row.get(4).ok().flatten(),
        stripe_account_id: row.get(5).ok().flatten(),
        account_holder: row.get(6).ok().flatten(),
        bank_name: row.get(7).ok().flatten(),
        bank_country: row.get(8).ok().flatten(),
        currency: row.get(9).ok().flatten(),
        iban: row.get(10).ok().flatten(),
        swift_bic: row.get(11).ok().flatten(),
        routing_number: row.get(12).ok().flatten(),
        account_number: row.get(13).ok().flatten(),
        sort_code: row.get(14).ok().flatten(),
        ifsc_code: row.get(15).ok().flatten(),
        is_default: row.get(16)?,
        is_verified: row.get(17)?,
        created_at: row.get(18)?,
        updated_at: row.get(19)?,
    })
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct RegistrarRow {
    pub id: String,
    pub slug: String,
    pub name: String,
    pub iana_id: Option<i64>,
    pub match_names: Option<String>,
    pub dashboard_url: Option<String>,
    pub renew_url: Option<String>,
    pub affiliate_url: Option<String>,
    pub logo_url: Option<String>,
    pub supports_api: bool,
    pub updated_at: i64,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct RegistrarTldPriceRow {
    pub registrar_id: String,
    pub tld: String,
    pub currency: String,
    pub register_price: Option<i64>,
    pub renew_price: Option<i64>,
    pub transfer_price: Option<i64>,
    pub source: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct RegistrarOption {
    pub registrar_id: String,
    pub slug: String,
    pub name: String,
    pub tld: String,
    pub currency: String,
    pub register_price: Option<i64>,
    pub renew_price: Option<i64>,
    pub transfer_price: Option<i64>,
    pub renew_url: Option<String>,
    pub affiliate_url: Option<String>,
    pub logo_url: Option<String>,
}

fn row_to_registrar(row: &TursoRow) -> crate::Result<RegistrarRow> {
    let api_val: i64 = row.get(9).unwrap_or(0);
    Ok(RegistrarRow {
        id: row.get(0)?,
        slug: row.get(1)?,
        name: row.get(2)?,
        iana_id: row.get(3).ok().flatten(),
        match_names: row.get(4).ok().flatten(),
        dashboard_url: row.get(5).ok().flatten(),
        renew_url: row.get(6).ok().flatten(),
        affiliate_url: row.get(7).ok().flatten(),
        logo_url: row.get(8).ok().flatten(),
        supports_api: api_val != 0,
        updated_at: row.get(10)?,
    })
}

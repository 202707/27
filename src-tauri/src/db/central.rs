// src-tauri/src/db/central.rs
// Central Turso DB client — read-only from the app except deployment registration.
// Credentials loaded from env vars at runtime via AppState.cdb().
//
// IMPORTANT: organizations.owner_user_id = users.id (NOT workos_id).
// Always look up users.id via get_user_id_by_workos_id() before querying orgs.

use libsql::{Builder, Connection, Database};
use anyhow::{anyhow, Result};
use crate::{Organization, Deployment, LicenseStatus};
use tokio::sync::RwLockReadGuard;
use std::ops::Deref;

/// Newtype wrapper so callers can write `state.cdb().await?.get_xxx()`
/// without dealing with RwLock guard lifetimes directly.
pub struct CentralDbRef<'a>(pub RwLockReadGuard<'a, Option<CentralDb>>);

impl<'a> Deref for CentralDbRef<'a> {
    type Target = CentralDb;
    fn deref(&self) -> &Self::Target {
        self.0.as_ref().expect("CentralDb is Some — checked in cdb()")
    }
}

pub struct CentralDb {
    db: Database,
}

impl CentralDb {
    pub async fn connect(url: &str, token: &str) -> Result<Self> {
        if url.is_empty() {
            // Dev fallback — return a stub that errors on use
            log::warn!("CentralDb: no URL configured, using stub");
            // Still build so the type exists; queries will fail gracefully
        }
        let db = Builder::new_remote(url.to_string(), token.to_string())
            .build()
            .await
            .map_err(|e| anyhow!("Central DB connect failed: {}", e))?;
        Ok(Self { db })
    }

    fn conn(&self) -> Result<Connection> {
        self.db.connect().map_err(|e| anyhow!("Central DB connection error: {}", e))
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
                libsql::params![workos_id],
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

    // ── Organization ──────────────────────────────────────────────────────────

    pub async fn get_organization_by_id(&self, org_id: &str) -> Result<Organization> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, name, owner_user_id, plan, subscription_status,
                        subscription_expires_at, cf_account_id, cf_api_token,
                        created_at, updated_at
                 FROM organizations WHERE id = ?1",
                libsql::params![org_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(row_to_org(&row)?)
        } else {
            Err(anyhow!("Organization not found: {}", org_id))
        }
    }

    /// Find org by owner. owner_id should be users.id (resolved via get_user_id_by_workos_id).
    pub async fn get_organization_by_owner(&self, owner_id: &str) -> Result<Organization> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, name, owner_user_id, plan, subscription_status,
                        subscription_expires_at, cf_account_id, cf_api_token,
                        created_at, updated_at
                 FROM organizations WHERE owner_user_id = ?1 LIMIT 1",
                libsql::params![owner_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(row_to_org(&row)?)
        } else {
            Err(anyhow!("Organization not found for owner: {}", owner_id))
        }
    }

    /// Get all orgs for a user. owner_id should be users.id (resolved via get_user_id_by_workos_id).
    pub async fn get_user_organizations(&self, owner_id: &str) -> Result<Vec<Organization>> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, name, owner_user_id, plan, subscription_status,
                        subscription_expires_at, cf_account_id, cf_api_token,
                        created_at, updated_at
                 FROM organizations WHERE owner_user_id = ?1 ORDER BY created_at ASC",
                libsql::params![owner_id],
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

    pub async fn create_organization(&self, id: &str, name: &str, owner_id: &str) -> Result<Organization> {
        let conn = self.conn()?;
        let now = chrono::Utc::now().timestamp();
        conn.execute(
            "INSERT INTO organizations (
                id, name, owner_user_id, plan, subscription_status, created_at, updated_at
            ) VALUES (?1, ?2, ?3, 'starter', 'active', ?4, ?5)",
            libsql::params![id, name, owner_id, now, now],
        )
        .await?;

        self.get_organization_by_id(id).await
    }



    // ── License ───────────────────────────────────────────────────────────────

    pub async fn get_license_status(&self, org_id: &str) -> Result<LicenseStatus> {
        let org = self.get_organization_by_id(org_id).await?;
        let now = chrono::Utc::now().timestamp();

        let status = match org.subscription_status.as_str() {
            "active" => {
                // Check expiry if set
                if let Some(exp) = org.subscription_expires_at {
                    if exp < now {
                        "inactive".to_string()
                    } else {
                        "active".to_string()
                    }
                } else {
                    "active".to_string()
                }
            }
            "cancelled" => {
                // Grace period: still active until expires_at
                if let Some(exp) = org.subscription_expires_at {
                    if exp >= now {
                        "grace".to_string()
                    } else {
                        "cancelled".to_string()
                    }
                } else {
                    "cancelled".to_string()
                }
            }
            other => other.to_string(),
        };

        Ok(LicenseStatus {
            status,
            plan: org.plan,
            expires_at: org.subscription_expires_at,
            checked_at: now,
            grace_until: if org.subscription_status == "cancelled" {
                org.subscription_expires_at
            } else {
                None
            },
        })
    }

    // ── Deployments ───────────────────────────────────────────────────────────

    pub async fn get_deployments(&self, org_id: &str) -> Result<Vec<Deployment>> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, organization_id, profile_id, slug, deploy_mode,
                        cf_deployment_url, cf_worker_name, current_version,
                        latest_version, status, deployed_at, created_at, updated_at
                 FROM deployments WHERE organization_id = ?1
                 ORDER BY created_at DESC",
                libsql::params![org_id],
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
               (id, organization_id, profile_id, slug, deploy_mode,
                cf_deployment_url, cf_worker_name, status, created_at, updated_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8, unixepoch(), unixepoch())",
            libsql::params![
                d.id.clone(), d.organization_id.clone(), d.profile_id.clone(),
                d.slug.clone(), d.deploy_mode.clone(),
                d.cf_deployment_url.clone(), d.cf_worker_name.clone(), d.status.clone()
            ],
        )
        .await?;
        Ok(())
    }

    pub async fn update_deployment_version(
        &self,
        deployment_id: &str,
        version: &str,
        status: &str,
    ) -> Result<()> {
        let conn = self.conn()?;
        conn.execute(
            "UPDATE deployments
             SET current_version = ?1, status = ?2,
                 deployed_at = unixepoch(), updated_at = unixepoch()
             WHERE id = ?3",
            libsql::params![version, status, deployment_id],
        )
        .await?;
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
    ) -> Result<(String, String, Option<i64>)> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT turso_database_url, turso_auth_token, last_provisioned_at
                 FROM userdb WHERE profile_id = ?1",
                libsql::params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            Ok((row.get(0)?, row.get(1)?, row.get(2).ok()))
        } else {
            Err(anyhow!("No UserDB credentials for profile: {}", profile_id))
        }
    }

    /// Stamps last_provisioned_at = now() after successful provision.
    pub async fn mark_provisioned(&self, profile_id: &str) -> Result<()> {
        let conn = self.conn()?;
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs() as i64;
        conn.execute(
            "UPDATE userdb SET last_provisioned_at = ?1 WHERE profile_id = ?2",
            libsql::params![now, profile_id],
        )
        .await?;
        Ok(())
    }

    /// Lightweight provision-status check — only fetches last_provisioned_at.
    /// Use this when keychain already has the URL+token to avoid transmitting
    /// the large encrypted token (~500 bytes) on every profile switch.
    pub async fn get_last_provisioned_at(&self, profile_id: &str) -> Result<Option<i64>> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT last_provisioned_at FROM userdb WHERE profile_id = ?1",
                libsql::params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            Ok(row.get(0).ok())
        } else {
            Err(anyhow!("No userdb row for profile: {}", profile_id))
        }
    }

    /// Single round-trip: turso_database_url + last_provisioned_at together.
    /// Used by get_userdb_status to avoid 2 sequential HTTP calls to Central DB.
    pub async fn get_url_and_provision_status(
        &self,
        profile_id: &str,
    ) -> Result<(String, Option<i64>)> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT turso_database_url, last_provisioned_at FROM userdb WHERE profile_id = ?1",
                libsql::params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            let url: String = row.get(0).unwrap_or_default();
            let lpa: Option<i64> = row.get(1).ok();
            Ok((url, lpa))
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
                libsql::params![profile_id],
            )
            .await?;
        if let Some(row) = rows.next().await? {
            Ok(row.get::<String>(0).unwrap_or_default())
        } else {
            Err(anyhow!("No userdb row for profile: {}", profile_id))
        }
    }

    // ── Profiles list ─────────────────────────────────────────────────────────

    /// Primary: fetch all profiles for a user by user_id.
    /// profiles.user_id references users.id — use get_user_id_by_workos_id() first.
    pub async fn get_profiles_for_user(&self, user_id: &str) -> Result<Vec<crate::Profile>> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, user_id, slug, title, bio, avatar_url, organization_id,
                        created_at, updated_at
                 FROM profiles WHERE user_id = ?1 ORDER BY created_at ASC",
                libsql::params![user_id],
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

    /// Fallback: fetch profiles by organization_id (used when user_id unavailable).
    pub async fn get_profiles_for_org(&self, org_id: &str) -> Result<Vec<crate::Profile>> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, user_id, slug, title, bio, avatar_url, organization_id,
                        created_at, updated_at
                 FROM profiles WHERE organization_id = ?1 ORDER BY created_at ASC",
                libsql::params![org_id],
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
    ) -> Result<crate::Profile> {
        let conn = self.conn()?;
        conn.execute(
            "INSERT INTO profiles (id, user_id, slug, title, organization_id, created_at, updated_at)
             VALUES (?1,?2,?3,?4,?5, unixepoch(), unixepoch())",
            libsql::params![id, user_id, slug, title, org_id],
        )
        .await?;
        self.get_profile_by_id(id).await
    }

    pub async fn get_profile_by_id(&self, profile_id: &str) -> Result<crate::Profile> {
        let conn = self.conn()?;
        let mut rows = conn
            .query(
                "SELECT id, user_id, slug, title, bio, avatar_url, organization_id,
                        created_at, updated_at
                 FROM profiles WHERE id = ?1",
                libsql::params![profile_id],
            )
            .await?;

        if let Some(row) = rows.next().await? {
            Ok(row_to_profile(&row)?)
        } else {
            Err(anyhow!("Profile not found: {}", profile_id))
        }
    }
}

// ── Row mappers ───────────────────────────────────────────────────────────────

fn row_to_org(row: &libsql::Row) -> Result<Organization> {
    Ok(Organization {
        id: row.get(0)?,
        name: row.get(1)?,
        owner_user_id: row.get(2)?,
        plan: row.get(3)?,
        subscription_status: row.get(4)?,
        subscription_expires_at: row.get(5).ok().flatten(),
        cf_account_id: row.get(6).ok().flatten(),
        cf_api_token: row.get(7).ok().flatten(),
        created_at: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

fn row_to_deployment(row: &libsql::Row) -> Result<Deployment> {
    Ok(Deployment {
        id: row.get(0)?,
        organization_id: row.get(1)?,
        profile_id: row.get(2)?,
        slug: row.get(3)?,
        deploy_mode: row.get(4)?,
        cf_deployment_url: row.get(5)?,
        cf_worker_name: row.get(6)?,
        current_version: row.get(7)?,
        latest_version: row.get(8)?,
        status: row.get(9)?,
        deployed_at: row.get(10)?,
        created_at: row.get(11)?,
        updated_at: row.get(12)?,
    })
}

fn row_to_profile(row: &libsql::Row) -> Result<crate::Profile> {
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
    })
}

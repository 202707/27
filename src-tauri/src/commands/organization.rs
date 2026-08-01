// src-tauri/src/commands/organization.rs
// Tauri IPC commands — organization, project management, UserDB connect.
// get_organization and connect_user_db are license-exempt (needed to set up).
//
// IMPORTANT: All central_db access uses state.cdb().await? which returns Err
// if the DB isn't connected yet (startup race). Frontend handles this gracefully.

use crate::db::provision::provision_user_database;
use crate::{AppState, Organization, Profile};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

/// Returns true once the Central DB async connection is ready.
/// Frontend polls this before running boot fetches to avoid the startup race.
#[tauri::command]
pub async fn is_central_db_ready(state: State<'_, Arc<AppState>>) -> Result<bool, String> {
    Ok(state.has_central_db().await)
}

/// Returns the currently active profile_id from Rust in-memory state.
/// Persists across webview reloads (process stays alive).
/// Returns None if no profile has been selected yet this session.
#[tauri::command]
pub async fn get_active_profile_id(
    state: State<'_, Arc<AppState>>,
) -> Result<Option<String>, String> {
    Ok(state.active_profile_id.read().await.clone())
}

/// Debug: returns current state of all three guards as a JSON-like string.
/// Call from frontend console: invoke("get_app_debug") to diagnose boot issues.
#[tauri::command]
pub async fn get_app_debug(state: State<'_, Arc<AppState>>) -> Result<String, String> {
    let profile_id = state.active_profile_id.read().await.clone();
    let has_user_db = state.user_db.read().await.is_some();
    let has_central_db = state.central_db.read().await.is_some();
    let license_status = state.license.read().await.status.clone();
    let license_plan = state.license.read().await.plan.clone();
    let org_name = state.organization.read().await.as_ref().map(|o| o.name.clone());
    let org_id = state.organization.read().await.as_ref().map(|o| o.id.clone());
    let setup_err = state.setup_error.read().await.clone();
    let db_url = option_env!("TURSO_DATABASE_URL").unwrap_or("MISSING");
    let has_token = !option_env!("TURSO_AUTH_TOKEN").unwrap_or("").is_empty();
    let cached_user_id = crate::license::load_cached_user_id().unwrap_or_else(|| "NONE".to_string());
    let auth_session = crate::commands::auth::auth_status()
        .ok()
        .flatten()
        .map(|s| format!("workos_id={} email={}", s.user.workos_id, s.user.email))
        .unwrap_or_else(|| "NOT_LOGGED_IN".to_string());

    Ok(format!(
        "db_url={} token={} | central_db={} | user_db={} | license={}/{} | org={:?} ({:?}) | profile={:?} | cached_uid={} | auth={} | setup_err={:?}",
        if db_url.len() > 30 { &db_url[..30] } else { db_url },
        has_token,
        has_central_db, has_user_db, license_status, license_plan,
        org_name, org_id, profile_id, cached_user_id, auth_session,
        setup_err
    ))
}


/// Returns the current organization from in-memory state.

/// UserDB status — UNION ALL query (1 UserDB + 1 Central DB round-trip).
/// Result cached in AppState per profile for 5 minutes — instant on revisit.
#[tauri::command]
pub async fn get_userdb_status(
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    use serde_json::json;
    const CACHE_TTL: std::time::Duration = std::time::Duration::from_secs(300); // 5 min

    let profile_id = state
        .active_profile_id
        .read()
        .await
        .clone()
        .ok_or("No active profile selected")?;

    // ── Cache read (instant) ──────────────────────────────────────────────────
    {
        let cache = state.schema_cache.read().await;
        if let Some((cached_val, cached_at)) = cache.get(&profile_id) {
            if cached_at.elapsed() < CACHE_TTL {
                return Ok(cached_val.clone()); // instant return
            }
        }
    }

    // ── Cache miss: query Turso ───────────────────────────────────────────────
    // 1 Central DB round-trip: url + last_provisioned_at together
    // 1 Central DB round-trip: url + last_provisioned_at together
    let db = state.cdb().await.map_err(|e| e.to_string())?;
    let (turso_url, last_provisioned_at, _) = db
        .get_url_and_provision_status(&profile_id)
        .await
        .unwrap_or_default();
    drop(db);

    let udb = state.user_db.read().await;
    let Some(udb) = udb.as_ref() else {
        return Ok(json!({
            "profile_id": profile_id,
            "turso_url": turso_url,
            "last_provisioned_at": last_provisioned_at,
            "table_count": 0, "tables": [],
            "index_count": 0, "indexes": [],
            "trigger_count": 0, "triggers": [],
            "view_count": 0, "views": [],
        }));
    };

    let conn = udb.conn().map_err(|e| e.to_string())?;

    // Single UNION ALL — 1 UserDB HTTP round-trip for all 4 types
    let sql = "
        SELECT 'table'   AS obj_type, name, ''       AS tbl_name FROM sqlite_master WHERE type='table'   AND name NOT LIKE 'sqlite_%'
        UNION ALL
        SELECT 'index'   AS obj_type, name, tbl_name             FROM sqlite_master WHERE type='index'   AND name NOT LIKE 'sqlite_%'
        UNION ALL
        SELECT 'trigger' AS obj_type, name, tbl_name             FROM sqlite_master WHERE type='trigger'
        UNION ALL
        SELECT 'view'    AS obj_type, name, ''       AS tbl_name FROM sqlite_master WHERE type='view'
        ORDER BY obj_type, tbl_name, name
    ";

    let mut existing_table_names: Vec<String> = vec![];
    let mut indexes: Vec<serde_json::Value> = vec![];
    let mut triggers: Vec<serde_json::Value> = vec![];
    let mut views: Vec<serde_json::Value> = vec![];

    if let Ok(mut rows) = conn.query(sql, crate::turso_params![]).await {
        while let Ok(Some(row)) = rows.next().await {
            let obj_type = row.get::<String>(0).unwrap_or_default();
            let name = row.get::<String>(1).unwrap_or_default();
            let tbl_name = row.get::<String>(2).unwrap_or_default();
            match obj_type.as_str() {
                "table" => existing_table_names.push(name),
                "index" => indexes.push(serde_json::json!({"name": name, "table": tbl_name})),
                "trigger" => triggers.push(serde_json::json!({"name": name, "table": tbl_name})),
                "view" => views.push(serde_json::json!({"name": name})),
                _ => {}
            }
        }
    }

    // ── Parse expected schemas ──────────────────────────────────────────────
    let mut expected_tables = std::collections::HashMap::new();
    let mut expected_indexes = 0;
    let mut expected_triggers = 0;
    let mut expected_views = 0;
    for stmt in crate::db::provision::get_all_schema_sql() {
        let stmt_trimmed = stmt.trim();
        if stmt_trimmed.starts_with("CREATE TABLE IF NOT EXISTS ") {
            if let Some(paren_idx) = stmt_trimmed.find('(') {
                let name_part = &stmt_trimmed[27..paren_idx].trim().trim_matches('"');
                if let Some(end_paren) = stmt_trimmed.rfind(')') {
                    let body = &stmt_trimmed[paren_idx + 1..end_paren];
                    let mut items = Vec::new();
                    let mut current_item = String::new();
                    let mut depth = 0;
                    let mut in_comment = false;
                    let mut in_string = false;
                    let mut string_char = '\0';
                    let mut prev_char = '\0';

                    for c in body.chars() {
                        if in_comment {
                            if c == '\n' {
                                in_comment = false;
                            }
                        } else if in_string {
                            if c == string_char {
                                in_string = false;
                            }
                            current_item.push(c);
                        } else {
                            if c == '-' && prev_char == '-' {
                                in_comment = true;
                                current_item.pop(); // remove the previous '-'
                            } else if c == '\'' || c == '"' {
                                in_string = true;
                                string_char = c;
                                current_item.push(c);
                            } else if c == '(' {
                                depth += 1;
                                current_item.push(c);
                            } else if c == ')' {
                                depth -= 1;
                                current_item.push(c);
                            } else if c == ',' && depth == 0 {
                                items.push(current_item.trim().to_string());
                                current_item = String::new();
                            } else {
                                current_item.push(c);
                            }
                        }
                        prev_char = c;
                    }
                    if !current_item.trim().is_empty() {
                        items.push(current_item.trim().to_string());
                    }

                    // Now count actual columns, ignoring table-level constraints
                    let mut expected_cols = 0;
                    for item in items {
                        let upper = item.to_uppercase();
                        if !upper.starts_with("FOREIGN KEY")
                            && !upper.starts_with("PRIMARY KEY")
                            && !upper.starts_with("UNIQUE")
                            && !upper.starts_with("CHECK")
                            && !upper.starts_with("CONSTRAINT")
                        {
                            expected_cols += 1;
                        }
                    }

                    expected_tables.insert(name_part.to_string(), expected_cols);
                } else {
                    expected_tables.insert(name_part.to_string(), 0);
                }
            }
        } else if stmt_trimmed.starts_with("CREATE INDEX ")
            || stmt_trimmed.starts_with("CREATE UNIQUE INDEX ")
        {
            expected_indexes += 1;
        } else if stmt_trimmed.starts_with("CREATE TRIGGER ") {
            expected_triggers += 1;
        } else if stmt_trimmed.starts_with("CREATE VIEW ") {
            expected_views += 1;
        }
    }

    let mut table_details: Vec<serde_json::Value> = vec![];
    let mut queried_details = std::collections::HashMap::new();

    if !existing_table_names.is_empty() {
        for chunk in existing_table_names.chunks(40) {
            let mut union_queries = vec![];
            for t in chunk {
                union_queries.push(format!(
                    "SELECT '{}' as name, (SELECT count(*) FROM pragma_table_info('{}')) as cols, (SELECT count(*) FROM \"{}\") as rows",
                    t, t, t
                ));
            }
            let detail_sql = union_queries.join(" UNION ALL ");
            if let Ok(mut rows) = conn.query(&detail_sql, crate::turso_params![]).await {
                while let Ok(Some(row)) = rows.next().await {
                    let name = row.get::<String>(0).unwrap_or_default();
                    let cols = row.get::<i64>(1).unwrap_or(0);
                    let count = row.get::<i64>(2).unwrap_or(0);
                    queried_details.insert(name, (cols, count));
                }
            }
        }
    }

    // Merge expected and existing
    let mut all_table_names: Vec<String> = expected_tables.keys().cloned().collect();
    for ex in &existing_table_names {
        if !all_table_names.contains(ex) {
            all_table_names.push(ex.clone());
        }
    }
    all_table_names.sort();

    for t in all_table_names {
        let exists = existing_table_names.contains(&t);
        let expected_cols = expected_tables.get(&t).cloned().unwrap_or(0);
        if exists {
            let (cols, rows) = queried_details.get(&t).cloned().unwrap_or((0, 0));
            table_details.push(serde_json::json!({
                "name": t, "exists": true,
                "rowCount": rows, "colCount": cols, "expectedCols": expected_cols
            }));
        } else {
            table_details.push(serde_json::json!({
                "name": t, "exists": false,
                "rowCount": serde_json::Value::Null, "colCount": serde_json::Value::Null, "expectedCols": expected_cols
            }));
        }
    }

    let result = json!({
        "profile_id": profile_id,
        "turso_url": turso_url,
        "last_provisioned_at": last_provisioned_at,
        "table_count": existing_table_names.len(),
        "expected_table_count": expected_tables.len(),
        "tables": table_details,
        "index_count": indexes.len(),
        "expected_index_count": expected_indexes,
        "indexes": indexes,
        "trigger_count": triggers.len(),
        "expected_trigger_count": expected_triggers,
        "triggers": triggers,
        "view_count": views.len(),
        "expected_view_count": expected_views,
        "views": views,
    });

    // ── Cache write ───────────────────────────────────────────────────────────
    {
        let mut cache = state.schema_cache.write().await;
        cache.insert(profile_id, (result.clone(), std::time::Instant::now()));
    }

    Ok(result)
}

/// Lightweight provision check — Central DB only, no UserDB queries.
/// Used by layout.tsx to decide redirect; avoids heavy status query on every boot.
#[tauri::command]
pub async fn get_provision_status(
    state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    use serde_json::json;
    let profile_id = state
        .active_profile_id
        .read()
        .await
        .clone()
        .ok_or("No active profile selected")?;
    let db = state.cdb().await.map_err(|e| e.to_string())?;
    let lpa = db
        .get_provision_status_light(&profile_id)
        .await
        .unwrap_or((None, None))
        .0;
    Ok(json!({ "last_provisioned_at": lpa }))
}

/// Run full schema provision on active UserDB.
/// Stamps last_provisioned_at in Central DB on success.
#[tauri::command]
pub async fn provision_user_db_now(state: State<'_, Arc<AppState>>) -> Result<String, String> {
    let profile_id = state
        .active_profile_id
        .read()
        .await
        .clone()
        .ok_or("No active profile selected")?;

    let udb_guard = state.user_db.read().await;
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;

    provision_user_database(udb)
        .await
        .map_err(|e| e.to_string())?;

    // Stamp in Central DB
    if let Ok(db) = state.cdb().await {
        let _ = db.mark_provisioned(&profile_id).await;
    }

    // Invalidate schema cache so next status page visit shows fresh data
    state.schema_cache.write().await.remove(&profile_id);

    Ok(format!(
        "Provisioned successfully for profile {}",
        profile_id
    ))
}

/// Drop a specific table and reprovision to create it fresh.
#[tauri::command]
pub async fn recreate_user_table(
    state: State<'_, Arc<AppState>>,
    table_name: String,
) -> Result<String, String> {
    // Only allow alphanumeric table names to prevent injection
    if !table_name
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '_')
    {
        return Err("Invalid table name".into());
    }

    let profile_id = state
        .active_profile_id
        .read()
        .await
        .clone()
        .ok_or("No active profile selected")?;

    let udb_guard = state.user_db.read().await;
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;
    let conn = udb.conn().map_err(|e| e.to_string())?;

    let drop_sql = format!("DROP TABLE IF EXISTS \"{}\"", table_name);
    conn.execute(&drop_sql, crate::turso_params![])
        .await
        .map_err(|e| e.to_string())?;

    // Drop the connection before provisioning to release the lock!
    drop(conn);

    // Re-provision JUST the dropped table and its indexes
    crate::db::provision::provision_single_table(udb, &table_name)
        .await
        .map_err(|e| e.to_string())?;

    // Invalidate schema cache
    state.schema_cache.write().await.remove(&profile_id);

    Ok(format!("Table {} recreated successfully", table_name))
}

/// License-exempt — needed to show org info even if license is queried.
#[tauri::command]
pub async fn get_organization(
    state: State<'_, Arc<AppState>>,
) -> Result<Option<Organization>, String> {
    let mut org = state.organization.read().await.clone();

    if org.is_none() {
        if let Some(user_id) = crate::license::load_cached_user_id() {
            if let Ok(db) = state.cdb().await {
                if let Ok(fetched) = db.get_organization_by_owner(&user_id).await {
                    *state.organization.write().await = Some(fetched.clone());
                    org = Some(fetched);
                }
            }
        }
    }

    Ok(org)
}

/// Returns all profiles (projects) for the currently active organization.
/// License-exempt — needed for sidebar navigation even before license loads.
///
/// Resolves org_id in 3 tiers:
///   1. state.organization (fastest — set by setup_app or switch_organization)
///   2. load_cached_org_id() — org_id.txt or keychain session
///   3. DB lookup via users table + workos_id (handles old sessions with null org_id)
#[tauri::command]
pub async fn get_projects(state: State<'_, Arc<AppState>>) -> Result<Vec<Profile>, String> {
    let db = state.cdb().await?;

    // Tier 1: org already in memory
    let (org_id, users_id) = if let Some(org) = state.organization.read().await.clone() {
        // Get the users.id from cache (saved correctly during auth)
        let mut uid = crate::license::load_cached_user_id().unwrap_or_default();
        if uid.is_empty() {
            if let Ok(Some(auth_info)) = crate::commands::auth::auth_status() {
                if let Ok(resolved) = db.get_user_id_by_workos_id(&auth_info.user.workos_id).await {
                    uid = resolved.clone();
                    crate::license::save_user_id(&resolved);
                }
            }
        }
        (org.id, uid)

    // Tier 2: cached users.id on disk
    } else if let Some(cached_user_id) = crate::license::load_cached_user_id() {
        if let Ok(org) = db.get_organization_by_owner(&cached_user_id).await {
            let org_id = org.id.clone();
            *state.organization.write().await = Some(org);
            (org_id, cached_user_id)
        } else {
            // Fallback to Tier 3 if Tier 2 fails (cache could be stale or buggy)
            log::warn!("Tier 2 cache failed to find org for user: {}", cached_user_id);
            let auth_info = crate::commands::auth::auth_status()
                .map_err(|e| e.to_string())?
                .ok_or_else(|| "Not authenticated".to_string())?;

            let user_id = db
                .get_user_id_by_workos_id(&auth_info.user.workos_id)
                .await
                .map_err(|e| e.to_string())?;

            let orgs = db
                .get_user_organizations(&user_id)
                .await
                .map_err(|e| e.to_string())?;

            match orgs.into_iter().next() {
                Some(o) => {
                    // Update cache with the correct users.id
                    crate::license::save_user_id(&user_id);
                    let org_id = o.id.clone();
                    *state.organization.write().await = Some(o);
                    (org_id, user_id)
                },
                None => return Ok(vec![]),
            }
        }

    // Tier 3: resolve from DB via session workos_id
    } else {
        let auth_info = crate::commands::auth::auth_status()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "Not authenticated".to_string())?;

        let user_id = db
            .get_user_id_by_workos_id(&auth_info.user.workos_id)
            .await
            .map_err(|e| e.to_string())?;

        let orgs = db
            .get_user_organizations(&user_id)
            .await
            .map_err(|e| e.to_string())?;

        let org = match orgs.into_iter().next() {
            Some(o) => o,
            None => return Ok(vec![]),
        };

        // Persist the correct users.id so Tier 2 hits on next call
        crate::license::save_user_id(&user_id);
        let org_id = org.id.clone();
        *state.organization.write().await = Some(org);
        (org_id, user_id)
    };

    // Pass users.id (not workos_id) — organizations and profiles both use users.id as the key
    db.get_profiles_for_org_and_invites(&org_id, &users_id)
        .await
        .map_err(|e| e.to_string())
}

/// Returns all organizations for the current user.
#[tauri::command]
pub async fn get_user_organizations(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<Organization>, String> {
    let auth_info =
        crate::commands::auth::auth_status()?.ok_or_else(|| "Not authenticated".to_string())?;

    let db = state.cdb().await?;

    // Use cached users.id if available (set correctly during auth/get_projects).
    // Fall back to resolving via workos_id only if cache is empty.
    let user_id = if let Some(cached) = crate::license::load_cached_user_id() {
        cached
    } else {
        db.get_user_id_by_workos_id(&auth_info.user.workos_id)
            .await
            .unwrap_or_else(|_| auth_info.user.workos_id.clone())
    };

    db.get_user_and_invited_organizations(&user_id)
        .await
        .map_err(|e| e.to_string())
}

/// Switches the active organization and saves it to cache.
#[tauri::command]
pub async fn switch_organization(
    org_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let auth_info =
        crate::commands::auth::auth_status()?.ok_or_else(|| "Not authenticated".to_string())?;

    // Verify org belongs to user — use cached users.id (set during auth)
    let db = state.cdb().await?;
    let user_id = if let Some(cached) = crate::license::load_cached_user_id() {
        cached
    } else {
        db.get_user_id_by_workos_id(&auth_info.user.workos_id)
            .await
            .unwrap_or_else(|_| auth_info.user.workos_id.clone())
    };

    let orgs = db
        .get_user_and_invited_organizations(&user_id)
        .await
        .map_err(|e| e.to_string())?;

    let org = orgs
        .into_iter()
        .find(|o| o.id == org_id)
        .ok_or_else(|| "Organization not found or access denied".to_string())?;

    let license = state
        .cdb()
        .await?
        .get_license_status(&org.owner_user_id)
        .await
        .map_err(|e| e.to_string())?;

    *state.organization.write().await = Some(org.clone());
    *state.license.write().await = license;

    // Disconnect UserDB since we switched orgs (they need to connect to new DB)
    *state.user_db.write().await = None;
    *state.active_profile_id.write().await = None;

    log::info!("Switched to organization: {}", org_id);
    Ok(())
}

/// Sets the active profile_id in AppState.
/// License-exempt — switching profiles is navigation, not a licensed data action.
#[tauri::command]
pub async fn switch_project(
    profile_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    // Set active_profile_id immediately — never leave it as None
    // even if the downstream verification or DB connect fails.
    *state.active_profile_id.write().await = Some(profile_id.clone());
    crate::license::save_profile_id(&profile_id);

    // Best-effort: verify profile exists in Central DB.
    // Failures are non-fatal — wrong profile_id will surface when
    // actually querying the UserDB, not as a misleading state error.
    if let Ok(db) = state.cdb().await {
        if let Err(e) = db.get_profile_by_id(&profile_id).await {
            log::warn!(
                "switch_project: profile {} not found in Central DB: {}",
                profile_id,
                e
            );
        }

        // Refresh license if needed
        let needs_refresh = {
            let lic = state.license.read().await;
            !matches!(lic.status.as_str(), "active" | "grace")
        };
        if needs_refresh {
            if let Some(user_id) = crate::license::load_cached_user_id() {
                if let Ok(fresh_lic) = db.get_license_status(&user_id).await {
                    *state.license.write().await = fresh_lic;
                    log::info!("License refreshed on profile switch");
                }
            }
        }
    }

    // Always reconnect UserDB for the new profile.
    // Each profile has its own Turso DB — we must not reuse the previous profile's connection.
    *state.user_db.write().await = None;
    if let Err(e) = connect_from_keychain(&state, &profile_id).await {
        log::warn!("Could not connect UserDB for profile {}: {}", profile_id, e);
    }

    log::info!("Switched to project: {}", profile_id);
    Ok(())
}

/// Creates a new profile (project) in Central DB.
#[tauri::command]
pub async fn create_project(
    name: String,
    slug: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Profile, String> {
    // If license is still "inactive" (default cold-boot state), attempt a fresh check
    // before rejecting. This handles the iOS race where setup_app() hasn't completed yet.
    {
        let current_status = state.license.read().await.status.clone();
        if current_status == "inactive" {
            log::info!("create_project: license still inactive, attempting refresh");
            if let Some(uid) = crate::license::load_cached_user_id() {
                if let Ok(fresh) = crate::license::check_license(&state, &uid).await {
                    *state.license.write().await = fresh;
                }
            }
        }
    }
    state.require_license().await?;

    let org = state
        .organization
        .read()
        .await
        .clone()
        .ok_or_else(|| "No organization loaded".to_string())?;

    let cdb = state.cdb().await?;

    // Count ALL profiles owned by this user globally, across any organization
    // This prevents them from bypassing the limit by creating a new org
    let profiles = cdb
        .get_profiles_for_user(&org.owner_user_id)
        .await
        .map_err(|e| e.to_string())?;

    let plan = {
        let lic = state.license.read().await;
        lic.plan.clone()
    };

    let current_plan = plan.to_uppercase();
    let max_premium_slots = match current_plan.as_str() {
        "BUSINESS" => 10,
        "PRO" => 2,
        _ => 1,
    };

    let used_premium_slots = profiles
        .iter()
        .filter(|p| p.allocated_plan.as_deref().unwrap_or("FREE").to_uppercase() == current_plan)
        .count();

    let allocated_plan = if used_premium_slots < max_premium_slots {
        &current_plan
    } else {
        "FREE"
    };

    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs() as i64;

    let id = Uuid::new_v4().to_string();
    let profile = cdb
        .create_profile(
            &id,
            &org.owner_user_id,
            &slug,
            &name,
            &org.id,
            allocated_plan,
            now,
        )
        .await
        .map_err(|e| e.to_string())?;

    Ok(profile)
}

/// Connect to the user's Turso DB using provided credentials.
/// Stores credentials in OS keychain. License-exempt — needed during initial setup.
#[tauri::command]
pub async fn connect_user_db(
    turso_url: String,
    turso_token: String,
    org_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    use crate::db::user::UserDb;

    let user_db = UserDb::connect(&turso_url, &turso_token)
        .await
        .map_err(|e| format!("Failed to connect to UserDB: {}", e))?;

    provision_user_database(&user_db)
        .await
        .map_err(|e| format!("Provisioning failed: {}", e))?;

    store_in_keychain(&org_id, &turso_url, &turso_token)
        .map_err(|e| format!("Keychain error: {}", e))?;

    // Load org + license from Central DB
    let db_guard = state.cdb().await?;
    let org = db_guard
        .get_organization_by_id(&org_id)
        .await
        .map_err(|e| e.to_string())?;

    let license = db_guard
        .get_license_status(&org.owner_user_id)
        .await
        .map_err(|e| e.to_string())?;
    drop(db_guard);

    *state.user_db.write().await = Some(user_db);
    *state.license.write().await = license;
    *state.organization.write().await = Some(org.clone());

    crate::license::save_user_id(&org.owner_user_id);

    log::info!("Connected to UserDB for org: {}", org_id);
    Ok(())
}

// ── Credential cache ─────────────────────────────────────────────────────────
// macOS: OS keychain (primary) + encrypted file (backup)
// iOS:   file-based cache in app sandbox (keychain may fail without entitlements)
// Both are tried on write; either hit on read is accepted.

fn keyring_service() -> &'static str {
    "io.businesskit.app"
}

/// Returns the per-app credential cache directory, creating it if needed.
/// Cross-platform credential cache directory
fn cred_cache_dir() -> Option<std::path::PathBuf> {
    if let Some(d) = dirs::data_local_dir() {
        let dir = d.join("businesskit").join("creds");
        let _ = std::fs::create_dir_all(&dir);
        return Some(dir);
    }
    if let Ok(home) = std::env::var("HOME") {
        let dir = std::path::PathBuf::from(home).join("files").join("creds");
        let _ = std::fs::create_dir_all(&dir);
        return Some(dir);
    }
    None
}

/// Write credentials to the file cache, encrypting the token at rest.
fn store_in_file_cache(profile_id: &str, url: &str, token: &str) -> anyhow::Result<()> {
    let dir = cred_cache_dir()
        .ok_or_else(|| anyhow::anyhow!("cred_cache_dir unavailable"))?;
    let env_secret = std::env::var("ENCRYPTION_SECRET").ok();
    let secret = option_env!("ENCRYPTION_SECRET")
        .or(env_secret.as_deref())
        .unwrap_or("4def16e01e298d2a3cb2aec1da2622184af9b0430075bfa090b91bf6f3199598");
    let encrypted = crate::vault::encrypt(token, secret, profile_id)
        .map_err(|e| anyhow::anyhow!("vault encrypt: {}", e))?;
    let content = format!("{url}\n{encrypted}");
    std::fs::write(dir.join(format!("userdb_{profile_id}.dat")), content)?;
    Ok(())
}

/// Read credentials from the file cache, decrypting the token.
fn load_from_file_cache(profile_id: &str) -> anyhow::Result<(String, String)> {
    let dir = cred_cache_dir()
        .ok_or_else(|| anyhow::anyhow!("cred_cache_dir unavailable"))?;
    let content = std::fs::read_to_string(dir.join(format!("userdb_{profile_id}.dat")))
        .map_err(|e| anyhow::anyhow!("file cache read: {}", e))?;
    let mut lines = content.splitn(2, '\n');
    let url = lines
        .next()
        .ok_or_else(|| anyhow::anyhow!("missing url in file cache"))?
        .to_string();
    let enc = lines
        .next()
        .ok_or_else(|| anyhow::anyhow!("missing token in file cache"))?
        .trim()
        .to_string();
    let env_secret = std::env::var("ENCRYPTION_SECRET").ok();
    let secret = option_env!("ENCRYPTION_SECRET")
        .or(env_secret.as_deref())
        .unwrap_or("4def16e01e298d2a3cb2aec1da2622184af9b0430075bfa090b91bf6f3199598");
    let token = crate::vault::decrypt(&enc, secret, profile_id)
        .map_err(|e| anyhow::anyhow!("vault decrypt file cache: {}", e))?;
    Ok((url, token))
}

/// Store decrypted UserDB credentials.
/// Primary: Encrypted file cache (instant, zero macOS Keychain popups).
/// Fallback: OS keychain.
pub fn store_in_keychain(
    profile_id: &str,
    turso_url: &str,
    turso_token: &str,
) -> anyhow::Result<()> {
    // Primary: encrypted file in app sandbox (AES-256 encrypted at rest, instant <0.1ms)
    let file_res = store_in_file_cache(profile_id, turso_url, turso_token);
    if file_res.is_ok() {
        log::debug!("[creds] Encrypted file cache stored OK for {}", profile_id);
        return Ok(());
    }

    // Fallback: OS keychain only if file cache failed
    log::warn!("[creds] File cache write failed for {} — using OS keychain fallback", profile_id);
    keyring::Entry::new(keyring_service(), &format!("turso_url_{}", profile_id))?
        .set_password(turso_url)?;
    keyring::Entry::new(keyring_service(), &format!("turso_token_{}", profile_id))?
        .set_password(turso_token)?;
    Ok(())
}

/// Load decrypted UserDB credentials.
/// Tries encrypted file cache first (instant <1ms, zero OS Keychain prompts), then OS keychain.
pub fn load_from_keychain(profile_id: &str) -> anyhow::Result<(String, String)> {
    // Primary: encrypted file cache (instant, no OS Keychain popups)
    if let Ok(creds) = load_from_file_cache(profile_id) {
        log::debug!("[creds] File cache hit for {}", profile_id);
        return Ok(creds);
    }

    // Fallback: OS keychain
    let keyring_result = (|| -> anyhow::Result<(String, String)> {
        let url = keyring::Entry::new(keyring_service(), &format!("turso_url_{}", profile_id))?
            .get_password()?;
        let token = keyring::Entry::new(keyring_service(), &format!("turso_token_{}", profile_id))?
            .get_password()?;
        Ok((url, token))
    })();

    if keyring_result.is_ok() {
        log::debug!("[creds] Keychain hit for {}", profile_id);
        return keyring_result;
    }

    load_from_file_cache(profile_id)
        .map_err(|e| anyhow::anyhow!("No cached creds for {}: {}", profile_id, e))
}

/// Public entry point called from setup_app at boot to restore user DB connection.
pub async fn connect_from_keychain_pub(
    state: Arc<AppState>,
    profile_id: &str,
) -> anyhow::Result<()> {
    connect_from_keychain(&state, profile_id).await
}

/// Connect UserDB for a profile.
///
/// Flow:
///   1. Central DB → get (url, encrypted_token, last_provisioned_at) in 1 query
///   2. OS keychain → plaintext token (from a previous login, offline-capable)
///      OR decrypt inline with ENCRYPTION_SECRET:profile_id, save to keychain
///   3. Connect UserDB
///   4. If last_provisioned_at is NULL → run full schema provision (748 stmts)
///      then stamp last_provisioned_at so future connects skip this entirely
///   5. Seed profile row from Central DB if missing (INSERT OR IGNORE)
///   6. Mark profile in ready_profiles session cache — re-switches skip steps 1–5
async fn connect_from_keychain(state: &Arc<AppState>, profile_id: &str) -> anyhow::Result<()> {
    use crate::db::user::UserDb;

    // ── Fast path: profile already fully verified this session ──────────────
    // ready_profiles is populated after first successful connect.
    // Re-switches skip ALL guard queries (Central DB + UserDB seed check).
    let already_ready = state.ready_profiles.read().await.contains(profile_id);
    if already_ready {
        if let Ok(creds) = load_from_keychain(profile_id) {
            log::debug!(
                "Profile {} is ready (cached) — reconnecting only",
                profile_id
            );
            let user_db = UserDb::connect(&creds.0, &creds.1).await?;
            *state.user_db.write().await = Some(user_db);
            return Ok(());
        }
        // Keychain somehow lost — fall through to full path
    }

    let db = state
        .cdb()
        .await
        .map_err(|e| anyhow::anyhow!("Central DB not ready: {}", e))?;

    // ── Step 1 + 2: Keychain (fast path) or Central DB decrypt (slow path) ──
    // Keychain hit: only fetch last_provisioned_at and schema_version from Central DB.
    // Keychain miss: fetch full row (url + encrypted_token + last_provisioned_at + schema_version).
    let (url, token, last_provisioned_at, schema_version) =
        if let Ok(creds) = load_from_keychain(profile_id) {
            log::debug!("UserDB creds from keychain for profile {}", profile_id);
            let (lpa, sv) = db
                .get_provision_status_light(profile_id)
                .await
                .unwrap_or((None, None));
            (creds.0, creds.1, lpa, sv)
        } else {
            log::info!(
                "Keychain miss — fetching full UserDB creds for profile {}",
                profile_id
            );
            let (turso_url, encrypted_token, lpa, sv) = db
                .get_userdb_creds_full(profile_id)
                .await
                .map_err(|e| anyhow::anyhow!("No creds for profile {}: {}", profile_id, e))?;
            let secret = option_env!("ENCRYPTION_SECRET")
                .ok_or_else(|| anyhow::anyhow!("ENCRYPTION_SECRET not baked into binary"))?;
            let plaintext = crate::vault::decrypt(&encrypted_token, secret, profile_id)
                .map_err(|e| anyhow::anyhow!("Decrypt failed for profile {}: {}", profile_id, e))?;
            if let Err(e) = store_in_keychain(profile_id, &turso_url, &plaintext) {
                log::warn!("Keychain save failed for profile {}: {}", profile_id, e);
            }
            (turso_url, plaintext, lpa, sv)
        };

    // ── Step 3: Connect ─────────────────────────────────────────────────────
    let user_db = UserDb::connect(&url, &token).await?;

    // ── Step 4: Provision only if never done (last_provisioned_at IS NULL) ──
    if last_provisioned_at.is_none() {
        log::info!(
            "UserDB never provisioned — running schema for profile {}",
            profile_id
        );
        if let Err(e) = crate::db::provision::provision_user_database(&user_db).await {
            log::warn!("Provision error for profile {}: {}", profile_id, e);
        } else {
            if let Err(e) = db.mark_provisioned(profile_id).await {
                log::warn!(
                    "Failed to mark provisioned for profile {}: {}",
                    profile_id,
                    e
                );
            }
        }
    } else {
        // ── Step 4.5: Lightweight migration if schema is outdated ──
        let current_version = crate::db::schema_version::SCHEMA_VERSION;
        let db_version = schema_version.unwrap_or_default();
        if db_version != current_version {
            log::info!(
                "UserDB schema outdated ({} != {}) — running migrations for profile {}",
                db_version,
                current_version,
                profile_id
            );
            if let Err(e) = crate::db::provision::run_migrations(&user_db).await {
                log::warn!("Migration error for profile {}: {}", profile_id, e);
            } else {
                if let Err(e) = db.update_schema_version(profile_id, current_version).await {
                    log::warn!(
                        "Failed to update schema version for profile {}: {}",
                        profile_id,
                        e
                    );
                }
            }
        }
    }

    // ── Step 5: Sync owner user, AI agents, and profile row to UserDB ────
    {
        let conn = user_db.conn()?;
        let mut check = conn
            .query(
                "SELECT id FROM profiles WHERE id = ?1 LIMIT 1",
                crate::turso_params![profile_id],
            )
            .await;
        let needs_profile_seed = match check.as_mut() {
            Ok(r) => r.next().await.ok().flatten().is_none(),
            Err(_) => true,
        };

        if let Ok(p) = db.get_profile_by_id(profile_id).await {
            let now = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_secs() as i64;

            if needs_profile_seed || last_provisioned_at.is_none() {

                // 1. Seed Owner User
                if let Ok(u) = db.get_user_by_id(&p.user_id).await {
                    let _ = conn
                        .execute(
                            "INSERT OR IGNORE INTO users (
                            id, email, first_name, last_name, profile_picture_url, username,
                            created_at, updated_at
                         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                            crate::turso_params![
                                u.id,
                                u.email,
                                u.first_name,
                                u.last_name,
                                u.profile_picture_url,
                                u.username,
                                now,
                                now
                            ],
                        )
                        .await;
                }
                }

            let current_user_id = crate::license::load_cached_user_id().unwrap_or_default();
            let mut check_team = conn
                .query(
                    "SELECT id FROM team_access WHERE user_id = ?1 LIMIT 1",
                    crate::turso_params![current_user_id],
                )
                .await;
            let needs_team_sync = match check_team.as_mut() {
                Ok(r) => r.next().await.ok().flatten().is_none(),
                Err(_) => true,
            };

            // 1.5 Seed all Team Members (Only sync if missing from local UserDB)
            if needs_team_sync {
                if let Ok(cconn) = db.conn() {
                    if let Ok(mut rows) = cconn.query(
                        "SELECT u.id, u.email, u.first_name, u.last_name, u.profile_picture_url, u.username, tm.role, tm.app_access
                         FROM users u 
                         INNER JOIN team_members tm ON u.id = tm.user_id 
                         WHERE tm.team_id = ?1",
                        crate::turso_params![p.id.clone()],
                    ).await {
                        while let Ok(Some(row)) = rows.next().await {
                            let uid: String = row.get(0).unwrap_or_default();
                            let uemail: String = row.get(1).unwrap_or_default();
                            let ufirst: Option<String> = row.get(2).unwrap_or_default();
                            let ulast: Option<String> = row.get(3).unwrap_or_default();
                            let upic: Option<String> = row.get(4).unwrap_or_default();
                            let uusername: Option<String> = row.get(5).unwrap_or_default();
                            let role: String = row.get(6).unwrap_or_default();
                            let app_access: String = row.get(7).unwrap_or_else(|_| "[]".to_string());
                            
                            let _ = conn.execute(
                                "INSERT OR IGNORE INTO users (
                                    id, email, first_name, last_name, profile_picture_url, username,
                                    created_at, updated_at
                                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                                crate::turso_params![
                                    uid.clone(), uemail, ufirst, ulast, upic, uusername, now, now
                                ]
                            ).await;
                            
                            let _ = conn.execute(
                                "INSERT INTO team_access (id, profile_id, user_id, role, app_access, created_at, updated_at)
                                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                                 ON CONFLICT(id) DO UPDATE SET 
                                    role = excluded.role,
                                    app_access = excluded.app_access,
                                    updated_at = excluded.updated_at",
                                crate::turso_params![
                                    format!("{}-{}", p.id.clone(), uid),
                                    p.id.clone(),
                                    uid,
                                    role,
                                    app_access,
                                    now,
                                    now
                                ]
                            ).await;
                        }
                    }
                }
            }

            if needs_profile_seed || last_provisioned_at.is_none() {
                // 2. Seed AI Agent Users
                let ai_users = vec![
                    ("a1b2c3d4-0001-4000-8000-000000000001", "Claude", "claude@businesskit.io", "https://pbs.twimg.com/profile_images/1950950107937185792/QOfEjFoJ_400x400.jpg"),
                    ("a1b2c3d4-0002-4000-8000-000000000002", "Gemini", "gemini@businesskit.io", "https://pbs.twimg.com/profile_images/1940093473564073984/jiafRcO0_400x400.png"),
                    ("a1b2c3d4-0003-4000-8000-000000000003", "ChatGPT", "chatgpt@businesskit.io", "https://pbs.twimg.com/profile_images/1886916133917487104/dJrir79p_400x400.png"),
                    ("a1b2c3d4-0004-4000-8000-000000000004", "Grok", "grok@businesskit.io", "https://pbs.twimg.com/profile_images/1893219113717342208/Vgg2hEPa_400x400.jpg"),
                ];
                for (ai_id, name, email, pic) in ai_users {
                    let _ = conn.execute(
                        "INSERT OR IGNORE INTO users (
                            id, email, first_name, username, profile_picture_url, created_at, updated_at, is_active
                         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                        crate::turso_params![ai_id, email, name, name.to_lowercase(), pic, now, now, 1],
                    ).await;
                }

                // 3. Upsert Profile
                let _ = conn
                    .execute(
                        "INSERT INTO profiles (id, user_id, slug, title, bio, avatar_url, allocated_plan, plan_allocated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                     ON CONFLICT(id) DO UPDATE SET 
                        user_id = excluded.user_id,
                        slug = excluded.slug,
                        title = excluded.title,
                        bio = excluded.bio,
                        avatar_url = excluded.avatar_url,
                        allocated_plan = excluded.allocated_plan,
                        plan_allocated_at = excluded.plan_allocated_at",
                        crate::turso_params![
                            p.id,
                            p.user_id,
                            p.slug,
                            p.title,
                            p.bio.unwrap_or_default(),
                            p.avatar_url.unwrap_or_default(),
                            p.allocated_plan.clone().unwrap_or_else(|| "FREE".to_string()),
                            p.plan_allocated_at.unwrap_or(0),
                        ],
                    )
                    .await;
                log::info!(
                    "Owner user, AI agents, and Profile row synced in UserDB for {}",
                    profile_id
                );
            }
        }
    }

    // ── Step 6: Mark ready — future re-switches skip all guard queries ───────
    state
        .ready_profiles
        .write()
        .await
        .insert(profile_id.to_string());

    *state.user_db.write().await = Some(user_db);
    Ok(())
}

#[tauri::command]
pub async fn create_new_organization(
    name: String,
    state: State<'_, Arc<AppState>>,
) -> Result<crate::Organization, String> {
    let auth = crate::commands::auth::auth_status()?.ok_or("Not logged in")?;
    let workos_id = auth.user.workos_id;

    let cdb = state.cdb().await?;
    let user_id = cdb
        .get_user_id_by_workos_id(&workos_id)
        .await
        .map_err(|e| e.to_string())?;

    // Check plan limits
    let orgs = cdb
        .get_user_organizations(&user_id)
        .await
        .map_err(|e| e.to_string())?;

    let plan = state.license.read().await.plan.to_uppercase();
    let max_orgs = match plan.as_str() {
        "BUSINESS" => 10,
        "PRO" => 2,
        _ => 1,
    };

    if orgs.len() >= max_orgs {
        return Err(format!(
            "Plan limit reached! You can only have up to {} organization(s) on your current plan.",
            max_orgs
        ));
    }

    let new_org_id = uuid::Uuid::new_v4().to_string();

    let org = cdb
        .create_organization(&new_org_id, &name, &user_id)
        .await
        .map_err(|e| format!("Failed to create organization: {}", e))?;

    Ok(org)
}

#[derive(serde::Serialize)]
pub struct PlanAllocations {
    pub total_slots: usize,
    pub used_slots: usize,
    pub available_slots: usize,
    pub current_plan: String,
}

#[tauri::command]
pub async fn get_plan_allocations(
    state: State<'_, Arc<AppState>>,
) -> Result<PlanAllocations, String> {
    let org = state
        .organization
        .read()
        .await
        .clone()
        .ok_or_else(|| "No organization loaded".to_string())?;

    let cdb = state.cdb().await?;
    let profiles = cdb
        .get_profiles_for_user(&org.owner_user_id)
        .await
        .map_err(|e| e.to_string())?;

    let plan = {
        let lic = state.license.read().await;
        lic.plan.clone()
    };

    let current_plan = plan.to_uppercase();
    let max_premium_slots = match current_plan.as_str() {
        "BUSINESS" => 10,
        "PRO" => 2,
        _ => 1,
    };

    let used_premium_slots = profiles
        .iter()
        .filter(|p| p.allocated_plan.as_deref().unwrap_or("FREE").to_uppercase() == current_plan)
        .count();

    Ok(PlanAllocations {
        total_slots: max_premium_slots,
        used_slots: used_premium_slots,
        available_slots: max_premium_slots.saturating_sub(used_premium_slots),
        current_plan,
    })
}

#[tauri::command]
pub async fn assign_profile_plan(
    profile_id: String,
    target_plan: String,
    state: State<'_, Arc<AppState>>,
) -> Result<crate::Profile, String> {
    let org = state
        .organization
        .read()
        .await
        .clone()
        .ok_or_else(|| "No organization loaded".to_string())?;

    let cdb = state.cdb().await?;
    let profiles = cdb
        .get_profiles_for_user(&org.owner_user_id)
        .await
        .map_err(|e| e.to_string())?;

    let target = target_plan.to_uppercase();

    // Find the profile
    let profile = profiles
        .iter()
        .find(|p| p.id == profile_id)
        .ok_or_else(|| "Profile not found".to_string())?;

    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs() as i64;

    // 30 days = 2592000 seconds
    if let Some(allocated_at) = profile.plan_allocated_at {
        if now - allocated_at < 2592000 {
            return Err("You can only change a profile's plan once every 30 days.".to_string());
        }
    }

    if target != "FREE" {
        // Enforce slot limits
        let plan_from_lic = state.license.read().await.plan.to_uppercase();
        if target != plan_from_lic {
            return Err(
                "You can only allocate slots for your current active subscription.".to_string(),
            );
        }

        let max_slots = match target.as_str() {
            "BUSINESS" => 10,
            "PRO" => 2,
            _ => 1,
        };

        let used_slots = profiles
            .iter()
            .filter(|p| {
                p.id != profile_id
                    && p.allocated_plan.as_deref().unwrap_or("FREE").to_uppercase() == target
            })
            .count();

        if used_slots >= max_slots {
            return Err(format!(
                "No {} slots available. You are using {} of {}.",
                target, used_slots, max_slots
            ));
        }
    }

    let conn = cdb.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE profiles SET allocated_plan = ?1, plan_allocated_at = ?2 WHERE id = ?3",
        crate::turso_params![target.clone(), now, profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    if let Ok(user_db) = state.require_user_db().await {
        if let Ok(uconn) = user_db.conn() {
            let _ = uconn
                .execute(
                    "UPDATE profiles SET allocated_plan = ?1, plan_allocated_at = ?2 WHERE id = ?3",
                    crate::turso_params![target.clone(), now, profile_id.clone()],
                )
                .await;
        }
    }

    cdb.get_profile_by_id(&profile_id)
        .await
        .map_err(|e| e.to_string())
}

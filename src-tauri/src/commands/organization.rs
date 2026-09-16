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
    let auth_session = crate::commands::auth::auth_status_native(&state).await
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
fn parse_trigger_meta(sql: &str) -> Option<(String, String)> {
    let tokens: Vec<&str> = sql.split_whitespace().collect();
    if tokens.len() < 3 {
        return None;
    }
    let mut i = 0;
    if !tokens[i].eq_ignore_ascii_case("CREATE") {
        return None;
    }
    i += 1;
    if i >= tokens.len() || !tokens[i].eq_ignore_ascii_case("TRIGGER") {
        return None;
    }
    i += 1;
    if i + 2 < tokens.len()
        && tokens[i].eq_ignore_ascii_case("IF")
        && tokens[i + 1].eq_ignore_ascii_case("NOT")
        && tokens[i + 2].eq_ignore_ascii_case("EXISTS")
    {
        i += 3;
    }
    if i >= tokens.len() {
        return None;
    }
    let trigger_name = tokens[i].trim_matches('"').trim_matches('`').to_string();
    i += 1;

    // Find "ON"
    while i < tokens.len() && !tokens[i].eq_ignore_ascii_case("ON") {
        i += 1;
    }
    if i >= tokens.len() || i + 1 >= tokens.len() {
        return None;
    }
    i += 1;
    let raw_table = tokens[i];
    let table_name = raw_table
        .split('(')
        .next()?
        .trim_matches('"')
        .trim_matches('`')
        .to_string();

    Some((trigger_name, table_name))
}

fn parse_index_meta(sql: &str) -> Option<(String, String)> {
    let tokens: Vec<&str> = sql.split_whitespace().collect();
    if tokens.len() < 4 {
        return None;
    }

    let mut i = 0;
    if !tokens[i].eq_ignore_ascii_case("CREATE") {
        return None;
    }
    i += 1;
    if i < tokens.len() && tokens[i].eq_ignore_ascii_case("UNIQUE") {
        i += 1;
    }
    if i >= tokens.len() || !tokens[i].eq_ignore_ascii_case("INDEX") {
        return None;
    }
    i += 1;
    if i + 2 < tokens.len()
        && tokens[i].eq_ignore_ascii_case("IF")
        && tokens[i + 1].eq_ignore_ascii_case("NOT")
        && tokens[i + 2].eq_ignore_ascii_case("EXISTS")
    {
        i += 3;
    }
    if i >= tokens.len() {
        return None;
    }
    let index_name = tokens[i].trim_matches('"').trim_matches('`').to_string();
    i += 1;

    // Find "ON"
    while i < tokens.len() && !tokens[i].eq_ignore_ascii_case("ON") {
        i += 1;
    }
    if i >= tokens.len() || i + 1 >= tokens.len() {
        return None;
    }
    i += 1;
    let raw_table = tokens[i];
    let table_part = raw_table
        .split('(')
        .next()?
        .trim_matches('"')
        .trim_matches('`')
        .to_string();

    Some((index_name, table_part))
}

fn parse_table_meta(stmt: &str) -> Option<(&str, &str)> {
    let s = stmt.trim();
    let upper = s.to_uppercase();
    if !upper.starts_with("CREATE TABLE") {
        return None;
    }
    let paren_idx = s.find('(')?;
    let end_paren = s.rfind(')')?;
    if paren_idx >= end_paren {
        return None;
    }
    let before_paren = &s[..paren_idx];
    let tokens: Vec<&str> = before_paren.split_whitespace().collect();
    let name_part = tokens.last()?.trim_matches('"').trim_matches('`');
    let body = &s[paren_idx + 1..end_paren];
    Some((name_part, body))
}

fn parse_view_name(stmt: &str) -> Option<String> {
    let tokens: Vec<&str> = stmt.split_whitespace().collect();
    if tokens.len() < 3 {
        return None;
    }
    let mut i = 0;
    if !tokens[i].eq_ignore_ascii_case("CREATE") {
        return None;
    }
    i += 1;
    if i >= tokens.len() || !tokens[i].eq_ignore_ascii_case("VIEW") {
        return None;
    }
    i += 1;
    if i + 2 < tokens.len()
        && tokens[i].eq_ignore_ascii_case("IF")
        && tokens[i + 1].eq_ignore_ascii_case("NOT")
        && tokens[i + 2].eq_ignore_ascii_case("EXISTS")
    {
        i += 3;
    }
    if i >= tokens.len() {
        return None;
    }
    Some(tokens[i].trim_matches('"').trim_matches('`').to_string())
}

#[tauri::command]
pub async fn get_userdb_status(
    state: State<'_, Arc<AppState>>,
    force: Option<bool>,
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
    if !force.unwrap_or(false) {
        let cache = state.schema_cache.read().await;
        if let Some((data, inserted_at)) = cache.get(&profile_id) {
            if inserted_at.elapsed() < CACHE_TTL {
                return Ok(data.clone());
            }
        }
    }

    let cdb = state.cdb().await.map_err(|e| e.to_string())?;
    let (turso_url, last_provisioned_at, _) = cdb
        .get_url_and_provision_status(&profile_id)
        .await
        .unwrap_or_default();
    drop(cdb);

    let udb = state.user_db.read().await;
    let Some(udb) = udb.as_ref() else {
        return Ok(json!({
            "profile_id": profile_id,
            "turso_url": turso_url,
            "last_provisioned_at": last_provisioned_at,
            "table_count": 0, "expected_table_count": 0, "tables": [],
            "index_count": 0, "expected_index_count": 0, "indexes": [],
            "trigger_count": 0, "expected_trigger_count": 0, "triggers": [],
            "view_count": 0, "expected_view_count": 0, "views": [],
        }));
    };

    let conn = udb.conn().map_err(|e| e.to_string())?;

    // ── Fetch Installed Apps for this Profile from UserDB ─────────────────────
    let mut installed_apps: Vec<String> = vec![];
    if let Ok(mut r) = conn
        .query(
            "SELECT installed FROM profile_apps WHERE profile_id = ?1 LIMIT 1",
            crate::turso_params![profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(row)) = r.next().await {
            let json_str: String = row.get::<String>(0).unwrap_or_else(|_| "[]".into());
            installed_apps = serde_json::from_str(&json_str).unwrap_or_default();
        }
    }

    // ── UNION ALL Query (1 Round-Trip) ────────────────────────────────────────
    let query_sql = r#"
        SELECT type, name, tbl_name
        FROM sqlite_master
        WHERE type IN ('table', 'view', 'trigger', 'index')
          AND name NOT LIKE 'sqlite_%'
          AND name NOT LIKE '_litestream_%'
          AND name NOT LIKE 'cf_%'
        ORDER BY type, name ASC;
    "#;

    let mut existing_table_names: Vec<String> = vec![];
    let mut views: Vec<serde_json::Value> = vec![];
    let mut triggers: Vec<serde_json::Value> = vec![];
    let mut indexes: Vec<serde_json::Value> = vec![];

    if let Ok(mut rows) = conn.query(query_sql, crate::turso_params![]).await {
        while let Ok(Some(row)) = rows.next().await {
            let item_type: String = row.get(0).unwrap_or_default();
            let name: String = row.get(1).unwrap_or_default();
            let tbl_name: String = row.get(2).unwrap_or_default();

            match item_type.as_str() {
                "table" => existing_table_names.push(name),
                "view" => views.push(json!({ "name": name })),
                "trigger" => triggers.push(json!({ "name": name, "table": tbl_name })),
                "index" => {
                    if !name.starts_with("sqlite_autoindex_") {
                        indexes.push(json!({ "name": name, "table": tbl_name }));
                    }
                }
                _ => {}
            }
        }
    }

    // ── Master Registry of All Schema Modules ───────────────────────────────
    let all_known_modules: &[(&str, &[&str])] = &[
        ("core.rs", crate::db::provision::SCHEMA_SQL),
        ("content.rs", crate::db::schema::content::SCHEMA_SQL),
        ("crm.rs", crate::db::schema::crm::SCHEMA_SQL),
        ("email.rs", crate::db::schema::email::SCHEMA_SQL),
        ("links.rs", crate::db::schema::links::SCHEMA_SQL),
        ("pages.rs", crate::db::schema::pages::SCHEMA_SQL),
        ("products.rs", crate::db::schema::products::SCHEMA_SQL),
        ("product_triggers.rs", crate::db::schema::product_triggers::SCHEMA_SQL),
        ("shop.rs", crate::db::schema::shop::SHOP_SCHEMA),
        ("shop-ops.rs", crate::db::schema::shop_ops::SHOP_OPS_SCHEMA),
        ("tax.rs", crate::db::schema::tax::TAX_SCHEMA),
        ("accounts.rs", crate::db::schema::accounts::ACCOUNTS_SCHEMA),
        ("payroll.rs", crate::db::schema::payroll::PAYROLL_SCHEMA),
        ("chat-agent.rs", crate::db::schema::chat_agent::SCHEMA_SQL),
        ("social.rs", crate::db::schema::social::SCHEMA_SQL),
        ("community.rs", crate::db::schema::community::SCHEMA_SQL),
        ("community_triggers.rs", crate::db::schema::community_triggers::SCHEMA_SQL),
        ("agents.rs", crate::db::schema::agents::SCHEMA_SQL),
        ("gsc.rs", crate::db::schema::gsc::SCHEMA_SQL),
        ("feedback.rs", crate::db::schema::feedback::SCHEMA_SQL),
        ("review.rs", crate::db::schema::review::SCHEMA_SQL),
        ("ads.rs", crate::db::schema::ads::SCHEMA_SQL),
        ("affiliate.rs", crate::db::schema::affiliate::SCHEMA_SQL),
        ("forms.rs", crate::db::schema::forms::SCHEMA_SQL),
        ("jobs.rs", crate::db::schema::jobs::SCHEMA_SQL),
    ];

    let mut table_to_module = std::collections::HashMap::new();
    let mut index_to_module = std::collections::HashMap::new();
    let mut trigger_to_module = std::collections::HashMap::new();
    let mut view_to_module = std::collections::HashMap::new();

    for (mod_name, schema) in all_known_modules {
        for stmt in *schema {
            if let Some((tbl_name, _)) = parse_table_meta(stmt) {
                table_to_module.insert(tbl_name.to_lowercase(), *mod_name);
            } else if let Some((idx_name, _)) = parse_index_meta(stmt) {
                index_to_module.insert(idx_name.to_lowercase(), *mod_name);
            } else if let Some((trg_name, _)) = parse_trigger_meta(stmt) {
                trigger_to_module.insert(trg_name.to_lowercase(), *mod_name);
            } else if let Some(v_name) = parse_view_name(stmt) {
                view_to_module.insert(v_name.to_lowercase(), *mod_name);
            }
        }
    }

    // ── Build Active Expected Schema Statements (Core + Installed Apps) ──────
    let mut active_modules: Vec<(&str, &[&str])> = vec![
        ("core.rs", crate::db::provision::SCHEMA_SQL),
        ("content.rs", crate::db::schema::content::SCHEMA_SQL),
        ("crm.rs", crate::db::schema::crm::SCHEMA_SQL),
        ("email.rs", crate::db::schema::email::SCHEMA_SQL),
        ("links.rs", crate::db::schema::links::SCHEMA_SQL),
        ("pages.rs", crate::db::schema::pages::SCHEMA_SQL),
        ("products.rs", crate::db::schema::products::SCHEMA_SQL),
        ("product_triggers.rs", crate::db::schema::product_triggers::SCHEMA_SQL),
    ];

    for app in &installed_apps {
        match app.as_str() {
            "shop" => {
                active_modules.push(("shop.rs", crate::db::schema::shop::SHOP_SCHEMA));
                active_modules.push(("shop-ops.rs", crate::db::schema::shop_ops::SHOP_OPS_SCHEMA));
            }
            "tax" => active_modules.push(("tax.rs", crate::db::schema::tax::TAX_SCHEMA)),
            "accounts" => active_modules.push(("accounts.rs", crate::db::schema::accounts::ACCOUNTS_SCHEMA)),
            "payroll" => active_modules.push(("payroll.rs", crate::db::schema::payroll::PAYROLL_SCHEMA)),
            "chat" | "chat-agent" | "chat_agent" => active_modules.push(("chat-agent.rs", crate::db::schema::chat_agent::SCHEMA_SQL)),
            "social" => active_modules.push(("social.rs", crate::db::schema::social::SCHEMA_SQL)),
            "community" => {
                active_modules.push(("community.rs", crate::db::schema::community::SCHEMA_SQL));
                active_modules.push(("community_triggers.rs", crate::db::schema::community_triggers::SCHEMA_SQL));
            }
            "agents" => active_modules.push(("agents.rs", crate::db::schema::agents::SCHEMA_SQL)),
            "gsc" => active_modules.push(("gsc.rs", crate::db::schema::gsc::SCHEMA_SQL)),
            "feedback" => active_modules.push(("feedback.rs", crate::db::schema::feedback::SCHEMA_SQL)),
            "review" => active_modules.push(("review.rs", crate::db::schema::review::SCHEMA_SQL)),
            "ads" => active_modules.push(("ads.rs", crate::db::schema::ads::SCHEMA_SQL)),
            "affiliate" => active_modules.push(("affiliate.rs", crate::db::schema::affiliate::SCHEMA_SQL)),
            "forms" => active_modules.push(("forms.rs", crate::db::schema::forms::SCHEMA_SQL)),
            "jobs" => active_modules.push(("jobs.rs", crate::db::schema::jobs::SCHEMA_SQL)),
            _ => {}
        }
    }

    // ── Parse expected schemas ──────────────────────────────────────────────
    let mut expected_tables = std::collections::HashMap::new();
    let mut expected_views = 0;
    for (mod_name, schema) in &active_modules {
        for stmt in *schema {
            if let Some((name_part, body)) = parse_table_meta(stmt) {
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
                            current_item.pop();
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

                expected_tables.insert(name_part.to_string(), (expected_cols, *mod_name));
            } else if parse_view_name(stmt).is_some() {
                expected_views += 1;
            }
        }
    }

    // ── Build Detailed Trigger Map & Status ───────────────────────────────────
    let mut expected_trigger_map = std::collections::HashMap::new();
    for (mod_name, schema) in &active_modules {
        for sql in *schema {
            if let Some((t_name, tbl)) = parse_trigger_meta(sql) {
                expected_trigger_map.insert(t_name.to_lowercase(), (t_name, tbl, *mod_name));
            }
        }
    }

    let existing_trigger_map: std::collections::HashMap<String, String> = triggers
        .iter()
        .filter_map(|t| {
            let n = t["name"].as_str()?.to_string();
            let tbl = t["table"].as_str().unwrap_or("").to_string();
            Some((n.to_lowercase(), tbl))
        })
        .collect();

    let mut detailed_triggers: Vec<serde_json::Value> = vec![];
    for (t_lower, (t_name, tbl, mod_name)) in &expected_trigger_map {
        let exists = existing_trigger_map.contains_key(t_lower);
        detailed_triggers.push(serde_json::json!({
            "name": t_name,
            "table": tbl,
            "module": mod_name,
            "exists": exists,
        }));
    }
    for (ex_lower, ex_tbl) in &existing_trigger_map {
        if !expected_trigger_map.contains_key(ex_lower) {
            let mod_name = trigger_to_module.get(ex_lower).copied().unwrap_or("Other");
            detailed_triggers.push(serde_json::json!({
                "name": ex_lower,
                "table": ex_tbl,
                "module": mod_name,
                "exists": true,
            }));
        }
    }
    detailed_triggers.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));

    // ── Build Detailed Index Map & Status ─────────────────────────────────────
    let mut expected_index_map = std::collections::HashMap::new();
    for (mod_name, schema) in &active_modules {
        for sql in *schema {
            if let Some((idx_name, tbl)) = parse_index_meta(sql) {
                expected_index_map.insert(idx_name.to_lowercase(), (idx_name, tbl, *mod_name));
            }
        }
    }

    let existing_index_map: std::collections::HashMap<String, String> = indexes
        .iter()
        .filter_map(|i| {
            let n = i["name"].as_str()?.to_string();
            let tbl = i["table"].as_str().unwrap_or("").to_string();
            Some((n.to_lowercase(), tbl))
        })
        .collect();

    let mut detailed_indexes: Vec<serde_json::Value> = vec![];
    for (idx_lower, (idx_name, tbl, mod_name)) in &expected_index_map {
        let exists = existing_index_map.contains_key(idx_lower);
        detailed_indexes.push(serde_json::json!({
            "name": idx_name,
            "table": tbl,
            "module": mod_name,
            "exists": exists,
        }));
    }
    for (ex_lower, ex_tbl) in &existing_index_map {
        if !expected_index_map.contains_key(ex_lower) {
            let mod_name = index_to_module.get(ex_lower).copied().unwrap_or("Other");
            detailed_indexes.push(serde_json::json!({
                "name": ex_lower,
                "table": ex_tbl,
                "module": mod_name,
                "exists": true,
            }));
        }
    }
    detailed_indexes.sort_by(|a, b| a["name"].as_str().cmp(&b["name"].as_str()));

    // ── Build Detailed Views List ─────────────────────────────────────────────
    let mut detailed_views: Vec<serde_json::Value> = vec![];
    for v in &views {
        let name = v["name"].as_str().unwrap_or("");
        let mod_name = view_to_module.get(&name.to_lowercase()).copied().unwrap_or("Other");
        detailed_views.push(serde_json::json!({
            "name": name,
            "module": mod_name,
        }));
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
        let (expected_cols, mod_name) = expected_tables
            .get(&t)
            .copied()
            .unwrap_or_else(|| {
                let m = table_to_module.get(&t.to_lowercase()).copied().unwrap_or("Other");
                (0, m)
            });

        if exists {
            let (cols, rows) = queried_details.get(&t).cloned().unwrap_or((0, 0));
            table_details.push(serde_json::json!({
                "name": t, "module": mod_name, "exists": true,
                "rowCount": rows, "colCount": cols, "expectedCols": expected_cols
            }));
        } else {
            table_details.push(serde_json::json!({
                "name": t, "module": mod_name, "exists": false,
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
        "index_count": existing_index_map.len(),
        "expected_index_count": expected_index_map.len(),
        "indexes": detailed_indexes,
        "trigger_count": existing_trigger_map.len(),
        "expected_trigger_count": expected_trigger_map.len(),
        "triggers": detailed_triggers,
        "view_count": views.len(),
        "expected_view_count": expected_views,
        "views": detailed_views,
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
    match db.get_provision_status_light(&profile_id).await {
        Ok((lpa, _)) => Ok(json!({ "has_userdb": true, "last_provisioned_at": lpa })),
        Err(_) => Ok(json!({ "has_userdb": false, "last_provisioned_at": None::<i64> })),
    }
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

/// Run pending schema migrations manually on active UserDB.
#[tauri::command]
pub async fn provision_migrations_now(state: State<'_, Arc<AppState>>) -> Result<String, String> {
    let profile_id = state
        .active_profile_id
        .read()
        .await
        .clone()
        .ok_or("No active profile selected")?;

    let udb_guard = state.user_db.read().await;
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;

    let (newly_added, already_existed) = crate::db::provision::run_migrations(udb)
        .await
        .map_err(|e| e.to_string())?;

    // Invalidate schema cache so status page shows updated counts
    state.schema_cache.write().await.remove(&profile_id);

    let total = newly_added + already_existed;
    if total > 0 {
        if newly_added > 0 && already_existed > 0 {
            Ok(format!(
                "Processed {} migration(s) for profile {} ({} new column(s) added, {} already existed in schema DDL)",
                total, profile_id, newly_added, already_existed
            ))
        } else if newly_added > 0 {
            Ok(format!(
                "Successfully added {} new column(s) via migration for profile {}",
                newly_added, profile_id
            ))
        } else {
            Ok(format!(
                "Processed {} migration(s) for profile {} — all {} column(s) were already present in table DDL",
                already_existed, profile_id, already_existed
            ))
        }
    } else {
        Ok(format!(
            "All schema migrations are up to date for profile {}",
            profile_id
        ))
    }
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

/// Drop and recreate triggers for a specific schema module, or all triggers.
#[tauri::command]
pub async fn recreate_user_triggers(
    state: State<'_, Arc<AppState>>,
    group: Option<String>,
) -> Result<String, String> {
    let profile_id = state
        .active_profile_id
        .read()
        .await
        .clone()
        .ok_or("No active profile selected")?;

    let udb_guard = state.user_db.read().await;
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;
    let conn = udb.conn().map_err(|e| e.to_string())?;

    let target_group = group.as_deref().unwrap_or("all");

    let stmts_to_run: Vec<&'static str> = match target_group.to_lowercase().as_str() {
        "content" => crate::db::schema::content::SCHEMA_SQL
            .iter()
            .filter(|s| s.trim().starts_with("CREATE TRIGGER") || s.trim().starts_with("DROP TRIGGER"))
            .copied()
            .collect(),
        "product_triggers" | "products" => crate::db::schema::product_triggers::SCHEMA_SQL
            .iter()
            .filter(|s| s.trim().starts_with("CREATE TRIGGER") || s.trim().starts_with("DROP TRIGGER"))
            .copied()
            .collect(),
        "email" => crate::db::schema::email::SCHEMA_SQL
            .iter()
            .filter(|s| s.trim().starts_with("CREATE TRIGGER") || s.trim().starts_with("DROP TRIGGER"))
            .copied()
            .collect(),
        "forms" => crate::db::schema::forms::SCHEMA_SQL
            .iter()
            .filter(|s| s.trim().starts_with("CREATE TRIGGER") || s.trim().starts_with("DROP TRIGGER"))
            .copied()
            .collect(),
        "jobs" => crate::db::schema::jobs::SCHEMA_SQL
            .iter()
            .filter(|s| s.trim().starts_with("CREATE TRIGGER") || s.trim().starts_with("DROP TRIGGER"))
            .copied()
            .collect(),
        "gsc" => crate::db::schema::gsc::SCHEMA_SQL
            .iter()
            .filter(|s| s.trim().starts_with("CREATE TRIGGER") || s.trim().starts_with("DROP TRIGGER"))
            .copied()
            .collect(),
        "community" | "community_triggers" => crate::db::schema::community_triggers::SCHEMA_SQL
            .iter()
            .chain(crate::db::schema::community::SCHEMA_SQL.iter())
            .filter(|s| s.trim().starts_with("CREATE TRIGGER") || s.trim().starts_with("DROP TRIGGER"))
            .copied()
            .collect(),
        _ => crate::db::provision::get_all_schema_sql()
            .into_iter()
            .filter(|s| s.trim().starts_with("CREATE TRIGGER") || s.trim().starts_with("DROP TRIGGER"))
            .collect(),
    };

    let count = stmts_to_run.iter().filter(|s| s.trim().starts_with("CREATE TRIGGER")).count();

    // Drop triggers first
    for stmt in &stmts_to_run {
        if let Some((t_name, _)) = parse_trigger_meta(stmt) {
            let drop_sql = format!("DROP TRIGGER IF EXISTS \"{}\"", t_name);
            let _ = conn.execute(&drop_sql, crate::turso_params![]).await;
        }
    }

    // Execute CREATE statements directly via execute_statements
    conn.execute_statements(&stmts_to_run)
        .await
        .map_err(|e| format!("Failed to recreate triggers: {}", e))?;

    // Invalidate schema cache
    state.schema_cache.write().await.remove(&profile_id);

    Ok(format!(
        "Successfully recreated {} trigger(s) for {} (profile: {})",
        count, target_group, profile_id
    ))
}

/// Drop and recreate a single trigger by name.
#[tauri::command]
pub async fn recreate_single_trigger(
    state: State<'_, Arc<AppState>>,
    trigger_name: String,
) -> Result<String, String> {
    if !trigger_name
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '_')
    {
        return Err("Invalid trigger name".into());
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

    // Find the CREATE TRIGGER definition in all schemas
    let mut found_stmt = None;
    for stmt in crate::db::provision::get_all_schema_sql() {
        let s = stmt.trim();
        if s.starts_with("CREATE TRIGGER") {
            if let Some((name, _)) = parse_trigger_meta(s) {
                if name.eq_ignore_ascii_case(&trigger_name) {
                    found_stmt = Some(s);
                    break;
                }
            }
        }
    }

    let create_sql = found_stmt.ok_or_else(|| format!("Trigger {} not found in schema definitions", trigger_name))?;

    // First drop the trigger
    let drop_sql = format!("DROP TRIGGER IF EXISTS \"{}\"", trigger_name);
    conn.execute(&drop_sql, crate::turso_params![])
        .await
        .map_err(|e| e.to_string())?;

    // Create the trigger
    conn.execute(create_sql, crate::turso_params![])
        .await
        .map_err(|e| format!("Failed to create trigger: {}", e))?;

    // Invalidate schema cache
    state.schema_cache.write().await.remove(&profile_id);

    Ok(format!("Trigger {} recreated successfully", trigger_name))
}

/// License-exempt — needed to show org info even if license is queried.
#[tauri::command]
pub async fn get_organization(
    state: State<'_, Arc<AppState>>,
) -> Result<Option<Organization>, String> {
    // 1. If we have an active profile, always prioritize its organization
    if let Some(ref prof_id) = *state.active_profile_id.read().await {
        if let Ok(db) = state.cdb().await {
            if let Ok(profile) = db.get_profile_by_id(prof_id).await {
                if let Some(ref org_id) = profile.organization_id {
                    if let Ok(org) = db.get_organization_by_id(org_id).await {
                        *state.organization.write().await = Some(org.clone());
                        return Ok(Some(org));
                    }
                }
            }
        }
    }

    let mut org = state.organization.read().await.clone();

    if org.is_none() {
        let auth_info = crate::commands::auth::auth_status_native(&state).await.ok().flatten();
        let workos_id = auth_info.as_ref().map(|a| a.user.workos_id.clone());
        let cached_uid = crate::license::load_cached_user_id();

        let mut users_id = String::new();
        if let Some(ref w_id) = workos_id {
            if let Ok(db) = state.cdb().await {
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

        if !users_id.is_empty() {
            if let Ok(db) = state.cdb().await {
                if let Ok(orgs) = db.get_user_and_invited_organizations(&users_id).await {
                    if let Some(fetched) = orgs.into_iter().next() {
                        *state.organization.write().await = Some(fetched.clone());
                        org = Some(fetched);
                    }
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

    // 1. Get current authenticated session (or cached user_id)
    let auth_info = crate::commands::auth::auth_status_native(&state).await.ok().flatten();
    let cached_uid = crate::license::load_cached_user_id();

    // 2. Resolve internal users.id (UUID)
    let mut users_id = String::new();
    if let Some(ref auth) = auth_info {
        if !auth.user.id.is_empty() && !auth.user.id.starts_with("user_") {
            users_id = auth.user.id.clone();
            crate::license::save_user_id(&users_id);
        } else if let Ok(res_id) = db.get_user_id_by_workos_id(&auth.user.workos_id).await {
            users_id = res_id.clone();
            crate::license::save_user_id(&res_id);
        }
    }

    if users_id.is_empty() {
        if let Some(ref c_id) = cached_uid {
            if c_id.starts_with("user_") {
                if let Ok(res_id) = db.get_user_id_by_workos_id(c_id).await {
                    users_id = res_id;
                }
            } else {
                users_id = c_id.clone();
            }
        }
    }

    if users_id.is_empty() {
        return Err("Not authenticated".to_string());
    }

    // 3. Resolve active organization for user (self-healing)
    let active_org = state.require_organization().await.ok();
    let org_id = match active_org {
        Some(ref o) => o.id.clone(),
        None => "".to_string(),
    };

    // 4. Fetch profiles for organization and team invites
    let mut profiles = Vec::new();
    if !org_id.is_empty() {
        if let Ok(p_list) = db.get_profiles_for_org_and_invites(&org_id, &users_id).await {
            profiles = p_list;
        }
    }

    if profiles.is_empty() && org_id.is_empty() {
        if let Ok(user_p_list) = db.get_profiles_for_user(&users_id).await {
            profiles = user_p_list;
        }
    }

    Ok(profiles)
}

/// Returns all organizations for the current user.
#[tauri::command]
pub async fn get_user_organizations(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<Organization>, String> {
    let auth_info =
        crate::commands::auth::auth_status_native(&state).await?.ok_or_else(|| "Not authenticated".to_string())?;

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
        crate::commands::auth::auth_status_native(&state).await?.ok_or_else(|| "Not authenticated".to_string())?;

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

    // Best-effort: verify profile exists in Central DB and synchronize organization & license.
    if let Ok(db) = state.cdb().await {
        if let Ok(profile) = db.get_profile_by_id(&profile_id).await {
            // 1. Always synchronize active organization if profile has organization_id
            if let Some(ref org_id) = profile.organization_id {
                if let Ok(org) = db.get_organization_by_id(org_id).await {
                    if let Ok(license) = db.get_license_status(&org.owner_user_id).await {
                        *state.license.write().await = license;
                    }
                    *state.organization.write().await = Some(org.clone());
                    log::info!(
                        "Synchronized active organization to {} ({}) for profile {}",
                        org_id,
                        org.name,
                        profile_id
                    );
                }
            } else {
                let user_id = state.get_current_user_id().await;
                if let Ok(license) = db.get_license_status(&user_id).await {
                    *state.license.write().await = license;
                }
            }

            // 2. If profile has a custom allocated plan (e.g. PRO/BUSINESS), override license status
            let prof_plan = profile
                .allocated_plan
                .as_deref()
                .unwrap_or("FREE")
                .trim()
                .to_uppercase();

            if prof_plan != "FREE" && !prof_plan.is_empty() {
                let now = chrono::Utc::now().timestamp();
                *state.license.write().await = crate::LicenseStatus {
                    status: "active".to_string(),
                    plan: prof_plan.clone(),
                    expires_at: None,
                    checked_at: now,
                    grace_until: None,
                };
            }
        } else {
            log::warn!(
                "switch_project: profile {} not found in Central DB",
                profile_id
            );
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

    let org = state.require_organization().await?;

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
        .map_err(|e| {
            let err_str = e.to_string();
            if err_str.contains("UNIQUE constraint failed") && err_str.contains("profiles.slug") {
                "Username Taken".to_string()
            } else {
                err_str
            }
        })?;

    Ok(profile)
}

/// Connect to the user's Turso DB using provided credentials.
/// Tests connection and saves credentials in Central DB & keychain for the target profile.
/// License-exempt — needed during initial setup. Provisioning is done on /status.
#[tauri::command]
pub async fn connect_user_db(
    turso_url: String,
    turso_token: String,
    org_id: String,
    profile_id: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    use crate::db::user::UserDb;

    let raw_url = turso_url.trim().to_string();
    let clean_token = turso_token.trim().to_string();

    // Test the connection & verify write permissions
    let conn = crate::db::turso::TursoConn::new(&raw_url, &clean_token);
    conn.execute("CREATE TABLE IF NOT EXISTS _bk_write_test (id INTEGER)", vec![])
        .await
        .map_err(|e| {
            format!(
                "Database connection test failed (write permission required): {}",
                e
            )
        })?;
    conn.execute("DROP TABLE IF EXISTS _bk_write_test", vec![])
        .await
        .ok();

    let user_db = UserDb::connect(&raw_url, &clean_token)
        .await
        .map_err(|e| format!("Failed to connect to UserDB: {}", e))?;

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

    let secret = crate::commands::settings::get_secret();

    // Determine target profile ID (must be a valid profile ID, never fallback to org_id)
    let active_prof = state.active_profile_id.read().await.clone();
    let target_id = profile_id
        .filter(|s| !s.trim().is_empty())
        .or(active_prof)
        .ok_or_else(|| "Profile ID is required to connect UserDB (cannot use Org ID)".to_string())?;

    // Verify target profile exists in Central DB
    let _ = db_guard
        .get_profile_by_id(&target_id)
        .await
        .map_err(|_| format!("Profile not found in Central DB: {}", target_id))?;

    // Save credentials specifically for this target profile
    let _ = store_in_keychain(&target_id, &raw_url, &clean_token);

    if let Ok(encrypted) = crate::vault::encrypt(&clean_token, &secret, &target_id) {
        let _ = db_guard.update_userdb_creds(&target_id, &raw_url, &encrypted).await;
    }

    *state.active_profile_id.write().await = Some(target_id.clone());

    drop(db_guard);

    *state.user_db.write().await = Some(user_db);
    *state.license.write().await = license;
    *state.organization.write().await = Some(org.clone());

    crate::license::save_user_id(&org.owner_user_id);

    log::info!("Connected to UserDB for target profile: {}", target_id);
    Ok(())
}

// ── Credential cache ─────────────────────────────────────────────────────────
// macOS: OS keychain (primary) + encrypted file (backup)
// iOS / Android: file-based cache in app sandbox with robust fallback dirs
// Both are tried on write; either hit on read is accepted.

/// Returns list of potential cross-platform credential cache directories.
pub fn get_cred_cache_dirs() -> Vec<std::path::PathBuf> {
    let mut dirs = Vec::new();
    if let Some(d) = dirs::data_local_dir() {
        dirs.push(d.join("businesskit").join("creds"));
    }
    if let Some(d) = dirs::data_dir() {
        dirs.push(d.join("businesskit").join("creds"));
    }
    if let Ok(home) = std::env::var("HOME") {
        dirs.push(std::path::PathBuf::from(&home).join(".businesskit").join("creds"));
    }
    // Android application sandbox paths
    dirs.push(std::path::PathBuf::from("/data/data/io.businesskit.desktop/files/creds"));
    dirs.push(std::path::PathBuf::from("/data/data/io.businesskit.desktop.debug/files/creds"));
    dirs.push(std::path::PathBuf::from("/data/user/0/io.businesskit.desktop/files/creds"));
    dirs.push(std::path::PathBuf::from("/data/user/0/io.businesskit.desktop.debug/files/creds"));
    // System temp fallback (accessible in all environments)
    dirs.push(std::env::temp_dir().join("businesskit_creds"));
    dirs
}

/// Write credentials to the file cache, encrypting the token at rest.
pub fn store_in_file_cache(profile_id: &str, url: &str, token: &str) -> anyhow::Result<()> {
    let secret = crate::commands::settings::get_secret();
    let encrypted = crate::vault::encrypt(token, &secret, profile_id)
        .map_err(|e| anyhow::anyhow!("vault encrypt: {}", e))?;
    let content = format!("{url}\n{encrypted}");

    let mut written = false;
    let mut last_err = None;

    for dir in get_cred_cache_dirs() {
        let _ = crate::license::ensure_secure_dir(&dir);
        let file_path = dir.join(format!("userdb_{profile_id}.dat"));
        match crate::license::write_secure_file(&file_path, &content) {
            Ok(_) => {
                written = true;
            }
            Err(e) => {
                last_err = Some(anyhow::anyhow!("write({:?}): {}", file_path, e));
            }
        }
    }

    if written {
        Ok(())
    } else {
        Err(last_err.unwrap_or_else(|| anyhow::anyhow!("No writable credential cache directory available")))
    }
}

/// Read credentials from the file cache, decrypting the token.
pub fn load_from_file_cache(profile_id: &str) -> anyhow::Result<(String, String)> {
    let secret = crate::commands::settings::get_secret();

    for dir in get_cred_cache_dirs() {
        let file_path = dir.join(format!("userdb_{profile_id}.dat"));
        if let Ok(content) = std::fs::read_to_string(&file_path) {
            let mut lines = content.splitn(2, '\n');
            let url = match lines.next() {
                Some(u) if !u.trim().is_empty() => u.trim().to_string(),
                _ => continue,
            };
            let enc = match lines.next() {
                Some(e) if !e.trim().is_empty() => e.trim().to_string(),
                _ => continue,
            };
            if let Ok(token) = crate::vault::decrypt(&enc, &secret, profile_id) {
                return Ok((url, token));
            }
        }
    }
    Err(anyhow::anyhow!("No cached credentials found for profile {}", profile_id))
}

pub fn store_in_keychain(
    profile_id: &str,
    turso_url: &str,
    turso_token: &str,
) -> anyhow::Result<()> {
    store_in_file_cache(profile_id, turso_url, turso_token)
}

pub fn load_from_keychain(profile_id: &str) -> anyhow::Result<(String, String)> {
    load_from_file_cache(profile_id)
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
    }

    let db = state
        .cdb()
        .await
        .map_err(|e| anyhow::anyhow!("Central DB not ready: {}", e))?;

    // ── Step 1 + 2: Keychain (fast path) or Central DB decrypt (slow path) ──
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
            let secret = crate::commands::settings::get_secret();
            let plaintext = crate::vault::decrypt(&encrypted_token, &secret, profile_id)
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
                    ("a1b2c3d4-0005-4000-8000-000000000005", "AI Agents", "ai-agent@businesskit.io", "https://pbs.twimg.com/profile_images/1798110641414443008/XP8gyBaY_400x400.jpg"),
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
                        "INSERT INTO profiles (id, user_id, slug, title, bio, avatar_url, allocated_plan, plan_allocated_at, home_page, enabled_categories)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, '/home', '[\"all\", \"links\", \"about\"]')
                     ON CONFLICT(id) DO UPDATE SET 
                        user_id = excluded.user_id,
                        slug = excluded.slug,
                        title = excluded.title,
                        bio = excluded.bio,
                        avatar_url = excluded.avatar_url,
                        allocated_plan = excluded.allocated_plan,
                        plan_allocated_at = excluded.plan_allocated_at,
                        home_page = COALESCE(profiles.home_page, '/home'),
                        enabled_categories = COALESCE(profiles.enabled_categories, '[\"all\", \"links\", \"about\"]')",
                        crate::turso_params![
                            p.id.clone(),
                            p.user_id.clone(),
                            p.slug.clone(),
                            p.title.clone(),
                            p.bio.clone().unwrap_or_default(),
                            p.avatar_url.clone().unwrap_or_default(),
                            p.allocated_plan.clone().unwrap_or_else(|| "FREE".to_string()),
                            p.plan_allocated_at.unwrap_or(0),
                        ],
                    )
                    .await;

                // 4. Preseed Home Page
                let _ = conn
                    .execute(
                        "INSERT OR IGNORE INTO pages (
                            id, profile_id, user_id, slug, title, excerpt,
                            nav_active, menu_active, footer_active, published,
                            sections, faq, created_at, updated_at
                         ) VALUES (?1, ?2, ?3, 'home', 'Home', 'Welcome to my website', 1, 1, 1, 1, '[]', '[]', ?4, ?4)",
                        crate::turso_params![
                            format!("page-home-{}", p.id),
                            p.id.clone(),
                            p.user_id.clone(),
                            now,
                        ],
                    )
                    .await;

                log::info!(
                    "Owner user, AI agents, Profile, and Home page synced in UserDB for {}",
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
    let auth = crate::commands::auth::auth_status_native(&state).await?.ok_or("Not logged in")?;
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
    // Ensure active profile's organization is prioritized
    if let Some(ref prof_id) = *state.active_profile_id.read().await {
        if let Ok(db) = state.cdb().await {
            if let Ok(profile) = db.get_profile_by_id(prof_id).await {
                if let Some(ref org_id) = profile.organization_id {
                    if let Ok(org) = db.get_organization_by_id(org_id).await {
                        *state.organization.write().await = Some(org.clone());
                    }
                }
            }
        }
    }

    let org = state
        .organization
        .read()
        .await
        .clone()
        .ok_or_else(|| "No organization loaded".to_string())?;

    let cdb = state.cdb().await?;
    let mut profiles = cdb
        .get_profiles_for_org(&org.id)
        .await
        .unwrap_or_default();

    if profiles.is_empty() {
        profiles = cdb
            .get_profiles_for_user(&org.owner_user_id)
            .await
            .unwrap_or_default()
            .into_iter()
            .filter(|p| p.organization_id.as_deref() == Some(&org.id) || p.organization_id.is_none())
            .collect();
    }

    let lic = if let Ok(l) = cdb.get_license_status(&org.owner_user_id).await {
        l
    } else {
        state.license.read().await.clone()
    };

    let plan = if lic.plan.to_uppercase() != "FREE" && !lic.plan.is_empty() {
        lic.plan.clone()
    } else if let Some(ref p) = org.plan {
        let p_upper = p.trim().to_uppercase();
        if !p_upper.is_empty() && p_upper != "STARTER" && p_upper != "FREE" {
            p_upper
        } else {
            "FREE".to_string()
        }
    } else {
        "FREE".to_string()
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
    let cdb = state.cdb().await?;

    let profile = cdb
        .get_profile_by_id(&profile_id)
        .await
        .map_err(|e| format!("Profile not found: {}", e))?;

    let org = if let Some(ref org_id) = profile.organization_id {
        cdb.get_organization_by_id(org_id)
            .await
            .map_err(|e| format!("Organization not found: {}", e))?
    } else {
        state
            .organization
            .read()
            .await
            .clone()
            .ok_or_else(|| "No organization loaded".to_string())?
    };

    let mut profiles = cdb
        .get_profiles_for_org(&org.id)
        .await
        .unwrap_or_default();

    if profiles.is_empty() {
        profiles = cdb
            .get_profiles_for_user(&org.owner_user_id)
            .await
            .map_err(|e| e.to_string())?
            .into_iter()
            .filter(|p| p.organization_id.as_deref() == Some(&org.id) || p.organization_id.is_none())
            .collect();
    }

    let target = target_plan.to_uppercase();
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs() as i64;

    let current_prof_plan = profile.allocated_plan.as_deref().unwrap_or("FREE").to_uppercase();
    if current_prof_plan != "FREE" && target == "FREE" {
        if let Some(allocated_at) = profile.plan_allocated_at {
            if allocated_at > 0 && now - allocated_at < 2592000 {
                return Err("You can only change a profile's plan once every 30 days.".to_string());
            }
        }
    }

    if target != "FREE" {
        let lic = cdb.get_license_status(&org.owner_user_id).await.ok();
        let lic_plan = lic.as_ref().map(|l| l.plan.as_str()).unwrap_or("").to_uppercase();
        let org_plan_str = org.plan.as_deref().unwrap_or("").to_uppercase();
        let effective_tier = if lic_plan != "FREE" && !lic_plan.is_empty() {
            lic_plan
        } else if !org_plan_str.is_empty() && org_plan_str != "STARTER" && org_plan_str != "FREE" {
            org_plan_str
        } else {
            state.license.read().await.plan.to_uppercase()
        };

        if target != effective_tier && effective_tier != "FREE" {
            return Err(
                format!("You can only allocate slots for your current active subscription ({}).", effective_tier)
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

    if state.active_profile_id.read().await.as_deref() == Some(&profile_id) {
        if let Ok(fresh_lic) = cdb.get_license_status(&org.owner_user_id).await {
            *state.license.write().await = fresh_lic;
        }
    }

    cdb.get_profile_by_id(&profile_id)
        .await
        .map_err(|e| e.to_string())
}

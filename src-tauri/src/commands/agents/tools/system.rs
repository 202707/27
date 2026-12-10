// src-tauri/src/commands/agents/tools/system.rs
//
// WHAT:  AI Agent tools for System diagnostics, DB schema repair, and deploy fallback.
//
// HOW:   Accepts `ToolCtx` containing strictly `&TursoConn` for active profile's UserDB.
//        Desktop deploy execution (`system_get_deploy_status` / `system_deploy_site`)
//        is intercepted in `chat.rs` where `AppHandle` & `AppState` are available;
//        the fallbacks here handle external MCP calls cleanly using UserDB `connections`.
//
// RULES: UserDB only (`ToolCtx` enforces zero CentralDB access).

use super::ToolCtx;
use crate::turso_params;
use serde_json::{json, Value};

/// Inspect the active profile's UserDB schema health: missing tables, missing columns,
/// installed apps in `profile_apps` whose tables are missing, and missing indexes/triggers/views.
pub async fn system_get_db_status(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let include_all = args
        .get("include_all")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let full = crate::commands::onboarding::inspect_userdb_schema_on_conn(
        ctx.user_db,
        &ctx.profile_id,
    )
    .await?;

    let (recorded_migration_count, missing_migrations, _) =
        crate::db::provision::find_missing_migrations_on_conn(
            ctx.user_db,
            crate::db::schema_version::SCHEMA_VERSION,
            true,
        )
        .await
        .map_err(|e| format!("Failed to inspect migrations: {}", e))?;

    let all_healthy =
        full["all_healthy"].as_bool().unwrap_or(false) && missing_migrations.is_empty();
    let missing_tables: Vec<Value> = full["tables"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter(|t| !t["exists"].as_bool().unwrap_or(false))
                .map(|t| {
                    json!({
                        "table": t["name"],
                        "module": t["module"],
                        "app_id": t["app_id"],
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    let missing_indexes: Vec<Value> = full["indexes"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter(|i| !i["exists"].as_bool().unwrap_or(false))
                .take(25)
                .map(|i| json!({ "name": i["name"], "table": i["table"], "module": i["module"] }))
                .collect()
        })
        .unwrap_or_default();

    let missing_triggers: Vec<Value> = full["triggers"]
        .as_array()
        .map(|arr| {
            arr.iter()
                .filter(|tr| !tr["exists"].as_bool().unwrap_or(false))
                .take(25)
                .map(|tr| json!({ "name": tr["name"], "table": tr["table"], "module": tr["module"] }))
                .collect()
        })
        .unwrap_or_default();

    let mut recommended_actions: Vec<String> = Vec::new();
    let apps_missing = full["apps_missing_tables"]
        .as_array()
        .map(|a| !a.is_empty())
        .unwrap_or(false);
    let has_missing_cols = full["missing_column_count"].as_u64().unwrap_or(0) > 0;
    let has_missing_tables = full["missing_table_count"].as_u64().unwrap_or(0) > 0;
    let has_missing_migrations = !missing_migrations.is_empty();
    if apps_missing || has_missing_tables || has_missing_cols || has_missing_migrations {
        recommended_actions.push(
            "Call system_repair_db (with repair_all=true or specific app_id, and run_migrations=true) to provision missing tables and execute unapplied schema_version.rs / additive migrations."
                .to_string(),
        );
    }

    let mut out = json!({
        "profile_id": ctx.profile_id,
        "app_schema_version": crate::db::schema_version::SCHEMA_VERSION,
        "all_healthy": all_healthy,
        "installed_apps": full["installed_apps"],
        "table_count": full["table_count"],
        "expected_table_count": full["expected_table_count"],
        "missing_table_count": full["missing_table_count"],
        "missing_column_count": full["missing_column_count"],
        "recorded_migration_count": recorded_migration_count,
        "missing_migration_count": missing_migrations.len(),
        "missing_migrations": missing_migrations,
        "index_count": full["index_count"],
        "expected_index_count": full["expected_index_count"],
        "missing_index_count": full["missing_index_count"],
        "trigger_count": full["trigger_count"],
        "expected_trigger_count": full["expected_trigger_count"],
        "missing_trigger_count": full["missing_trigger_count"],
        "view_count": full["view_count"],
        "expected_view_count": full["expected_view_count"],
        "missing_view_count": full["missing_view_count"],
        "apps_missing_tables": full["apps_missing_tables"],
        "missing_tables": missing_tables,
        "tables_missing_columns": full["tables_missing_columns"],
        "missing_indexes_sample": missing_indexes,
        "missing_triggers_sample": missing_triggers,
        "recommended_actions": recommended_actions,
    });

    if include_all {
        if let Some(obj) = out.as_object_mut() {
            obj.insert("tables".into(), full["tables"].clone());
            obj.insert("indexes".into(), full["indexes"].clone());
            obj.insert("triggers".into(), full["triggers"].clone());
            obj.insert("views".into(), full["views"].clone());
        }
    }

    Ok(out)
}

/// Repair UserDB schema issues by installing/re-provisioning an app (`app_id`) or
/// repairing core + all installed apps' missing tables & running additive migrations (`repair_all`).
pub async fn system_repair_db(args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let app_id_opt = args
        .get("app_id")
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let run_migrations = args
        .get("run_migrations")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let repair_all = args
        .get("repair_all")
        .and_then(Value::as_bool)
        .unwrap_or(app_id_opt.is_none());

    let before = crate::commands::onboarding::inspect_userdb_schema_on_conn(
        ctx.user_db,
        &ctx.profile_id,
    )
    .await?;
    let (_, before_missing_migrations, _) = crate::db::provision::find_missing_migrations_on_conn(
        ctx.user_db,
        crate::db::schema_version::SCHEMA_VERSION,
        true,
    )
    .await
    .map_err(|e| format!("Failed to inspect migrations before repair: {}", e))?;

    let mut repaired_apps: Vec<String> = Vec::new();
    let mut repaired_core = false;

    if let Some(app_id) = app_id_opt {
        crate::commands::app_commands::provision_app_on_conn(
            ctx.user_db,
            &ctx.profile_id,
            app_id,
            true,
        )
        .await?;
        repaired_apps.push(app_id.to_lowercase());
    }

    if repair_all {
        crate::db::provision::provision_core_schema_on_conn(ctx.user_db)
            .await
            .map_err(|e| format!("Core schema provision failed: {}", e))?;
        repaired_core = true;

        let installed_apps: Vec<String> = before["installed_apps"]
            .as_array()
            .map(|arr| {
                arr.iter()
                    .filter_map(Value::as_str)
                    .map(str::to_string)
                    .collect()
            })
            .unwrap_or_default();

        for app in installed_apps {
            let low = app.to_lowercase();
            if repaired_apps.contains(&low) {
                continue;
            }
            if crate::commands::app_commands::provision_app_on_conn(
                ctx.user_db,
                &ctx.profile_id,
                &app,
                false,
            )
            .await
            .is_ok()
            {
                repaired_apps.push(low);
            }
        }
    }

    let (newly_added, already_existed) = if run_migrations {
        crate::db::provision::run_migrations_on_conn(ctx.user_db)
            .await
            .map_err(|e| format!("Schema migrations failed: {}", e))?
    } else {
        (0, 0)
    };

    let after = crate::commands::onboarding::inspect_userdb_schema_on_conn(
        ctx.user_db,
        &ctx.profile_id,
    )
    .await?;
    let (_, after_missing_migrations, _) = crate::db::provision::find_missing_migrations_on_conn(
        ctx.user_db,
        crate::db::schema_version::SCHEMA_VERSION,
        true,
    )
    .await
    .map_err(|e| format!("Failed to inspect migrations after repair: {}", e))?;

    Ok(json!({
        "success": true,
        "profile_id": ctx.profile_id,
        "app_schema_version": crate::db::schema_version::SCHEMA_VERSION,
        "repaired_core": repaired_core,
        "repaired_apps": repaired_apps,
        "migrations_newly_added": newly_added,
        "migrations_verified": already_existed,
        "before": {
            "missing_table_count": before["missing_table_count"],
            "missing_column_count": before["missing_column_count"],
            "missing_migration_count": before_missing_migrations.len(),
            "all_healthy": before["all_healthy"].as_bool().unwrap_or(false) && before_missing_migrations.is_empty(),
        },
        "after": {
            "table_count": after["table_count"],
            "expected_table_count": after["expected_table_count"],
            "missing_table_count": after["missing_table_count"],
            "missing_column_count": after["missing_column_count"],
            "missing_migration_count": after_missing_migrations.len(),
            "missing_migrations": after_missing_migrations,
            "missing_index_count": after["missing_index_count"],
            "missing_trigger_count": after["missing_trigger_count"],
            "apps_missing_tables": after["apps_missing_tables"],
            "tables_missing_columns": after["tables_missing_columns"],
            "all_healthy": after["all_healthy"].as_bool().unwrap_or(false) && after_missing_migrations.is_empty(),
        }
    }))
}

/// Fallback for external MCP clients when checking deployment status without Tauri AppState.
pub async fn system_get_deploy_status_fallback(_args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    let mut rows = ctx
        .user_db
        .query(
            "SELECT extra, name, is_active FROM connections
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL)
               AND LOWER(service) = 'cloudflare'
             ORDER BY updated_at DESC, created_at DESC
             LIMIT 1",
            turso_params![ctx.profile_id.clone()],
        )
        .await
        .map_err(|e| format!("Query failed: {}", e))?;

    let mut cf_connected = false;
    let mut cf_account_id: Option<String> = None;
    if let Ok(Some(row)) = rows.next().await {
        let extra: Option<String> = row.get(0).unwrap_or(None);
        let active: i64 = row.get(2).unwrap_or(1);
        cf_connected = active != 0;
        cf_account_id = extra.filter(|s| !s.trim().is_empty());
    }

    Ok(json!({
        "profile_id": ctx.profile_id,
        "cloudflare_connected": cf_connected,
        "cf_account_id": cf_account_id,
        "desktop_deploy_available": false,
        "message": "Full deployment history and live Cloudflare Worker deployment require the BusinessKit desktop app (Settings -> Deploy or in-app Agent Chat)."
    }))
}

/// Fallback for external MCP clients when `system_deploy_site` is called outside desktop `chat.rs`.
pub async fn system_deploy_site_fallback(_args: Value, ctx: &ToolCtx<'_>) -> Result<Value, String> {
    Ok(json!({
        "success": false,
        "profile_id": ctx.profile_id,
        "desktop_deploy_available": false,
        "error": "Live Cloudflare Worker deployment requires the BusinessKit desktop app (run /deploy in the in-app Agent Chat or open Settings -> Deploy)."
    }))
}

#[cfg(test)]
mod tests {
    use crate::commands::agents::tools::{self, ToolCtx};
    use crate::commands::agents::tools::inbox::contract_tests::start_sqlite_pipeline_server;
    use crate::db::provision::{
        ensure_migrations_up_to_version, provision_core_schema_on_conn,
    };
    use crate::db::user::UserDb;
    use serde_json::json;

    #[tokio::test]
    async fn test_e2e_system_db_status_repair_migrations_and_deploy_fallbacks() {
        let srv = start_sqlite_pipeline_server();
        let url = format!("http://127.0.0.1:{}", srv.port);
        let user_db = UserDb::connect(&url, "test").await.unwrap();
        let conn = user_db.conn().unwrap();

        // 1. Provision base core schema cleanly
        provision_core_schema_on_conn(&conn).await.unwrap();

        // 2. Simulate real drift / partial state:
        //    - Installed apps `shop` and `accounts` in profile_apps, with `shop` tables missing
        //      and `fin_accounts_analytics` missing migration columns (`total_cogs`, etc.)
        //    - Core `artifacts` table dropped and `idx_content_media_id` index dropped
        conn.execute(
            "INSERT INTO profile_apps (id, profile_id, installed) VALUES ('apps-p1', 'p_e2e', '[\"shop\",\"accounts\"]')",
            crate::turso_params![],
        )
        .await
        .unwrap();
        conn.execute("DROP TABLE IF EXISTS artifacts", crate::turso_params![])
            .await
            .unwrap();
        conn.execute("DROP INDEX IF EXISTS idx_content_media_id", crate::turso_params![])
            .await
            .unwrap();
        // Create `fin_accounts_analytics` in its pre-COGS migration shape (missing the 7 COGS columns)
        conn.execute(
            "CREATE TABLE IF NOT EXISTS fin_accounts_analytics (
                id TEXT PRIMARY KEY,
                profile_id TEXT NOT NULL UNIQUE,
                total_income REAL NOT NULL DEFAULT 0,
                total_expenses REAL NOT NULL DEFAULT 0,
                net_profit REAL NOT NULL DEFAULT 0,
                profit_margin_pct REAL NOT NULL DEFAULT 0,
                total_assets REAL NOT NULL DEFAULT 0,
                total_liabilities REAL NOT NULL DEFAULT 0,
                total_equity REAL NOT NULL DEFAULT 0,
                unreconciled_txns INTEGER NOT NULL DEFAULT 0,
                active_accounts_count INTEGER NOT NULL DEFAULT 0,
                income_7d TEXT NOT NULL DEFAULT '[]',
                income_30d TEXT NOT NULL DEFAULT '[]',
                income_12m TEXT NOT NULL DEFAULT '[]',
                expense_7d TEXT NOT NULL DEFAULT '[]',
                expense_30d TEXT NOT NULL DEFAULT '[]',
                expense_12m TEXT NOT NULL DEFAULT '[]',
                profit_7d TEXT NOT NULL DEFAULT '[]',
                profit_30d TEXT NOT NULL DEFAULT '[]',
                profit_12m TEXT NOT NULL DEFAULT '[]',
                pnl_7d TEXT NOT NULL DEFAULT '[]',
                pnl_30d TEXT NOT NULL DEFAULT '[]',
                pnl_12m TEXT NOT NULL DEFAULT '[]',
                income_lifetime TEXT NOT NULL DEFAULT '{}',
                expense_lifetime TEXT NOT NULL DEFAULT '{}',
                profit_lifetime TEXT NOT NULL DEFAULT '{}',
                pnl_lifetime TEXT NOT NULL DEFAULT '{}',
                expense_breakdown TEXT NOT NULL DEFAULT '{}',
                last_aggregated_at TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT ''
            )",
            crate::turso_params![],
        )
        .await
        .unwrap();
        conn.execute(
            "INSERT INTO connections (id, profile_id, service, name, extra, is_active, created_at, updated_at)
             VALUES ('cf_1', 'p_e2e', 'cloudflare', 'CF Account', 'acc_12345', 1, 100, 100)",
            crate::turso_params![],
        )
        .await
        .unwrap();

        let ctx = ToolCtx {
            user_db: &conn,
            profile_id: "p_e2e".to_string(),
            agent_user_id: "system".to_string(),
            agent_name: "System Agent".to_string(),
            media_attachment_id: None,
            media_attachment_url: None,
        };

        // 3. system_get_db_status must catch missing tables, missing columns, missing installed app, & missing migrations
        let status_before = tools::execute("system_get_db_status", json!({}), &ctx)
            .await
            .expect("system_get_db_status succeeds");
        assert_eq!(status_before["all_healthy"], json!(false));
        assert!(status_before["missing_table_count"].as_u64().unwrap() > 0);
        assert!(status_before["missing_column_count"].as_u64().unwrap() > 0);
        assert!(status_before["missing_migration_count"].as_u64().unwrap() > 0);
        let apps_missing: Vec<String> = status_before["apps_missing_tables"]
            .as_array()
            .unwrap()
            .iter()
            .filter_map(|v| v.as_str().map(str::to_string))
            .collect();
        assert!(apps_missing.contains(&"shop".to_string()));
        assert!(apps_missing.contains(&"accounts".to_string()));
        assert!(!status_before["recommended_actions"].as_array().unwrap().is_empty());

        // 4. Startup ahead-guard: if DB is ahead (0.0.99 > 0.0.28), ensure_migrations_up_to_version MUST ignore completely
        let ahead_res = ensure_migrations_up_to_version(&user_db, Some("0.0.99"), "0.0.28")
            .await
            .expect("ahead guard succeeds");
        assert_eq!(ahead_res, (0, 0), "DB ahead of app must ignore all migrations");

        // 5. Same-version missing-migration execution on startup (db == app == 0.0.28):
        //    even though db_version == app_version, missing `artifacts` + `fin_accounts_analytics.total_cogs`
        //    + `idx_content_media_id` must be detected and applied automatically.
        let startup_same = ensure_migrations_up_to_version(&user_db, Some("0.0.28"), "0.0.28")
            .await
            .expect("same-version startup migration catches missing items");
        assert!(startup_same.0 > 0, "expected missing migrations to be applied on startup");

        // Second immediate call when up-to-date must do 0 writes
        let startup_repeat = ensure_migrations_up_to_version(&user_db, Some("0.0.28"), "0.0.28")
            .await
            .expect("idempotent repeat check");
        assert_eq!(startup_repeat.0, 0);

        // 6. Agent system_repair_db repairs remaining installed app schemas (shop + accounts tables/triggers/indexes)
        let repair_res = tools::execute(
            "system_repair_db",
            json!({ "repair_all": true, "run_migrations": true }),
            &ctx,
        )
        .await
        .expect("system_repair_db succeeds");
        assert_eq!(repair_res["success"], json!(true));
        assert_eq!(repair_res["repaired_core"], json!(true));
        assert_eq!(repair_res["after"]["missing_table_count"], json!(0));
        assert_eq!(repair_res["after"]["missing_column_count"], json!(0));
        assert_eq!(repair_res["after"]["missing_migration_count"], json!(0));
        assert_eq!(repair_res["after"]["apps_missing_tables"], json!([]));
        assert_eq!(repair_res["after"]["all_healthy"], json!(true));

        // 7. Re-check system_get_db_status confirms clean healthy state
        let status_after = tools::execute("system_get_db_status", json!({}), &ctx)
            .await
            .expect("system_get_db_status after repair");
        assert_eq!(status_after["all_healthy"], json!(true));
        assert_eq!(status_after["missing_table_count"], json!(0));
        assert_eq!(status_after["missing_column_count"], json!(0));
        assert_eq!(status_after["missing_migration_count"], json!(0));

        // 8. Check system deploy fallbacks & slash command fast-path tool sets
        let deploy_status = tools::execute("system_get_deploy_status", json!({}), &ctx)
            .await
            .expect("deploy status fallback succeeds");
        assert_eq!(deploy_status["cloudflare_connected"], json!(true));
        assert_eq!(deploy_status["cf_account_id"], json!("acc_12345"));

        let deploy_site = tools::execute("system_deploy_site", json!({}), &ctx)
            .await
            .expect("deploy site fallback returns structured guidance");
        assert_eq!(deploy_site["desktop_deploy_available"], json!(false));

        assert_eq!(tools::tools_for_slash_command("/db-status").unwrap().len(), 2);
        assert_eq!(tools::tools_for_slash_command("/deploy").unwrap().len(), 2);
        assert_eq!(tools::tools_for_slash_command("/install-app shop").unwrap().len(), 2);
    }
}

// src-tauri/src/commands/agents/prompts/system.rs
// Prompt module for System diagnostics, DB schema repair, and Cloudflare site deployment.

pub fn system_commands_directory() -> &'static str {
    "- `/db-status`: Check UserDB tables, missing columns, and installed app tables via `system_get_db_status`; repair missing tables/columns via `system_repair_db`\n\
     - `/deploy`: Check Cloudflare connection & deployment status via `system_get_deploy_status` and deploy via `system_deploy_site`\n\
     - `/install-app`: Install or repair a specific BusinessKit app schema via `system_repair_db`\n\
     - `/capabilities`: Discover all platform abilities via `system_get_capabilities`\n"
}

pub fn system_command_directive(trimmed_msg: &str) -> Option<&'static str> {
    let low = trimmed_msg.trim().to_lowercase();
    if low.starts_with("/db-status") || low.starts_with("/check-db") || low.starts_with("/repair-db") {
        Some(
            "=== ACTIVE COMMAND: CHECK DB STATUS & REPAIR (/db-status) ===\n\
             1. First call `system_get_db_status` to inspect live tables, `missing_table_count`, `missing_column_count`, `missing_migration_count`, `tables_missing_columns`, `missing_migrations`, and `apps_missing_tables`.\n\
             2. If ANY installed app is missing tables (`apps_missing_tables` non-empty), any core table is missing (`missing_table_count > 0`), any table has missing columns (`missing_column_count > 0`), or any `schema_version.rs` / module migration was not recorded or run (`missing_migration_count > 0`), immediately call `system_repair_db` (`repair_all: true`, `run_migrations: true`) to provision missing schemas and execute missing migrations.\n\
             3. Report clearly: overall status (`all_healthy`, `app_schema_version`), installed apps, any missing tables/columns/migrations found before repair, what `system_repair_db` fixed (apps provisioned + migrations applied), and whether anything still needs attention.\n",
        )
    } else if low.starts_with("/install-app") {
        Some(
            "=== ACTIVE COMMAND: INSTALL OR REPAIR APP (/install-app) ===\n\
             1. Call `system_get_db_status` to inspect currently installed apps and schema state.\n\
             2. Call `system_repair_db` with `app_id` set to the requested app slug (e.g. 'shop', 'tax', 'accounts', 'inbox', 'social', 'domains', 'store', 'links', 'forms', 'jobs', 'community', 'artifacts') and `run_migrations: true`.\n\
             3. Summarize the installed app, provisioned tables, and resulting schema health.\n",
        )
    } else if low.starts_with("/deploy") || low.starts_with("/redeploy") || low.starts_with("/deploy-status") {
        Some(
            "=== ACTIVE COMMAND: DEPLOY WEBSITE (/deploy) ===\n\
             1. First call `system_get_deploy_status` to check Cloudflare connection, current deployment URL, deployed version, latest version, and plan eligibility.\n\
             2. If `upgrade_required` is true, tell the user a Pro or Business plan is required in Settings -> Plan & Billing.\n\
             3. If `cloudflare_connected` is false (and not attached to a shared worker), tell the user to connect their Cloudflare Account ID and API token in Settings -> Deploy or Connections.\n\
             4. If the user only asked for status (`/deploy-status` or asking whether an update exists), report the status without deploying.\n\
             5. Otherwise, when Cloudflare is connected and the user asked to deploy/redeploy (e.g. `/deploy` or 'deploy for me'), call `system_deploy_site` and report the live `deploy_url`, `worker_name`, and `current_version`.\n",
        )
    } else {
        None
    }
}

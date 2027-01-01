// src-tauri/src/commands/onboarding.rs
// UserDB onboarding, schema provisioning, status inspection, migrations, and seeding.

use crate::db::provision::provision_user_database;
use crate::AppState;
use std::sync::Arc;
use tauri::State;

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
    let before_paren = &s[..paren_idx];
    let tokens: Vec<&str> = before_paren.split_whitespace().collect();
    let name_part = tokens.last()?.trim_matches('"').trim_matches('`');

    // Find the matching closing ')' for the opening '(' outside strings and SQL comments.
    let bytes = s.as_bytes();
    let mut i = paren_idx;
    let mut depth: usize = 0;
    let mut in_single = false;
    let mut in_double = false;
    let mut in_line_comment = false;
    let mut in_block_comment = false;
    let mut end_paren_opt = None;

    while i < bytes.len() {
        let b = bytes[i];
        if in_line_comment {
            if b == b'\n' {
                in_line_comment = false;
            }
            i += 1;
            continue;
        }
        if in_block_comment {
            if b == b'*' && i + 1 < bytes.len() && bytes[i + 1] == b'/' {
                in_block_comment = false;
                i += 2;
            } else {
                i += 1;
            }
            continue;
        }
        if in_single {
            if b == b'\'' {
                if i + 1 < bytes.len() && bytes[i + 1] == b'\'' {
                    i += 2;
                    continue;
                }
                in_single = false;
            } else if b == b'\\' {
                i += 2;
                continue;
            }
            i += 1;
            continue;
        }
        if in_double {
            if b == b'"' {
                in_double = false;
            } else if b == b'\\' {
                i += 2;
                continue;
            }
            i += 1;
            continue;
        }
        if b == b'-' && i + 1 < bytes.len() && bytes[i + 1] == b'-' {
            in_line_comment = true;
            i += 2;
            continue;
        }
        if b == b'/' && i + 1 < bytes.len() && bytes[i + 1] == b'*' {
            in_block_comment = true;
            i += 2;
            continue;
        }
        match b {
            b'\'' => in_single = true,
            b'"' => in_double = true,
            b'(' => depth += 1,
            b')' => {
                depth = depth.saturating_sub(1);
                if depth == 0 {
                    end_paren_opt = Some(i);
                    break;
                }
            }
            _ => {}
        }
        i += 1;
    }

    let end_paren = end_paren_opt.or_else(|| s.rfind(')'))?;
    if paren_idx >= end_paren {
        return None;
    }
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

fn parse_expected_table_columns(body: &str) -> Vec<String> {
    let mut parts: Vec<String> = Vec::new();
    let mut current = String::new();
    let mut paren_depth: usize = 0;
    let mut in_single = false;
    let mut in_double = false;
    let mut in_line_comment = false;
    let mut in_block_comment = false;

    let mut chars = body.chars().peekable();
    while let Some(ch) = chars.next() {
        if in_line_comment {
            if ch == '\n' {
                in_line_comment = false;
                current.push(' ');
            }
            continue;
        }
        if in_block_comment {
            if ch == '*' && chars.peek() == Some(&'/') {
                chars.next();
                in_block_comment = false;
                current.push(' ');
            }
            continue;
        }
        if in_single {
            current.push(ch);
            if ch == '\'' {
                if chars.peek() == Some(&'\'') {
                    if let Some(next_ch) = chars.next() {
                        current.push(next_ch);
                    }
                } else {
                    in_single = false;
                }
            } else if ch == '\\' {
                if let Some(esc) = chars.next() {
                    current.push(esc);
                }
            }
            continue;
        }
        if in_double {
            current.push(ch);
            if ch == '"' {
                in_double = false;
            } else if ch == '\\' {
                if let Some(esc) = chars.next() {
                    current.push(esc);
                }
            }
            continue;
        }

        if ch == '-' && chars.peek() == Some(&'-') {
            chars.next();
            in_line_comment = true;
            continue;
        }
        if ch == '/' && chars.peek() == Some(&'*') {
            chars.next();
            in_block_comment = true;
            continue;
        }

        match ch {
            '\'' => {
                in_single = true;
                current.push(ch);
            }
            '"' => {
                in_double = true;
                current.push(ch);
            }
            '(' => {
                paren_depth += 1;
                current.push(ch);
            }
            ')' => {
                paren_depth = paren_depth.saturating_sub(1);
                current.push(ch);
            }
            ',' if paren_depth == 0 => {
                parts.push(std::mem::take(&mut current));
            }
            _ => current.push(ch),
        }
    }
    if !current.trim().is_empty() {
        parts.push(current);
    }

    let mut cols = Vec::new();
    for raw in parts {
        let p = raw.trim();
        if p.is_empty() {
            continue;
        }
        let upper = p.to_uppercase();
        if upper.starts_with("PRIMARY KEY")
            || upper.starts_with("FOREIGN KEY")
            || upper.starts_with("UNIQUE")
            || upper.starts_with("CHECK")
            || upper.starts_with("CONSTRAINT")
        {
            continue;
        }
        if let Some(first_tok) = p.split_whitespace().next() {
            let clean = first_tok
                .trim_matches('"')
                .trim_matches('`')
                .trim_matches('[')
                .trim_matches(']');
            if !clean.is_empty() {
                cols.push(clean.to_string());
            }
        }
    }
    cols
}

fn module_to_app_id(module: &str) -> Option<&'static str> {
    match module {
        "links.rs" => Some("links"),
        "products.rs" | "product_triggers.rs" => Some("store"),
        "shop.rs" | "shop-ops.rs" => Some("shop"),
        "tax.rs" => Some("tax"),
        "accounts.rs" => Some("accounts"),
        "payroll.rs" => Some("payroll"),
        "chat-agent.rs" => Some("chat-agent"),
        "social.rs" => Some("social"),
        "community.rs" | "community_triggers.rs" => Some("community"),
        "gsc.rs" => Some("gsc"),
        "feedback.rs" => Some("feedback"),
        "review.rs" => Some("review"),
        "ads.rs" => Some("ads"),
        "affiliate.rs" => Some("affiliate"),
        "forms.rs" => Some("forms"),
        "jobs.rs" => Some("jobs"),
        "domains.rs" => Some("domains"),
        "inbox.rs" => Some("inbox"),
        _ => None,
    }
}

/// Inspect live UserDB schema (tables, columns, indexes, triggers, views) against
/// expected static schemas + installed apps in `profile_apps`.
pub async fn inspect_userdb_schema_on_conn(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<serde_json::Value, String> {
    use serde_json::json;

    // ── 1 Round-trip query for live schema metadata ────────────────────────────
    let schema_sql = r#"
        SELECT 'table' AS kind, name, '' AS extra2
        FROM sqlite_master
        WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_bk_%'

        UNION ALL

        SELECT 'index' AS kind, name, tbl_name AS extra2
        FROM sqlite_master
        WHERE type = 'index' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'sqlite_autoindex_%'

        UNION ALL

        SELECT 'trigger' AS kind, name, tbl_name AS extra2
        FROM sqlite_master
        WHERE type = 'trigger' AND name NOT LIKE 'sqlite_%'

        UNION ALL

        SELECT 'view' AS kind, name, '' AS extra2
        FROM sqlite_master
        WHERE type = 'view' AND name NOT LIKE 'sqlite_%'
    "#;

    let mut live_tables: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    let mut live_indexes: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut live_triggers: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut live_views: std::collections::HashSet<String> = std::collections::HashSet::new();

    match conn.query(schema_sql, crate::turso_params![]).await {
        Ok(mut rows) => {
            while let Ok(Some(row)) = rows.next().await {
                let kind: String = row.get(0).unwrap_or_default();
                let name: String = row.get(1).unwrap_or_default();
                match kind.as_str() {
                    "table" => {
                        live_tables.insert(name.to_lowercase(), 0);
                    }
                    "index" => {
                        live_indexes.insert(name.to_lowercase());
                    }
                    "trigger" => {
                        live_triggers.insert(name.to_lowercase());
                    }
                    "view" => {
                        live_views.insert(name.to_lowercase());
                    }
                    _ => {}
                }
            }
        }
        Err(e) => {
            log::warn!("sqlite_master schema status query failed: {}", e);
        }
    }

    // Query live columns across all existing tables in 1 round-trip
    let mut live_columns: std::collections::HashMap<String, std::collections::HashSet<String>> =
        std::collections::HashMap::new();
    let mut live_columns_available = false;
    let cols_sql = r#"
        SELECT m.name AS tbl, p.name AS col
        FROM sqlite_master m
        JOIN pragma_table_info(m.name) p
        WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%' AND m.name NOT LIKE '_bk_%'
    "#;
    if let Ok(mut col_rows) = conn.query(cols_sql, crate::turso_params![]).await {
        live_columns_available = true;
        while let Ok(Some(row)) = col_rows.next().await {
            if let (Ok(tbl), Ok(col)) = (row.get::<String>(0), row.get::<String>(1)) {
                live_columns
                    .entry(tbl.to_lowercase())
                    .or_default()
                    .insert(col.to_lowercase());
            }
        }
    }

    // Safely query row counts in 1 round-trip only for tables that actually exist
    if !live_tables.is_empty() {
        let count_queries: Vec<String> = live_tables
            .keys()
            .map(|tbl| format!("SELECT '{}' AS tbl, count(*) AS cnt FROM \"{}\"", tbl, tbl))
            .collect();
        let count_sql = count_queries.join(" UNION ALL ");
        if let Ok(mut rows) = conn.query(&count_sql, crate::turso_params![]).await {
            while let Ok(Some(row)) = rows.next().await {
                if let (Ok(tbl), Ok(cnt)) = (row.get::<String>(0), row.get::<i64>(1)) {
                    live_tables.insert(tbl.to_lowercase(), cnt);
                }
            }
        }
    }

    // ── Parse expected items from static schema SQL ───────────────────────────
    let all_schema_stmts = crate::db::provision::get_all_known_schema_sql();
    let core_schema_stmts = crate::db::provision::get_core_schema_sql();

    let mut expected_tables: Vec<serde_json::Value> = Vec::new();
    let mut expected_indexes: Vec<serde_json::Value> = Vec::new();
    let mut expected_triggers: Vec<serde_json::Value> = Vec::new();
    let mut expected_views: Vec<serde_json::Value> = Vec::new();
    let mut tables_missing_columns: Vec<serde_json::Value> = Vec::new();
    let mut apps_missing_tables_set: std::collections::BTreeSet<String> =
        std::collections::BTreeSet::new();

    let mut seen_tables: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut seen_indexes: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut seen_triggers: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut seen_views: std::collections::HashSet<String> = std::collections::HashSet::new();

    let mut missing_tables: usize = 0;
    let mut missing_columns_total: usize = 0;
    let mut missing_indexes: usize = 0;
    let mut missing_triggers: usize = 0;
    let mut missing_views: usize = 0;

    // Read installed apps from live profile_apps table in UserDB
    let mut installed_apps: std::collections::HashSet<String> = std::collections::HashSet::new();
    if let Ok(mut app_rows) = conn
        .query(
            "SELECT installed FROM profile_apps WHERE profile_id = ?",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = app_rows.next().await {
            let installed_json: String = row.get(0).unwrap_or_else(|_| "[]".to_string());
            let installed_list: Vec<String> =
                serde_json::from_str(&installed_json).unwrap_or_default();
            for app in installed_list {
                installed_apps.insert(app.to_lowercase());
            }
        }
    }

    struct SchemaSliceDef {
        module: &'static str,
        stmts: &'static [&'static str],
        is_core: bool,
    }

    let slices = [
        SchemaSliceDef {
            module: "core.rs",
            stmts: crate::db::provision::SCHEMA_SQL,
            is_core: true,
        },
        SchemaSliceDef {
            module: "content.rs",
            stmts: crate::db::schema::content::SCHEMA_SQL,
            is_core: true,
        },
        SchemaSliceDef {
            module: "crm.rs",
            stmts: crate::db::schema::crm::SCHEMA_SQL,
            is_core: true,
        },
        SchemaSliceDef {
            module: "email.rs",
            stmts: crate::db::schema::email::SCHEMA_SQL,
            is_core: true,
        },
        SchemaSliceDef {
            module: "pages.rs",
            stmts: crate::db::schema::pages::SCHEMA_SQL,
            is_core: true,
        },
        SchemaSliceDef {
            module: "agents.rs",
            stmts: crate::db::schema::agents::SCHEMA_SQL,
            is_core: true,
        },
        SchemaSliceDef {
            module: "artifacts.rs",
            stmts: crate::db::schema::artifacts::SCHEMA_SQL,
            is_core: true,
        },
        SchemaSliceDef {
            module: "links.rs",
            stmts: crate::db::schema::links::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "products.rs",
            stmts: crate::db::schema::products::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "product_triggers.rs",
            stmts: crate::db::schema::product_triggers::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "shop.rs",
            stmts: crate::db::schema::shop::SHOP_SCHEMA,
            is_core: false,
        },
        SchemaSliceDef {
            module: "shop-ops.rs",
            stmts: crate::db::schema::shop_ops::SHOP_OPS_SCHEMA,
            is_core: false,
        },
        SchemaSliceDef {
            module: "tax.rs",
            stmts: crate::db::schema::tax::TAX_SCHEMA,
            is_core: false,
        },
        SchemaSliceDef {
            module: "accounts.rs",
            stmts: crate::db::schema::accounts::ACCOUNTS_SCHEMA,
            is_core: false,
        },
        SchemaSliceDef {
            module: "payroll.rs",
            stmts: crate::db::schema::payroll::PAYROLL_SCHEMA,
            is_core: false,
        },
        SchemaSliceDef {
            module: "chat-agent.rs",
            stmts: crate::db::schema::chat_agent::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "social.rs",
            stmts: crate::db::schema::social::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "community.rs",
            stmts: crate::db::schema::community::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "community_triggers.rs",
            stmts: crate::db::schema::community_triggers::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "gsc.rs",
            stmts: crate::db::schema::gsc::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "feedback.rs",
            stmts: crate::db::schema::feedback::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "review.rs",
            stmts: crate::db::schema::review::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "ads.rs",
            stmts: crate::db::schema::ads::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "affiliate.rs",
            stmts: crate::db::schema::affiliate::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "forms.rs",
            stmts: crate::db::schema::forms::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "jobs.rs",
            stmts: crate::db::schema::jobs::SCHEMA_SQL,
            is_core: false,
        },
        SchemaSliceDef {
            module: "domains.rs",
            stmts: crate::db::schema::domains::MY_DOMAINS_SCHEMA,
            is_core: false,
        },
        SchemaSliceDef {
            module: "inbox.rs",
            stmts: crate::db::schema::inbox::INBOX_SCHEMA,
            is_core: false,
        },
    ];

    let is_slice_installed = |module: &str, is_core: bool| -> bool {
        if is_core {
            return true;
        }
        match module {
            "links.rs" => {
                installed_apps.contains("links")
                    || installed_apps.contains("link-in-bio")
                    || installed_apps.contains("link_in_bio")
                    || installed_apps.contains("app-links")
            }
            "products.rs" | "product_triggers.rs" => {
                installed_apps.contains("store")
                    || installed_apps.contains("store-digital")
                    || installed_apps.contains("store_digital")
                    || installed_apps.contains("app-store")
                    || installed_apps.contains("app-store-digital")
            }
            "shop.rs" | "shop-ops.rs" => {
                installed_apps.contains("shop") || installed_apps.contains("app-shop")
            }
            "tax.rs" => installed_apps.contains("tax") || installed_apps.contains("app-tax"),
            "accounts.rs" => {
                installed_apps.contains("accounts") || installed_apps.contains("app-accounts")
            }
            "payroll.rs" => {
                installed_apps.contains("payroll") || installed_apps.contains("app-payroll")
            }
            "chat-agent.rs" => {
                installed_apps.contains("chat")
                    || installed_apps.contains("chat-agent")
                    || installed_apps.contains("chat_agent")
                    || installed_apps.contains("app-chat")
            }
            "social.rs" => {
                installed_apps.contains("social") || installed_apps.contains("app-social")
            }
            "community.rs" | "community_triggers.rs" => {
                installed_apps.contains("community") || installed_apps.contains("app-community")
            }
            "gsc.rs" => installed_apps.contains("gsc") || installed_apps.contains("app-gsc"),
            "feedback.rs" => {
                installed_apps.contains("feedback") || installed_apps.contains("app-feedback")
            }
            "review.rs" => {
                installed_apps.contains("review")
                    || installed_apps.contains("reviews")
                    || installed_apps.contains("app-reviews")
            }
            "ads.rs" => installed_apps.contains("ads") || installed_apps.contains("app-ads"),
            "affiliate.rs" => {
                installed_apps.contains("affiliate") || installed_apps.contains("app-affiliate")
            }
            "forms.rs" => {
                installed_apps.contains("forms")
                    || installed_apps.contains("form")
                    || installed_apps.contains("app-forms")
            }
            "jobs.rs" => {
                installed_apps.contains("jobs")
                    || installed_apps.contains("job")
                    || installed_apps.contains("app-jobs")
            }
            "domains.rs" => {
                installed_apps.contains("domains")
                    || installed_apps.contains("my_domains")
                    || installed_apps.contains("my-domains")
            }
            "inbox.rs" => installed_apps.contains("inbox") || installed_apps.contains("app-inbox"),
            _ => true,
        }
    };

    for slice in &slices {
        let app_installed = is_slice_installed(slice.module, slice.is_core);
        if !app_installed {
            continue;
        }
        let app_id_opt = module_to_app_id(slice.module);

        for stmt in slice.stmts {
            let s = stmt.trim();
            let upper = s.to_uppercase();

            if upper.starts_with("CREATE TABLE") {
                if let Some((name, body)) = parse_table_meta(s) {
                    let name_lower = name.to_lowercase();
                    let exists = live_tables.contains_key(&name_lower);

                    if !seen_tables.contains(&name_lower) {
                        seen_tables.insert(name_lower.clone());
                        let row_count = live_tables.get(&name_lower).copied().unwrap_or(0);
                        let expected_col_names = parse_expected_table_columns(body);
                        let expected_col_count = expected_col_names.len();

                        let (live_col_count, missing_columns): (Option<usize>, Vec<String>) = if !exists {
                            (None, Vec::new())
                        } else if live_columns_available {
                            let actual_set = live_columns.get(&name_lower);
                            let actual_count = actual_set.map(|set| set.len()).unwrap_or(0);
                            let missing: Vec<String> = expected_col_names
                                .iter()
                                .filter(|col| {
                                    !actual_set
                                        .map(|set| set.contains(&col.to_lowercase()))
                                        .unwrap_or(false)
                                })
                                .cloned()
                                .collect();
                            (Some(actual_count), missing)
                        } else {
                            (Some(expected_col_count), Vec::new())
                        };

                        if !exists {
                            missing_tables += 1;
                            if let Some(aid) = app_id_opt {
                                apps_missing_tables_set.insert(aid.to_string());
                            }
                        } else if !missing_columns.is_empty() {
                            missing_columns_total += missing_columns.len();
                            tables_missing_columns.push(json!({
                                "table": name,
                                "module": slice.module,
                                "app_id": app_id_opt,
                                "missing_columns": missing_columns,
                            }));
                        }

                        let tbl_status = if !exists {
                            "missing"
                        } else if !missing_columns.is_empty() {
                            "missing_columns"
                        } else {
                            "healthy"
                        };

                        expected_tables.push(json!({
                            "name": name,
                            "exists": exists,
                            "status": tbl_status,
                            "rowCount": row_count,
                            "row_count": row_count,
                            "colCount": live_col_count,
                            "column_count": expected_col_count,
                            "expectedCols": expected_col_count,
                            "missing_columns": missing_columns,
                            "missing_column_count": missing_columns.len(),
                            "module": slice.module,
                            "app_id": app_id_opt,
                            "is_installed": true
                        }));
                    }
                }
            } else if upper.starts_with("CREATE INDEX") || upper.starts_with("CREATE UNIQUE INDEX") {
                if let Some((idx_name, tbl_name)) = parse_index_meta(s) {
                    let idx_lower = idx_name.to_lowercase();
                    let exists = live_indexes.contains(&idx_lower);

                    if !seen_indexes.contains(&idx_lower) {
                        seen_indexes.insert(idx_lower.clone());
                        let is_unique = upper.contains("UNIQUE");

                        if !exists {
                            missing_indexes += 1;
                        }

                        expected_indexes.push(json!({
                            "name": idx_name,
                            "table": tbl_name,
                            "exists": exists,
                            "is_unique": is_unique,
                            "status": if exists { "healthy" } else { "missing" },
                            "module": slice.module,
                            "is_installed": true
                        }));
                    }
                }
            } else if upper.starts_with("CREATE TRIGGER") {
                if let Some((trg_name, tbl_name)) = parse_trigger_meta(s) {
                    let trg_lower = trg_name.to_lowercase();
                    let exists = live_triggers.contains(&trg_lower);

                    if !seen_triggers.contains(&trg_lower) {
                        seen_triggers.insert(trg_lower.clone());

                        if !exists {
                            missing_triggers += 1;
                        }

                        expected_triggers.push(json!({
                            "name": trg_name,
                            "table": tbl_name,
                            "exists": exists,
                            "status": if exists { "healthy" } else { "missing" },
                            "module": slice.module,
                            "is_installed": true
                        }));
                    }
                }
            } else if upper.starts_with("CREATE VIEW") {
                if let Some(view_name) = parse_view_name(s) {
                    let view_lower = view_name.to_lowercase();
                    let exists = live_views.contains(&view_lower);

                    if !seen_views.contains(&view_lower) {
                        seen_views.insert(view_lower.clone());

                        if !exists {
                            missing_views += 1;
                        }

                        expected_views.push(json!({
                            "name": view_name,
                            "exists": exists,
                            "status": if exists { "healthy" } else { "missing" },
                            "module": slice.module,
                            "is_installed": true
                        }));
                    }
                }
            }
        }
    }

    let table_count = expected_tables
        .iter()
        .filter(|t| t["exists"].as_bool().unwrap_or(false))
        .count();
    let index_count = expected_indexes
        .iter()
        .filter(|i| i["exists"].as_bool().unwrap_or(false))
        .count();
    let trigger_count = expected_triggers
        .iter()
        .filter(|tr| tr["exists"].as_bool().unwrap_or(false))
        .count();
    let view_count = expected_views
        .iter()
        .filter(|v| v["exists"].as_bool().unwrap_or(false))
        .count();

    let all_healthy = missing_tables == 0
        && missing_columns_total == 0
        && missing_indexes == 0
        && missing_triggers == 0
        && missing_views == 0;

    let mut installed_apps_sorted: Vec<String> = installed_apps.into_iter().collect();
    installed_apps_sorted.sort();
    let apps_missing_tables: Vec<String> = apps_missing_tables_set.into_iter().collect();

    Ok(json!({
        "profile_id": profile_id,
        "installed_apps": installed_apps_sorted,
        "table_count": table_count,
        "expected_table_count": expected_tables.len(),
        "missing_table_count": missing_tables,
        "missing_column_count": missing_columns_total,
        "tables_missing_columns": tables_missing_columns,
        "apps_missing_tables": apps_missing_tables,
        "tables": expected_tables,
        "index_count": index_count,
        "expected_index_count": expected_indexes.len(),
        "missing_index_count": missing_indexes,
        "indexes": expected_indexes,
        "trigger_count": trigger_count,
        "expected_trigger_count": expected_triggers.len(),
        "missing_trigger_count": missing_triggers,
        "triggers": expected_triggers,
        "view_count": view_count,
        "expected_view_count": expected_views.len(),
        "missing_view_count": missing_views,
        "views": expected_views,
        "all_healthy": all_healthy,
        "schema_match": all_healthy,
        "core_statement_count": core_schema_stmts.len(),
        "total_statement_count": all_schema_stmts.len()
    }))
}

#[tauri::command]
pub async fn get_userdb_status(
    window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>,
    force: Option<bool>,
) -> Result<serde_json::Value, String> {
    use serde_json::json;
    const CACHE_TTL: std::time::Duration = std::time::Duration::from_secs(300); // 5 min

    let profile_id = state
        .get_profile_for_window(window.label())
        .await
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

    let udb = state.require_user_db_for_window(window.label()).await.ok();
    let Some(udb) = udb.as_ref() else {
        return Ok(json!({
            "profile_id": profile_id,
            "turso_url": turso_url,
            "last_provisioned_at": last_provisioned_at,
            "table_count": 0, "expected_table_count": 0, "tables": [],
            "index_count": 0, "expected_index_count": 0, "indexes": [],
            "trigger_count": 0, "expected_trigger_count": 0, "triggers": [],
            "view_count": 0, "expected_view_count": 0, "views": [],
            "all_healthy": false, "schema_match": false,
            "error": "UserDB not connected for active profile"
        }));
    };

    let conn = match udb.conn() {
        Ok(c) => c,
        Err(e) => {
            return Ok(json!({
                "profile_id": profile_id,
                "turso_url": turso_url,
                "last_provisioned_at": last_provisioned_at,
                "table_count": 0, "expected_table_count": 0, "tables": [],
                "index_count": 0, "expected_index_count": 0, "indexes": [],
                "trigger_count": 0, "expected_trigger_count": 0, "triggers": [],
                "view_count": 0, "expected_view_count": 0, "views": [],
                "all_healthy": false, "schema_match": false,
                "error": e.to_string()
            }));
        }
    };

    let mut response = inspect_userdb_schema_on_conn(&conn, &profile_id).await?;
    if let Some(obj) = response.as_object_mut() {
        obj.insert("turso_url".to_string(), json!(turso_url));
        obj.insert("last_provisioned_at".to_string(), json!(last_provisioned_at));
    }

    // Cache the result in memory (5 min TTL)
    state
        .schema_cache
        .write()
        .await
        .insert(profile_id, (response.clone(), std::time::Instant::now()));

    Ok(response)
}

/// Returns whether the active profile's UserDB has been provisioned.
/// Fast single-row read against Central DB profiles table.
#[tauri::command]
pub async fn get_provision_status(
    window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>,
) -> Result<serde_json::Value, String> {
    use serde_json::json;
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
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
pub async fn provision_user_db_now(window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>) -> Result<String, String> {
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
        .ok_or("No active profile selected")?;

    let udb_guard = state.require_user_db_for_window(window.label()).await.ok();
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;

    provision_user_database(udb)
        .await
        .map_err(|e| e.to_string())?;

    // Stamp in Central DB and seed profile/user/team/agent rows into the newly provisioned tables
    if let Ok(db) = state.cdb().await {
        let _ = db.mark_provisioned(&profile_id).await;
        let _ = sync_profile_seed_to_userdb(&db, udb, &profile_id, true).await;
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
pub async fn provision_migrations_now(window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>) -> Result<String, String> {
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
        .ok_or("No active profile selected")?;

    let udb_guard = state.require_user_db_for_window(window.label()).await.ok();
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
                "Verified {} schema migration(s) for profile {} (all columns already present)",
                already_existed, profile_id
            ))
        }
    } else {
        Ok(format!(
            "UserDB schema is completely up-to-date for profile {}",
            profile_id
        ))
    }
}

/// Recreate/provision a single table if it is missing or needs repair.
#[tauri::command]
pub async fn recreate_user_table(
    table_name: String,
    window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
        .ok_or("No active profile selected")?;

    let udb_guard = state.require_user_db_for_window(window.label()).await.ok();
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;

    crate::db::provision::provision_single_table(udb, &table_name)
        .await
        .map_err(|e| e.to_string())?;

    // Invalidate schema cache
    state.schema_cache.write().await.remove(&profile_id);

    Ok(format!(
        "Table '{}' provisioned successfully for profile {}",
        table_name, profile_id
    ))
}

/// Recreate all triggers for a table group or all tables.
#[tauri::command]
pub async fn recreate_user_triggers(
    group: Option<String>,
    window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
        .ok_or("No active profile selected")?;

    let udb_guard = state.require_user_db_for_window(window.label()).await.ok();
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;
    let conn = udb.conn().map_err(|e| e.to_string())?;

    let all_schema_stmts = crate::db::provision::get_all_known_schema_sql();
    let group_filter = group.as_deref().unwrap_or("all").to_lowercase();

    let mut executed = 0;
    let mut dropped = 0;

    for stmt in all_schema_stmts {
        let s = stmt.trim();
        if s.to_uppercase().starts_with("CREATE TRIGGER") {
            if let Some((trg_name, tbl_name)) = parse_trigger_meta(s) {
                // If group specified, check if table matches group
                let should_run = if group_filter == "all" {
                    true
                } else {
                    tbl_name.to_lowercase().contains(&group_filter)
                };

                if should_run {
                    // Drop trigger first
                    let drop_sql = format!("DROP TRIGGER IF EXISTS \"{}\"", trg_name);
                    let _ = conn.execute(&drop_sql, crate::turso_params![]).await;
                    dropped += 1;

                    // Recreate trigger
                    if let Err(e) = conn.execute(s, crate::turso_params![]).await {
                        log::warn!("Failed to recreate trigger {}: {}", trg_name, e);
                    } else {
                        executed += 1;
                    }
                }
            }
        }
    }

    // Invalidate cache
    state.schema_cache.write().await.remove(&profile_id);

    Ok(format!(
        "Recreated {} triggers (dropped {}) for profile {}",
        executed, dropped, profile_id
    ))
}

/// Recreate a single named trigger.
#[tauri::command]
pub async fn recreate_single_trigger(
    trigger_name: String,
    window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
        .ok_or("No active profile selected")?;

    let udb_guard = state.require_user_db_for_window(window.label()).await.ok();
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;
    let conn = udb.conn().map_err(|e| e.to_string())?;

    let target = trigger_name.trim().to_lowercase();
    let all_schema_stmts = crate::db::provision::get_all_known_schema_sql();

    let mut found_sql = None;
    for stmt in all_schema_stmts {
        let s = stmt.trim();
        if s.to_uppercase().starts_with("CREATE TRIGGER") {
            if let Some((trg_name, _)) = parse_trigger_meta(s) {
                if trg_name.to_lowercase() == target {
                    found_sql = Some(s);
                    break;
                }
            }
        }
    }

    let sql = found_sql.ok_or_else(|| format!("Trigger {} not found in schema definitions", trigger_name))?;

    // Drop first
    let drop_sql = format!("DROP TRIGGER IF EXISTS \"{}\"", trigger_name);
    let _ = conn.execute(&drop_sql, crate::turso_params![]).await;

    // Create
    conn.execute(sql, crate::turso_params![])
        .await
        .map_err(|e| format!("Failed to create trigger: {}", e))?;

    // Invalidate cache
    state.schema_cache.write().await.remove(&profile_id);

    Ok(format!("Trigger {} recreated successfully", trigger_name))
}

/// Create all missing indexes (or filtered by module slice) for existing tables in UserDB.
#[tauri::command]
pub async fn recreate_user_indexes(
    module: Option<String>,
    window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
        .ok_or("No active profile selected")?;

    let udb_guard = state.require_user_db_for_window(window.label()).await.ok();
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;
    let conn = udb.conn().map_err(|e| e.to_string())?;

    // Collect live tables and live indexes in 1 round-trip
    let mut live_tables: std::collections::HashSet<String> = std::collections::HashSet::new();
    let mut live_indexes: std::collections::HashSet<String> = std::collections::HashSet::new();
    let meta_sql = r#"
        SELECT 'table' AS kind, name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
        UNION ALL
        SELECT 'index' AS kind, name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%'
    "#;
    if let Ok(mut rows) = conn.query(meta_sql, crate::turso_params![]).await {
        while let Ok(Some(row)) = rows.next().await {
            let kind: String = row.get(0).unwrap_or_default();
            let name: String = row.get::<String>(1).unwrap_or_default().to_lowercase();
            if kind == "table" {
                live_tables.insert(name);
            } else if kind == "index" {
                live_indexes.insert(name);
            }
        }
    }

    let module_filter = module
        .as_deref()
        .map(|m| m.trim().to_lowercase())
        .filter(|m| !m.is_empty() && m != "all");

    let slices: &[(&str, &[&str])] = &[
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
        ("domains.rs", crate::db::schema::domains::MY_DOMAINS_SCHEMA),
        ("inbox.rs", crate::db::schema::inbox::INBOX_SCHEMA),
        ("artifacts.rs", crate::db::schema::artifacts::SCHEMA_SQL),
    ];

    let mut stmts_to_run: Vec<&str> = Vec::new();
    let mut seen_idx: std::collections::HashSet<String> = std::collections::HashSet::new();

    for (mod_name, stmts) in slices {
        let mod_slug = mod_name
            .to_lowercase()
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() || c == '_' || c == '-' { c } else { '_' })
            .collect::<String>();
        if let Some(ref f) = module_filter {
            if &mod_slug != f && !mod_name.eq_ignore_ascii_case(f) {
                continue;
            }
        }
        for stmt in *stmts {
            let s = stmt.trim();
            let upper = s.to_uppercase();
            if upper.starts_with("CREATE INDEX") || upper.starts_with("CREATE UNIQUE INDEX") {
                if let Some((idx_name, tbl_name)) = parse_index_meta(s) {
                    let idx_low = idx_name.to_lowercase();
                    let tbl_low = tbl_name.to_lowercase();
                    if seen_idx.insert(idx_low.clone())
                        && live_tables.contains(&tbl_low)
                        && !live_indexes.contains(&idx_low)
                    {
                        stmts_to_run.push(s);
                    }
                }
            }
        }
    }

    // Also include module/versioned migration indexes when running all or matching module
    if module_filter.is_none() || module_filter.as_deref() == Some("content_rs") {
        for m in crate::db::schema_version::all_migrations() {
            let s = m.sql.trim();
            let upper = s.to_uppercase();
            if upper.starts_with("CREATE INDEX") || upper.starts_with("CREATE UNIQUE INDEX") {
                if let Some((idx_name, tbl_name)) = parse_index_meta(s) {
                    let idx_low = idx_name.to_lowercase();
                    let tbl_low = tbl_name.to_lowercase();
                    if seen_idx.insert(idx_low.clone())
                        && live_tables.contains(&tbl_low)
                        && !live_indexes.contains(&idx_low)
                    {
                        stmts_to_run.push(s);
                    }
                }
            }
        }
    }

    let mut created = 0usize;
    let mut failed = 0usize;
    if !stmts_to_run.is_empty() {
        if conn.execute_statements(&stmts_to_run).await.is_ok() {
            created = stmts_to_run.len();
        } else {
            for sql in &stmts_to_run {
                match conn.execute(sql, crate::turso_params![]).await {
                    Ok(_) => created += 1,
                    Err(e) => {
                        log::warn!("[recreate_user_indexes] failed: {}", e);
                        failed += 1;
                    }
                }
            }
        }
    }

    state.schema_cache.write().await.remove(&profile_id);

    if stmts_to_run.is_empty() {
        Ok(format!(
            "All indexes for existing tables are already present for profile {}",
            profile_id
        ))
    } else if failed > 0 {
        Ok(format!(
            "Created {} missing index(es) ({} failed) for profile {}",
            created, failed, profile_id
        ))
    } else {
        Ok(format!(
            "Created {} missing index(es) for profile {}",
            created, profile_id
        ))
    }
}

/// Create or recreate a single named index.
#[tauri::command]
pub async fn recreate_single_index(
    index_name: String,
    window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
        .ok_or("No active profile selected")?;

    let udb_guard = state.require_user_db_for_window(window.label()).await.ok();
    let udb = udb_guard.as_ref().ok_or("UserDB not connected")?;
    let conn = udb.conn().map_err(|e| e.to_string())?;

    let target = index_name.trim().to_lowercase();
    let all_schema_stmts = crate::db::provision::get_all_known_schema_sql();

    let mut found: Option<(&str, String)> = None;
    for stmt in all_schema_stmts {
        let s = stmt.trim();
        let upper = s.to_uppercase();
        if upper.starts_with("CREATE INDEX") || upper.starts_with("CREATE UNIQUE INDEX") {
            if let Some((idx_name, tbl_name)) = parse_index_meta(s) {
                if idx_name.to_lowercase() == target {
                    found = Some((s, tbl_name));
                    break;
                }
            }
        }
    }

    if found.is_none() {
        for m in crate::db::schema_version::all_migrations() {
            let s = m.sql.trim();
            let upper = s.to_uppercase();
            if upper.starts_with("CREATE INDEX") || upper.starts_with("CREATE UNIQUE INDEX") {
                if let Some((idx_name, tbl_name)) = parse_index_meta(s) {
                    if idx_name.to_lowercase() == target {
                        found = Some((s, tbl_name));
                        break;
                    }
                }
            }
        }
    }

    let (sql, tbl_name) =
        found.ok_or_else(|| format!("Index '{}' not found in schema definitions", index_name))?;

    // Check parent table exists so the user gets a clear message if they need to create the table first
    let mut tbl_rows = conn
        .query(
            "SELECT count(*) FROM sqlite_master WHERE type = 'table' AND LOWER(name) = LOWER(?1)",
            crate::turso_params![tbl_name.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let tbl_exists = tbl_rows
        .next()
        .await
        .ok()
        .flatten()
        .and_then(|r| r.get::<i64>(0).ok())
        .unwrap_or(0)
        > 0;
    if !tbl_exists {
        return Err(format!(
            "Parent table '{}' does not exist yet — create '{}' first before creating index '{}'",
            tbl_name, tbl_name, index_name
        ));
    }

    let drop_sql = format!("DROP INDEX IF EXISTS \"{}\"", index_name.replace('"', "\"\""));
    let _ = conn.execute(&drop_sql, crate::turso_params![]).await;

    conn.execute(sql, crate::turso_params![])
        .await
        .map_err(|e| format!("Failed to create index '{}': {}", index_name, e))?;

    state.schema_cache.write().await.remove(&profile_id);

    Ok(format!("Index '{}' created/recreated successfully", index_name))
}

/// Sync owner user, AI agents, profile row and home page from Central DB to UserDB.
/// Ensures the newly connected UserDB is fully populated with profile records and never reports "Profile not found".
pub async fn sync_profile_seed_to_userdb(
    cdb: &crate::db::central::CentralDb,
    user_db: &crate::db::user::UserDb,
    profile_id: &str,
    force_seed: bool,
) -> Result<(), String> {
    let conn = user_db.conn().map_err(|e| e.to_string())?;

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

    if let Ok(p) = cdb.get_profile_by_id(profile_id).await {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;

        if needs_profile_seed || force_seed {
            // 1. Seed Owner User
            if let Ok(u) = cdb.get_user_by_id(&p.user_id).await {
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
            if let Ok(cconn) = cdb.conn() {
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

        if needs_profile_seed || force_seed {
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

            // 3. Upsert Profile (track whether brand-new to seed PO Desk purchase accounting default)
            let is_new_profile = match conn
                .query(
                    "SELECT 1 FROM profiles WHERE id = ?1 LIMIT 1",
                    crate::turso_params![p.id.clone()],
                )
                .await
            {
                Ok(mut rows) => rows.next().await.ok().flatten().is_none(),
                Err(_) => false,
            };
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

            // Enable purchase auto-accounting by default ONLY for newly created profiles;
            // existing profiles default to false (absent) until owner enables in PO Desk Settings.
            if is_new_profile {
                let flag_id = format!("cfg_po_desk_flags_{}", &p.id.chars().take(12).collect::<String>());
                let _ = conn
                    .execute(
                        "INSERT OR IGNORE INTO shop_configs (id, profile_id, config_key, config_val, updated_at)
                         VALUES (?1, ?2, 'po_desk_flags', '{\"enabled\":false,\"purchase_accounting_enabled\":true}', strftime('%s','now'))",
                        crate::turso_params![flag_id, p.id.clone()],
                    )
                    .await;
            }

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

            // 5. Auto-install default apps ("artifacts") in profile_apps during onboarding provision
            let mut default_installed: Vec<String> = Vec::new();
            if let Ok(mut app_rows) = conn
                .query(
                    "SELECT installed FROM profile_apps WHERE profile_id = ?1 LIMIT 1",
                    crate::turso_params![p.id.clone()],
                )
                .await
            {
                if let Ok(Some(row)) = app_rows.next().await {
                    let raw: String = row.get(0).unwrap_or_else(|_| "[]".to_string());
                    if let Ok(parsed) = serde_json::from_str::<Vec<String>>(&raw) {
                        default_installed = parsed;
                    }
                }
            }
            if !default_installed.iter().any(|a| a == "artifacts") {
                default_installed.push("artifacts".to_string());
                if let Ok(installed_json) = serde_json::to_string(&default_installed) {
                    let _ = conn
                        .execute(
                            "INSERT INTO profile_apps (id, profile_id, installed, updated_at)
                             VALUES (?1, ?2, ?3, ?4)
                             ON CONFLICT(profile_id) DO UPDATE SET
                               installed  = excluded.installed,
                               updated_at = excluded.updated_at",
                            crate::turso_params![
                                format!("apps-{}", p.id),
                                p.id.clone(),
                                installed_json,
                                now,
                            ],
                        )
                        .await;
                }
            }

            log::info!(
                "Owner user, AI agents, Profile, Home page, and default apps synced in UserDB for {}",
                profile_id
            );
        }
    }

    Ok(())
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
    window: tauri::WebviewWindow,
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
    let win_prof = state.get_profile_for_window(window.label()).await;
    let target_id = profile_id
        .filter(|s| !s.trim().is_empty())
        .or(win_prof)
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

    // Sync owner user, AI agents, profile row and home page into UserDB
    let _ = sync_profile_seed_to_userdb(&db_guard, &user_db, &target_id, true).await;

    // Bind ONLY this window label & store DB handle in the per-profile pool
    state.bind_window_profile(window.label(), target_id.clone()).await;
    crate::license::save_profile_id(&target_id);

    // Mark as ready in session cache
    state.ready_profiles.write().await.insert(target_id.clone());

    drop(db_guard);

    state.set_profile_user_db(&target_id, user_db).await;
    state.set_profile_org(&target_id, org.clone()).await;
    state.set_org_license(&org.id, license.clone()).await;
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
pub async fn connect_from_keychain(state: &Arc<AppState>, profile_id: &str) -> anyhow::Result<()> {
    use crate::db::user::UserDb;

    // ── Step 0: Gating ownership & access BEFORE ready_profiles check ────────
    crate::commands::organization::verify_profile_access(state, profile_id)
        .await
        .map_err(|e| anyhow::anyhow!(e))?;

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
            state.set_profile_user_db(profile_id, user_db).await;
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
        // ── Step 4.5: Lightweight versioned + missing-migration check on startup ──
        // If CentralDB schema_version is ahead of this binary (e.g. Mac on 0.0.27, mobile on 0.0.25),
        // ignore completely so older clients never fight or downgrade newer devices.
        let current_version = crate::db::schema_version::SCHEMA_VERSION;
        let db_version = schema_version.unwrap_or_default();
        if crate::db::schema_version::is_db_ahead(&db_version, current_version) {
            log::debug!(
                "UserDB schema ahead ({} > {}) — ignoring migrations for profile {}",
                db_version,
                current_version,
                profile_id
            );
        } else {
            let is_upgrade =
                crate::db::schema_version::should_run_migrations(&db_version, current_version);
            match crate::db::provision::ensure_migrations_up_to_version(
                &user_db,
                Some(&db_version),
                current_version,
            )
            .await
            {
                Ok((newly_added, _)) => {
                    if newly_added > 0 {
                        log::info!(
                            "Startup applied {} migration(s) for profile {} (db={}, app={})",
                            newly_added,
                            profile_id,
                            db_version,
                            current_version
                        );
                    }
                    if is_upgrade {
                        if let Err(e) = db.update_schema_version(profile_id, current_version).await {
                            log::warn!(
                                "Failed to update schema version for profile {}: {}",
                                profile_id,
                                e
                            );
                        }
                    }
                }
                Err(e) => {
                    log::warn!("Migration error for profile {}: {}", profile_id, e);
                }
            }
        }
    }

    // ── Step 5: Sync owner user, AI agents, and profile row to UserDB ────
    let _ = sync_profile_seed_to_userdb(
        &db,
        &user_db,
        profile_id,
        last_provisioned_at.is_none(),
    )
    .await;

    // ── Step 6: Mark ready — future re-switches skip all guard queries ───────
    state
        .ready_profiles
        .write()
        .await
        .insert(profile_id.to_string());

    state.set_profile_user_db(profile_id, user_db).await;
    Ok(())
}

static BG_USER_DB_CACHE: std::sync::OnceLock<
    tokio::sync::RwLock<std::collections::HashMap<String, crate::db::user::UserDb>>,
> = std::sync::OnceLock::new();

static BG_PROFILE_ACCESS_CACHE: std::sync::OnceLock<
    tokio::sync::RwLock<std::collections::HashMap<(String, String), i64>>,
> = std::sync::OnceLock::new();

static BG_PROFILE_LIST_CACHE: std::sync::OnceLock<
    tokio::sync::RwLock<Option<(String, Vec<String>, i64)>>,
> = std::sync::OnceLock::new();

static BG_PROFILE_TICK_COOLDOWN: std::sync::OnceLock<
    tokio::sync::RwLock<std::collections::HashMap<(String, String), i64>>,
> = std::sync::OnceLock::new();

const BG_CACHE_TTL_SECS: i64 = 900;

fn bg_user_db_cache(
) -> &'static tokio::sync::RwLock<std::collections::HashMap<String, crate::db::user::UserDb>> {
    BG_USER_DB_CACHE.get_or_init(|| tokio::sync::RwLock::new(std::collections::HashMap::new()))
}

fn bg_profile_access_cache(
) -> &'static tokio::sync::RwLock<std::collections::HashMap<(String, String), i64>> {
    BG_PROFILE_ACCESS_CACHE.get_or_init(|| tokio::sync::RwLock::new(std::collections::HashMap::new()))
}

fn bg_profile_list_cache(
) -> &'static tokio::sync::RwLock<Option<(String, Vec<String>, i64)>> {
    BG_PROFILE_LIST_CACHE.get_or_init(|| tokio::sync::RwLock::new(None))
}

fn bg_profile_tick_cooldown(
) -> &'static tokio::sync::RwLock<std::collections::HashMap<(String, String), i64>> {
    BG_PROFILE_TICK_COOLDOWN.get_or_init(|| tokio::sync::RwLock::new(std::collections::HashMap::new()))
}

/// Clears cached background DB handles, access proofs, and profile enumerations (e.g. on sign-out).
pub(crate) async fn invalidate_bg_profile_caches() {
    bg_user_db_cache().write().await.clear();
    bg_profile_access_cache().write().await.clear();
    *bg_profile_list_cache().write().await = None;
    bg_profile_tick_cooldown().write().await.clear();
}

/// Returns `true` if background work should check `profile_id` for `scope` now.
/// The active profile is always checked; inactive profiles are gated by `inactive_cooldown_secs` in RAM.
pub(crate) async fn should_sweep_bg_profile(
    state: &Arc<AppState>,
    scope: &str,
    profile_id: &str,
    inactive_cooldown_secs: i64,
) -> bool {
    if state.is_profile_open(profile_id).await {
        return true;
    }
    let now = chrono::Utc::now().timestamp();
    let key = (scope.to_string(), profile_id.to_string());
    {
        let map = bg_profile_tick_cooldown().read().await;
        if let Some(&prev) = map.get(&key) {
            if now >= prev && now - prev < inactive_cooldown_secs {
                return false;
            }
        }
    }
    bg_profile_tick_cooldown().write().await.insert(key, now);
    true
}

/// Opens (and caches) a `UserDb` handle for background/cron execution on any accessible
/// `profile_id` without modifying `state.active_profile_id` or `state.user_db`.
/// Skips profiles whose UserDB has never been provisioned yet.
pub async fn connect_profile_user_db_background(
    state: &Arc<AppState>,
    profile_id: &str,
) -> anyhow::Result<crate::db::user::UserDb> {
    if let Some(active_db) = state.user_dbs.read().await.get(profile_id).cloned() {
        return Ok(active_db);
    }

    let now = chrono::Utc::now().timestamp();
    let current_user_id = state.get_current_user_id().await;
    let access_key = (current_user_id.clone(), profile_id.to_string());

    // Fast path: already verified recently AND UserDB handle already open in memory (0 CentralDB queries).
    if let Some(cached_db) = bg_user_db_cache().read().await.get(profile_id).cloned() {
        let verified_recently = bg_profile_access_cache()
            .read()
            .await
            .get(&access_key)
            .map(|&ts| now >= ts && now - ts < BG_CACHE_TTL_SECS)
            .unwrap_or(false);
        if verified_recently {
            return Ok(cached_db);
        }
    }

    let cdb_opt = state.cdb().await.ok();

    if cdb_opt.is_some() {
        if let Err(e) = crate::commands::organization::verify_profile_access(state, profile_id).await {
            bg_user_db_cache().write().await.remove(profile_id);
            bg_profile_access_cache().write().await.remove(&access_key);
            return Err(anyhow::anyhow!(e));
        }
        bg_profile_access_cache().write().await.insert(access_key, now);
    } else if !state.is_profile_open(profile_id).await {
        return Err(anyhow::anyhow!(
            "Central DB unavailable; cannot verify access to non-active profile {}",
            profile_id
        ));
    }

    if let Some(cached_db) = bg_user_db_cache().read().await.get(profile_id).cloned() {
        return Ok(cached_db);
    }

    let mut cached_creds = load_from_keychain(profile_id).ok();

    let (last_provisioned_at, schema_version, url, token) = match (cached_creds.take(), cdb_opt.as_ref()) {
        (Some((u, t)), Some(cdb)) => {
            let (lpa, sv) = cdb
                .get_provision_status_light(profile_id)
                .await
                .unwrap_or((Some(1), Some(crate::db::schema_version::SCHEMA_VERSION.to_string())));
            (lpa, sv, u, t)
        }
        (Some((u, t)), None) => {
            (
                Some(1),
                Some(crate::db::schema_version::SCHEMA_VERSION.to_string()),
                u,
                t,
            )
        }
        (None, Some(cdb)) => {
            let (turso_url, encrypted_token, lpa, sv) = cdb
                .get_userdb_creds_full(profile_id)
                .await
                .map_err(|e| anyhow::anyhow!("No UserDB creds for profile {}: {}", profile_id, e))?;
            if lpa.is_none() {
                return Err(anyhow::anyhow!("Profile {} UserDB not provisioned yet", profile_id));
            }
            let secret = crate::commands::settings::get_secret();
            let plaintext = crate::vault::decrypt(&encrypted_token, &secret, profile_id)
                .map_err(|e| anyhow::anyhow!("Decrypt failed for profile {}: {}", profile_id, e))?;
            let _ = store_in_keychain(profile_id, &turso_url, &plaintext);
            (lpa, sv, turso_url, plaintext)
        }
        (None, None) => {
            return Err(anyhow::anyhow!(
                "Central DB not ready and no local creds cached for profile {}",
                profile_id
            ));
        }
    };

    if last_provisioned_at.is_none() {
        return Err(anyhow::anyhow!("Profile {} UserDB not provisioned yet", profile_id));
    }

    let user_db = crate::db::user::UserDb::connect(&url, &token).await?;

    if !state.ready_profiles.read().await.contains(profile_id) {
        if let Some(ref cdb) = cdb_opt {
            let current_version = crate::db::schema_version::SCHEMA_VERSION;
            let db_version = schema_version.unwrap_or_default();
            if !crate::db::schema_version::is_db_ahead(&db_version, current_version) {
                let is_upgrade =
                    crate::db::schema_version::should_run_migrations(&db_version, current_version);
                match crate::db::provision::ensure_migrations_up_to_version(
                    &user_db,
                    Some(&db_version),
                    current_version,
                )
                .await
                {
                    Ok((newly_added, _)) => {
                        if newly_added > 0 {
                            log::info!(
                                "[bg-db] Startup applied {} migration(s) for profile {} (db={}, app={})",
                                newly_added,
                                profile_id,
                                db_version,
                                current_version
                            );
                        }
                        if is_upgrade {
                            let _ = cdb.update_schema_version(profile_id, current_version).await;
                        }
                    }
                    Err(e) => {
                        log::warn!("[bg-db] Migration error for profile {}: {}", profile_id, e);
                    }
                }
            }
            state.ready_profiles.write().await.insert(profile_id.to_string());
        }
    }

    bg_user_db_cache()
        .write()
        .await
        .insert(profile_id.to_string(), user_db.clone());
    Ok(user_db)
}

/// Resolves `(profile_id, UserDb)` for ONLY the currently active profile in `AppState`
/// without hitting CentralDB to enumerate other organizations or workspaces.
pub async fn resolve_active_profile_db(
    state: &Arc<AppState>,
) -> Vec<(String, crate::db::user::UserDb)> {
    state.all_bound_profile_dbs().await
}

/// Resolves `(profile_id, UserDb)` for ALL projects (profiles) across ALL organizations
/// accessible to the signed-in user (prioritizing all currently open window profiles first).
pub async fn resolve_all_user_profile_dbs(
    state: &Arc<AppState>,
) -> Vec<(String, crate::db::user::UserDb)> {
    let mut ordered_ids: Vec<String> = Vec::new();
    let mut seen = std::collections::HashSet::new();

    for pid in state.window_profiles.read().await.values() {
        if !pid.trim().is_empty() && seen.insert(pid.clone()) {
            ordered_ids.push(pid.clone());
        }
    }

    if let Ok(cdb) = state.cdb().await {
        let now = chrono::Utc::now().timestamp();
        let fast_uid = {
            let curr = state.get_current_user_id().await;
            if curr != "owner" && !curr.is_empty() && !curr.starts_with("user_") {
                Some(curr)
            } else {
                crate::license::load_cached_user_id().filter(|id| !id.is_empty() && !id.starts_with("user_"))
            }
        };

        let mut used_list_cache = false;
        if let Some(ref uid) = fast_uid {
            if let Some((ref c_uid, ref c_ids, ts)) = *bg_profile_list_cache().read().await {
                if c_uid == uid && now >= ts && now - ts < BG_CACHE_TTL_SECS {
                    for pid in c_ids {
                        if seen.insert(pid.clone()) {
                            ordered_ids.push(pid.clone());
                        }
                    }
                    used_list_cache = true;
                }
            }
        }

        if !used_list_cache {
            let auth_info = crate::commands::auth::auth_status_native(state).await.ok().flatten();
            let cached_uid = crate::license::load_cached_user_id();

            let mut users_id = String::new();
            if let Some(ref auth) = auth_info {
                if !auth.user.id.is_empty() && !auth.user.id.starts_with("user_") {
                    users_id = auth.user.id.clone();
                } else if !auth.user.workos_id.is_empty() {
                    if let Ok(res_id) = cdb.get_user_id_by_workos_id(&auth.user.workos_id).await {
                        users_id = res_id;
                    }
                }
            }
            if users_id.is_empty() {
                if let Some(ref c_id) = cached_uid {
                    if c_id.starts_with("user_") {
                        if let Ok(res_id) = cdb.get_user_id_by_workos_id(c_id).await {
                            users_id = res_id;
                        }
                    } else {
                        users_id = c_id.clone();
                    }
                }
            }
            if users_id.is_empty() {
                let curr = state.get_current_user_id().await;
                if curr != "owner" {
                    users_id = curr;
                }
            }

            if !users_id.is_empty() {
                if let Ok(orgs) = cdb.get_user_and_invited_organizations(&users_id).await {
                    for org in orgs {
                        if let Ok(org_profiles) = cdb.get_profiles_for_org_and_invites(&org.id, &users_id).await {
                            for p in org_profiles {
                                if seen.insert(p.id.clone()) {
                                    ordered_ids.push(p.id);
                                }
                            }
                        }
                    }
                }
                if let Ok(user_profiles) = cdb.get_profiles_for_user(&users_id).await {
                    for p in user_profiles {
                        if seen.insert(p.id.clone()) {
                            ordered_ids.push(p.id);
                        }
                    }
                }
                *bg_profile_list_cache().write().await = Some((users_id, ordered_ids.clone(), now));
            }
        }
    }

    let mut out = Vec::with_capacity(ordered_ids.len());
    for pid in ordered_ids {
        match connect_profile_user_db_background(state, &pid).await {
            Ok(db) => out.push((pid, db)),
            Err(e) => {
                log::debug!("[bg-db] Skipping profile {}: {}", pid, e);
            }
        }
    }
    out
}

#[derive(serde::Serialize, serde::Deserialize, Debug, Clone)]
pub struct RawSqlResult {
    pub columns: Vec<String>,
    pub rows: Vec<Vec<serde_json::Value>>,
    pub rows_affected: u64,
    pub execution_time_ms: u128,
}

fn parse_cell_to_json_val(cell: &serde_json::Value) -> serde_json::Value {
    match cell.get("type").and_then(|t| t.as_str()) {
        Some("text") => {
            let val = cell.get("value").and_then(|v| v.as_str()).unwrap_or("");
            serde_json::Value::String(val.to_string())
        }
        Some("integer") => {
            if let Some(v_str) = cell.get("value").and_then(|v| v.as_str()) {
                if let Ok(i) = v_str.parse::<i64>() {
                    return serde_json::json!(i);
                }
            } else if let Some(i) = cell.get("value").and_then(|v| v.as_i64()) {
                return serde_json::json!(i);
            }
            serde_json::Value::Null
        }
        Some("float") => {
            if let Some(f) = cell.get("value").and_then(|v| v.as_f64()) {
                serde_json::json!(f)
            } else {
                serde_json::Value::Null
            }
        }
        Some("blob") => {
            let b64 = cell.get("base64").and_then(|v| v.as_str()).unwrap_or("");
            serde_json::Value::String(format!("[BLOB: {}]", b64))
        }
        Some("null") => serde_json::Value::Null,
        _ => {
            if cell.is_null() {
                serde_json::Value::Null
            } else if let Some(s) = cell.as_str() {
                serde_json::Value::String(s.to_string())
            } else {
                cell.clone()
            }
        }
    }
}

/// Execute custom raw SQL statement(s) against the active UserDB (Turso).
/// Returns columns, rows, rows_affected, and execution duration in milliseconds.
#[tauri::command]
pub async fn execute_raw_sql(
    sql: String,
    window: tauri::WebviewWindow, state: State<'_, Arc<AppState>>,
) -> Result<RawSqlResult, String> {
    let profile_id = state
        .get_profile_for_window(window.label())
        .await
        .ok_or("No active profile selected")?;

    let trimmed = sql.trim();
    if trimmed.is_empty() {
        return Err("SQL query cannot be empty".to_string());
    }

    let udb_guard = state.require_user_db_for_window(window.label()).await.ok();
    let udb = udb_guard
        .as_ref()
        .ok_or("UserDB not connected for active profile")?;
    let conn = udb.conn().map_err(|e| e.to_string())?;

    let start = std::time::Instant::now();

    // Check if SQL contains multiple statements
    let is_multi = trimmed.contains(';')
        && trimmed
            .split(';')
            .filter(|s| !s.trim().is_empty())
            .count()
            > 1;

    let (columns, rows, rows_affected) = if is_multi {
        let stmts: Vec<&str> = trimmed
            .split(';')
            .map(|s| s.trim())
            .filter(|s| !s.is_empty())
            .collect();

        let mut last_cols = Vec::new();
        let mut last_rows = Vec::new();
        let mut total_affected = 0u64;

        for stmt in &stmts {
            let requests = serde_json::json!({
                "requests": [
                    { "type": "execute", "stmt": { "sql": stmt } },
                    { "type": "close" }
                ]
            });

            let resp = conn
                .send_pipeline_request(&requests)
                .await
                .map_err(|e| e.to_string())?;
            if let Some(first) = resp.get("results").and_then(|r| r.get(0)) {
                if first.get("type").and_then(|t| t.as_str()) == Some("error") {
                    let err_msg = first
                        .get("error")
                        .and_then(|e| e.get("message"))
                        .and_then(|m| m.as_str())
                        .unwrap_or("Turso query error");
                    return Err(format!("Error executing '{}': {}", stmt, err_msg));
                }

                if let Some(res) = first.get("response").and_then(|r| r.get("result")) {
                    if let Some(affected) = res.get("affected_row_count").and_then(|a| a.as_u64())
                    {
                        total_affected += affected;
                    }
                    if let Some(cols) = res.get("cols").and_then(|c| c.as_array()) {
                        last_cols = cols
                            .iter()
                            .map(|c| {
                                c.get("name")
                                    .and_then(|n| n.as_str())
                                    .unwrap_or("")
                                    .to_string()
                            })
                            .collect();
                    }
                    if let Some(raw_rows) = res.get("rows").and_then(|r| r.as_array()) {
                        last_rows = raw_rows
                            .iter()
                            .map(|row| {
                                row.as_array()
                                    .map(|cells| {
                                        cells.iter().map(parse_cell_to_json_val).collect()
                                    })
                                    .unwrap_or_default()
                            })
                            .collect();
                    }
                }
            }
        }
        (last_cols, last_rows, total_affected)
    } else {
        let requests = serde_json::json!({
            "requests": [
                { "type": "execute", "stmt": { "sql": trimmed } },
                { "type": "close" }
            ]
        });

        let resp = conn
            .send_pipeline_request(&requests)
            .await
            .map_err(|e| e.to_string())?;
        if let Some(first) = resp.get("results").and_then(|r| r.get(0)) {
            if first.get("type").and_then(|t| t.as_str()) == Some("error") {
                let err_msg = first
                    .get("error")
                    .and_then(|e| e.get("message"))
                    .and_then(|m| m.as_str())
                    .unwrap_or("Turso query error");
                return Err(err_msg.to_string());
            }

            if let Some(res) = first.get("response").and_then(|r| r.get("result")) {
                let cols: Vec<String> = res
                    .get("cols")
                    .and_then(|c| c.as_array())
                    .map(|cols| {
                        cols.iter()
                            .map(|c| {
                                c.get("name")
                                    .and_then(|n| n.as_str())
                                    .unwrap_or("")
                                    .to_string()
                            })
                            .collect()
                    })
                    .unwrap_or_default();

                let raw_rows = res
                    .get("rows")
                    .and_then(|r| r.as_array())
                    .cloned()
                    .unwrap_or_default();
                let rows: Vec<Vec<serde_json::Value>> = raw_rows
                    .iter()
                    .map(|row| {
                        row.as_array()
                            .map(|cells| cells.iter().map(parse_cell_to_json_val).collect())
                            .unwrap_or_default()
                    })
                    .collect();

                let affected = res
                    .get("affected_row_count")
                    .and_then(|a| a.as_u64())
                    .unwrap_or(0);
                (cols, rows, affected)
            } else {
                (Vec::new(), Vec::new(), 0)
            }
        } else {
            (Vec::new(), Vec::new(), 0)
        }
    };

    let elapsed = start.elapsed().as_millis();

    // If DDL or table modifying query, invalidate schema cache
    let upper = trimmed.to_uppercase();
    if upper.contains("CREATE")
        || upper.contains("DROP")
        || upper.contains("ALTER")
        || upper.contains("PROFILE_APPS")
    {
        state.schema_cache.write().await.remove(&profile_id);
    }

    Ok(RawSqlResult {
        columns,
        rows,
        rows_affected,
        execution_time_ms: elapsed,
    })
}


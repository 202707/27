pub const SCHEMA_VERSION: &str = "2026-10-01b";

pub const CORE_MIGRATIONS: &[crate::db::schema::Migration] = &[
    crate::db::schema::Migration {
        id: "shop_item_variants_color_hex_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN color_hex TEXT",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_cli_resume_ref_v1",
        table: "agent_chat_sessions",
        sql: "ALTER TABLE agent_chat_sessions ADD COLUMN cli_resume_ref TEXT",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_mode_v1",
        table: "agent_chat_sessions",
        sql: "ALTER TABLE agent_chat_sessions ADD COLUMN mode TEXT NOT NULL DEFAULT 'hosted'",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_domain_v1",
        table: "agent_chat_sessions",
        sql: "ALTER TABLE agent_chat_sessions ADD COLUMN domain TEXT",
    },
    crate::db::schema::Migration {
        id: "agent_commands_v1",
        table: "agent_commands",
        sql: "CREATE TABLE IF NOT EXISTS agent_commands (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, name TEXT NOT NULL, slash TEXT NOT NULL, description TEXT, prompt_template TEXT, domain_tags TEXT NOT NULL DEFAULT '[]', required_tools TEXT NOT NULL DEFAULT '[]', is_builtin INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')), updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now')))",
    },
    crate::db::schema::Migration {
        id: "shop_daily_analytics_tax_snapshot_v1",
        table: "shop_daily_analytics",
        sql: "ALTER TABLE shop_daily_analytics ADD COLUMN tax_snapshot TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "shop_daily_analytics_account_snapshot_v1",
        table: "shop_daily_analytics",
        sql: "ALTER TABLE shop_daily_analytics ADD COLUMN account_snapshot TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "shop_monthly_analytics_tax_snapshot_v1",
        table: "shop_monthly_analytics",
        sql: "ALTER TABLE shop_monthly_analytics ADD COLUMN tax_snapshot TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "shop_monthly_analytics_account_snapshot_v1",
        table: "shop_monthly_analytics",
        sql: "ALTER TABLE shop_monthly_analytics ADD COLUMN account_snapshot TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "fin_tax_analytics_table_v1",
        table: "fin_tax_analytics",
        sql: "CREATE TABLE IF NOT EXISTS fin_tax_analytics (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL UNIQUE, total_tax_collected REAL NOT NULL DEFAULT 0, total_taxable_amount REAL NOT NULL DEFAULT 0, total_itc_claimed REAL NOT NULL DEFAULT 0, net_tax_liability REAL NOT NULL DEFAULT 0, total_tax_invoices INTEGER NOT NULL DEFAULT 0, tax_7d TEXT NOT NULL DEFAULT '[]', tax_30d TEXT NOT NULL DEFAULT '[]', tax_12m TEXT NOT NULL DEFAULT '[]', liability_7d TEXT NOT NULL DEFAULT '[]', liability_30d TEXT NOT NULL DEFAULT '[]', liability_12m TEXT NOT NULL DEFAULT '[]', tax_lifetime TEXT NOT NULL DEFAULT '{}', liability_lifetime TEXT NOT NULL DEFAULT '{}', itc_lifetime TEXT NOT NULL DEFAULT '{}', slab_breakdown TEXT NOT NULL DEFAULT '{}', last_aggregated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')), created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')))",
    },
    crate::db::schema::Migration {
        id: "fin_accounts_analytics_table_v1",
        table: "fin_accounts_analytics",
        sql: "CREATE TABLE IF NOT EXISTS fin_accounts_analytics (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL UNIQUE, total_income REAL NOT NULL DEFAULT 0, total_expenses REAL NOT NULL DEFAULT 0, net_profit REAL NOT NULL DEFAULT 0, profit_margin_pct REAL NOT NULL DEFAULT 0, total_assets REAL NOT NULL DEFAULT 0, total_liabilities REAL NOT NULL DEFAULT 0, total_equity REAL NOT NULL DEFAULT 0, unreconciled_txns INTEGER NOT NULL DEFAULT 0, active_accounts_count INTEGER NOT NULL DEFAULT 0, income_7d TEXT NOT NULL DEFAULT '[]', income_30d TEXT NOT NULL DEFAULT '[]', income_12m TEXT NOT NULL DEFAULT '[]', expense_7d TEXT NOT NULL DEFAULT '[]', expense_30d TEXT NOT NULL DEFAULT '[]', expense_12m TEXT NOT NULL DEFAULT '[]', profit_7d TEXT NOT NULL DEFAULT '[]', profit_30d TEXT NOT NULL DEFAULT '[]', profit_12m TEXT NOT NULL DEFAULT '[]', pnl_7d TEXT NOT NULL DEFAULT '[]', pnl_30d TEXT NOT NULL DEFAULT '[]', pnl_12m TEXT NOT NULL DEFAULT '[]', income_lifetime TEXT NOT NULL DEFAULT '{}', expense_lifetime TEXT NOT NULL DEFAULT '{}', profit_lifetime TEXT NOT NULL DEFAULT '{}', pnl_lifetime TEXT NOT NULL DEFAULT '{}', expense_breakdown TEXT NOT NULL DEFAULT '{}', last_aggregated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')), created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')), updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')))",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_reasoning_tokens_v1",
        table: "agent_chat_sessions",
        sql: "ALTER TABLE agent_chat_sessions ADD COLUMN reasoning_tokens INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_prompt_cost_v1",
        table: "agent_chat_sessions",
        sql: "ALTER TABLE agent_chat_sessions ADD COLUMN prompt_cost REAL NOT NULL DEFAULT 0.0",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_completion_cost_v1",
        table: "agent_chat_sessions",
        sql: "ALTER TABLE agent_chat_sessions ADD COLUMN completion_cost REAL NOT NULL DEFAULT 0.0",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_reasoning_cost_v1",
        table: "agent_chat_sessions",
        sql: "ALTER TABLE agent_chat_sessions ADD COLUMN reasoning_cost REAL NOT NULL DEFAULT 0.0",
    },
    crate::db::schema::Migration {
        id: "agent_analytics_total_reasoning_tokens_v1",
        table: "agent_analytics",
        sql: "ALTER TABLE agent_analytics ADD COLUMN total_reasoning_tokens INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "agent_analytics_tool_calls_7d_v1",
        table: "agent_analytics",
        sql: "ALTER TABLE agent_analytics ADD COLUMN tool_calls_7d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "agent_analytics_tool_calls_30d_v1",
        table: "agent_analytics",
        sql: "ALTER TABLE agent_analytics ADD COLUMN tool_calls_30d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "agent_analytics_tool_calls_12m_v1",
        table: "agent_analytics",
        sql: "ALTER TABLE agent_analytics ADD COLUMN tool_calls_12m TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "agent_analytics_tool_calls_lifetime_v1",
        table: "agent_analytics",
        sql: "ALTER TABLE agent_analytics ADD COLUMN tool_calls_lifetime TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "fin_accounts_analytics_total_cogs_v1",
        table: "fin_accounts_analytics",
        sql: "ALTER TABLE fin_accounts_analytics ADD COLUMN total_cogs REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "fin_accounts_analytics_gross_profit_v1",
        table: "fin_accounts_analytics",
        sql: "ALTER TABLE fin_accounts_analytics ADD COLUMN gross_profit REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "fin_accounts_analytics_gross_margin_v1",
        table: "fin_accounts_analytics",
        sql: "ALTER TABLE fin_accounts_analytics ADD COLUMN gross_margin_pct REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "fin_accounts_analytics_cogs_7d_v1",
        table: "fin_accounts_analytics",
        sql: "ALTER TABLE fin_accounts_analytics ADD COLUMN cogs_7d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "fin_accounts_analytics_cogs_30d_v1",
        table: "fin_accounts_analytics",
        sql: "ALTER TABLE fin_accounts_analytics ADD COLUMN cogs_30d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "fin_accounts_analytics_cogs_12m_v1",
        table: "fin_accounts_analytics",
        sql: "ALTER TABLE fin_accounts_analytics ADD COLUMN cogs_12m TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "fin_accounts_analytics_cogs_lifetime_v1",
        table: "fin_accounts_analytics",
        sql: "ALTER TABLE fin_accounts_analytics ADD COLUMN cogs_lifetime TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_total_cost_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN total_cost REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_cost_7d_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN cost_7d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_cost_30d_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN cost_30d TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_cost_12m_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN cost_12m TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_billing_analytics_cost_lifetime_v1",
        table: "shop_billing_analytics",
        sql: "ALTER TABLE shop_billing_analytics ADD COLUMN cost_lifetime TEXT NOT NULL DEFAULT '{}'",
    },
    crate::db::schema::Migration {
        id: "user_components_ts_v1",
        table: "user_components",
        sql: "ALTER TABLE user_components ADD COLUMN ts TEXT",
    },
    crate::db::schema::Migration {
        id: "user_components_is_global_v1",
        table: "user_components",
        sql: "ALTER TABLE user_components ADD COLUMN is_global INTEGER DEFAULT 0",
    },
];


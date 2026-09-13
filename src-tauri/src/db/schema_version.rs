// src-tauri/src/db/schema_version.rs

pub const SCHEMA_VERSION: &str = "2026-09-13b";

pub const CORE_MIGRATIONS: &[crate::db::schema::Migration] = &[
    crate::db::schema::Migration {
        id: "shop_item_variants_color_hex_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN color_hex TEXT",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_table_v1",
        table: "agent_chat_sessions",
        sql: "CREATE TABLE IF NOT EXISTS agent_chat_sessions (
            id         TEXT PRIMARY KEY,
            profile_id TEXT NOT NULL,
            title      TEXT,
            created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
            updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )",
    },
    crate::db::schema::Migration {
        id: "agent_chat_sessions_idx_v1",
        table: "agent_chat_sessions",
        sql: "CREATE INDEX IF NOT EXISTS idx_agent_chat_sessions_profile ON agent_chat_sessions (profile_id, updated_at DESC)",
    },
    crate::db::schema::Migration {
        id: "agent_chat_messages_table_v1",
        table: "agent_chat_messages",
        sql: "CREATE TABLE IF NOT EXISTS agent_chat_messages (
            id              TEXT PRIMARY KEY,
            session_id      TEXT NOT NULL,
            role            TEXT NOT NULL,
            content         TEXT NOT NULL,
            tool_calls_json TEXT,
            created_at      INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )",
    },
    crate::db::schema::Migration {
        id: "agent_chat_messages_idx_v1",
        table: "agent_chat_messages",
        sql: "CREATE INDEX IF NOT EXISTS idx_agent_chat_messages_session ON agent_chat_messages (session_id, created_at ASC)",
    },
    crate::db::schema::Migration {
        id: "brand_foundation_table_v1",
        table: "brand_foundation",
        sql: "CREATE TABLE IF NOT EXISTS brand_foundation (
            profile_id     TEXT PRIMARY KEY,
            about_me       TEXT,
            brand_voice    TEXT,
            working_style  TEXT,
            business_goals TEXT,
            created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now')),
            updated_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )",
    },
    crate::db::schema::Migration {
        id: "shop_shifts_table_v1",
        table: "shop_shifts",
        sql: "CREATE TABLE IF NOT EXISTS shop_shifts (
            id             TEXT PRIMARY KEY,
            profile_id     TEXT NOT NULL,
            staff_id       TEXT,
            opened_by      TEXT NOT NULL DEFAULT 'owner',
            closed_by      TEXT,
            opened_at      INTEGER NOT NULL DEFAULT (strftime('%s','now')),
            closed_at      INTEGER,
            opening_float  REAL NOT NULL DEFAULT 0,
            cash_sales     REAL NOT NULL DEFAULT 0,
            cash_refunds   REAL NOT NULL DEFAULT 0,
            cash_payouts   REAL NOT NULL DEFAULT 0,
            expected_cash  REAL NOT NULL DEFAULT 0,
            counted_cash   REAL,
            variance       REAL NOT NULL DEFAULT 0,
            status         TEXT NOT NULL DEFAULT 'open',
            notes          TEXT,
            summary_json   TEXT NOT NULL DEFAULT '{}',
            created_at     INTEGER NOT NULL DEFAULT (strftime('%s','now')),
            updated_at     INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )",
    },
    crate::db::schema::Migration {
        id: "shop_shifts_idx_v1",
        table: "shop_shifts",
        sql: "CREATE INDEX IF NOT EXISTS idx_shop_shifts_profile ON shop_shifts (profile_id, status, opened_at DESC)",
    },
    crate::db::schema::Migration {
        id: "shop_documents_is_modified_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN is_modified INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_documents_modified_at_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN modified_at INTEGER",
    },
    crate::db::schema::Migration {
        id: "shop_documents_idx_modified_v1",
        table: "shop_documents",
        sql: "CREATE INDEX IF NOT EXISTS idx_shop_documents_modified ON shop_documents (profile_id, is_modified, modified_at DESC)",
    },
    crate::db::schema::Migration {
        id: "shop_documents_modified_by_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN modified_by TEXT",
    },
    crate::db::schema::Migration {
        id: "content_authors_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN authors TEXT DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_items_notes_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN notes TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_agent_notes_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN agent_notes TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_documents_agent_notes_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN agent_notes TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_vendors_agent_notes_v1",
        table: "shop_vendors",
        sql: "ALTER TABLE shop_vendors ADD COLUMN agent_notes TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_customers_agent_notes_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN agent_notes TEXT",
    },
    crate::db::schema::Migration {
        id: "crm_contacts_agent_notes_v1",
        table: "crm_contacts",
        sql: "ALTER TABLE crm_contacts ADD COLUMN agent_notes TEXT",
    },
    crate::db::schema::Migration {
        id: "crm_deals_agent_notes_v1",
        table: "crm_deals",
        sql: "ALTER TABLE crm_deals ADD COLUMN agent_notes TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_item_variants_notes_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN notes TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_item_variants_agent_notes_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN agent_notes TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_warehouses_notes_v1",
        table: "shop_warehouses",
        sql: "ALTER TABLE shop_warehouses ADD COLUMN notes TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_warehouses_agent_notes_v1",
        table: "shop_warehouses",
        sql: "ALTER TABLE shop_warehouses ADD COLUMN agent_notes TEXT",
    },
];

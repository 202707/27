// src-tauri/src/db/schema_version.rs

pub const SCHEMA_VERSION: &str = "2026-09-09a";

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
];

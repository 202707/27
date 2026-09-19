pub const SCHEMA_VERSION: &str = "2026-09-20a";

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
];


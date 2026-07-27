// src-tauri/src/db/schema_version.rs

pub const SCHEMA_VERSION: &str = "2026-05-28e";

pub const CORE_MIGRATIONS: &[crate::db::schema::Migration] = &[
    crate::db::schema::Migration {
        id: "settings_language_p220",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN language TEXT",
    },
    crate::db::schema::Migration {
        id: "products_sponsorship_settings_p221",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN sponsorship_settings TEXT",
    },
    crate::db::schema::Migration {
        id: "user_components_primary_v1",
        table: "user_components",
        sql: "ALTER TABLE user_components ADD COLUMN is_primary INTEGER DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "settings_index_v1",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN \"index\" INTEGER DEFAULT 1",
    },
    // Phase 4 — Money Matters: business home currency + country for tax regime auto-detection
    crate::db::schema::Migration {
        id: "settings_currency_p4v1",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN currency TEXT NOT NULL DEFAULT 'INR'",
    },
    crate::db::schema::Migration {
        id: "settings_country_p4v1",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN country TEXT NOT NULL DEFAULT 'IN'",
    },
];

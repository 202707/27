// src-tauri/src/db/schema_version.rs

pub const SCHEMA_VERSION: &str = "2026-08-04a";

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
    crate::db::schema::Migration {
        id: "shop_items_user_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "shop_items_updated_by_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN updated_by TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "shop_items_shop_category_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN shop_category_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_parent_id_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN parent_id TEXT",
    },
    crate::db::schema::Migration {
        id: "content_updated_by_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN updated_by TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_documents_user_id_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "shop_documents_updated_by_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN updated_by TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "pages_updated_by_v1",
        table: "pages",
        sql: "ALTER TABLE pages ADD COLUMN updated_by TEXT",
    },
    crate::db::schema::Migration {
        id: "products_updated_by_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN updated_by TEXT",
    },
    crate::db::schema::Migration {
        id: "products_parent_id_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN parent_id TEXT",
    },
    crate::db::schema::Migration {
        id: "content_parent_id_v1",
        table: "content",
        sql: "ALTER TABLE content ADD COLUMN parent_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_tax_inclusive_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN tax_inclusive INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_tax_inclusive_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN tax_inclusive INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "products_tax_inclusive_v1",
        table: "products",
        sql: "ALTER TABLE products ADD COLUMN tax_inclusive INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "settings_supported_currencies_v1",
        table: "settings",
        sql: "ALTER TABLE settings ADD COLUMN supported_currencies TEXT NOT NULL DEFAULT '[\"INR\",\"USD\",\"EUR\",\"GBP\"]'",
    },
];

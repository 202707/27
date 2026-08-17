// src-tauri/src/db/schema_version.rs

pub const SCHEMA_VERSION: &str = "2026-08-17d";

pub const CORE_MIGRATIONS: &[crate::db::schema::Migration] = &[
    crate::db::schema::Migration {
        id: "shop_item_variants_color_hex_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN color_hex TEXT",
    },
    // ── fin_tax_configs print & header fields ─────────────────────────────────
    crate::db::schema::Migration {
        id: "fin_tax_configs_phone_v2",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN phone TEXT",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_state_code_v2",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN state_code TEXT",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_default_bill_design_v2",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN default_bill_design TEXT NOT NULL DEFAULT 'dotmatrix'",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_header_top_text_v2",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN header_top_text TEXT NOT NULL DEFAULT '[ OM ]'",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_invoice_title_text_v2",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN invoice_title_text TEXT NOT NULL DEFAULT '[ GST INVOICE ]'",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_digital_sign_url_v2",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN digital_sign_url TEXT",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_signatory_name_v2",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN signatory_name TEXT",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_jurisdiction_city_v2",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN jurisdiction_city TEXT",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_auto_print_enabled_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN auto_print_enabled INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_pos_printer_type_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN pos_printer_type TEXT NOT NULL DEFAULT 'system'",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_pos_printer_ip_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN pos_printer_ip TEXT NOT NULL DEFAULT ''",
    },
    // ── shop_categories & shop_units is_default ──────────────────────────────
    crate::db::schema::Migration {
        id: "shop_categories_is_default_v1",
        table: "shop_categories",
        sql: "ALTER TABLE shop_categories ADD COLUMN is_default INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_units_is_default_v1",
        table: "shop_units",
        sql: "ALTER TABLE shop_units ADD COLUMN is_default INTEGER NOT NULL DEFAULT 0",
    },
];

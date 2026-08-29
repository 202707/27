// src-tauri/src/db/schema_version.rs

pub const SCHEMA_VERSION: &str = "2026-08-29d";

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
    // ── Phase 4B migrations ───────────────────────────────────────────────────
    crate::db::schema::Migration {
        id: "shop_vendors_gst_compliance_rating_v1",
        table: "shop_vendors",
        sql: "ALTER TABLE shop_vendors ADD COLUMN gst_compliance_rating INTEGER",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_imei_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN imei TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_imei_idx_v1",
        table: "shop_document_lines",
        sql: "CREATE INDEX IF NOT EXISTS idx_shop_document_lines_imei ON shop_document_lines (imei) WHERE imei IS NOT NULL",
    },
    crate::db::schema::Migration {
        id: "shop_orders_gateway_payment_id_v1",
        table: "shop_orders",
        sql: "ALTER TABLE shop_orders ADD COLUMN gateway_payment_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_document_payments_gateway_ref_idx_v1",
        table: "shop_document_payments",
        sql: "CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_document_payments_gateway_ref ON shop_document_payments (profile_id, reference) WHERE reference IS NOT NULL",
    },
    // ── Phase 4C: Customer CRM & POS Enhancements ───────────────────────────
    crate::db::schema::Migration {
        id: "shop_tags_table_v1",
        table: "shop_tags",
        sql: "CREATE TABLE IF NOT EXISTS shop_tags (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, name TEXT NOT NULL, color TEXT, tag_type TEXT NOT NULL DEFAULT 'customer', created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')))",
    },
    crate::db::schema::Migration {
        id: "shop_tags_uniq_idx_v1",
        table: "shop_tags",
        sql: "CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_tags_uniq ON shop_tags (profile_id, name, tag_type)",
    },
    crate::db::schema::Migration {
        id: "shop_customers_tags_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'",
    },
    crate::db::schema::Migration {
        id: "shop_customers_collect_taxes_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN collect_taxes INTEGER NOT NULL DEFAULT 1",
    },
    crate::db::schema::Migration {
        id: "shop_customers_store_credit_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN store_credit REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_customers_accepts_email_marketing_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN accepts_email_marketing INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_customers_accepts_sms_marketing_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN accepts_sms_marketing INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_customers_addresses_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN addresses TEXT NOT NULL DEFAULT '[]'",
    },
    // ── Phase 4D: Store Credit Append-Only Ledger ─────────────────────────────
    crate::db::schema::Migration {
        id: "shop_customer_credit_ledger_table_v1",
        table: "shop_customer_credit_ledger",
        sql: "CREATE TABLE IF NOT EXISTS shop_customer_credit_ledger (id TEXT PRIMARY KEY, profile_id TEXT NOT NULL, customer_id TEXT NOT NULL, entry_type TEXT NOT NULL, amount REAL NOT NULL, balance_after REAL NOT NULL, document_id TEXT, payment_id TEXT, notes TEXT, created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')))",
    },
    crate::db::schema::Migration {
        id: "shop_customer_credit_ledger_cust_idx_v1",
        table: "shop_customer_credit_ledger",
        sql: "CREATE INDEX IF NOT EXISTS idx_shop_customer_credit_ledger_cust ON shop_customer_credit_ledger (customer_id, created_at)",
    },
    // ── Phase 4E: IGST Export & SEZ Zero-Rating Compliance (LUT) ─────────────
    crate::db::schema::Migration {
        id: "shop_customers_gst_supply_type_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN gst_supply_type TEXT NOT NULL DEFAULT 'regular'",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_lut_number_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN lut_number TEXT",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_lut_valid_until_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN lut_valid_until INTEGER",
    },
];

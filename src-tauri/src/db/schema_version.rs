// src-tauri/src/db/schema_version.rs

pub const SCHEMA_VERSION: &str = "2026-09-5b";

pub const CORE_MIGRATIONS: &[crate::db::schema::Migration] = &[
    crate::db::schema::Migration {
        id: "shop_item_variants_color_hex_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN color_hex TEXT",
    },
    // ── Wholesale, Pharma & Packaging Migrations ──────────────────────────────
    crate::db::schema::Migration {
        id: "shop_items_pack_size_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN pack_size TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_items_conversion_factor_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN conversion_factor REAL NOT NULL DEFAULT 1",
    },
    crate::db::schema::Migration {
        id: "shop_item_variants_pack_size_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN pack_size TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_item_variants_conversion_factor_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN conversion_factor REAL NOT NULL DEFAULT 1",
    },
    crate::db::schema::Migration {
        id: "shop_item_batches_mrp_v1",
        table: "shop_item_batches",
        sql: "ALTER TABLE shop_item_batches ADD COLUMN mrp REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_batches_landing_cost_v1",
        table: "shop_item_batches",
        sql: "ALTER TABLE shop_item_batches ADD COLUMN landing_cost REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_batches_pack_size_v1",
        table: "shop_item_batches",
        sql: "ALTER TABLE shop_item_batches ADD COLUMN pack_size TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_item_batches_conversion_factor_v1",
        table: "shop_item_batches",
        sql: "ALTER TABLE shop_item_batches ADD COLUMN conversion_factor REAL NOT NULL DEFAULT 1",
    },
    // ── Purchase Inward & Document Logistics Migrations ───────────────────────
    crate::db::schema::Migration {
        id: "shop_documents_vendor_bill_date_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN vendor_bill_date INTEGER",
    },
    crate::db::schema::Migration {
        id: "shop_documents_cash_discount_pct_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN cash_discount_pct REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_documents_cash_discount_amt_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN cash_discount_amt REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_documents_inward_expense_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN inward_expense REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_documents_transporter_name_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN transporter_name TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_documents_lr_number_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN lr_number TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_documents_vehicle_number_v1",
        table: "shop_documents",
        sql: "ALTER TABLE shop_documents ADD COLUMN vehicle_number TEXT",
    },
    // ── Document Lines Wholesale & Scheme Migrations ──────────────────────────
    crate::db::schema::Migration {
        id: "shop_document_lines_landing_cost_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN landing_cost REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_pack_size_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN pack_size TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_conversion_factor_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN conversion_factor REAL NOT NULL DEFAULT 1",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_scheme_on_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN scheme_on REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_document_lines_scheme_free_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN scheme_free REAL NOT NULL DEFAULT 0",
    },
    // ── Shop Items & Variants Today's Additions (Extra Discount & Schemes) ─────
    crate::db::schema::Migration {
        id: "shop_items_extra_discount_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN extra_discount REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_items_scheme_on_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN scheme_on REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_items_scheme_free_v1",
        table: "shop_items",
        sql: "ALTER TABLE shop_items ADD COLUMN scheme_free REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_variants_extra_discount_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN extra_discount REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_variants_scheme_on_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN scheme_on REAL NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "shop_item_variants_scheme_free_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN scheme_free REAL NOT NULL DEFAULT 0",
    },
    // ── Tax Configs (Global Tax & Tax Mode) ──────────────────────────────────
    crate::db::schema::Migration {
        id: "fin_tax_configs_tax_mode_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN tax_mode TEXT NOT NULL DEFAULT 'item'",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_global_tax_rate_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN global_tax_rate REAL",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_global_tax_rate_id_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN global_tax_rate_id TEXT",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_tax_inclusive_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN tax_inclusive INTEGER NOT NULL DEFAULT 0",
    },
    crate::db::schema::Migration {
        id: "fin_tax_configs_watermark_v1",
        table: "fin_tax_configs",
        sql: "ALTER TABLE fin_tax_configs ADD COLUMN watermark INTEGER NOT NULL DEFAULT 1",
    },
    // ── Document Lines Pricing Snapshot (Purchase Breakdown JSON) ───────────
    crate::db::schema::Migration {
        id: "shop_document_lines_pricing_snapshot_v1",
        table: "shop_document_lines",
        sql: "ALTER TABLE shop_document_lines ADD COLUMN pricing_snapshot TEXT",
    },
    // ── Customer & Vendor Image / Media Columns ──────────────────────────────
    crate::db::schema::Migration {
        id: "shop_customers_media_id_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN media_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_customers_image_url_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN image_url TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_vendors_media_id_v1",
        table: "shop_vendors",
        sql: "ALTER TABLE shop_vendors ADD COLUMN media_id TEXT",
    },
    crate::db::schema::Migration {
        id: "shop_vendors_image_url_v1",
        table: "shop_vendors",
        sql: "ALTER TABLE shop_vendors ADD COLUMN image_url TEXT",
    },
    // ── Customer Pin / Zip Code Migration ────────────────────────────────────
    crate::db::schema::Migration {
        id: "shop_customers_pincode_v1",
        table: "shop_customers",
        sql: "ALTER TABLE shop_customers ADD COLUMN pincode TEXT",
    },
    // ── Shop Discount Codes Audit Fields (User ID, Updated By, Updated At) ────
    crate::db::schema::Migration {
        id: "shop_discount_codes_user_id_v1",
        table: "shop_discount_codes",
        sql: "ALTER TABLE shop_discount_codes ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "shop_discount_codes_updated_by_v1",
        table: "shop_discount_codes",
        sql: "ALTER TABLE shop_discount_codes ADD COLUMN updated_by TEXT NOT NULL DEFAULT 'owner'",
    },
    crate::db::schema::Migration {
        id: "shop_discount_codes_updated_at_v1",
        table: "shop_discount_codes",
        sql: "ALTER TABLE shop_discount_codes ADD COLUMN updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))",
    },
];


pub const SCHEMA_VERSION: &str = "2026-09-14b";

pub const CORE_MIGRATIONS: &[crate::db::schema::Migration] = &[
    crate::db::schema::Migration {
        id: "shop_item_variants_color_hex_v1",
        table: "shop_item_variants",
        sql: "ALTER TABLE shop_item_variants ADD COLUMN color_hex TEXT",
    },
    crate::db::schema::Migration {
        id: "create_demo_bills_table_v1",
        table: "demo_bills",
        sql: "CREATE TABLE IF NOT EXISTS demo_bills (
            id                  TEXT PRIMARY KEY,
            profile_id          TEXT NOT NULL DEFAULT 'default',
            original_invoice_id TEXT,
            doc_number          TEXT NOT NULL,
            doc_date            INTEGER NOT NULL,
            payment_mode        TEXT NOT NULL DEFAULT 'cash',
            customer_name       TEXT,
            customer_phone      TEXT,
            customer_address    TEXT,
            customer_gstin      TEXT,
            customer_dl_no      TEXT,
            subtotal            REAL NOT NULL DEFAULT 0,
            discount_amt        REAL NOT NULL DEFAULT 0,
            tax_amount          REAL NOT NULL DEFAULT 0,
            grand_total         REAL NOT NULL DEFAULT 0,
            notes               TEXT,
            lines_snapshot      TEXT NOT NULL DEFAULT '[]',
            user_id             TEXT,
            staff_id            TEXT,
            action              TEXT,
            created_at          INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )",
    },
    crate::db::schema::Migration {
        id: "idx_demo_bills_profile_v1",
        table: "demo_bills",
        sql: "CREATE INDEX IF NOT EXISTS idx_demo_bills_profile ON demo_bills (profile_id, created_at DESC)",
    },
    crate::db::schema::Migration {
        id: "idx_demo_bills_original_inv_v1",
        table: "demo_bills",
        sql: "CREATE INDEX IF NOT EXISTS idx_demo_bills_original_inv ON demo_bills (original_invoice_id)",
    },
];

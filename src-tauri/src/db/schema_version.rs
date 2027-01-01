use crate::db::schema::agents::{
    AGENT_CHAT_SESSIONS_IDX_GROUP_SQL, APPROVAL_HISTORY_CREATE_SQL,
    APPROVAL_HISTORY_IDX_ENTITY_SQL, APPROVAL_HISTORY_IDX_PROFILE_TIME_SQL,
    APPROVAL_HISTORY_IDX_TASK_SQL, APPROVAL_HISTORY_IDX_TYPE_TIME_SQL, BOT_GROUPS_CREATE_SQL,
    BOT_GROUPS_IDX_PROFILE_SQL,
};
use crate::db::schema::artifacts::ARTIFACTS_CREATE_SQL;
use crate::db::schema::inbox::{
    INBOX_RULES_CONDITIONS_MIGRATION_SQL, INBOX_RULES_LEARNED_MIGRATION_SQL,
    INBOX_RULE_EXECUTIONS_CREATE_SQL, INBOX_RULE_EXECUTIONS_INDEX_SQL,
    INBOX_RULE_EXECUTIONS_RULE_INDEX_SQL, INBOX_RULE_EXECUTIONS_THREAD_INDEX_SQL,
};
use crate::db::schema::shop_ops::{
    SHOP_BILL_EXPENSE_LINES_CREATE_SQL, SHOP_BILL_EXPENSE_LINES_IDX_SQL,
    SHOP_CUSTOMER_ITEMS_CREATE_SQL, SHOP_DOCUMENTS_PARENT_IDX_SQL,
    SHOP_DOC_EVENTS_CREATE_SQL, SHOP_DOC_EVENTS_IDX_SQL, SHOP_DOC_SEQUENCES_CREATE_SQL,
    SHOP_INTAKE_CREATE_SQL, SHOP_INTAKE_IDX_HASH_SQL, SHOP_INTAKE_IDX_QUEUE_SQL,
    SHOP_IMPORT_BATCHES_CREATE_SQL, SHOP_IMPORT_BATCHES_IDX_SQL,
    SHOP_VENDOR_GL_RULES_CREATE_SQL,
};
use crate::db::schema::Migration;

/// Current schema version maintained independently of the app binary version (`Cargo.toml`).
/// Bump this only when adding a new `VersionMigrations` bucket below.
pub const SCHEMA_VERSION: &str = "0.0.38";

#[derive(Clone, Copy)]
pub struct VersionMigrations {
    pub version: &'static str,
    pub migrations: &'static [Migration],
}

/// App-version-bucketed incremental migrations.
///
/// When a UserDB is at `db_version` (e.g. `"0.0.24"`) and the app is at `SCHEMA_VERSION`
/// (e.g. `"0.0.27"`), only buckets where `bucket.version > db_version && bucket.version <= SCHEMA_VERSION`
/// are executed (`0.0.27`), skipping `0.0.24`.
pub const VERSIONED_MIGRATIONS: &[VersionMigrations] = &[
    VersionMigrations {
        version: "0.0.24",
        migrations: &[Migration {
            id: "shop_item_variants_color_hex_v1",
            table: "shop_item_variants",
            sql: "ALTER TABLE shop_item_variants ADD COLUMN color_hex TEXT",
        }],
    },
    VersionMigrations {
        version: "0.0.27",
        migrations: &[Migration {
            id: "artifacts_create_v1",
            table: "artifacts",
            sql: ARTIFACTS_CREATE_SQL,
        }],
    },
    VersionMigrations {
        version: "0.0.28",
        migrations: &[
            Migration {
                id: "inbox_rules_conditions_v2",
                table: "inbox_rules",
                sql: INBOX_RULES_CONDITIONS_MIGRATION_SQL,
            },
            Migration {
                id: "inbox_rules_learned_v2",
                table: "inbox_rules",
                sql: INBOX_RULES_LEARNED_MIGRATION_SQL,
            },
            Migration {
                id: "inbox_rule_executions_v1",
                table: "inbox_rule_executions",
                sql: INBOX_RULE_EXECUTIONS_CREATE_SQL,
            },
            Migration {
                id: "inbox_rule_executions_idx_v1",
                table: "inbox_rule_executions",
                sql: INBOX_RULE_EXECUTIONS_INDEX_SQL,
            },
            Migration {
                id: "inbox_rule_executions_thread_idx_v1",
                table: "inbox_rule_executions",
                sql: INBOX_RULE_EXECUTIONS_THREAD_INDEX_SQL,
            },
            Migration {
                id: "inbox_rule_executions_rule_idx_v1",
                table: "inbox_rule_executions",
                sql: INBOX_RULE_EXECUTIONS_RULE_INDEX_SQL,
            },
        ],
    },
    VersionMigrations {
        version: "0.0.29",
        migrations: &[
            Migration {
                id: "categories_cat_49_membership_v1",
                table: "categories",
                sql: "INSERT OR IGNORE INTO categories (id, name, slug, description, order_index) VALUES ('cat_49', 'Membership', 'membership', 'Membership groups and tiers', 49)",
            },
            Migration {
                id: "categories_cat_50_subscription_v1",
                table: "categories",
                sql: "INSERT OR IGNORE INTO categories (id, name, slug, description, order_index) VALUES ('cat_50', 'Subscription', 'subscription', 'Subscription groups and tiers', 50)",
            },
            Migration {
                id: "categories_cat_51_ai_tools_v1",
                table: "categories",
                sql: "INSERT OR IGNORE INTO categories (id, name, slug, description, order_index) VALUES ('cat_51', 'AI Tools', 'ai-tools', 'AI Tools and resources', 51)",
            },
            Migration {
                id: "categories_cat_52_changelog_v1",
                table: "categories",
                sql: "INSERT OR IGNORE INTO categories (id, name, slug, description, order_index) VALUES ('cat_52', 'Changelog', 'changelog', 'Product updates and release notes', 52)",
            },
            Migration {
                id: "categories_cat_53_use_cases_v1",
                table: "categories",
                sql: "INSERT OR IGNORE INTO categories (id, name, slug, description, order_index) VALUES ('cat_53', 'Use Cases', 'use-cases', 'Real-world use cases and workflows', 53)",
            },
            Migration {
                id: "categories_cat_54_solutions_v1",
                table: "categories",
                sql: "INSERT OR IGNORE INTO categories (id, name, slug, description, order_index) VALUES ('cat_54', 'Solutions', 'solutions', 'Industry and role-based solutions', 54)",
            },
            Migration {
                id: "cms_hub_49_membership_v1",
                table: "cms",
                sql: "INSERT OR IGNORE INTO cms (id, title, description, slug, category_id) VALUES ('cc55cc55-0001-4000-8000-000000000049', 'Membership', 'Membership groups and tiers', 'membership', 'cat_49')",
            },
            Migration {
                id: "cms_hub_50_subscription_v1",
                table: "cms",
                sql: "INSERT OR IGNORE INTO cms (id, title, description, slug, category_id) VALUES ('cc55cc55-0001-4000-8000-000000000050', 'Subscription', 'Subscription products and plans', 'subscription', 'cat_50')",
            },
            Migration {
                id: "cms_hub_51_ai_tools_v1",
                table: "cms",
                sql: "INSERT OR IGNORE INTO cms (id, title, description, slug, category_id) VALUES ('cc55cc55-0001-4000-8000-000000000051', 'AI Tools', 'AI tools and software', 'ai-tools', 'cat_51')",
            },
            Migration {
                id: "cms_hub_52_changelog_v1",
                table: "cms",
                sql: "INSERT OR IGNORE INTO cms (id, title, description, slug, category_id) VALUES ('cc55cc55-0001-4000-8000-000000000052', 'Changelog', 'Product updates and release notes', 'changelog', 'cat_52')",
            },
            Migration {
                id: "cms_hub_53_use_cases_v1",
                table: "cms",
                sql: "INSERT OR IGNORE INTO cms (id, title, description, slug, category_id) VALUES ('cc55cc55-0001-4000-8000-000000000053', 'Use Cases', 'Real-world use cases and workflows', 'use-cases', 'cat_53')",
            },
            Migration {
                id: "cms_hub_54_solutions_v1",
                table: "cms",
                sql: "INSERT OR IGNORE INTO cms (id, title, description, slug, category_id) VALUES ('cc55cc55-0001-4000-8000-000000000054', 'Solutions', 'Industry and role-based solutions', 'solutions', 'cat_54')",
            },
        ],
    },
    VersionMigrations {
        version: "0.0.30",
        migrations: &[
            Migration {
                id: "agent_chat_sessions_summary_v1",
                table: "agent_chat_sessions",
                sql: "ALTER TABLE agent_chat_sessions ADD COLUMN summary TEXT",
            },
            Migration {
                id: "agent_chat_sessions_group_id_v1",
                table: "agent_chat_sessions",
                sql: "ALTER TABLE agent_chat_sessions ADD COLUMN group_id TEXT",
            },
            Migration {
                id: "agent_chat_sessions_idx_group_v1",
                table: "agent_chat_sessions",
                sql: AGENT_CHAT_SESSIONS_IDX_GROUP_SQL,
            },
            Migration {
                id: "agent_chat_messages_sender_agent_id_v1",
                table: "agent_chat_messages",
                sql: "ALTER TABLE agent_chat_messages ADD COLUMN sender_agent_id TEXT",
            },
            Migration {
                id: "agent_chat_messages_sender_name_v1",
                table: "agent_chat_messages",
                sql: "ALTER TABLE agent_chat_messages ADD COLUMN sender_name TEXT",
            },
            Migration {
                id: "agent_chat_messages_metadata_json_v1",
                table: "agent_chat_messages",
                sql: "ALTER TABLE agent_chat_messages ADD COLUMN metadata_json TEXT",
            },
            Migration {
                id: "bot_groups_create_v1",
                table: "bot_groups",
                sql: BOT_GROUPS_CREATE_SQL,
            },
            Migration {
                id: "bot_groups_idx_profile_v1",
                table: "bot_groups",
                sql: BOT_GROUPS_IDX_PROFILE_SQL,
            },
        ],
    },
    VersionMigrations {
        version: "0.0.31",
        migrations: &[Migration {
            id: "profile_apps_hidden_v1",
            table: "profile_apps",
            sql: "ALTER TABLE profile_apps ADD COLUMN hidden TEXT NOT NULL DEFAULT '[]'",
        }],
    },
    VersionMigrations {
        version: "0.0.32",
        migrations: &[Migration {
            id: "profiles_is_active_v1",
            table: "profiles",
            sql: "ALTER TABLE profiles ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1",
        }],
    },
    VersionMigrations {
        version: "0.0.33",
        migrations: &[
            Migration {
                id: "approval_history_create_v1",
                table: "approval_history",
                sql: APPROVAL_HISTORY_CREATE_SQL,
            },
            Migration {
                id: "approval_history_idx_profile_time_v1",
                table: "approval_history",
                sql: APPROVAL_HISTORY_IDX_PROFILE_TIME_SQL,
            },
            Migration {
                id: "approval_history_idx_entity_v1",
                table: "approval_history",
                sql: APPROVAL_HISTORY_IDX_ENTITY_SQL,
            },
            Migration {
                id: "approval_history_idx_task_v1",
                table: "approval_history",
                sql: APPROVAL_HISTORY_IDX_TASK_SQL,
            },
            Migration {
                id: "approval_history_idx_type_time_v1",
                table: "approval_history",
                sql: APPROVAL_HISTORY_IDX_TYPE_TIME_SQL,
            },
            // inbox_messages approval tracking & version columns
            Migration { id: "inbox_messages_content_version_v1", table: "inbox_messages", sql: "ALTER TABLE inbox_messages ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "inbox_messages_approval_required_v1", table: "inbox_messages", sql: "ALTER TABLE inbox_messages ADD COLUMN approval_required INTEGER NOT NULL DEFAULT 0" },
            Migration { id: "inbox_messages_request_sha256_v1", table: "inbox_messages", sql: "ALTER TABLE inbox_messages ADD COLUMN request_sha256 TEXT" },
            Migration { id: "inbox_messages_request_history_id_v1", table: "inbox_messages", sql: "ALTER TABLE inbox_messages ADD COLUMN request_history_id TEXT" },
            Migration { id: "inbox_messages_approved_sha256_v1", table: "inbox_messages", sql: "ALTER TABLE inbox_messages ADD COLUMN approved_sha256 TEXT" },
            Migration { id: "inbox_messages_approved_history_id_v1", table: "inbox_messages", sql: "ALTER TABLE inbox_messages ADD COLUMN approved_history_id TEXT" },
            Migration { id: "inbox_messages_approved_by_v1", table: "inbox_messages", sql: "ALTER TABLE inbox_messages ADD COLUMN approved_by TEXT" },
            Migration { id: "inbox_messages_approved_at_v1", table: "inbox_messages", sql: "ALTER TABLE inbox_messages ADD COLUMN approved_at INTEGER" },
            // social_posts approval tracking & version columns (approved_at already exists)
            Migration { id: "social_posts_approved_by_v1", table: "social_posts", sql: "ALTER TABLE social_posts ADD COLUMN approved_by TEXT" },
            Migration { id: "social_posts_content_version_v1", table: "social_posts", sql: "ALTER TABLE social_posts ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "social_posts_approval_required_v1", table: "social_posts", sql: "ALTER TABLE social_posts ADD COLUMN approval_required INTEGER NOT NULL DEFAULT 0" },
            Migration { id: "social_posts_request_sha256_v1", table: "social_posts", sql: "ALTER TABLE social_posts ADD COLUMN request_sha256 TEXT" },
            Migration { id: "social_posts_request_history_id_v1", table: "social_posts", sql: "ALTER TABLE social_posts ADD COLUMN request_history_id TEXT" },
            Migration { id: "social_posts_approved_sha256_v1", table: "social_posts", sql: "ALTER TABLE social_posts ADD COLUMN approved_sha256 TEXT" },
            Migration { id: "social_posts_approved_history_id_v1", table: "social_posts", sql: "ALTER TABLE social_posts ADD COLUMN approved_history_id TEXT" },
            // social_messages approval tracking & version columns
            Migration { id: "social_messages_content_version_v1", table: "social_messages", sql: "ALTER TABLE social_messages ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "social_messages_approval_required_v1", table: "social_messages", sql: "ALTER TABLE social_messages ADD COLUMN approval_required INTEGER NOT NULL DEFAULT 0" },
            Migration { id: "social_messages_request_sha256_v1", table: "social_messages", sql: "ALTER TABLE social_messages ADD COLUMN request_sha256 TEXT" },
            Migration { id: "social_messages_request_history_id_v1", table: "social_messages", sql: "ALTER TABLE social_messages ADD COLUMN request_history_id TEXT" },
            Migration { id: "social_messages_approved_sha256_v1", table: "social_messages", sql: "ALTER TABLE social_messages ADD COLUMN approved_sha256 TEXT" },
            Migration { id: "social_messages_approved_history_id_v1", table: "social_messages", sql: "ALTER TABLE social_messages ADD COLUMN approved_history_id TEXT" },
            Migration { id: "social_messages_approved_by_v1", table: "social_messages", sql: "ALTER TABLE social_messages ADD COLUMN approved_by TEXT" },
            Migration { id: "social_messages_approved_at_v1", table: "social_messages", sql: "ALTER TABLE social_messages ADD COLUMN approved_at INTEGER" },
            // social_broadcasts approval tracking & version columns
            Migration { id: "social_broadcasts_content_version_v1", table: "social_broadcasts", sql: "ALTER TABLE social_broadcasts ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "social_broadcasts_approval_required_v1", table: "social_broadcasts", sql: "ALTER TABLE social_broadcasts ADD COLUMN approval_required INTEGER NOT NULL DEFAULT 0" },
            Migration { id: "social_broadcasts_request_sha256_v1", table: "social_broadcasts", sql: "ALTER TABLE social_broadcasts ADD COLUMN request_sha256 TEXT" },
            Migration { id: "social_broadcasts_request_history_id_v1", table: "social_broadcasts", sql: "ALTER TABLE social_broadcasts ADD COLUMN request_history_id TEXT" },
            Migration { id: "social_broadcasts_approved_sha256_v1", table: "social_broadcasts", sql: "ALTER TABLE social_broadcasts ADD COLUMN approved_sha256 TEXT" },
            Migration { id: "social_broadcasts_approved_history_id_v1", table: "social_broadcasts", sql: "ALTER TABLE social_broadcasts ADD COLUMN approved_history_id TEXT" },
            Migration { id: "social_broadcasts_approved_by_v1", table: "social_broadcasts", sql: "ALTER TABLE social_broadcasts ADD COLUMN approved_by TEXT" },
            Migration { id: "social_broadcasts_approved_at_v1", table: "social_broadcasts", sql: "ALTER TABLE social_broadcasts ADD COLUMN approved_at INTEGER" },
        ],
    },
    VersionMigrations {
        version: "0.0.34",
        migrations: &[
            Migration { id: "pages_content_version_v1", table: "pages", sql: "ALTER TABLE pages ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "content_content_version_v1", table: "content", sql: "ALTER TABLE content ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "collections_content_version_v1", table: "collections", sql: "ALTER TABLE collections ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "artifacts_content_version_v1", table: "artifacts", sql: "ALTER TABLE artifacts ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "crm_activities_approved_by_v1", table: "crm_activities", sql: "ALTER TABLE crm_activities ADD COLUMN approved_by TEXT" },
            Migration { id: "crm_activities_content_version_v1", table: "crm_activities", sql: "ALTER TABLE crm_activities ADD COLUMN content_version INTEGER NOT NULL DEFAULT 1" },
            Migration { id: "crm_activities_request_sha256_v1", table: "crm_activities", sql: "ALTER TABLE crm_activities ADD COLUMN request_sha256 TEXT" },
            Migration { id: "crm_activities_approved_sha256_v1", table: "crm_activities", sql: "ALTER TABLE crm_activities ADD COLUMN approved_sha256 TEXT" },
            Migration { id: "crm_activities_approved_history_id_v1", table: "crm_activities", sql: "ALTER TABLE crm_activities ADD COLUMN approved_history_id TEXT" },
        ],
    },
    VersionMigrations {
        version: "0.0.35",
        migrations: &[
            // PO Desk Phase 1: shop_documents linking, source, approval & void columns
            Migration { id: "shop_documents_parent_id_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN parent_id TEXT" },
            Migration { id: "shop_documents_customer_po_number_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN customer_po_number TEXT" },
            Migration { id: "shop_documents_requested_date_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN requested_date INTEGER" },
            Migration { id: "shop_documents_ship_to_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN ship_to TEXT" },
            Migration { id: "shop_documents_source_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'" },
            Migration { id: "shop_documents_intake_id_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN intake_id TEXT" },
            Migration { id: "shop_documents_approval_status_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN approval_status TEXT" },
            Migration { id: "shop_documents_approved_by_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN approved_by TEXT" },
            Migration { id: "shop_documents_approved_at_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN approved_at INTEGER" },
            Migration { id: "shop_documents_voided_at_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN voided_at INTEGER" },
            Migration { id: "shop_documents_voided_by_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN voided_by TEXT" },
            Migration { id: "shop_documents_void_reason_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN void_reason TEXT" },
            Migration { id: "shop_documents_idx_parent_v1", table: "shop_documents", sql: SHOP_DOCUMENTS_PARENT_IDX_SQL },
            // PO Desk Phase 1: shop_document_lines fulfillment/billing/party SKU columns
            Migration { id: "shop_document_lines_source_line_id_v1", table: "shop_document_lines", sql: "ALTER TABLE shop_document_lines ADD COLUMN source_line_id TEXT" },
            Migration { id: "shop_document_lines_qty_fulfilled_v1", table: "shop_document_lines", sql: "ALTER TABLE shop_document_lines ADD COLUMN qty_fulfilled REAL NOT NULL DEFAULT 0" },
            Migration { id: "shop_document_lines_qty_billed_v1", table: "shop_document_lines", sql: "ALTER TABLE shop_document_lines ADD COLUMN qty_billed REAL NOT NULL DEFAULT 0" },
            Migration { id: "shop_document_lines_party_sku_v1", table: "shop_document_lines", sql: "ALTER TABLE shop_document_lines ADD COLUMN party_sku TEXT" },
            // PO Desk Phase 1: new tables
            Migration { id: "shop_doc_sequences_create_v1", table: "shop_doc_sequences", sql: SHOP_DOC_SEQUENCES_CREATE_SQL },
            Migration { id: "shop_doc_events_create_v1", table: "shop_doc_events", sql: SHOP_DOC_EVENTS_CREATE_SQL },
            Migration { id: "shop_doc_events_idx_v1", table: "shop_doc_events", sql: SHOP_DOC_EVENTS_IDX_SQL },
            Migration { id: "shop_customer_items_create_v1", table: "shop_customer_items", sql: SHOP_CUSTOMER_ITEMS_CREATE_SQL },
            Migration { id: "shop_bill_expense_lines_create_v1", table: "shop_bill_expense_lines", sql: SHOP_BILL_EXPENSE_LINES_CREATE_SQL },
            Migration { id: "shop_bill_expense_lines_idx_v1", table: "shop_bill_expense_lines", sql: SHOP_BILL_EXPENSE_LINES_IDX_SQL },
            Migration { id: "shop_vendor_gl_rules_create_v1", table: "shop_vendor_gl_rules", sql: SHOP_VENDOR_GL_RULES_CREATE_SQL },
        ],
    },
    VersionMigrations {
        version: "0.0.36",
        migrations: &[
            Migration { id: "shop_intake_create_v1", table: "shop_intake", sql: SHOP_INTAKE_CREATE_SQL },
            Migration { id: "shop_intake_idx_queue_v1", table: "shop_intake", sql: SHOP_INTAKE_IDX_QUEUE_SQL },
            Migration { id: "shop_intake_idx_hash_v1", table: "shop_intake", sql: SHOP_INTAKE_IDX_HASH_SQL },
        ],
    },
    VersionMigrations {
        version: "0.0.37",
        migrations: &[
            // PO Desk Phase 7: import batches + idempotent source_ref columns + journal source
            Migration { id: "shop_import_batches_create_v1", table: "shop_import_batches", sql: SHOP_IMPORT_BATCHES_CREATE_SQL },
            Migration { id: "shop_import_batches_idx_v1", table: "shop_import_batches", sql: SHOP_IMPORT_BATCHES_IDX_SQL },
            Migration { id: "shop_items_source_ref_v1", table: "shop_items", sql: "ALTER TABLE shop_items ADD COLUMN source_ref TEXT" },
            Migration { id: "shop_customers_source_ref_v1", table: "shop_customers", sql: "ALTER TABLE shop_customers ADD COLUMN source_ref TEXT" },
            Migration { id: "shop_vendors_source_ref_v1", table: "shop_vendors", sql: "ALTER TABLE shop_vendors ADD COLUMN source_ref TEXT" },
            Migration { id: "shop_vendor_items_source_ref_v1", table: "shop_vendor_items", sql: "ALTER TABLE shop_vendor_items ADD COLUMN source_ref TEXT" },
            Migration { id: "shop_customer_items_source_ref_v1", table: "shop_customer_items", sql: "ALTER TABLE shop_customer_items ADD COLUMN source_ref TEXT" },
            Migration { id: "shop_documents_source_ref_v1", table: "shop_documents", sql: "ALTER TABLE shop_documents ADD COLUMN source_ref TEXT" },
            Migration { id: "fin_journal_entries_source_v1", table: "fin_journal_entries", sql: "ALTER TABLE fin_journal_entries ADD COLUMN source TEXT" },
        ],
    },
    VersionMigrations {
        version: "0.0.38",
        migrations: &[Migration {
            id: "shop_vendors_b2b_url_v1",
            table: "shop_vendors",
            sql: "ALTER TABLE shop_vendors ADD COLUMN b2b_url TEXT",
        }],
    },
];

/// Parses `"0.0.25"` / `"v0.0.25"` / `"0.0.25-rc1"` into `(major, minor, patch)`.
/// Returns `None` for legacy date tags (e.g. `"2026-12-01a"`) or empty strings.
pub fn parse_semver(version: &str) -> Option<(u64, u64, u64)> {
    let trimmed = version.trim().strip_prefix('v').unwrap_or(version.trim());
    if trimmed.is_empty() {
        return None;
    }
    let core = trimmed.split(['-', '+']).next()?;
    let mut parts = core.split('.');
    let major: u64 = parts.next()?.parse().ok()?;
    let minor: u64 = parts.next()?.parse().ok()?;
    let patch: u64 = match parts.next() {
        Some(p) => p.parse().ok()?,
        None => 0,
    };
    if parts.next().is_some() {
        return None;
    }
    Some((major, minor, patch))
}

/// Returns true only when `db_version < app_version` (never runs or downgrades if `db_version >= app_version`).
/// Legacy/non-semver `db_version` strings are treated as `(0, 0, 0)` so they upgrade once to `app_version`.
pub fn should_run_migrations(db_version: &str, app_version: &str) -> bool {
    let db = parse_semver(db_version).unwrap_or((0, 0, 0));
    let app = parse_semver(app_version).unwrap_or((0, 0, 0));
    db < app
}

/// Returns true strictly when `db_version > app_version` (e.g., DB stamped `"0.0.27"` while
/// this device is on `"0.0.25"`). Higher DB versions must be ignored so older clients never
/// overwrite `schema_version` down or fight newer devices.
pub fn is_db_ahead(db_version: &str, app_version: &str) -> bool {
    match (parse_semver(db_version), parse_semver(app_version)) {
        (Some(db), Some(app)) => db > app,
        _ => false,
    }
}

/// Collects all `(bucket_version, migration)` entries in `VERSIONED_MIGRATIONS` where `bucket_version <= to_app_version`.
pub fn versioned_migrations_up_to(to_app_version: &str) -> Vec<(&'static str, &'static Migration)> {
    let to = match parse_semver(to_app_version) {
        Some(v) => v,
        None => return Vec::new(),
    };
    let mut out = Vec::new();
    for bucket in VERSIONED_MIGRATIONS {
        if let Some(bucket_ver) = parse_semver(bucket.version) {
            if bucket_ver <= to {
                for m in bucket.migrations {
                    out.push((bucket.version, m));
                }
            }
        }
    }
    out
}

/// Module-level additive `ALTER TABLE` / core `CREATE INDEX` migrations defined outside `VERSIONED_MIGRATIONS`.
pub fn module_migrations() -> Vec<(&'static str, &'static Migration)> {
    let slices: &[&[Migration]] = &[
        crate::db::schema::accounts::MIGRATIONS_SQL,
        crate::db::schema::artifacts::MIGRATIONS_SQL,
        crate::db::schema::content::MIGRATIONS_SQL,
    ];
    let mut out = Vec::new();
    for slice in slices {
        for m in *slice {
            out.push(("module", m));
        }
    }
    out
}

/// Collects migrations from `buckets` where `from_db_version < bucket.version <= to_app_version`.
pub fn filter_migrations_for_upgrade<'a>(
    buckets: &'a [VersionMigrations],
    from_db_version: Option<&str>,
    to_app_version: &str,
) -> Vec<&'a Migration> {
    let from = from_db_version.and_then(parse_semver).unwrap_or((0, 0, 0));
    let to = match parse_semver(to_app_version) {
        Some(v) => v,
        None => return Vec::new(),
    };
    if from >= to {
        return Vec::new();
    }

    let mut out = Vec::new();
    for bucket in buckets {
        if let Some(bucket_ver) = parse_semver(bucket.version) {
            if bucket_ver > from && bucket_ver <= to {
                out.extend(bucket.migrations.iter());
            }
        }
    }
    out
}

/// Convenience wrapper over `VERSIONED_MIGRATIONS` for upgrading from `from_db_version` to `to_app_version`.
pub fn migrations_for_upgrade(
    from_db_version: Option<&str>,
    to_app_version: &str,
) -> Vec<&'static Migration> {
    filter_migrations_for_upgrade(VERSIONED_MIGRATIONS, from_db_version, to_app_version)
}

/// Returns all migrations across every version bucket plus module-level additive migrations
/// (used for fresh provision, missing-migration detection, and manual repair).
pub fn all_migrations() -> Vec<&'static Migration> {
    let mut out: Vec<&'static Migration> = Vec::new();
    let mut seen: std::collections::HashSet<&'static str> = std::collections::HashSet::new();
    for m in VERSIONED_MIGRATIONS.iter().flat_map(|b| b.migrations.iter()) {
        if seen.insert(m.id) {
            out.push(m);
        }
    }
    for (_, m) in module_migrations() {
        if seen.insert(m.id) {
            out.push(m);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_semver() {
        assert_eq!(parse_semver("0.0.25"), Some((0, 0, 25)));
        assert_eq!(parse_semver("v0.0.26"), Some((0, 0, 26)));
        assert_eq!(parse_semver("0.0.27-beta.1"), Some((0, 0, 27)));
        assert_eq!(parse_semver("2026-12-01a"), None);
        assert_eq!(parse_semver(""), None);
    }

    #[test]
    fn test_should_run_migrations() {
        assert!(should_run_migrations("0.0.24", "0.0.25"));
        assert!(should_run_migrations("2026-12-01a", "0.0.25"));
        assert!(should_run_migrations("", "0.0.25"));
        assert!(!should_run_migrations("0.0.25", "0.0.25"));
        assert!(!should_run_migrations("0.0.27", "0.0.25"));
        assert!(is_db_ahead("0.0.27", "0.0.24"));
        assert!(is_db_ahead("0.0.27", "0.0.25"));
        assert!(!is_db_ahead("0.0.25", "0.0.25"));
        assert!(!is_db_ahead("0.0.24", "0.0.27"));
        assert!(!is_db_ahead("2026-12-01a", "0.0.25"));
    }

    #[test]
    fn test_versioned_up_to_and_all_migrations() {
        let up_to_27: Vec<&str> = versioned_migrations_up_to("0.0.27")
            .into_iter()
            .map(|(_, m)| m.id)
            .collect();
        assert!(up_to_27.contains(&"shop_item_variants_color_hex_v1"));
        assert!(up_to_27.contains(&"artifacts_create_v1"));
        assert!(!up_to_27.iter().any(|id| id.starts_with("inbox_rule")));

        let all_ids: Vec<&str> = all_migrations().into_iter().map(|m| m.id).collect();
        assert!(all_ids.contains(&"fin_accounts_analytics_cogs_v1"));
        assert!(all_ids.contains(&"artifacts_description_v1"));
        assert!(all_ids.contains(&"20260808_content_idx_media_id"));
    }

    #[test]
    fn test_filter_migrations_for_upgrade_skips_older_versions() {
        static M24: &[Migration] = &[Migration {
            id: "m24",
            table: "t1",
            sql: "ALTER TABLE t1 ADD COLUMN c24 TEXT",
        }];
        static M25: &[Migration] = &[Migration {
            id: "m25",
            table: "t1",
            sql: "ALTER TABLE t1 ADD COLUMN c25 TEXT",
        }];
        static M26: &[Migration] = &[Migration {
            id: "m26",
            table: "t1",
            sql: "ALTER TABLE t1 ADD COLUMN c26 TEXT",
        }];
        static M27: &[Migration] = &[Migration {
            id: "m27",
            table: "t1",
            sql: "ALTER TABLE t1 ADD COLUMN c27 TEXT",
        }];
        let buckets = [
            VersionMigrations { version: "0.0.24", migrations: M24 },
            VersionMigrations { version: "0.0.25", migrations: M25 },
            VersionMigrations { version: "0.0.26", migrations: M26 },
            VersionMigrations { version: "0.0.27", migrations: M27 },
        ];

        let ids: Vec<&str> = filter_migrations_for_upgrade(&buckets, Some("0.0.25"), "0.0.27")
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(ids, vec!["m26", "m27"]);

        // Downgrade / older app should run nothing
        assert!(filter_migrations_for_upgrade(&buckets, Some("0.0.27"), "0.0.25").is_empty());
        // Same version should run nothing
        assert!(filter_migrations_for_upgrade(&buckets, Some("0.0.25"), "0.0.25").is_empty());
    }

    #[test]
    fn test_0_0_24_keeps_single_migration_and_0_0_27_has_clean_tables() {
        assert_eq!(SCHEMA_VERSION, "0.0.38");
        assert_eq!(VERSIONED_MIGRATIONS.len(), 13);
        assert_eq!(VERSIONED_MIGRATIONS[0].version, "0.0.24");
        assert_eq!(VERSIONED_MIGRATIONS[0].migrations.len(), 1);
        assert_eq!(
            VERSIONED_MIGRATIONS[0].migrations[0].id,
            "shop_item_variants_color_hex_v1"
        );
        assert_eq!(VERSIONED_MIGRATIONS[2].version, "0.0.28");
        assert_eq!(VERSIONED_MIGRATIONS[3].version, "0.0.29");
        assert_eq!(VERSIONED_MIGRATIONS[4].version, "0.0.30");
        assert_eq!(VERSIONED_MIGRATIONS[5].version, "0.0.31");
        assert_eq!(VERSIONED_MIGRATIONS[6].version, "0.0.32");
        assert_eq!(VERSIONED_MIGRATIONS[7].version, "0.0.33");
        assert_eq!(VERSIONED_MIGRATIONS[8].version, "0.0.34");
        assert_eq!(VERSIONED_MIGRATIONS[9].version, "0.0.35");
        assert_eq!(VERSIONED_MIGRATIONS[10].version, "0.0.36");
        assert_eq!(VERSIONED_MIGRATIONS[11].version, "0.0.37");
        assert_eq!(VERSIONED_MIGRATIONS[12].version, "0.0.38");

        let ids: Vec<&str> = migrations_for_upgrade(Some("0.0.24"), "0.0.27")
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(ids, vec!["artifacts_create_v1"]);

        let ids_28: Vec<&str> = migrations_for_upgrade(Some("0.0.27"), "0.0.28")
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(
            ids_28,
            vec![
                "inbox_rules_conditions_v2",
                "inbox_rules_learned_v2",
                "inbox_rule_executions_v1",
                "inbox_rule_executions_idx_v1",
                "inbox_rule_executions_thread_idx_v1",
                "inbox_rule_executions_rule_idx_v1",
            ]
        );

        let ids_29: Vec<&str> = migrations_for_upgrade(Some("0.0.28"), "0.0.29")
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert!(ids_29.contains(&"categories_cat_52_changelog_v1"));
        assert!(ids_29.contains(&"categories_cat_53_use_cases_v1"));
        assert!(ids_29.contains(&"categories_cat_54_solutions_v1"));
        assert!(ids_29.contains(&"cms_hub_52_changelog_v1"));
        assert!(ids_29.contains(&"cms_hub_53_use_cases_v1"));
        assert!(ids_29.contains(&"cms_hub_54_solutions_v1"));

        let ids_30: Vec<&str> = migrations_for_upgrade(Some("0.0.29"), "0.0.30")
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(
            ids_30,
            vec![
                "agent_chat_sessions_summary_v1",
                "agent_chat_sessions_group_id_v1",
                "agent_chat_sessions_idx_group_v1",
                "agent_chat_messages_sender_agent_id_v1",
                "agent_chat_messages_sender_name_v1",
                "agent_chat_messages_metadata_json_v1",
                "bot_groups_create_v1",
                "bot_groups_idx_profile_v1",
            ]
        );

        let ids_31: Vec<&str> = migrations_for_upgrade(Some("0.0.30"), "0.0.31")
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(ids_31, vec!["profile_apps_hidden_v1"]);

        let ids_32: Vec<&str> = migrations_for_upgrade(Some("0.0.31"), "0.0.32")
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(ids_32, vec!["profiles_is_active_v1"]);
    }
}


// src-tauri/src/db/schema/artifacts.rs
//
// Schema definition for the `artifacts` table (slides, report, video, carousel).
// Follows the standard SCHEMA_SQL / MIGRATIONS_SQL pattern.

use super::Migration;

pub const ARTIFACTS_CREATE_SQL: &str = r#"CREATE TABLE IF NOT EXISTS artifacts (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    user_id TEXT NOT NULL DEFAULT 'owner',
    updated_by TEXT,
    name TEXT NOT NULL,
    description TEXT,
    type TEXT NOT NULL DEFAULT 'report' CHECK (type IN ('slides','report','video','carousel')),
    domain TEXT,
    cms_id TEXT,
    cms_slug TEXT,
    thumbnail_url TEXT,
    html TEXT NOT NULL,
    css TEXT,
    js TEXT,
    schema TEXT NOT NULL DEFAULT '[]',
    metadata TEXT NOT NULL DEFAULT '{}',
    source TEXT NOT NULL DEFAULT 'manual',
    source_id TEXT,
    source_type TEXT,
    collection TEXT NOT NULL DEFAULT 'Artifacts',
    agent_id TEXT,
    session_id TEXT,
    rev INTEGER NOT NULL DEFAULT 1,
    prev_html TEXT,
    slug TEXT,
    is_published INTEGER NOT NULL DEFAULT 0,
    is_posted INTEGER NOT NULL DEFAULT 0,
    is_archived INTEGER NOT NULL DEFAULT 0,
    published_html TEXT,
    published_at INTEGER,
    export_url TEXT,
    content_version INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
    updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
)"#;

pub const ARTIFACTS_IDX_PROFILE_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_artifacts_profile ON artifacts (profile_id, is_archived, type, updated_at DESC)";

pub const ARTIFACTS_IDX_DOMAIN_SQL: &str =
    "CREATE INDEX IF NOT EXISTS idx_artifacts_domain ON artifacts (profile_id, domain, cms_id, updated_at DESC)";

pub const ARTIFACTS_IDX_SLUG_SQL: &str =
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_artifacts_slug ON artifacts (profile_id, slug) WHERE slug IS NOT NULL";

pub const SCHEMA_SQL: &[&str] = &[
    ARTIFACTS_CREATE_SQL,
    ARTIFACTS_IDX_PROFILE_SQL,
    ARTIFACTS_IDX_DOMAIN_SQL,
    ARTIFACTS_IDX_SLUG_SQL,
];

pub const MIGRATIONS_SQL: &[Migration] = &[
    Migration {
        id: "artifacts_description_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN description TEXT",
    },
    Migration {
        id: "artifacts_domain_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN domain TEXT",
    },
    Migration {
        id: "artifacts_cms_id_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN cms_id TEXT",
    },
    Migration {
        id: "artifacts_cms_slug_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN cms_slug TEXT",
    },
    Migration {
        id: "artifacts_metadata_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN metadata TEXT NOT NULL DEFAULT '{}'",
    },
    Migration {
        id: "artifacts_source_id_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN source_id TEXT",
    },
    Migration {
        id: "artifacts_source_type_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN source_type TEXT",
    },
    Migration {
        id: "artifacts_agent_id_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN agent_id TEXT",
    },
    Migration {
        id: "artifacts_is_published_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN is_published INTEGER NOT NULL DEFAULT 0",
    },
    Migration {
        id: "artifacts_is_posted_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN is_posted INTEGER NOT NULL DEFAULT 0",
    },
    Migration {
        id: "artifacts_is_archived_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0",
    },
    Migration {
        id: "artifacts_user_id_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'",
    },
    Migration {
        id: "artifacts_updated_by_v1",
        table: "artifacts",
        sql: "ALTER TABLE artifacts ADD COLUMN updated_by TEXT",
    },
];

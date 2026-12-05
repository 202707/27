use crate::db::schema::artifacts::ARTIFACTS_CREATE_SQL;
use crate::db::schema::Migration;

/// Current app-coupled schema version (matches `Cargo.toml` / `tauri.conf.json` version).
pub const SCHEMA_VERSION: &str = env!("CARGO_PKG_VERSION");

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

/// Returns all migrations across every version bucket (used for fresh provision & manual repair).
pub fn all_migrations() -> Vec<&'static Migration> {
    VERSIONED_MIGRATIONS
        .iter()
        .flat_map(|b| b.migrations.iter())
        .collect()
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
        assert_eq!(VERSIONED_MIGRATIONS.len(), 2);
        assert_eq!(VERSIONED_MIGRATIONS[0].version, "0.0.24");
        assert_eq!(VERSIONED_MIGRATIONS[0].migrations.len(), 1);
        assert_eq!(
            VERSIONED_MIGRATIONS[0].migrations[0].id,
            "shop_item_variants_color_hex_v1"
        );

        let ids: Vec<&str> = migrations_for_upgrade(Some("0.0.24"), "0.0.27")
            .into_iter()
            .map(|m| m.id)
            .collect();
        assert_eq!(ids, vec!["artifacts_create_v1"]);
    }
}


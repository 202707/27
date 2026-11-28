// src-tauri/src/db/schema/domains.rs
//
// WHAT:  UserDB schema definitions for the Domains application.
//        Defines the `my_domains` table and supporting indices for tracking
//        domain portfolios, RDAP metadata, registrar renewal links, prices, and sync state.
//
// HOW:   Exposes `MY_DOMAINS_SCHEMA` string array containing idempotent DDL statements
//        (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`).
//        Money values are stored as integer minor units (USD cents: 977 = $9.77).
//
// FLOW:  Called during app installation (`install_app("domains")`), profile provisioning
//        in `provision.rs`, and startup schema migrations in `schema_version.rs`.
//
// RULES: UserDB only. Strictly scoped to active profile (`profile_id`).

use crate::db::turso::TursoConn;

pub const MY_DOMAINS_SCHEMA: &[&str] = &[
    r#"CREATE TABLE IF NOT EXISTS my_domains (
        id               TEXT PRIMARY KEY,
        profile_id       TEXT NOT NULL,
        user_id          TEXT,
        domain           TEXT NOT NULL,
        tld              TEXT NOT NULL,
        source           TEXT NOT NULL DEFAULT 'manual',
        registrar_id     TEXT,
        registrar_name   TEXT,
        registrar_url    TEXT,
        logo_url         TEXT,
        ip_address       TEXT,
        registered_at    INTEGER,
        expires_at       INTEGER,
        rdap_updated_at  INTEGER,
        rdap_status      TEXT,
        nameservers      TEXT,
        auto_renew       INTEGER NOT NULL DEFAULT 0,
        renew_price      INTEGER,
        transfer_price   INTEGER,
        price_currency   TEXT,
        price_source     TEXT,
        price_updated_at INTEGER,
        notes            TEXT,
        agent_notes      TEXT,
        updated_by       TEXT NOT NULL DEFAULT 'user',
        last_checked_at  INTEGER,
        last_synced_at   INTEGER,
        created_at       INTEGER NOT NULL,
        updated_at       INTEGER NOT NULL,
        UNIQUE (profile_id, domain)
    )"#,
    r#"CREATE INDEX IF NOT EXISTS idx_my_domains_profile_expiry ON my_domains (profile_id, expires_at)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_my_domains_user ON my_domains (profile_id, user_id)"#,
    r#"CREATE INDEX IF NOT EXISTS idx_my_domains_source ON my_domains (profile_id, source)"#,
];

pub async fn provision(conn: &TursoConn) -> anyhow::Result<()> {
    for stmt in MY_DOMAINS_SCHEMA {
        conn.execute(stmt, crate::turso_params![]).await.map_err(|e| {
            eprintln!(
                "[domains_schema] provision failed: {}... err: {}",
                &stmt[..stmt.len().min(60)],
                e
            );
            e
        })?;
    }
    Ok(())
}

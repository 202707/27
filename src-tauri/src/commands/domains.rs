// src-tauri/src/commands/domains.rs
//
// WHAT:  Tauri IPC command handlers and business logic for the Domains application.
//        Manages domain portfolio tracking, RDAP queries, registrar price snapshots,
//        authoritative Cloudflare sync, and multi-TLD availability checks.
//
// HOW:   - All portfolio state is saved in UserDB table `my_domains` scoped to active profile.
//        - RDAP queries hit https://rdap.org/domain/{name} (with bootstrap redirects).
//        - Registrar catalog and list prices are queried from Central DB and snapshotted onto domain rows.
//        - Cloudflare sync reads bearer token from the active `connections` table.
//        - `source='cloudflare'` rows enforce authoritative auto-renew (cannot be manually toggled).
//        - URL opening for Renew and Affiliate links uses the platform-safe `open` crate.
//
// FLOW:  Frontend (My Domains & Search tabs) invokes `domains_*` commands via Tauri IPC.
//
// RULES: UserDB for `my_domains`; Central DB only read for registrar catalog and prices.

use std::sync::Arc;
use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;
use chrono::{DateTime, Utc};

use crate::AppState;
use crate::db::central::RegistrarOption;
use crate::db::turso::TursoRow;

// ── Data Transfer Objects ──────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DomainItem {
    pub id: String,
    pub profile_id: String,
    pub user_id: Option<String>,
    pub domain: String,
    pub tld: String,
    pub source: String, // 'manual' | 'cloudflare'
    pub registrar_id: Option<String>,
    pub registrar_name: Option<String>,
    pub registrar_url: Option<String>,
    pub logo_url: Option<String>,
    pub ip_address: Option<String>,
    pub registered_at: Option<i64>,
    pub expires_at: Option<i64>,
    pub rdap_updated_at: Option<i64>,
    pub rdap_status: Vec<String>,
    pub nameservers: Vec<String>,
    pub auto_renew: bool,
    pub renew_price: Option<i64>, // minor units (cents)
    pub transfer_price: Option<i64>,
    pub price_currency: Option<String>,
    pub price_source: Option<String>, // 'catalog' | 'manual'
    pub price_updated_at: Option<i64>,
    pub notes: Option<String>,
    pub agent_notes: Option<String>,
    pub updated_by: String, // 'user' | 'agent' | 'sync'
    pub last_checked_at: Option<i64>,
    pub last_synced_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,

    // Derived fields (computed on read)
    pub days_left: Option<i64>,
    pub state: String, // 'expired' | 'expiring' | 'active' | 'unknown'
    pub is_redemption: bool,
    pub is_pending_delete: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DomainAvailability {
    pub domain: String,
    pub tld: String,
    pub status: String, // 'available' | 'taken' | 'unconfirmed'
    pub reason: Option<String>,
    pub price_register: Option<i64>, // minor units
    pub price_renew: Option<i64>,
    pub currency: Option<String>,
    pub source: String, // 'cloudflare' | 'rdap'
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DomainSyncResult {
    pub added: usize,
    pub updated: usize,
    pub failed: usize,
    pub total: usize,
    pub mode: Option<String>,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RdapDomainInfo {
    pub domain: String,
    pub tld: String,
    pub registrar_id: Option<String>,
    pub registrar_name: Option<String>,
    pub registrar_url: Option<String>,
    pub logo_url: Option<String>,
    pub ip_address: Option<String>,
    pub registered_at: Option<i64>,
    pub expires_at: Option<i64>,
    pub rdap_status: Vec<String>,
    pub nameservers: Vec<String>,
    pub renew_price: Option<i64>,
    pub transfer_price: Option<i64>,
    pub price_currency: Option<String>,
}


// ── Domain Helpers ─────────────────────────────────────────────────────────────

fn clean_domain_input(input: &str) -> Result<(String, String), String> {
    let mut s = input.trim().to_lowercase();
    if s.starts_with("http://") {
        s = s.trim_start_matches("http://").to_string();
    } else if s.starts_with("https://") {
        s = s.trim_start_matches("https://").to_string();
    }
    if let Some(idx) = s.find('/') {
        s = s[..idx].to_string();
    }
    if let Some(idx) = s.find(':') {
        s = s[..idx].to_string();
    }
    let s = s.trim_matches('.').to_string();
    if s.is_empty() || !s.contains('.') {
        return Err(format!("Invalid domain name: '{}'. Must contain a valid TLD.", input));
    }

    // Determine TLD: handle compound TLDs like co.in, com.au, co.uk, net.in
    let parts: Vec<&str> = s.split('.').collect();
    if parts.len() < 2 {
        return Err(format!("Invalid domain name: '{}'", input));
    }

    let tld = if parts.len() >= 3 {
        let last2 = format!("{}.{}", parts[parts.len() - 2], parts[parts.len() - 1]);
        if matches!(last2.as_str(), "co.in" | "com.au" | "co.uk" | "net.in" | "org.in" | "co.nz" | "com.br") {
            last2
        } else {
            parts[parts.len() - 1].to_string()
        }
    } else {
        parts[parts.len() - 1].to_string()
    };

    Ok((s, tld))
}

fn derive_domain_item(row: &TursoRow) -> Result<DomainItem, String> {
    let id: String = row.get(0).map_err(|e| e.to_string())?;
    let profile_id: String = row.get(1).map_err(|e| e.to_string())?;
    let user_id: Option<String> = row.get(2).unwrap_or(None);
    let domain: String = row.get(3).map_err(|e| e.to_string())?;
    let tld: String = row.get(4).map_err(|e| e.to_string())?;
    let source: String = row.get(5).unwrap_or_else(|_| "manual".to_string());
    let registrar_id: Option<String> = row.get(6).unwrap_or(None);
    let registrar_name: Option<String> = row.get(7).unwrap_or(None);
    let registrar_url: Option<String> = row.get(8).unwrap_or(None);
    let logo_url: Option<String> = row.get(9).unwrap_or(None);
    let ip_address: Option<String> = row.get(10).unwrap_or(None);
    let registered_at: Option<i64> = row.get(11).unwrap_or(None);
    let expires_at: Option<i64> = row.get(12).unwrap_or(None);
    let rdap_updated_at: Option<i64> = row.get(13).unwrap_or(None);

    let rdap_status_raw: Option<String> = row.get(14).unwrap_or(None);
    let rdap_status: Vec<String> = rdap_status_raw
        .and_then(|j| serde_json::from_str(&j).ok())
        .unwrap_or_default();

    let nameservers_raw: Option<String> = row.get(15).unwrap_or(None);
    let nameservers: Vec<String> = nameservers_raw
        .and_then(|j| serde_json::from_str(&j).ok())
        .unwrap_or_default();

    let auto_renew_int: i64 = row.get(16).unwrap_or(0);
    let auto_renew = auto_renew_int != 0;

    let renew_price: Option<i64> = row.get(17).unwrap_or(None);
    let transfer_price: Option<i64> = row.get(18).unwrap_or(None);
    let price_currency: Option<String> = row.get(19).unwrap_or(None);
    let price_source: Option<String> = row.get(20).unwrap_or(None);
    let price_updated_at: Option<i64> = row.get(21).unwrap_or(None);
    let notes: Option<String> = row.get(22).unwrap_or(None);
    let agent_notes: Option<String> = row.get(23).unwrap_or(None);
    let updated_by: String = row.get(24).unwrap_or_else(|_| "user".to_string());
    let last_checked_at: Option<i64> = row.get(25).unwrap_or(None);
    let last_synced_at: Option<i64> = row.get(26).unwrap_or(None);
    let created_at: i64 = row.get(27).unwrap_or(0);
    let updated_at: i64 = row.get(28).unwrap_or(0);

    let now = Utc::now().timestamp();
    let (days_left, state) = match expires_at {
        Some(exp) => {
            let diff_sec = exp - now;
            let days = diff_sec / 86400;
            let s = if days <= 0 {
                "expired".to_string()
            } else if days <= 30 {
                "expiring".to_string()
            } else {
                "active".to_string()
            };
            (Some(days), s)
        }
        None => (None, "unknown".to_string()),
    };

    let status_str = rdap_status.join(" ").to_lowercase();
    let is_redemption = status_str.contains("redemption") || status_str.contains("redemptionperiod");
    let is_pending_delete = status_str.contains("pendingdelete");

    Ok(DomainItem {
        id,
        profile_id,
        user_id,
        domain,
        tld,
        source,
        registrar_id,
        registrar_name,
        registrar_url,
        logo_url,
        ip_address,
        registered_at,
        expires_at,
        rdap_updated_at,
        rdap_status,
        nameservers,
        auto_renew,
        renew_price,
        transfer_price,
        price_currency,
        price_source,
        price_updated_at,
        notes,
        agent_notes,
        updated_by,
        last_checked_at,
        last_synced_at,
        created_at,
        updated_at,
        days_left,
        state,
        is_redemption,
        is_pending_delete,
    })
}

// ── RDAP Query & Parsing ───────────────────────────────────────────────────────


#[derive(Debug, Default)]
struct RdapResult {
    registered_at: Option<i64>,
    expires_at: Option<i64>,
    rdap_updated_at: Option<i64>,
    statuses: Vec<String>,
    nameservers: Vec<String>,
    registrar_iana_id: Option<i64>,
    registrar_name: Option<String>,
    registrar_url: Option<String>,
    is_404_not_found: bool,
}

async fn fetch_rdap_data(domain: &str) -> Result<RdapResult, String> {
    let url = format!("https://rdap.org/domain/{}", domain);
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(8))
        .user_agent("BusinessKit-Desktop/1.0")
        .build()
        .map_err(|e| format!("HTTP client error: {}", e))?;

    let res = match client.get(&url).send().await {
        Ok(r) => r,
        Err(e) => {
            log::warn!("[rdap] query failed for {}: {}", domain, e);
            return Err(format!("RDAP lookup error: {}", e));
        }
    };

    let status = res.status();
    if status == reqwest::StatusCode::NOT_FOUND {
        return Ok(RdapResult {
            is_404_not_found: true,
            ..Default::default()
        });
    }

    if !status.is_success() {
        return Err(format!("RDAP returned HTTP status {}", status));
    }

    let body = res
        .text()
        .await
        .map_err(|e| format!("Failed to read RDAP response: {}", e))?;

    let json: serde_json::Value = match serde_json::from_str(&body) {
        Ok(v) => v,
        Err(e) => return Err(format!("Failed to parse RDAP JSON: {}", e)),
    };

    let mut out = RdapResult::default();

    // 1. Events (registration, expiration, last changed)
    if let Some(events) = json.get("events").and_then(|e| e.as_array()) {
        for ev in events {
            let action = ev.get("eventAction").and_then(|a| a.as_str()).unwrap_or("");
            let date_str = ev.get("eventDate").and_then(|d| d.as_str()).unwrap_or("");
            if let Ok(dt) = DateTime::parse_from_rfc3339(date_str) {
                let ts = dt.timestamp();
                match action {
                    "registration" => out.registered_at = Some(ts),
                    "expiration" => out.expires_at = Some(ts),
                    "last changed" => out.rdap_updated_at = Some(ts),
                    _ => {}
                }
            }
        }
    }

    // 2. Statuses
    if let Some(statuses) = json.get("status").and_then(|s| s.as_array()) {
        for s in statuses {
            if let Some(text) = s.as_str() {
                out.statuses.push(text.to_string());
            }
        }
    }

    // 3. Nameservers
    if let Some(ns_list) = json.get("nameservers").and_then(|n| n.as_array()) {
        for ns in ns_list {
            if let Some(ldh) = ns.get("ldhName").and_then(|l| l.as_str()) {
                out.nameservers.push(ldh.to_lowercase());
            } else if let Some(handle) = ns.get("handle").and_then(|h| h.as_str()) {
                out.nameservers.push(handle.to_lowercase());
            }
        }
    }

    // 4. Entities (Registrar IANA ID and Registrar Name)
    if let Some(entities) = json.get("entities").and_then(|e| e.as_array()) {
        for ent in entities {
            let roles = ent.get("roles").and_then(|r| r.as_array());
            let is_registrar = roles.map_or(false, |r| {
                r.iter().any(|role| role.as_str() == Some("registrar"))
            });

            if is_registrar {
                // Public IDs for IANA ID
                if let Some(pids) = ent.get("publicIds").and_then(|p| p.as_array()) {
                    for pid in pids {
                        let id_type = pid.get("type").and_then(|t| t.as_str()).unwrap_or("");
                        let identifier = pid.get("identifier").and_then(|i| i.as_str()).unwrap_or("");
                        if id_type.to_lowercase().contains("iana") || id_type.to_lowercase().contains("registrar") {
                            if let Ok(iana) = identifier.parse::<i64>() {
                                out.registrar_iana_id = Some(iana);
                            }
                        }
                    }
                }

                // VCard for registrar name and URL
                if let Some(vcard) = ent.get("vcardArray").and_then(|v| v.as_array()) {
                    if vcard.len() >= 2 {
                        if let Some(props) = vcard[1].as_array() {
                            for prop in props {
                                if let Some(items) = prop.as_array() {
                                    let field_name = items.first().and_then(|i| i.as_str());
                                    if field_name == Some("fn") {
                                        if let Some(name_val) = items.get(3).and_then(|n| n.as_str()) {
                                            out.registrar_name = Some(name_val.trim().to_string());
                                        }
                                    } else if field_name == Some("url") {
                                        if let Some(url_val) = items.get(3).and_then(|u| u.as_str()) {
                                            if out.registrar_url.is_none() && url_val.starts_with("http") {
                                                out.registrar_url = Some(url_val.trim().to_string());
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // Fallback: check entity links
                if out.registrar_url.is_none() {
                    if let Some(links) = ent.get("links").and_then(|l| l.as_array()) {
                        for l in links {
                            if let Some(href) = l.get("href").and_then(|h| h.as_str()) {
                                if href.starts_with("http") {
                                    out.registrar_url = Some(href.to_string());
                                    break;
                                }
                            }
                        }
                    }
                }

                if out.registrar_name.is_none() {
                    if let Some(handle) = ent.get("handle").and_then(|h| h.as_str()) {
                        out.registrar_name = Some(handle.trim().to_string());
                    }
                }
            }
        }
    }

    Ok(out)
}

// ── Cloudflare Credentials Extraction ──────────────────────────────────────────

async fn resolve_actor_id(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    state: &Arc<AppState>,
    explicit_id: Option<String>,
) -> String {
    if let Some(id) = explicit_id {
        let trimmed = id.trim();
        if !trimmed.is_empty() && trimmed != "user" {
            return trimmed.to_string();
        }
    }

    // 1. Try active staff member from shop_staff
    if let Ok(mut rows) = conn
        .query(
            "SELECT id FROM shop_staff WHERE profile_id = ?1 AND is_active = 1 ORDER BY updated_at DESC, created_at ASC LIMIT 1",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(staff_id) = row.get::<String>(0) {
                if !staff_id.trim().is_empty() {
                    return staff_id;
                }
            }
        }
    }

    // 2. Try logged-in user ID from state
    let uid = state.get_current_user_id().await;
    if !uid.trim().is_empty() && uid != "owner" {
        return uid;
    }

    // 3. Fallback to profile owner user_id from profiles table
    if let Ok(mut rows) = conn
        .query(
            "SELECT user_id FROM profiles WHERE id = ?1 LIMIT 1",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(Some(p_uid)) = row.get::<Option<String>>(0) {
                if !p_uid.trim().is_empty() {
                    return p_uid;
                }
            }
        }
    }

    if !uid.trim().is_empty() {
        return uid;
    }

    "owner".to_string()
}

struct CloudflareCreds {
    api_token: String,
    account_id: String,
    email: Option<String>,
}

fn clean_cf_token(raw: &str) -> String {
    let t = raw.trim().trim_matches('"').trim();
    if let Some(rest) = t.strip_prefix("Bearer ").or_else(|| t.strip_prefix("bearer ")) {
        rest.trim().to_string()
    } else {
        t.to_string()
    }
}

fn apply_cf_auth(
    builder: reqwest::RequestBuilder,
    creds: &CloudflareCreds,
) -> reqwest::RequestBuilder {
    // Support Cloudflare Global API Key when an email and 37-char hex key are present
    if let Some(ref email) = creds.email {
        let e = email.trim();
        let is_global_key = creds.api_token.len() == 37
            && creds.api_token.chars().all(|c| c.is_ascii_hexdigit());
        if !e.is_empty() && is_global_key {
            return builder
                .header("X-Auth-Email", e)
                .header("X-Auth-Key", &creds.api_token);
        }
    }
    builder.bearer_auth(&creds.api_token)
}

async fn get_active_cloudflare_creds(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
) -> Result<CloudflareCreds, String> {
    let mut rows = conn
        .query(
            "SELECT access_token, client_secret, extra, client_id, email FROM connections
             WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL)
               AND (LOWER(service) = 'cloudflare' OR LOWER(provider) = 'cloudflare')
               AND (is_active = 1 OR is_active IS NULL)
             ORDER BY (CASE WHEN profile_id = ?1 THEN 0 ELSE 1 END) ASC, updated_at DESC, created_at DESC LIMIT 1",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| format!("Failed to query connections table: {}", e))?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let token: Option<String> = row.get(0).unwrap_or(None);
        let secret: Option<String> = row.get(1).unwrap_or(None);
        let extra: Option<String> = row.get(2).unwrap_or(None);
        let client_id: Option<String> = row.get(3).unwrap_or(None);
        let email: Option<String> = row.get(4).unwrap_or(None);

        let api_token = token
            .filter(|t| !t.trim().is_empty())
            .or_else(|| secret.filter(|s| !s.trim().is_empty()))
            .map(|t| clean_cf_token(&t))
            .ok_or_else(|| "Cloudflare connection has no API token configured".to_string())?;

        let mut account_id = String::new();
        if let Some(raw_extra) = extra {
            let trimmed = raw_extra.trim();
            if trimmed.starts_with('{') {
                if let Ok(val) = serde_json::from_str::<serde_json::Value>(trimmed) {
                    if let Some(acc) = val
                        .get("account_id")
                        .or_else(|| val.get("accountId"))
                        .and_then(|a| a.as_str())
                    {
                        account_id = acc.trim().to_string();
                    }
                }
            } else if !trimmed.is_empty() {
                account_id = trimmed.trim_matches('"').trim().to_string();
            }
        }

        if account_id.is_empty() {
            if let Some(cid) = client_id {
                if !cid.trim().is_empty() {
                    account_id = cid.trim().trim_matches('"').trim().to_string();
                }
            }
        }

        Ok(CloudflareCreds {
            api_token,
            account_id,
            email: email.map(|e| e.trim().to_string()).filter(|e| !e.is_empty()),
        })
    } else {
        Err("No active Cloudflare connection found in Settings > Credentials. You can still manage manual domains.".to_string())
    }
}

// ── IPC Commands ───────────────────────────────────────────────────────────────

/// List all domains in UserDB for the active profile, with computed days_left and state.
#[tauri::command]
pub async fn domains_list(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<DomainItem>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, user_id, domain, tld, source, registrar_id, registrar_name,
                    registrar_url, logo_url, ip_address, registered_at, expires_at, rdap_updated_at, rdap_status,
                    nameservers, auto_renew, renew_price, transfer_price, price_currency,
                    price_source, price_updated_at, notes, agent_notes, updated_by,
                    last_checked_at, last_synced_at, created_at, updated_at
             FROM my_domains
             WHERE profile_id = ?1
             ORDER BY (expires_at IS NULL), expires_at ASC, domain ASC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| format!("Failed to query my_domains: {}", e))?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(derive_domain_item(&row)?);
    }

    Ok(items)
}

/// Resolve domain IP address preferring IPv4 (A record) first, falling back to IPv6 (AAAA).
async fn resolve_domain_ip(domain: &str) -> Option<String> {
    match tokio::net::lookup_host(format!("{}:80", domain)).await {
        Ok(addrs) => {
            let mut ipv4 = None;
            let mut ipv6 = None;
            for addr in addrs {
                if addr.is_ipv4() && ipv4.is_none() {
                    ipv4 = Some(addr.ip().to_string());
                } else if addr.is_ipv6() && ipv6.is_none() {
                    ipv6 = Some(addr.ip().to_string());
                }
            }
            ipv4.or(ipv6)
        }
        Err(_) => None,
    }
}

/// Add a domain manually to UserDB. Immediately triggers RDAP query, matches registrar in Central DB,
/// and snapshots pricing onto the row.
#[tauri::command]
pub async fn domains_add(
    domain: String,
    user_id: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<DomainItem, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let actor = resolve_actor_id(&conn, &profile_id, state.inner(), user_id).await;

    let (clean_domain, tld) = clean_domain_input(&domain)?;

    // 1. Run RDAP query
    let rdap = fetch_rdap_data(&clean_domain).await.unwrap_or_default();

    // 2. DNS IP lookup (prefers IPv4 first)
    let ip_address = resolve_domain_ip(&clean_domain).await;
    let logo_url = Some(format!(
        "https://cdn.brandfetch.io/{}/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG",
        &clean_domain
    ));

    // 3. Central DB lookup for registrar match & price snapshot
    let cdb = state.cdb().await.map_err(|e| e.to_string())?;
    let mut registrar_id: Option<String> = None;
    let mut registrar_name = rdap.registrar_name.clone();
    let mut registrar_url = rdap.registrar_url.clone();
    let mut renew_price: Option<i64> = None;
    let mut transfer_price: Option<i64> = None;
    let mut price_currency: Option<String> = None;
    let mut price_source: Option<String> = None;
    let mut price_updated_at: Option<i64> = None;

    let mut hints = Vec::new();
    if let Some(ref name) = rdap.registrar_name {
        hints.push(name.as_str());
    }

    if let Ok(Some(reg)) = cdb.find_registrar_by_iana_or_name(rdap.registrar_iana_id, &hints).await {
        registrar_id = Some(reg.id.clone());
        registrar_name = Some(reg.name);
        if let Some(renew_template) = reg.renew_url {
            registrar_url = Some(renew_template.replace("{domain}", &clean_domain));
        }

        // Snapshot price from Central DB
        if let Ok(Some(price_row)) = cdb.get_registrar_tld_price(&reg.id, &tld).await {
            renew_price = price_row.renew_price;
            transfer_price = price_row.transfer_price;
            price_currency = Some(price_row.currency);
            price_source = Some("catalog".to_string());
            price_updated_at = Some(Utc::now().timestamp());
        }
    }

    let now = Utc::now().timestamp();
    let id = format!("dom_{}", Uuid::new_v4().to_string().replace('-', ""));
    let rdap_status_json = serde_json::to_string(&rdap.statuses).unwrap_or_else(|_| "[]".to_string());
    let nameservers_json = serde_json::to_string(&rdap.nameservers).unwrap_or_else(|_| "[]".to_string());

    conn.execute(
        "INSERT INTO my_domains (
            id, profile_id, user_id, domain, tld, source, registrar_id, registrar_name,
            registrar_url, logo_url, ip_address, registered_at, expires_at, rdap_updated_at, rdap_status,
            nameservers, auto_renew, renew_price, transfer_price, price_currency,
            price_source, price_updated_at, notes, agent_notes, updated_by,
            last_checked_at, last_synced_at, created_at, updated_at
        ) VALUES (
            ?1, ?2, ?3, ?4, ?5, 'manual', ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15,
            0, ?16, ?17, ?18, ?19, ?20, '', '', ?21, ?22, NULL, ?23, ?23
        )
        ON CONFLICT(profile_id, domain) DO UPDATE SET
            user_id = COALESCE(my_domains.user_id, excluded.user_id),
            logo_url = COALESCE(excluded.logo_url, my_domains.logo_url),
            ip_address = COALESCE(excluded.ip_address, my_domains.ip_address),
            registered_at = COALESCE(excluded.registered_at, my_domains.registered_at),
            expires_at = COALESCE(excluded.expires_at, my_domains.expires_at),
            rdap_updated_at = COALESCE(excluded.rdap_updated_at, my_domains.rdap_updated_at),
            rdap_status = excluded.rdap_status,
            nameservers = excluded.nameservers,
            registrar_id = COALESCE(my_domains.registrar_id, excluded.registrar_id),
            registrar_name = COALESCE(my_domains.registrar_name, excluded.registrar_name),
            registrar_url = COALESCE(my_domains.registrar_url, excluded.registrar_url),
            renew_price = COALESCE(my_domains.renew_price, excluded.renew_price),
            transfer_price = COALESCE(my_domains.transfer_price, excluded.transfer_price),
            price_currency = COALESCE(my_domains.price_currency, excluded.price_currency),
            price_source = COALESCE(my_domains.price_source, excluded.price_source),
            price_updated_at = COALESCE(my_domains.price_updated_at, excluded.price_updated_at),
            updated_by = excluded.updated_by,
            last_checked_at = excluded.last_checked_at,
            updated_at = excluded.updated_at",
        crate::turso_params![
            id, profile_id.clone(), actor.clone(), clean_domain.clone(), tld, registrar_id, registrar_name,
            registrar_url, logo_url, ip_address, rdap.registered_at, rdap.expires_at, rdap.rdap_updated_at,
            rdap_status_json, nameservers_json, renew_price, transfer_price, price_currency,
            price_source, price_updated_at, actor, now, now
        ],
    )
    .await
    .map_err(|e| format!("Failed to save domain: {}", e))?;

    // Return updated record
    let mut rows = conn
        .query(
            "SELECT id, profile_id, user_id, domain, tld, source, registrar_id, registrar_name,
                    registrar_url, logo_url, ip_address, registered_at, expires_at, rdap_updated_at, rdap_status,
                    nameservers, auto_renew, renew_price, transfer_price, price_currency,
                    price_source, price_updated_at, notes, agent_notes, updated_by,
                    last_checked_at, last_synced_at, created_at, updated_at
             FROM my_domains
             WHERE profile_id = ?1 AND domain = ?2 LIMIT 1",
            crate::turso_params![profile_id, clean_domain],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        derive_domain_item(&row)
    } else {
        Err("Failed to retrieve created domain".to_string())
    }
}

/// Refresh RDAP information for one domain (if id provided) or all domains for the profile.
#[tauri::command]
pub async fn domains_refresh(
    id: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<usize, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let sql = if id.is_some() {
        "SELECT id, domain, tld FROM my_domains WHERE profile_id = ?1 AND id = ?2"
    } else {
        "SELECT id, domain, tld FROM my_domains WHERE profile_id = ?1"
    };

    let mut rows = if let Some(target_id) = &id {
        conn.query(sql, crate::turso_params![profile_id.clone(), target_id.clone()])
            .await
            .map_err(|e| e.to_string())?
    } else {
        conn.query(sql, crate::turso_params![profile_id.clone()])
            .await
            .map_err(|e| e.to_string())?
    };

    let mut targets = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let row_id: String = row.get(0).map_err(|e| e.to_string())?;
        let domain: String = row.get(1).map_err(|e| e.to_string())?;
        let tld: String = row.get(2).map_err(|e| e.to_string())?;
        targets.push((row_id, domain, tld));
    }

    let cdb = state.cdb().await.ok();
    let mut updated_count = 0;
    let now = Utc::now().timestamp();
    let actor = resolve_actor_id(&conn, &profile_id, state.inner(), None).await;

    for (row_id, domain, tld) in targets {
        if let Ok(rdap) = fetch_rdap_data(&domain).await {
            let rdap_status_json = serde_json::to_string(&rdap.statuses).unwrap_or_else(|_| "[]".to_string());
            let nameservers_json = serde_json::to_string(&rdap.nameservers).unwrap_or_else(|_| "[]".to_string());

            let ip_address = resolve_domain_ip(&domain).await;
            let logo_url = format!(
                "https://cdn.brandfetch.io/{}/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG",
                &domain
            );

            let mut registrar_id: Option<String> = None;
            let mut registrar_name = rdap.registrar_name.clone();
            let mut registrar_url = rdap.registrar_url.clone();
            let mut renew_price: Option<i64> = None;
            let mut transfer_price: Option<i64> = None;
            let mut price_currency: Option<String> = None;

            if let Some(ref cdb_conn) = cdb {
                let mut hints = Vec::new();
                if let Some(ref name) = rdap.registrar_name {
                    hints.push(name.as_str());
                }
                if let Ok(Some(reg)) = cdb_conn.find_registrar_by_iana_or_name(rdap.registrar_iana_id, &hints).await {
                    registrar_id = Some(reg.id.clone());
                    registrar_name = Some(reg.name);
                    if let Some(renew_template) = reg.renew_url {
                        registrar_url = Some(renew_template.replace("{domain}", &domain));
                    }
                    if let Ok(Some(p)) = cdb_conn.get_registrar_tld_price(&reg.id, &tld).await {
                        renew_price = p.renew_price;
                        transfer_price = p.transfer_price;
                        price_currency = Some(p.currency);
                    }
                }
            }

            let _ = conn.execute(
                "UPDATE my_domains SET
                    logo_url = COALESCE(logo_url, ?1),
                    ip_address = COALESCE(?2, ip_address),
                    registered_at = COALESCE(?3, registered_at),
                    expires_at = COALESCE(?4, expires_at),
                    rdap_updated_at = COALESCE(?5, rdap_updated_at),
                    rdap_status = ?6,
                    nameservers = ?7,
                    registrar_id = COALESCE(registrar_id, ?8),
                    registrar_name = COALESCE(registrar_name, ?9),
                    registrar_url = COALESCE(registrar_url, ?10),
                    renew_price = COALESCE(renew_price, ?11),
                    transfer_price = COALESCE(transfer_price, ?12),
                    price_currency = COALESCE(price_currency, ?13),
                    updated_by = ?14,
                    last_checked_at = ?15,
                    updated_at = ?15
                 WHERE id = ?16 AND profile_id = ?17",
                crate::turso_params![
                    logo_url, ip_address, rdap.registered_at, rdap.expires_at, rdap.rdap_updated_at,
                    rdap_status_json, nameservers_json, registrar_id, registrar_name, registrar_url,
                    renew_price, transfer_price, price_currency, actor.clone(), now, row_id, profile_id.clone()
                ],
            ).await;

            updated_count += 1;
        }
    }

    Ok(updated_count)
}

async fn fetch_cf_registrar_registrations(
    client: &reqwest::Client,
    creds: &CloudflareCreds,
    account_id: &str,
) -> Result<Vec<serde_json::Value>, (Option<u16>, String)> {
    let mut cursor = String::new();
    let mut all_items = Vec::new();

    for _ in 0..20 {
        let mut url = format!(
            "https://api.cloudflare.com/client/v4/accounts/{}/registrar/registrations?per_page=50",
            account_id
        );
        if !cursor.is_empty() {
            url.push_str(&format!("&cursor={}", cursor));
        }

        let resp = match apply_cf_auth(client.get(&url), creds).send().await {
            Ok(r) => r,
            Err(e) => return Err((None, format!("Cloudflare API network error: {}", e))),
        };

        let status = resp.status();
        if !status.is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err((
                Some(status.as_u16()),
                format!("Cloudflare API error ({}): {}", status, text),
            ));
        }

        let body: serde_json::Value = match resp.json().await {
            Ok(j) => j,
            Err(e) => return Err((None, format!("Failed to parse Cloudflare response: {}", e))),
        };

        if body.get("success").and_then(|s| s.as_bool()) != Some(true) {
            let err_code = body
                .get("errors")
                .and_then(|e| e.get(0))
                .and_then(|e| e.get("code"))
                .and_then(|c| c.as_u64());
            let err_msg = body
                .get("errors")
                .and_then(|e| e.get(0))
                .and_then(|e| e.get("message"))
                .and_then(|m| m.as_str())
                .unwrap_or("Unknown Cloudflare API error");
            let fake_status = if matches!(err_code, Some(10000) | Some(9109)) {
                Some(403)
            } else {
                None
            };
            return Err((fake_status, format!("Cloudflare sync failed: {}", err_msg)));
        }

        let results = body
            .get("result")
            .and_then(|r| r.as_array())
            .cloned()
            .unwrap_or_default();
        all_items.extend(results);

        if let Some(next_cursor) = body
            .get("result_info")
            .and_then(|info| info.get("cursor"))
            .and_then(|c| c.as_str())
        {
            if !next_cursor.is_empty() && next_cursor != cursor {
                cursor = next_cursor.to_string();
                continue;
            }
        }
        break;
    }

    Ok(all_items)
}

async fn fetch_cf_zones_list(
    client: &reqwest::Client,
    creds: &CloudflareCreds,
) -> Result<Vec<serde_json::Value>, (Option<u16>, String)> {
    let mut all_zones = Vec::new();
    let mut page = 1u64;

    for _ in 0..20 {
        let url = format!(
            "https://api.cloudflare.com/client/v4/zones?per_page=50&page={}",
            page
        );

        let resp = match apply_cf_auth(client.get(&url), creds).send().await {
            Ok(r) => r,
            Err(e) => return Err((None, format!("Cloudflare Zones network error: {}", e))),
        };

        let status = resp.status();
        if !status.is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err((
                Some(status.as_u16()),
                format!("Cloudflare Zones API error ({}): {}", status, text),
            ));
        }

        let body: serde_json::Value = match resp.json().await {
            Ok(j) => j,
            Err(e) => return Err((None, format!("Failed to parse Cloudflare Zones response: {}", e))),
        };

        if body.get("success").and_then(|s| s.as_bool()) != Some(true) {
            let err_msg = body
                .get("errors")
                .and_then(|e| e.get(0))
                .and_then(|e| e.get("message"))
                .and_then(|m| m.as_str())
                .unwrap_or("Unknown Cloudflare Zones API error");
            return Err((None, format!("Cloudflare Zones sync failed: {}", err_msg)));
        }

        let results = body
            .get("result")
            .and_then(|r| r.as_array())
            .cloned()
            .unwrap_or_default();
        if results.is_empty() {
            break;
        }
        all_zones.extend(results);

        let total_pages = body
            .get("result_info")
            .and_then(|info| info.get("total_pages"))
            .and_then(|p| p.as_u64())
            .unwrap_or(1);
        if page >= total_pages {
            break;
        }
        page += 1;
    }

    Ok(all_zones)
}

/// Synchronize domains from Cloudflare Registrar API (and Zones API fallback) into UserDB `my_domains`.
/// Auto-renew is authoritative when fetched from Cloudflare Registrar API. User notes and custom URLs are preserved.
#[tauri::command]
pub async fn domains_sync_cloudflare(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<DomainSyncResult, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let actor = resolve_actor_id(&conn, &profile_id, state.inner(), None).await;

    let creds = get_active_cloudflare_creds(&conn, &profile_id).await?;
    let client = reqwest::Client::builder()
        .user_agent("BusinessKit-Desktop/1.0")
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;

    // 1. Try Registrar API if we have a configured account ID
    let mut reg_res = if !creds.account_id.is_empty() {
        fetch_cf_registrar_registrations(&client, &creds, &creds.account_id).await
    } else {
        Err((Some(400), "Cloudflare connection has no Account ID configured.".to_string()))
    };

    // 2. Fetch Zones API (works with standard Edit/Deploy Zone:Read API tokens, and reveals real account IDs)
    let zones_res = fetch_cf_zones_list(&client, &creds).await;

    // 3. If Registrar failed (e.g. 403/400 due to mismatched Account ID), retry Registrar using account IDs discovered from Zones
    let mut effective_account_id = creds.account_id.clone();
    if reg_res.is_err() {
        if let Ok(ref zones) = zones_res {
            let mut tried = std::collections::HashSet::new();
            if !creds.account_id.is_empty() {
                tried.insert(creds.account_id.clone());
            }
            for z in zones {
                if let Some(z_acc) = z.get("account").and_then(|a| a.get("id")).and_then(|id| id.as_str()) {
                    let z_acc_trim = z_acc.trim();
                    if !z_acc_trim.is_empty() && tried.insert(z_acc_trim.to_string()) {
                        if let Ok(items) = fetch_cf_registrar_registrations(&client, &creds, z_acc_trim).await {
                            effective_account_id = z_acc_trim.to_string();
                            reg_res = Ok(items);
                            break;
                        }
                        if tried.len() >= 3 {
                            break;
                        }
                    }
                }
            }
        }
    }

    // If BOTH Registrar API and Zones API failed, surface a clear actionable error
    if reg_res.is_err() && zones_res.is_err() {
        let (reg_status, reg_err) = reg_res.err().unwrap_or((None, String::new()));
        let (zone_status, zone_err) = zones_res.err().unwrap_or((None, String::new()));
        if matches!(reg_status, Some(401) | Some(403)) || matches!(zone_status, Some(401) | Some(403)) {
            return Err(
                "Cloudflare API permission error (403): Your API token in Settings → Credentials lacks permission to read Cloudflare Registrar or DNS Zones. Edit your Cloudflare token to grant 'Account → Cloudflare Registrar → Read' and/or 'Zone → Zone → Read'.".to_string()
            );
        }
        return Err(if !zone_err.is_empty() { zone_err } else { reg_err });
    }

    let mut added = 0usize;
    let mut updated = 0usize;
    let mut failed = 0usize;
    let mut total = 0usize;
    let mut registrar_seen = std::collections::HashSet::<String>::new();
    let mut synced_domains = Vec::new();
    let now = Utc::now().timestamp();

    let reg_succeeded = reg_res.is_ok();
    let mut reg_fallback_reason_perm = false;
    if let Err((status_opt, _)) = &reg_res {
        if matches!(status_opt, Some(401) | Some(403)) {
            reg_fallback_reason_perm = true;
        }
    }

    // 4. Process authoritative Cloudflare Registrar registrations
    if let Ok(reg_items) = reg_res {
        // Resolve IPv4 addresses concurrently for up to 40 registrar domains
        let mut parsed_reg = Vec::new();
        for item in reg_items {
            let raw_domain = item
                .get("domain_name")
                .or_else(|| item.get("name"))
                .or_else(|| item.get("domain"))
                .and_then(|d| d.as_str())
                .unwrap_or("");
            if raw_domain.is_empty() {
                failed += 1;
                continue;
            }
            match clean_domain_input(raw_domain) {
                Ok((clean_domain, tld)) => {
                    registrar_seen.insert(clean_domain.clone());
                    parsed_reg.push((clean_domain, tld, item));
                }
                Err(_) => failed += 1,
            }
        }

        total += parsed_reg.len();

        let mut ip_map = std::collections::HashMap::<String, Option<String>>::new();
        let dom_list: Vec<String> = parsed_reg.iter().take(40).map(|(d, _, _)| d.clone()).collect();
        for chunk in dom_list.chunks(8) {
            let mut set = tokio::task::JoinSet::new();
            for d in chunk {
                let dom_clone = d.clone();
                set.spawn(async move {
                    let ip = resolve_domain_ip(&dom_clone).await;
                    (dom_clone, ip)
                });
            }
            while let Some(Ok((dom_name, ip))) = set.join_next().await {
                ip_map.insert(dom_name, ip);
            }
        }

        for (clean_domain, tld, item) in parsed_reg {
            let auto_renew = item.get("auto_renew").and_then(|a| a.as_bool()).unwrap_or(false);
            let auto_renew_int = if auto_renew { 1 } else { 0 };
            let ip_address = ip_map.get(&clean_domain).cloned().flatten();

            let expires_at = item
                .get("expires_at")
                .and_then(|d| d.as_str())
                .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                .map(|dt| dt.timestamp());

            let registered_at = item
                .get("created_at")
                .and_then(|d| d.as_str())
                .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                .map(|dt| dt.timestamp());

            let cf_renew_url = format!(
                "https://dash.cloudflare.com/?to=/{}/domains/{}",
                effective_account_id, clean_domain
            );

            let cf_logo = format!(
                "https://cdn.brandfetch.io/{}/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG",
                &clean_domain
            );

            let mut check_row = conn
                .query(
                    "SELECT id FROM my_domains WHERE profile_id = ?1 AND domain = ?2 LIMIT 1",
                    crate::turso_params![profile_id.clone(), clean_domain.clone()],
                )
                .await
                .map_err(|e| e.to_string())?;

            if let Some(existing) = check_row.next().await.map_err(|e| e.to_string())? {
                let existing_id: String = existing.get(0).unwrap_or_default();
                let _ = conn.execute(
                    "UPDATE my_domains SET
                        source = 'cloudflare',
                        registrar_id = 'reg_cf',
                        registrar_name = 'Cloudflare, Inc.',
                        registrar_url = COALESCE(registrar_url, ?1),
                        logo_url = COALESCE(logo_url, ?2),
                        ip_address = COALESCE(?3, ip_address),
                        expires_at = COALESCE(?4, expires_at),
                        registered_at = COALESCE(?5, registered_at),
                        auto_renew = ?6,
                        last_synced_at = ?7,
                        updated_by = 'sync',
                        updated_at = ?7
                     WHERE id = ?8 AND profile_id = ?9",
                    crate::turso_params![
                        cf_renew_url, cf_logo, ip_address, expires_at, registered_at, auto_renew_int,
                        now, existing_id, profile_id.clone()
                    ],
                ).await;
                updated += 1;
            } else {
                let id = format!("dom_{}", Uuid::new_v4().to_string().replace('-', ""));
                let _ = conn.execute(
                    "INSERT INTO my_domains (
                        id, profile_id, user_id, domain, tld, source, registrar_id, registrar_name,
                        registrar_url, logo_url, ip_address, registered_at, expires_at, rdap_updated_at, rdap_status,
                        nameservers, auto_renew, renew_price, transfer_price, price_currency,
                        price_source, price_updated_at, notes, agent_notes, updated_by,
                        last_checked_at, last_synced_at, created_at, updated_at
                    ) VALUES (
                        ?1, ?2, ?3, ?4, ?5, 'cloudflare', 'reg_cf', 'Cloudflare, Inc.',
                        ?6, ?7, ?8, ?9, ?10, NULL, '[]', '[]', ?11, NULL, NULL, 'USD',
                        'catalog', ?12, '', '', 'sync', NULL, ?12, ?12, ?12
                    )",
                    crate::turso_params![
                        id, profile_id.clone(), actor.clone(), clean_domain.clone(), tld, cf_renew_url,
                        cf_logo, ip_address, registered_at, expires_at, auto_renew_int, now
                    ],
                ).await;
                added += 1;
            }

            synced_domains.push(clean_domain);
        }
    }

    // 5. Process Cloudflare DNS Zones (either as fallback when Registrar returned 403, or additional DNS-hosted domains)
    let mut zone_synced_count = 0usize;
    let cdb = state.cdb().await.ok();
    if let Ok(zones) = zones_res {
        struct PendingZone {
            domain: String,
            tld: String,
            account_id: String,
            created_at: Option<i64>,
            name_servers: Vec<String>,
            original_registrar: Option<String>,
        }

        let mut filtered_zones = Vec::new();
        for z in zones {
            let z_acc_id = z
                .get("account")
                .and_then(|a| a.get("id"))
                .and_then(|id| id.as_str())
                .unwrap_or("")
                .trim()
                .to_string();

            // Prefer matching configured account_id when known, unless none match
            filtered_zones.push((z, z_acc_id));
        }

        let has_matching_acc = !effective_account_id.is_empty()
            && filtered_zones.iter().any(|(_, acc)| acc == &effective_account_id);

        let mut pending_zones = Vec::new();
        for (z, z_acc_id) in filtered_zones {
            if has_matching_acc && !z_acc_id.is_empty() && z_acc_id != effective_account_id {
                continue;
            }
            let raw_name = z.get("name").and_then(|n| n.as_str()).unwrap_or("");
            if raw_name.is_empty() {
                continue;
            }
            if let Ok((clean_domain, tld)) = clean_domain_input(raw_name) {
                if registrar_seen.contains(&clean_domain) {
                    continue;
                }
                registrar_seen.insert(clean_domain.clone());

                let created_at = z
                    .get("created_on")
                    .and_then(|d| d.as_str())
                    .and_then(|s| DateTime::parse_from_rfc3339(s).ok())
                    .map(|dt| dt.timestamp());

                let name_servers: Vec<String> = z
                    .get("name_servers")
                    .and_then(|ns| ns.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|v| v.as_str().map(|s| s.to_lowercase()))
                            .collect()
                    })
                    .unwrap_or_default();

                let original_registrar = z
                    .get("original_registrar")
                    .and_then(|r| r.as_str())
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty());

                pending_zones.push(PendingZone {
                    domain: clean_domain,
                    tld,
                    account_id: if !z_acc_id.is_empty() { z_acc_id } else { effective_account_id.clone() },
                    created_at,
                    name_servers,
                    original_registrar,
                });
            }
        }

        total += pending_zones.len();
        zone_synced_count = pending_zones.len();

        // Concurrently run RDAP + DNS IPv4 lookups for zones in bounded chunks of 8
        for chunk in pending_zones.chunks(8) {
            let mut set = tokio::task::JoinSet::new();
            for pz in chunk {
                let dom = pz.domain.clone();
                let tld = pz.tld.clone();
                let acc_id = pz.account_id.clone();
                let created_at = pz.created_at;
                let ns = pz.name_servers.clone();
                let orig_reg = pz.original_registrar.clone();
                set.spawn(async move {
                    let rdap = fetch_rdap_data(&dom).await.ok();
                    let ip_address = resolve_domain_ip(&dom).await;
                    (dom, tld, acc_id, created_at, ns, orig_reg, rdap, ip_address)
                });
            }

            while let Some(res) = set.join_next().await {
                let Ok((clean_domain, tld, acc_id, zone_created, zone_ns, orig_reg, rdap_opt, ip_address)) = res else {
                    failed += 1;
                    continue;
                };

                let rdap = rdap_opt.unwrap_or_default();
                let rdap_status_json = serde_json::to_string(&rdap.statuses).unwrap_or_else(|_| "[]".to_string());
                let effective_ns = if !rdap.nameservers.is_empty() {
                    rdap.nameservers.clone()
                } else {
                    zone_ns
                };
                let nameservers_json = serde_json::to_string(&effective_ns).unwrap_or_else(|_| "[]".to_string());

                let logo_url = format!(
                    "https://cdn.brandfetch.io/{}/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG",
                    &clean_domain
                );

                let mut registrar_id: Option<String> = None;
                let mut registrar_name = rdap.registrar_name.clone().or(orig_reg.clone());
                let mut registrar_url = rdap.registrar_url.clone();
                let mut renew_price: Option<i64> = None;
                let mut transfer_price: Option<i64> = None;
                let mut price_currency: Option<String> = None;
                let mut price_source: Option<String> = None;
                let mut price_updated_at: Option<i64> = None;

                if let Some(ref cdb_conn) = cdb {
                    let mut hints = Vec::new();
                    if let Some(ref name) = registrar_name {
                        hints.push(name.as_str());
                    }
                    if let Ok(Some(reg)) = cdb_conn.find_registrar_by_iana_or_name(rdap.registrar_iana_id, &hints).await {
                        registrar_id = Some(reg.id.clone());
                        registrar_name = Some(reg.name);
                        if let Some(renew_template) = reg.renew_url {
                            registrar_url = Some(renew_template.replace("{domain}", &clean_domain));
                        }
                        if let Ok(Some(price_row)) = cdb_conn.get_registrar_tld_price(&reg.id, &tld).await {
                            renew_price = price_row.renew_price;
                            transfer_price = price_row.transfer_price;
                            price_currency = Some(price_row.currency);
                            price_source = Some("catalog".to_string());
                            price_updated_at = Some(now);
                        }
                    }
                }

                // If RDAP confirmed Cloudflare Registrar, point renewal URL directly to Cloudflare Dashboard
                if registrar_name.as_deref().map(|n| n.to_lowercase().contains("cloudflare")).unwrap_or(false)
                    && !acc_id.is_empty()
                {
                    registrar_url = Some(format!(
                        "https://dash.cloudflare.com/?to=/{}/domains/{}",
                        acc_id, clean_domain
                    ));
                }

                let registered_at = rdap.registered_at.or(zone_created);
                let expires_at = rdap.expires_at;

                let mut check_row = conn
                    .query(
                        "SELECT id FROM my_domains WHERE profile_id = ?1 AND domain = ?2 LIMIT 1",
                        crate::turso_params![profile_id.clone(), clean_domain.clone()],
                    )
                    .await
                    .map_err(|e| e.to_string())?;

                if let Some(existing) = check_row.next().await.map_err(|e| e.to_string())? {
                    let existing_id: String = existing.get(0).unwrap_or_default();
                    let _ = conn.execute(
                        "UPDATE my_domains SET
                            logo_url = COALESCE(logo_url, ?1),
                            ip_address = COALESCE(?2, ip_address),
                            registered_at = COALESCE(registered_at, ?3),
                            expires_at = COALESCE(expires_at, ?4),
                            rdap_updated_at = COALESCE(?5, rdap_updated_at),
                            rdap_status = CASE WHEN ?6 != '[]' THEN ?6 ELSE rdap_status END,
                            nameservers = CASE WHEN ?7 != '[]' THEN ?7 ELSE nameservers END,
                            registrar_id = COALESCE(registrar_id, ?8),
                            registrar_name = COALESCE(registrar_name, ?9),
                            registrar_url = COALESCE(registrar_url, ?10),
                            renew_price = COALESCE(renew_price, ?11),
                            transfer_price = COALESCE(transfer_price, ?12),
                            price_currency = COALESCE(price_currency, ?13),
                            last_checked_at = ?14,
                            last_synced_at = ?14,
                            updated_by = 'sync',
                            updated_at = ?14
                         WHERE id = ?15 AND profile_id = ?16",
                        crate::turso_params![
                            logo_url, ip_address, registered_at, expires_at, rdap.rdap_updated_at,
                            rdap_status_json, nameservers_json, registrar_id, registrar_name, registrar_url,
                            renew_price, transfer_price, price_currency, now, existing_id, profile_id.clone()
                        ],
                    ).await;
                    updated += 1;
                } else {
                    let id = format!("dom_{}", Uuid::new_v4().to_string().replace('-', ""));
                    let _ = conn.execute(
                        "INSERT INTO my_domains (
                            id, profile_id, user_id, domain, tld, source, registrar_id, registrar_name,
                            registrar_url, logo_url, ip_address, registered_at, expires_at, rdap_updated_at, rdap_status,
                            nameservers, auto_renew, renew_price, transfer_price, price_currency,
                            price_source, price_updated_at, notes, agent_notes, updated_by,
                            last_checked_at, last_synced_at, created_at, updated_at
                        ) VALUES (
                            ?1, ?2, ?3, ?4, ?5, 'manual', ?6, ?7,
                            ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, 0, ?16, ?17, ?18,
                            ?19, ?20, '', '', 'sync', ?21, ?21, ?21, ?21
                        )",
                        crate::turso_params![
                            id, profile_id.clone(), actor.clone(), clean_domain.clone(), tld,
                            registrar_id, registrar_name, registrar_url, logo_url, ip_address,
                            registered_at, expires_at, rdap.rdap_updated_at, rdap_status_json, nameservers_json,
                            renew_price, transfer_price, price_currency, price_source, price_updated_at, now
                        ],
                    ).await;
                    added += 1;
                }
            }
        }
    }

    // Trigger background RDAP refresh for Cloudflare Registrar domains to fill nameservers and EPP status
    if !synced_domains.is_empty() {
        let state_clone = state.inner().clone();
        let prof_clone = profile_id.clone();
        tokio::spawn(async move {
            if let Ok(db) = state_clone.require_user_db_for_profile(&prof_clone).await {
                if let Ok(conn) = db.conn() {
                    for dom in synced_domains.into_iter().take(20) {
                        if let Ok(rdap) = fetch_rdap_data(&dom).await {
                            let status_json = serde_json::to_string(&rdap.statuses).unwrap_or_else(|_| "[]".to_string());
                            let ns_json = serde_json::to_string(&rdap.nameservers).unwrap_or_else(|_| "[]".to_string());
                            let ip_address = resolve_domain_ip(&dom).await;
                            let _ = conn.execute(
                                "UPDATE my_domains SET
                                    rdap_status = ?1,
                                    nameservers = ?2,
                                    ip_address = COALESCE(?3, ip_address),
                                    rdap_updated_at = COALESCE(?4, rdap_updated_at),
                                    last_checked_at = strftime('%s','now')
                                 WHERE domain = ?5 AND profile_id = ?6",
                                crate::turso_params![status_json, ns_json, ip_address, rdap.rdap_updated_at, dom, prof_clone.clone()],
                            ).await;
                        }
                    }
                }
            }
        });
    }

    let (mode, message) = if reg_succeeded && zone_synced_count > 0 {
        (
            Some("registrar+zones".to_string()),
            Some(format!(
                "Synced {} new, updated {} domains from Cloudflare Registrar & DNS Zones.",
                added, updated
            )),
        )
    } else if reg_succeeded {
        (
            Some("registrar".to_string()),
            Some(format!(
                "Synced {} new, updated {} domains from Cloudflare Registrar.",
                added, updated
            )),
        )
    } else if reg_fallback_reason_perm {
        (
            Some("zones".to_string()),
            Some(format!(
                "Synced {} new, updated {} domains from Cloudflare DNS Zones. Add 'Account → Cloudflare Registrar → Read' permission to your Cloudflare API token for authoritative auto-renew sync.",
                added, updated
            )),
        )
    } else {
        (
            Some("zones".to_string()),
            Some(format!(
                "Synced {} new, updated {} domains from Cloudflare DNS Zones.",
                added, updated
            )),
        )
    };

    Ok(DomainSyncResult {
        added,
        updated,
        failed,
        total,
        mode,
        message,
    })
}

/// Update user-configurable fields on a domain row.
/// If `source='cloudflare'`, manual `auto_renew` modifications are strictly rejected.
#[tauri::command]
pub async fn domains_update(
    id: String,
    auto_renew: Option<bool>,
    registrar_name: Option<String>,
    registrar_url: Option<String>,
    logo_url: Option<String>,
    ip_address: Option<String>,
    notes: Option<String>,
    expires_at: Option<i64>,
    renew_price: Option<i64>,
    transfer_price: Option<i64>,
    updated_by: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<DomainItem, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let actor = resolve_actor_id(&conn, &profile_id, state.inner(), updated_by).await;

    // Check existing source
    let mut check_row = conn
        .query(
            "SELECT source, auto_renew FROM my_domains WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let (source, current_auto_renew): (String, i64) = if let Some(row) = check_row.next().await.map_err(|e| e.to_string())? {
        (row.get(0).unwrap_or_else(|_| "manual".to_string()), row.get(1).unwrap_or(0))
    } else {
        return Err("Domain not found".to_string());
    };

    let target_auto_renew = match auto_renew {
        Some(val) => {
            if source == "cloudflare" && (val != (current_auto_renew != 0)) {
                return Err("Auto-renew for Cloudflare domains is controlled in your Cloudflare dashboard and cannot be manually modified.".to_string());
            }
            if val { 1 } else { 0 }
        }
        None => current_auto_renew,
    };

    let now = Utc::now().timestamp();
    let price_source = if renew_price.is_some() || transfer_price.is_some() {
        Some("manual".to_string())
    } else {
        None
    };

    conn.execute(
        "UPDATE my_domains SET
            auto_renew = ?1,
            registrar_name = COALESCE(?2, registrar_name),
            registrar_url = COALESCE(?3, registrar_url),
            logo_url = CASE WHEN ?4 IS NULL THEN logo_url WHEN TRIM(?4) = '' THEN NULL ELSE TRIM(?4) END,
            ip_address = COALESCE(?5, ip_address),
            notes = COALESCE(?6, notes),
            expires_at = COALESCE(?7, expires_at),
            renew_price = COALESCE(?8, renew_price),
            transfer_price = COALESCE(?9, transfer_price),
            price_source = COALESCE(?10, price_source),
            price_updated_at = CASE WHEN ?8 IS NOT NULL OR ?9 IS NOT NULL THEN ?11 ELSE price_updated_at END,
            updated_by = ?12,
            updated_at = ?11
         WHERE id = ?13 AND profile_id = ?14",
        crate::turso_params![
            target_auto_renew, registrar_name, registrar_url, logo_url, ip_address, notes, expires_at,
            renew_price, transfer_price, price_source, now, actor, id.clone(), profile_id.clone()
        ],
    )
    .await
    .map_err(|e| format!("Failed to update domain: {}", e))?;

    // Return updated
    let mut rows = conn
        .query(
            "SELECT id, profile_id, user_id, domain, tld, source, registrar_id, registrar_name,
                    registrar_url, logo_url, ip_address, registered_at, expires_at, rdap_updated_at, rdap_status,
                    nameservers, auto_renew, renew_price, transfer_price, price_currency,
                    price_source, price_updated_at, notes, agent_notes, updated_by,
                    last_checked_at, last_synced_at, created_at, updated_at
             FROM my_domains
             WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        derive_domain_item(&row)
    } else {
        Err("Failed to load updated domain".to_string())
    }
}

/// Delete a domain from UserDB `my_domains`.
#[tauri::command]
pub async fn domains_delete(
    id: String,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "DELETE FROM my_domains WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![id, profile_id],
    )
    .await
    .map_err(|e| format!("Failed to delete domain: {}", e))?;

    Ok(())
}

/// Query RDAP and DNS for a domain to preview and autofill form fields before saving.
#[tauri::command]
pub async fn domains_rdap_lookup(
    domain: String,
    state: State<'_, Arc<AppState>>,
) -> Result<RdapDomainInfo, String> {
    state.require_license().await?;
    let (clean_domain, tld) = clean_domain_input(&domain)?;

    // 1. RDAP query
    let rdap = fetch_rdap_data(&clean_domain).await.unwrap_or_default();

    // 2. DNS IP lookup
    let ip_address = resolve_domain_ip(&clean_domain).await;

    let logo_url = Some(format!(
        "https://cdn.brandfetch.io/{}/w/400/h/400?c=1idAxtQe8Wa3NlwkzTG",
        &clean_domain
    ));

    // 3. Central DB lookup for registrar match & price snapshot
    let cdb = state.cdb().await.ok();
    let mut registrar_id: Option<String> = None;
    let mut registrar_name = rdap.registrar_name.clone();
    let mut registrar_url = rdap.registrar_url.clone();
    let mut renew_price: Option<i64> = None;
    let mut transfer_price: Option<i64> = None;
    let mut price_currency: Option<String> = None;

    if let Some(cdb_conn) = cdb {
        let mut hints = Vec::new();
        if let Some(ref name) = rdap.registrar_name {
            hints.push(name.as_str());
        }

        if let Ok(Some(reg)) = cdb_conn.find_registrar_by_iana_or_name(rdap.registrar_iana_id, &hints).await {
            registrar_id = Some(reg.id.clone());
            registrar_name = Some(reg.name);
            if let Some(renew_template) = reg.renew_url {
                registrar_url = Some(renew_template.replace("{domain}", &clean_domain));
            }

            if let Ok(Some(price_row)) = cdb_conn.get_registrar_tld_price(&reg.id, &tld).await {
                renew_price = price_row.renew_price;
                transfer_price = price_row.transfer_price;
                price_currency = Some(price_row.currency);
            }
        }
    }

    Ok(RdapDomainInfo {
        domain: clean_domain,
        tld,
        registrar_id,
        registrar_name,
        registrar_url,
        logo_url,
        ip_address,
        registered_at: rdap.registered_at,
        expires_at: rdap.expires_at,
        rdap_status: rdap.statuses,
        nameservers: rdap.nameservers,
        renew_price,
        transfer_price,
        price_currency,
    })
}

/// Check availability across multiple domain candidates.
/// Uses Cloudflare Registrar Domain Check API if connected; otherwise falls back to RDAP 404 heuristic.
#[tauri::command]
pub async fn domains_check_availability(
    names: Vec<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<DomainAvailability>, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut clean_names = Vec::new();
    for n in names {
        if let Ok((clean, tld)) = clean_domain_input(&n) {
            clean_names.push((clean, tld));
        }
    }

    if clean_names.is_empty() {
        return Ok(Vec::new());
    }

    let mut results = Vec::new();

    // Check if Cloudflare credentials exist
    let cf_creds = get_active_cloudflare_creds(&conn, &profile_id).await.ok();

    if let Some(creds) = cf_creds.filter(|c| !c.account_id.is_empty()) {
        let client = reqwest::Client::builder()
            .user_agent("BusinessKit-Desktop/1.0")
            .timeout(std::time::Duration::from_secs(12))
            .build()
            .unwrap_or_default();

        for chunk in clean_names.chunks(20) {
            let domain_strings: Vec<String> = chunk.iter().map(|(d, _)| d.clone()).collect();
            let check_url = format!(
                "https://api.cloudflare.com/client/v4/accounts/{}/registrar/domain-check",
                creds.account_id
            );

            let resp = apply_cf_auth(client.post(&check_url), &creds)
                .json(&serde_json::json!({ "domains": domain_strings }))
                .send()
                .await;

            if let Ok(r) = resp {
                if r.status().is_success() {
                    if let Ok(body) = r.json::<serde_json::Value>().await {
                        if let Some(cf_results) = body.get("result").and_then(|res| res.as_array()) {
                            for item in cf_results {
                                let dom_name = item
                                    .get("domain")
                                    .or_else(|| item.get("name"))
                                    .and_then(|d| d.as_str())
                                    .unwrap_or("");
                                let registrable = item.get("registrable").and_then(|r| r.as_bool()).unwrap_or(false);
                                let reason = item.get("reason").and_then(|r| r.as_str()).map(|s| s.to_string());
                                let price_reg = item
                                    .get("pricing")
                                    .and_then(|p| p.get("register"))
                                    .and_then(|p| p.as_i64());
                                let price_ren = item
                                    .get("pricing")
                                    .and_then(|p| p.get("renew"))
                                    .and_then(|p| p.as_i64());
                                let currency = item
                                    .get("pricing")
                                    .and_then(|p| p.get("currency"))
                                    .and_then(|c| c.as_str())
                                    .map(|c| c.to_string());

                                let (clean, tld) = clean_domain_input(dom_name).unwrap_or((dom_name.to_string(), "".to_string()));
                                let status = if registrable {
                                    "available".to_string()
                                } else if reason.as_deref() == Some("unsupported") || reason.as_deref() == Some("premium") {
                                    "unconfirmed".to_string()
                                } else {
                                    "taken".to_string()
                                };

                                results.push(DomainAvailability {
                                    domain: clean,
                                    tld,
                                    status,
                                    reason,
                                    price_register: price_reg,
                                    price_renew: price_ren,
                                    currency,
                                    source: "cloudflare".to_string(),
                                });
                            }
                        }
                    }
                }
            }
        }
    }

    // RDAP Fallback for domains not covered by Cloudflare response
    let existing_checked: Vec<String> = results.iter().map(|r| r.domain.clone()).collect();
    for (dom, tld) in clean_names {
        if !existing_checked.contains(&dom) {
            match fetch_rdap_data(&dom).await {
                Ok(rdap) => {
                    if rdap.is_404_not_found {
                        results.push(DomainAvailability {
                            domain: dom,
                            tld,
                            status: "available".to_string(),
                            reason: None,
                            price_register: None,
                            price_renew: None,
                            currency: None,
                            source: "rdap".to_string(),
                        });
                    } else {
                        results.push(DomainAvailability {
                            domain: dom,
                            tld,
                            status: "taken".to_string(),
                            reason: None,
                            price_register: None,
                            price_renew: None,
                            currency: None,
                            source: "rdap".to_string(),
                        });
                    }
                }
                Err(_) => {
                    results.push(DomainAvailability {
                        domain: dom,
                        tld,
                        status: "unconfirmed".to_string(),
                        reason: Some("Lookup failed or ccTLD without public RDAP".to_string()),
                        price_register: None,
                        price_renew: None,
                        currency: None,
                        source: "rdap".to_string(),
                    });
                }
            }
        }
    }

    Ok(results)
}

/// Read registrar catalog options and prices for a given TLD from Central DB.
#[tauri::command]
pub async fn domains_registrar_options(
    tld: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<RegistrarOption>, String> {
    state.require_license().await?;
    let cdb = state.cdb().await.map_err(|e| e.to_string())?;
    cdb.get_registrars_for_tld(&tld)
        .await
        .map_err(|e| format!("Failed to fetch registrar options: {}", e))
}

/// Safely open any URL in the system browser using the `open` crate.
#[tauri::command]
pub async fn domains_open_url(url: String) -> Result<(), String> {
    open::that(&url).map_err(|e| format!("Failed to open link in browser: {}", e))
}

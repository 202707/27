//! gl_suggest.rs — Learned GL coding for non-stock vendor bill expense lines
//! Path: src-tauri/src/commands/shop/intake/gl_suggest.rs
//!
//! Lookup order:
//!   1. `shop_vendor_gl_rules` (vendor + normalized pattern match; auto-accepts only when hits >= 3)
//!   2. Vendor's most-used GL account from past posted bills (`shop_bill_expense_lines`)
//!   3. None (leaves line unconfirmed -> blocking warning forces human review)
//!
//! Never creates accounts. Unknown accounts are rejected as blocking warnings.

use crate::db::turso::TursoConn;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub const AUTO_ACCEPT_MIN_HITS: i64 = 3;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GlSuggestion {
    pub gl_account_id: Option<String>,
    pub gl_account_name: Option<String>,
    pub gl_source: String, // "rule" | "history" | "none"
    pub hits: i64,
    pub auto_accepted: bool,
    pub confidence: f64,
}

pub fn normalize_pattern(desc: &str) -> String {
    desc.trim()
        .to_lowercase()
        .split_whitespace()
        .take(5)
        .collect::<Vec<_>>()
        .join(" ")
}

/// Suggests a GL account for an expense description on a vendor bill.
pub async fn suggest_gl_account(
    conn: &TursoConn,
    profile_id: &str,
    vendor_id: Option<&str>,
    description: &str,
) -> GlSuggestion {
    let vid = match vendor_id.map(str::trim).filter(|s| !s.is_empty()) {
        Some(v) => v,
        None => {
            return GlSuggestion {
                gl_account_id: None,
                gl_account_name: None,
                gl_source: "none".to_string(),
                hits: 0,
                auto_accepted: false,
                confidence: 0.0,
            }
        }
    };
    let norm = normalize_pattern(description);
    if norm.is_empty() {
        return GlSuggestion {
            gl_account_id: None,
            gl_account_name: None,
            gl_source: "none".to_string(),
            hits: 0,
            auto_accepted: false,
            confidence: 0.0,
        };
    }

    // 1. Check learned vendor GL rules (exact or substring match)
    if let Ok(mut rows) = conn
        .query(
            "SELECT r.pattern, r.gl_account_id, a.name, r.hits \
             FROM shop_vendor_gl_rules r \
             JOIN fin_accounts a ON a.id = r.gl_account_id AND a.profile_id = r.profile_id AND a.is_active = 1 \
             WHERE r.profile_id = ?1 AND r.vendor_id = ?2 \
             ORDER BY r.hits DESC, r.last_used DESC LIMIT 50",
            crate::turso_params![profile_id.to_string(), vid.to_string()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            let pat: String = r.get(0).unwrap_or_default();
            if norm == pat || norm.contains(&pat) || pat.contains(&norm) {
                let hits: i64 = r.get(3).unwrap_or(1);
                return GlSuggestion {
                    gl_account_id: r.get(1).ok(),
                    gl_account_name: r.get(2).ok(),
                    gl_source: "rule".to_string(),
                    hits,
                    auto_accepted: hits >= AUTO_ACCEPT_MIN_HITS,
                    confidence: if hits >= AUTO_ACCEPT_MIN_HITS { 0.95 } else { 0.78 },
                };
            }
        }
    }

    // 2. Fallback: vendor's most-used GL account from past posted bills
    if let Ok(mut rows) = conn
        .query(
            "SELECT e.gl_account_id, a.name, COUNT(*) as cnt \
             FROM shop_bill_expense_lines e \
             JOIN shop_documents d ON d.id = e.document_id AND d.profile_id = e.profile_id \
             JOIN fin_accounts a ON a.id = e.gl_account_id AND a.profile_id = e.profile_id AND a.is_active = 1 \
             WHERE e.profile_id = ?1 AND d.vendor_id = ?2 AND d.status IN ('posted', 'paid', 'partial') \
               AND e.gl_account_id IS NOT NULL \
             GROUP BY e.gl_account_id, a.name \
             ORDER BY cnt DESC LIMIT 1",
            crate::turso_params![profile_id.to_string(), vid.to_string()],
        )
        .await
    {
        if let Ok(Some(r)) = rows.next().await {
            let cnt: i64 = r.get(2).unwrap_or(1);
            return GlSuggestion {
                gl_account_id: r.get(0).ok(),
                gl_account_name: r.get(1).ok(),
                gl_source: "history".to_string(),
                hits: cnt,
                auto_accepted: false, // History suggestions always require confirmation
                confidence: 0.6,
            };
        }
    }

    GlSuggestion {
        gl_account_id: None,
        gl_account_name: None,
        gl_source: "none".to_string(),
        hits: 0,
        auto_accepted: false,
        confidence: 0.0,
    }
}

/// Upserts a learned GL coding rule when a reviewer confirms or changes an expense line's GL account.
pub async fn record_vendor_gl_rule(
    conn: &TursoConn,
    profile_id: &str,
    vendor_id: &str,
    description: &str,
    gl_account_id: &str,
) -> Result<(), String> {
    let pattern = normalize_pattern(description);
    if pattern.is_empty() || vendor_id.trim().is_empty() || gl_account_id.trim().is_empty() {
        return Ok(());
    }
    let id = format!("glr_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let now = Utc::now().timestamp();
    conn.execute(
        "INSERT INTO shop_vendor_gl_rules (id, profile_id, vendor_id, pattern, gl_account_id, hits, last_used) \
         VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6) \
         ON CONFLICT (profile_id, vendor_id, pattern) DO UPDATE SET \
           hits = CASE WHEN shop_vendor_gl_rules.gl_account_id = excluded.gl_account_id \
                       THEN shop_vendor_gl_rules.hits + 1 ELSE 1 END, \
           gl_account_id = excluded.gl_account_id, \
           last_used = excluded.last_used",
        crate::turso_params![
            id,
            profile_id.to_string(),
            vendor_id.to_string(),
            pattern,
            gl_account_id.to_string(),
            now
        ],
    )
    .await
    .map_err(|e| format!("record_vendor_gl_rule: {}", e))?;
    Ok(())
}

/// Verifies that a GL account id exists and is active in the profile's chart of accounts.
pub async fn is_valid_gl_account(conn: &TursoConn, profile_id: &str, account_id: &str) -> bool {
    if account_id.trim().is_empty() {
        return false;
    }
    if let Ok(mut rows) = conn
        .query(
            "SELECT 1 FROM fin_accounts WHERE profile_id = ?1 AND id = ?2 AND is_active = 1 LIMIT 1",
            crate::turso_params![profile_id.to_string(), account_id.to_string()],
        )
        .await
    {
        return matches!(rows.next().await, Ok(Some(_)));
    }
    false
}

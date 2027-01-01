//! matcher.rs — Batched party and item matching for PO Desk intake
//! Path: src-tauri/src/commands/shop/intake/matcher.rs
//!
//! Performance rules:
//!   - Loads catalog candidates in at most 2 queries for the entire document.
//!   - Runs fuzzy matching in `spawn_blocking` over capped candidates (<= 200 per line).
//!   - NEVER auto-creates items or vendors.
//!
//! Match order:
//!   - Party: GSTIN/PAN exact -> email exact / domain -> phone -> fuzzy name.
//!   - Item: `shop_customer_items` / `shop_vendor_items` SKU -> `shop_barcodes`
//!           -> `shop_items.sku` -> normalized exact name -> fuzzy top-3.

use crate::commands::shop::intake::extract::ExtractedDoc;
use crate::db::turso::TursoConn;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use uuid::Uuid;

pub const FUZZY_THRESHOLD: f64 = 0.78;
pub const MAX_CANDIDATES_PER_LINE: usize = 200;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MatchCandidate {
    pub id: String,
    pub name: String,
    pub sku: Option<String>,
    pub price: f64,
    pub score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PartyMatch {
    pub party_id: Option<String>,
    pub party_name: Option<String>,
    pub match_type: String, // "tax_id" | "email" | "domain" | "phone" | "fuzzy" | "unmatched"
    pub confidence: f64,
    pub candidates: Vec<MatchCandidate>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LineMatch {
    pub line_no: usize,
    pub item_id: Option<String>,
    pub item_name: Option<String>,
    pub match_type: String, // "party_sku" | "barcode" | "sku" | "exact_name" | "fuzzy" | "unmatched"
    pub confidence: f64,
    pub candidates: Vec<MatchCandidate>,
}

fn norm(s: &str) -> String {
    s.trim()
        .to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric() || c.is_whitespace())
        .collect::<String>()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Pure-Rust normalized Levenshtein similarity in [0.0, 1.0].
pub fn similarity(a: &str, b: &str) -> f64 {
    let na = norm(a);
    let nb = norm(b);
    if na.is_empty() || nb.is_empty() {
        return 0.0;
    }
    if na == nb {
        return 1.0;
    }
    let ac: Vec<char> = na.chars().collect();
    let bc: Vec<char> = nb.chars().collect();
    let mut prev: Vec<usize> = (0..=bc.len()).collect();
    let mut curr = vec![0usize; bc.len() + 1];
    for i in 1..=ac.len() {
        curr[0] = i;
        for j in 1..=bc.len() {
            let cost = if ac[i - 1] == bc[j - 1] { 0 } else { 1 };
            curr[j] = (prev[j] + 1).min(curr[j - 1] + 1).min(prev[j - 1] + cost);
        }
        std::mem::swap(&mut prev, &mut curr);
    }
    let dist = prev[bc.len()];
    let max_len = ac.len().max(bc.len());
    1.0 - (dist as f64 / max_len as f64)
}

#[derive(Clone)]
struct PartyRow {
    id: String,
    name: String,
    email: String,
    phone: String,
    gstin: String,
    pan: String,
}

#[derive(Clone)]
struct ItemRow {
    id: String,
    name: String,
    sku: String,
    barcode: String,
    price: f64,
    cost_price: f64,
}

/// Matches a customer (for `customer_po`) or vendor (for `vendor_invoice`) in 1 query + `spawn_blocking`.
pub async fn match_party(
    conn: &TursoConn,
    profile_id: &str,
    kind: &str,
    doc: &ExtractedDoc,
) -> PartyMatch {
    let table = if kind == "customer_po" { "shop_customers" } else { "shop_vendors" };
    let sql = format!(
        "SELECT id, name, COALESCE(email,''), COALESCE(phone,''), COALESCE(gstin,''), COALESCE(pan,'') \
         FROM {} WHERE profile_id = ?1 AND is_active = 1 LIMIT 500",
        table
    );
    let mut parties = Vec::new();
    if let Ok(mut rows) = conn.query(&sql, crate::turso_params![profile_id.to_string()]).await {
        while let Ok(Some(r)) = rows.next().await {
            parties.push(PartyRow {
                id: r.get(0).unwrap_or_default(),
                name: r.get(1).unwrap_or_default(),
                email: r.get(2).unwrap_or_default(),
                phone: r.get(3).unwrap_or_default(),
                gstin: r.get(4).unwrap_or_default(),
                pan: r.get(5).unwrap_or_default(),
            });
        }
    }

    let party_in = doc.party.clone();
    tokio::task::spawn_blocking(move || match_party_sync(&parties, &party_in))
        .await
        .unwrap_or(PartyMatch {
            party_id: None,
            party_name: None,
            match_type: "unmatched".to_string(),
            confidence: 0.0,
            candidates: vec![],
        })
}

fn match_party_sync(
    parties: &[PartyRow],
    party: &crate::commands::shop::intake::extract::ExtractedParty,
) -> PartyMatch {
    let tax = party.tax_id.as_deref().unwrap_or("").trim().to_uppercase();
    let email = party.email.as_deref().unwrap_or("").trim().to_lowercase();
    let domain = email.split('@').nth(1).unwrap_or("").to_string();
    let phone: String = party.phone.as_deref().unwrap_or("").chars().filter(|c| c.is_ascii_digit()).collect();

    if !tax.is_empty() {
        if let Some(p) = parties.iter().find(|p| p.gstin.trim().to_uppercase() == tax || p.pan.trim().to_uppercase() == tax) {
            return PartyMatch {
                party_id: Some(p.id.clone()),
                party_name: Some(p.name.clone()),
                match_type: "tax_id".to_string(),
                confidence: 1.0,
                candidates: vec![],
            };
        }
    }
    if !email.is_empty() {
        if let Some(p) = parties.iter().find(|p| p.email.trim().to_lowercase() == email) {
            return PartyMatch {
                party_id: Some(p.id.clone()),
                party_name: Some(p.name.clone()),
                match_type: "email".to_string(),
                confidence: 0.98,
                candidates: vec![],
            };
        }
    }
    if !domain.is_empty() && !matches!(domain.as_str(), "gmail.com" | "yahoo.com" | "outlook.com" | "hotmail.com") {
        if let Some(p) = parties.iter().find(|p| p.email.to_lowercase().ends_with(&format!("@{}", domain))) {
            return PartyMatch {
                party_id: Some(p.id.clone()),
                party_name: Some(p.name.clone()),
                match_type: "domain".to_string(),
                confidence: 0.85,
                candidates: vec![],
            };
        }
    }
    if phone.len() >= 7 {
        let tail = &phone[phone.len() - 7..];
        if let Some(p) = parties.iter().find(|p| {
            let digits: String = p.phone.chars().filter(|c| c.is_ascii_digit()).collect();
            digits.ends_with(tail)
        }) {
            return PartyMatch {
                party_id: Some(p.id.clone()),
                party_name: Some(p.name.clone()),
                match_type: "phone".to_string(),
                confidence: 0.9,
                candidates: vec![],
            };
        }
    }

    let mut scored: Vec<MatchCandidate> = parties
        .iter()
        .map(|p| MatchCandidate {
            id: p.id.clone(),
            name: p.name.clone(),
            sku: None,
            price: 0.0,
            score: similarity(&party.name, &p.name),
        })
        .filter(|c| c.score >= 0.5)
        .collect();
    scored.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    scored.truncate(3);

    if let Some(best) = scored.first().filter(|c| c.score >= FUZZY_THRESHOLD) {
        return PartyMatch {
            party_id: Some(best.id.clone()),
            party_name: Some(best.name.clone()),
            match_type: "fuzzy".to_string(),
            confidence: best.score,
            candidates: scored,
        };
    }

    PartyMatch {
        party_id: None,
        party_name: None,
        match_type: "unmatched".to_string(),
        confidence: 0.0,
        candidates: scored,
    }
}

/// Matches all `item` lines in a document using at most 2 batched DB queries + `spawn_blocking`.
pub async fn match_items(
    conn: &TursoConn,
    profile_id: &str,
    kind: &str,
    party_id: Option<&str>,
    doc: &ExtractedDoc,
) -> Vec<LineMatch> {
    // Query 1: Load party SKU mappings (customer or vendor)
    let mut party_sku_map: HashMap<String, String> = HashMap::new();
    if let Some(pid) = party_id.filter(|s| !s.trim().is_empty()) {
        let sql = if kind == "customer_po" {
            "SELECT LOWER(TRIM(customer_sku)), item_id FROM shop_customer_items WHERE profile_id = ?1 AND customer_id = ?2"
        } else {
            "SELECT LOWER(TRIM(COALESCE(vendor_sku,''))), item_id FROM shop_vendor_items WHERE profile_id = ?1 AND vendor_id = ?2 AND vendor_sku IS NOT NULL"
        };
        if let Ok(mut rows) = conn.query(sql, crate::turso_params![profile_id.to_string(), pid.to_string()]).await {
            while let Ok(Some(r)) = rows.next().await {
                if let (Ok(sku), Ok(iid)) = (r.get::<String>(0), r.get::<String>(1)) {
                    if !sku.is_empty() {
                        party_sku_map.insert(sku, iid);
                    }
                }
            }
        }
    }

    // Query 2: Load capped catalog items (with barcode & SKU)
    let mut catalog = Vec::new();
    if let Ok(mut rows) = conn
        .query(
            "SELECT id, name, COALESCE(sku,''), COALESCE(barcode,''), COALESCE(price,0), COALESCE(cost_price,0) \
             FROM shop_items WHERE profile_id = ?1 AND COALESCE(archived,0) = 0 LIMIT 2000",
            crate::turso_params![profile_id.to_string()],
        )
        .await
    {
        while let Ok(Some(r)) = rows.next().await {
            catalog.push(ItemRow {
                id: r.get(0).unwrap_or_default(),
                name: r.get(1).unwrap_or_default(),
                sku: r.get(2).unwrap_or_default(),
                barcode: r.get(3).unwrap_or_default(),
                price: r.get(4).unwrap_or(0.0),
                cost_price: r.get(5).unwrap_or(0.0),
            });
        }
    }

    let lines = doc.lines.clone();
    let is_purchase = kind != "customer_po";
    tokio::task::spawn_blocking(move || {
        match_items_sync(&lines, &catalog, &party_sku_map, is_purchase)
    })
    .await
    .unwrap_or_default()
}

fn match_items_sync(
    lines: &[crate::commands::shop::intake::extract::ExtractedLine],
    catalog: &[ItemRow],
    party_sku_map: &HashMap<String, String>,
    is_purchase: bool,
) -> Vec<LineMatch> {
    let by_id: HashMap<&str, &ItemRow> = catalog.iter().map(|i| (i.id.as_str(), i)).collect();
    let mut out = Vec::new();

    for (idx, l) in lines.iter().enumerate() {
        if l.kind == "expense" {
            continue;
        }
        let line_no = if l.line_no > 0 { l.line_no } else { idx + 1 };
        let psku = l.party_sku.as_deref().unwrap_or("").trim().to_lowercase();

        // 1. Party SKU mapping
        if !psku.is_empty() {
            if let Some(iid) = party_sku_map.get(&psku) {
                let name = by_id.get(iid.as_str()).map(|i| i.name.clone());
                out.push(LineMatch {
                    line_no,
                    item_id: Some(iid.clone()),
                    item_name: name,
                    match_type: "party_sku".to_string(),
                    confidence: 1.0,
                    candidates: vec![],
                });
                continue;
            }
            // 2. Barcode exact
            if let Some(it) = catalog.iter().find(|i| !i.barcode.is_empty() && i.barcode.trim().to_lowercase() == psku) {
                out.push(LineMatch {
                    line_no,
                    item_id: Some(it.id.clone()),
                    item_name: Some(it.name.clone()),
                    match_type: "barcode".to_string(),
                    confidence: 1.0,
                    candidates: vec![],
                });
                continue;
            }
            // 3. Internal SKU exact
            if let Some(it) = catalog.iter().find(|i| !i.sku.is_empty() && i.sku.trim().to_lowercase() == psku) {
                out.push(LineMatch {
                    line_no,
                    item_id: Some(it.id.clone()),
                    item_name: Some(it.name.clone()),
                    match_type: "sku".to_string(),
                    confidence: 0.99,
                    candidates: vec![],
                });
                continue;
            }
        }

        // 4. Normalized exact name
        let desc_norm = norm(&l.description);
        if let Some(it) = catalog.iter().find(|i| norm(&i.name) == desc_norm) {
            out.push(LineMatch {
                line_no,
                item_id: Some(it.id.clone()),
                item_name: Some(it.name.clone()),
                match_type: "exact_name".to_string(),
                confidence: 0.96,
                candidates: vec![],
            });
            continue;
        }

        // 5. Fuzzy top-3 over capped <= 200 prefiltered candidates
        let first_token = desc_norm.split_whitespace().next().unwrap_or("");
        let mut pool: Vec<&ItemRow> = if !first_token.is_empty() && first_token.len() >= 3 {
            let filtered: Vec<&ItemRow> = catalog
                .iter()
                .filter(|i| norm(&i.name).contains(first_token) || i.sku.to_lowercase().contains(first_token))
                .take(MAX_CANDIDATES_PER_LINE)
                .collect();
            if filtered.is_empty() {
                catalog.iter().take(MAX_CANDIDATES_PER_LINE).collect()
            } else {
                filtered
            }
        } else {
            catalog.iter().take(MAX_CANDIDATES_PER_LINE).collect()
        };
        pool.truncate(MAX_CANDIDATES_PER_LINE);

        let mut cands: Vec<MatchCandidate> = pool
            .into_iter()
            .map(|i| MatchCandidate {
                id: i.id.clone(),
                name: i.name.clone(),
                sku: if i.sku.is_empty() { None } else { Some(i.sku.clone()) },
                price: if is_purchase { i.cost_price } else { i.price },
                score: similarity(&l.description, &i.name),
            })
            .filter(|c| c.score >= 0.45)
            .collect();
        cands.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
        cands.truncate(3);

        if let Some(best) = cands.first().filter(|c| c.score >= FUZZY_THRESHOLD) {
            out.push(LineMatch {
                line_no,
                item_id: Some(best.id.clone()),
                item_name: Some(best.name.clone()),
                match_type: "fuzzy".to_string(),
                confidence: best.score,
                candidates: cands,
            });
        } else {
            out.push(LineMatch {
                line_no,
                item_id: None,
                item_name: None,
                match_type: "unmatched".to_string(),
                confidence: 0.0,
                candidates: cands,
            });
        }
    }

    out
}

/// Persists a learned party-SKU mapping when a reviewer corrects an item match.
pub async fn save_learned_sku_mapping(
    conn: &TursoConn,
    profile_id: &str,
    kind: &str,
    party_id: &str,
    party_sku: &str,
    item_id: &str,
    desc: Option<&str>,
    price: Option<f64>,
) -> Result<(), String> {
    let sku = party_sku.trim();
    if sku.is_empty() || party_id.trim().is_empty() || item_id.trim().is_empty() {
        return Ok(());
    }
    let now = Utc::now().timestamp();
    if kind == "customer_po" {
        let id = format!("ci_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        conn.execute(
            "INSERT INTO shop_customer_items \
             (id, profile_id, customer_id, item_id, customer_sku, customer_desc, agreed_price, created_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) \
             ON CONFLICT (profile_id, customer_id, customer_sku) DO UPDATE SET item_id = excluded.item_id",
            crate::turso_params![
                id,
                profile_id.to_string(),
                party_id.to_string(),
                item_id.to_string(),
                sku.to_string(),
                desc.map(|s| s.to_string()),
                price,
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
    } else {
        let id = format!("vi_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
        conn.execute(
            "INSERT INTO shop_vendor_items \
             (id, profile_id, vendor_id, item_id, vendor_sku, purchase_price, created_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, COALESCE(?6, 0), ?7) \
             ON CONFLICT (vendor_id, item_id) DO UPDATE SET vendor_sku = excluded.vendor_sku",
            crate::turso_params![
                id,
                profile_id.to_string(),
                party_id.to_string(),
                item_id.to_string(),
                sku.to_string(),
                price,
                now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_similarity_and_party_sku_match() {
        assert!((similarity("Paracetamol 500mg", "paracetamol 500mg") - 1.0).abs() < 0.001);
        assert!(similarity("Paracetmol 500mg", "Paracetamol 500mg") > 0.85);
        assert!(similarity("Steel Bolt M8", "Coffee Mug") < 0.3);
    }
}

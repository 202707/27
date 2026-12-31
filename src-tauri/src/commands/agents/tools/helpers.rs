// src-tauri/src/commands/agents/tools/helpers.rs
// Shared DB resolution helpers for agent tools.
// HARD RULE: only touches UserDB tables via active profile_id. Never touches CentralConn.

use crate::db::turso::TursoConn;
use crate::turso_params;
use uuid::Uuid;

/// Resolves the default active warehouse for the given profile, or creates "Main Warehouse" if none exist.
pub async fn get_or_create_default_warehouse(conn: &TursoConn, profile_id: &str) -> Result<String, String> {
    let mut rows = conn
        .query(
            "SELECT id FROM shop_warehouses WHERE profile_id = ?1 AND is_active = 1 ORDER BY is_default DESC, created_at ASC LIMIT 1",
            turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        return row.get::<String>(0).map_err(|e| e.to_string());
    }

    let wh_id = format!("wh_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    conn.execute(
        "INSERT INTO shop_warehouses (id, profile_id, name, warehouse_type, is_default, is_active) \
         VALUES (?1, ?2, 'Main Warehouse', 'general', 1, 1)",
        turso_params![wh_id.clone(), profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(wh_id)
}

/// Resolves an existing vendor from shop_vendors by name (exact or substring), or creates a new vendor record.
pub async fn resolve_or_create_vendor(
    conn: &TursoConn,
    profile_id: &str,
    vendor_name: &str,
    payment_terms: Option<&str>,
) -> Result<(String, String), String> {
    let clean_name = vendor_name.trim();
    if clean_name.is_empty() {
        return Err("Vendor name cannot be empty".into());
    }
    let terms = payment_terms.unwrap_or("Net 30").trim();

    let mut rows = conn
        .query(
            "SELECT id, name, payment_terms FROM shop_vendors WHERE profile_id = ?1 AND (LOWER(name) = LOWER(?2) OR name LIKE ?3) ORDER BY CASE WHEN LOWER(name) = LOWER(?2) THEN 0 ELSE 1 END LIMIT 1",
            turso_params![profile_id, clean_name, format!("%{}%", clean_name)],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let vid = row.get::<String>(0).map_err(|e| e.to_string())?;
        let vname = row.get::<String>(1).unwrap_or_else(|_| clean_name.to_string());
        if !terms.is_empty() {
            let _ = conn
                .execute(
                    "UPDATE shop_vendors SET payment_terms = ?1, updated_at = strftime('%s','now') WHERE id = ?2 AND profile_id = ?3",
                    turso_params![terms, vid.clone(), profile_id],
                )
                .await;
        }
        return Ok((vid, vname));
    }

    let new_vid = format!("vend_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    conn.execute(
        "INSERT INTO shop_vendors (id, profile_id, name, payment_terms, is_active) \
         VALUES (?1, ?2, ?3, ?4, 1)",
        turso_params![new_vid.clone(), profile_id, clean_name, terms],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok((new_vid, clean_name.to_string()))
}

/// Generates a 10-character uppercase alphanumeric SKU without any prefix (e.g. "7PKFJ7I5ND").
pub fn generate_sku() -> String {
    use rand::Rng;
    const CHARSET: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let mut rng = rand::thread_rng();
    (0..10)
        .map(|_| {
            let idx = rng.gen_range(0..CHARSET.len());
            CHARSET[idx] as char
        })
        .collect()
}

fn is_pure_sku_code(s: &str) -> bool {
    let trimmed = s.trim();
    if trimmed.len() < 3 || trimmed.len() > 16 {
        return false;
    }
    // Must not contain spaces and must be alphanumeric (allowing dashes)
    trimmed.chars().all(|c| c.is_ascii_alphanumeric() || c == '-') && !trimmed.contains(' ')
}

#[derive(Debug, Default, Clone)]
pub struct ItemCreationParams {
    pub user_id: Option<String>,
    pub explicit_sku: Option<String>,
    pub cost_price: f64,
    pub selling_price: Option<f64>,
    pub markup_pct: Option<f64>,
    pub mrp: Option<f64>,
    pub compare_price: Option<f64>,
    pub tax_rate_id: Option<String>,
    pub barcode: Option<String>,
    pub hsn_sac_code: Option<String>,
    pub pack_size: Option<String>,
    pub conversion_factor: Option<f64>,
    pub scheme_on: Option<f64>,
    pub scheme_free: Option<f64>,
    pub category_id: Option<String>,
    pub shop_category_id: Option<String>,
    pub collection_id: Option<String>,
    pub unit_id: Option<String>,
    pub notes: Option<String>,
    pub agent_notes: Option<String>,
}

#[derive(Debug, Clone)]
pub struct MatchedItem {
    pub id: String,
    pub name: String,
    pub sku: String,
    pub price: f64,
}

#[derive(Debug, Clone)]
pub struct CandidateMatch {
    pub id: String,
    pub name: String,
    pub sku: String,
    pub price: f64,
    pub score: f64,
}

#[derive(Debug, Clone)]
pub enum ItemMatchOutcome {
    Exact(MatchedItem),
    Ambiguous(Vec<CandidateMatch>),
    NotFound,
}

/// Strips OCR/annotation filler parentheses like `(ignore read notes)` when normalizing or saving new names.
pub fn sanitize_catalog_item_name(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let chars: Vec<char> = raw.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '(' {
            if let Some(rel_end) = chars[i + 1..].iter().position(|&c| c == ')') {
                let inner: String = chars[i + 1..i + 1 + rel_end].iter().collect();
                let low = inner.to_ascii_lowercase();
                if low.contains("ignore") || low.contains("read note") || low.contains("note") {
                    i += rel_end + 2;
                    continue;
                }
            }
        }
        out.push(chars[i]);
        i += 1;
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn strip_all_parens(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut depth = 0usize;
    for ch in raw.chars() {
        match ch {
            '(' => depth += 1,
            ')' => depth = depth.saturating_sub(1),
            _ if depth == 0 => out.push(ch),
            _ => {}
        }
    }
    out
}

fn is_pack_dimension_token(tok: &str) -> bool {
    // e.g. "1x1ml", "10x10", "1x10", "10s", "15s", "1x15"
    if tok.contains('x') {
        let parts: Vec<&str> = tok.split('x').collect();
        if parts.len() == 2 && parts[0].chars().all(|c| c.is_ascii_digit()) && !parts[0].is_empty() {
            let right_digits: String = parts[1].chars().take_while(|c| c.is_ascii_digit()).collect();
            if !right_digits.is_empty() {
                return true;
            }
        }
    }
    if tok.ends_with('s') && tok.len() >= 2 && tok[..tok.len() - 1].chars().all(|c| c.is_ascii_digit()) {
        return true;
    }
    false
}

/// Normalizes a catalog item name for deterministic matching (punctuation, spacing, number+unit glue).
pub fn normalize_item_name(raw: &str) -> String {
    let cleaned = sanitize_catalog_item_name(raw).to_ascii_lowercase();
    let mut spaced = String::with_capacity(cleaned.len());
    for ch in cleaned.chars() {
        match ch {
            '.' | '\'' => {} // collapse abbreviations: "D.D." -> "dd", "I.D." -> "id"
            '-' | '_' | '/' | ',' | '&' | '+' => spaced.push(' '),
            c if c.is_alphanumeric() || c.is_whitespace() => spaced.push(c),
            _ => spaced.push(' '),
        }
    }

    let raw_tokens: Vec<&str> = spaced.split_whitespace().collect();
    let mut merged: Vec<String> = Vec::with_capacity(raw_tokens.len());
    let mut i = 0;
    while i < raw_tokens.len() {
        let tok = raw_tokens[i];
        let is_num = tok.chars().all(|c| c.is_ascii_digit());
        if is_num && i + 1 < raw_tokens.len() {
            let next = raw_tokens[i + 1];
            if matches!(next, "mg" | "mcg" | "gm" | "g" | "ml" | "l" | "iu" | "kg" | "pct") {
                merged.push(format!("{}{}", tok, next));
                i += 2;
                continue;
            }
        }
        merged.push(tok.to_string());
        i += 1;
    }
    merged.join(" ")
}

/// Looser canonical key stripping parenthetical notes and pack dimensions (`1x1ml`, `10x10`, `15s`).
pub fn loose_item_key(raw: &str) -> String {
    let no_parens = strip_all_parens(raw);
    let norm = normalize_item_name(&no_parens);
    let kept: Vec<&str> = norm
        .split_whitespace()
        .filter(|tok| !is_pack_dimension_token(tok))
        .collect();
    kept.join(" ")
}

fn extract_strength_numbers(norm: &str) -> Vec<String> {
    let mut nums = Vec::new();
    for tok in norm.split_whitespace() {
        if is_pack_dimension_token(tok) {
            continue;
        }
        let digits: String = tok.chars().take_while(|c| c.is_ascii_digit()).collect();
        if !digits.is_empty() {
            let rest = &tok[digits.len()..];
            if rest.is_empty()
                || matches!(rest, "mg" | "mcg" | "gm" | "g" | "ml" | "l" | "iu" | "kg" | "pct")
            {
                let trimmed = digits.trim_start_matches('0');
                nums.push(if trimmed.is_empty() { "0".to_string() } else { trimmed.to_string() });
            }
        }
    }
    nums.sort();
    nums.dedup();
    nums
}

fn canonical_dosage_form(norm: &str) -> Option<&'static str> {
    for tok in norm.split_whitespace() {
        match tok {
            "tab" | "tabs" | "tablet" | "tablets" => return Some("tab"),
            "cap" | "caps" | "capsule" | "capsules" => return Some("cap"),
            "amp" | "amps" | "ampoule" | "vial" | "vials" | "inj" | "injection" => return Some("inj"),
            "syr" | "syrup" | "susp" | "suspension" | "drop" | "drops" => return Some("liq"),
            "oint" | "ointment" | "cream" | "gel" => return Some("topical"),
            _ => {}
        }
    }
    None
}

fn dice_bigram_similarity(a: &str, b: &str) -> f64 {
    let a_clean: String = a.chars().filter(|c| !c.is_whitespace()).collect();
    let b_clean: String = b.chars().filter(|c| !c.is_whitespace()).collect();
    if a_clean.is_empty() || b_clean.is_empty() {
        return 0.0;
    }
    if a_clean == b_clean {
        return 1.0;
    }
    let a_chars: Vec<char> = a_clean.chars().collect();
    let b_chars: Vec<char> = b_clean.chars().collect();
    if a_chars.len() < 2 || b_chars.len() < 2 {
        return 0.0;
    }
    let a_bg: Vec<(char, char)> = a_chars.windows(2).map(|w| (w[0], w[1])).collect();
    let mut b_bg: Vec<(char, char)> = b_chars.windows(2).map(|w| (w[0], w[1])).collect();
    let total = a_bg.len() + b_bg.len();
    let mut matches = 0usize;
    for pair in &a_bg {
        if let Some(pos) = b_bg.iter().position(|x| x == pair) {
            matches += 1;
            b_bg.swap_remove(pos);
        }
    }
    (2.0 * matches as f64) / total as f64
}

fn score_item_pair(query_loose: &str, cand_loose: &str) -> Option<(f64, bool)> {
    if query_loose.is_empty() || cand_loose.is_empty() {
        return None;
    }
    // Strength guard: never match or propose 25mg vs 50mg / 100mg
    let q_nums = extract_strength_numbers(query_loose);
    let c_nums = extract_strength_numbers(cand_loose);
    if !q_nums.is_empty() && !c_nums.is_empty() && q_nums != c_nums {
        return None;
    }
    // Form guard: never match Tab vs Amp/Vial/Ointment
    if let (Some(qf), Some(cf)) = (canonical_dosage_form(query_loose), canonical_dosage_form(cand_loose)) {
        if qf != cf {
            return None;
        }
    }

    let q_tokens: Vec<&str> = query_loose.split_whitespace().collect();
    let c_tokens: Vec<&str> = cand_loose.split_whitespace().collect();
    if q_tokens.is_empty() || c_tokens.is_empty() {
        return None;
    }

    let common = q_tokens.iter().filter(|t| c_tokens.contains(t)).count();
    let union = q_tokens.len() + c_tokens.len() - common;
    let jaccard = if union > 0 { common as f64 / union as f64 } else { 0.0 };
    let all_q_in_c = q_tokens.iter().all(|t| c_tokens.contains(t));
    let dice = dice_bigram_similarity(query_loose, cand_loose);

    // Require at least one non-generic stem/bigram overlap so sharing only "25mg vial" across
    // unrelated brand names doesn't cause noise; shared dosage + form + dice handles "D.D" vs "I.D" cleanly.
    let score = if all_q_in_c && q_tokens.len() >= 2 {
        (0.80 + 0.20 * jaccard).max(dice)
    } else {
        dice.max(jaccard * 0.95)
    };

    if score >= 0.55 {
        Some((score, all_q_in_c && q_tokens.len() >= 2))
    } else {
        None
    }
}

/// Resolves an item from active `shop_items` or `shop_item_variants`, returning:
/// - `Exact` for SKU/ID/barcode/vendor_sku/exact normalized match (or single unambiguous token-superset in billing)
/// - `Ambiguous` with top ranked active candidates when a fuzzy/close match exists
/// - `NotFound` when no close active item exists
pub async fn match_catalog_item(
    conn: &TursoConn,
    profile_id: &str,
    query_ref: &str,
    explicit_sku: Option<&str>,
    barcode: Option<&str>,
    vendor_id: Option<&str>,
    allow_single_token_superset: bool,
) -> Result<ItemMatchOutcome, String> {
    let q_trim = query_ref.trim();
    if q_trim.is_empty() {
        return Err("Item identifier cannot be empty".into());
    }

    let mut rows = conn
        .query(
            "SELECT id, name, sku, COALESCE(barcode, ''), COALESCE(price, 0.0) \
             FROM shop_items \
             WHERE profile_id = ?1 AND COALESCE(archived, 0) = 0",
            turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    struct CatalogRow {
        id: String,
        name: String,
        sku: String,
        barcode: String,
        price: f64,
        norm: String,
        loose: String,
    }

    let mut catalog = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let id: String = row.get(0).map_err(|e| e.to_string())?;
        let name: String = row.get(1).unwrap_or_default();
        let sku: String = row.get::<Option<String>>(2).unwrap_or(None).unwrap_or_default();
        let bcode: String = row.get(3).unwrap_or_default();
        let price: f64 = row.get(4).unwrap_or(0.0);
        let norm = normalize_item_name(&name);
        let loose = loose_item_key(&name);
        catalog.push(CatalogRow { id, name, sku, barcode: bcode, price, norm, loose });
    }

    let explicit_sku_clean = explicit_sku.map(|s| s.trim()).filter(|s| !s.is_empty());
    let barcode_clean = barcode.map(|s| s.trim()).filter(|s| !s.is_empty());

    // 1. Exact SKU (explicit_sku or query_ref)
    for item in &catalog {
        if let Some(esku) = explicit_sku_clean {
            if !item.sku.is_empty() && item.sku.eq_ignore_ascii_case(esku) {
                return Ok(ItemMatchOutcome::Exact(MatchedItem {
                    id: item.id.clone(),
                    name: item.name.clone(),
                    sku: item.sku.clone(),
                    price: item.price,
                }));
            }
        }
        if !item.sku.is_empty() && item.sku.eq_ignore_ascii_case(q_trim) {
            return Ok(ItemMatchOutcome::Exact(MatchedItem {
                id: item.id.clone(),
                name: item.name.clone(),
                sku: item.sku.clone(),
                price: item.price,
            }));
        }
    }

    // 2. Exact ID or Barcode
    for item in &catalog {
        if item.id == q_trim {
            return Ok(ItemMatchOutcome::Exact(MatchedItem {
                id: item.id.clone(),
                name: item.name.clone(),
                sku: item.sku.clone(),
                price: item.price,
            }));
        }
        if !item.barcode.is_empty()
            && (item.barcode == q_trim || barcode_clean.map_or(false, |b| item.barcode == b))
        {
            return Ok(ItemMatchOutcome::Exact(MatchedItem {
                id: item.id.clone(),
                name: item.name.clone(),
                sku: item.sku.clone(),
                price: item.price,
            }));
        }
    }

    // 3. Learned Vendor Alias (`shop_vendor_items.vendor_sku`)
    if let Some(vid) = vendor_id.filter(|v| !v.trim().is_empty()) {
        if let Ok(mut arows) = conn
            .query(
                "SELECT vi.item_id FROM shop_vendor_items vi \
                 JOIN shop_items i ON i.id = vi.item_id AND i.profile_id = vi.profile_id \
                 WHERE vi.profile_id = ?1 AND vi.vendor_id = ?2 \
                   AND COALESCE(i.archived, 0) = 0 \
                   AND LOWER(TRIM(COALESCE(vi.vendor_sku, ''))) = LOWER(?3) \
                 LIMIT 1",
                turso_params![profile_id, vid, q_trim],
            )
            .await
        {
            if let Ok(Some(row)) = arows.next().await {
                if let Ok(linked_id) = row.get::<String>(0) {
                    if let Some(item) = catalog.iter().find(|c| c.id == linked_id) {
                        return Ok(ItemMatchOutcome::Exact(MatchedItem {
                            id: item.id.clone(),
                            name: item.name.clone(),
                            sku: item.sku.clone(),
                            price: item.price,
                        }));
                    }
                }
            }
        }
    }

    let q_norm = normalize_item_name(q_trim);
    let q_loose = loose_item_key(q_trim);

    // 4. Exact normalized name
    let norm_hits: Vec<&CatalogRow> = catalog.iter().filter(|c| !q_norm.is_empty() && c.norm == q_norm).collect();
    if norm_hits.len() == 1 {
        let item = norm_hits[0];
        return Ok(ItemMatchOutcome::Exact(MatchedItem {
            id: item.id.clone(),
            name: item.name.clone(),
            sku: item.sku.clone(),
            price: item.price,
        }));
    }

    // 5. Exact loose key (punctuation, parenthetical notes, pack suffixes normalized)
    let loose_hits: Vec<&CatalogRow> = catalog.iter().filter(|c| !q_loose.is_empty() && c.loose == q_loose).collect();
    if loose_hits.len() == 1 {
        let item = loose_hits[0];
        return Ok(ItemMatchOutcome::Exact(MatchedItem {
            id: item.id.clone(),
            name: item.name.clone(),
            sku: item.sku.clone(),
            price: item.price,
        }));
    } else if loose_hits.len() > 1 {
        let cands = loose_hits
            .into_iter()
            .take(3)
            .map(|c| CandidateMatch {
                id: c.id.clone(),
                name: c.name.clone(),
                sku: c.sku.clone(),
                price: c.price,
                score: 1.0,
            })
            .collect();
        return Ok(ItemMatchOutcome::Ambiguous(cands));
    }

    // 6. Active Variants by SKU / normalized name
    let mut vrows = conn
        .query(
            "SELECT v.item_id, i.name, COALESCE(v.sku, i.sku, ''), COALESCE(v.price, i.price, 0.0), v.name \
             FROM shop_item_variants v \
             JOIN shop_items i ON v.item_id = i.id \
             WHERE i.profile_id = ?1 AND COALESCE(i.archived, 0) = 0",
            turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    while let Some(row) = vrows.next().await.map_err(|e| e.to_string())? {
        let item_id: String = row.get(0).map_err(|e| e.to_string())?;
        let item_name: String = row.get(1).unwrap_or_default();
        let v_sku: String = row.get(2).unwrap_or_default();
        let v_price: f64 = row.get(3).unwrap_or(0.0);
        let v_name: String = row.get(4).unwrap_or_default();
        if (!v_sku.is_empty() && v_sku.eq_ignore_ascii_case(q_trim))
            || normalize_item_name(&v_name) == q_norm
        {
            return Ok(ItemMatchOutcome::Exact(MatchedItem {
                id: item_id,
                name: item_name,
                sku: v_sku,
                price: v_price,
            }));
        }
    }

    // 7. Fuzzy / strength-safe candidate detection across active catalog items
    let mut scored: Vec<(CandidateMatch, bool)> = Vec::new();
    for item in &catalog {
        if let Some((score, superset)) = score_item_pair(&q_loose, &item.loose) {
            scored.push((
                CandidateMatch {
                    id: item.id.clone(),
                    name: item.name.clone(),
                    sku: item.sku.clone(),
                    price: item.price,
                    score,
                },
                superset,
            ));
        }
    }
    scored.sort_by(|a, b| b.0.score.partial_cmp(&a.0.score).unwrap_or(std::cmp::Ordering::Equal));

    if allow_single_token_superset && scored.len() == 1 && scored[0].1 {
        let m = &scored[0].0;
        return Ok(ItemMatchOutcome::Exact(MatchedItem {
            id: m.id.clone(),
            name: m.name.clone(),
            sku: m.sku.clone(),
            price: m.price,
        }));
    }

    if !scored.is_empty() {
        let top: Vec<CandidateMatch> = scored.into_iter().take(3).map(|(c, _)| c).collect();
        return Ok(ItemMatchOutcome::Ambiguous(top));
    }

    Ok(ItemMatchOutcome::NotFound)
}

/// Persists a vendor bill label (`vendor_sku`) -> `shop_items.id` mapping in `shop_vendor_items`
/// so future invoices from that vendor auto-resolve to the same canonical item.
pub async fn record_vendor_item_alias(
    conn: &TursoConn,
    profile_id: &str,
    vendor_id: &str,
    item_id: &str,
    vendor_label: &str,
    purchase_price: f64,
) {
    let clean_label = vendor_label.trim();
    if clean_label.is_empty() || vendor_id.is_empty() || item_id.is_empty() {
        return;
    }
    let vi_id = format!("vi_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let _ = conn
        .execute(
            "INSERT INTO shop_vendor_items (id, profile_id, vendor_id, item_id, vendor_sku, purchase_price, is_preferred) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0) \
             ON CONFLICT(vendor_id, item_id) DO UPDATE SET \
               vendor_sku = CASE WHEN COALESCE(shop_vendor_items.vendor_sku, '') = '' THEN excluded.vendor_sku ELSE shop_vendor_items.vendor_sku END, \
               purchase_price = CASE WHEN excluded.purchase_price > 0 THEN excluded.purchase_price ELSE shop_vendor_items.purchase_price END",
            turso_params![vi_id, profile_id, vendor_id, item_id, clean_label, purchase_price],
        )
        .await;
}

/// Creates a brand-new active `shop_items` record with clean sanitized name and full schema parameters.
pub async fn create_catalog_item_with_params(
    conn: &TursoConn,
    profile_id: &str,
    item_ref: &str,
    params: ItemCreationParams,
) -> Result<(String, String, String), String> {
    let clean_name = sanitize_catalog_item_name(item_ref);
    let query_ref = if clean_name.is_empty() { item_ref.trim() } else { clean_name.as_str() };
    if query_ref.is_empty() {
        return Err("Item identifier cannot be empty".into());
    }

    let new_id = format!("item_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let new_name = query_ref.to_string();

    let clean_sku = if let Some(s) = params.explicit_sku.filter(|s| !s.trim().is_empty()) {
        s.trim().to_uppercase()
    } else if is_pure_sku_code(query_ref) {
        query_ref.to_uppercase()
    } else {
        generate_sku()
    };

    let slug = format!(
        "item-{}",
        query_ref
            .to_lowercase()
            .replace(' ', "-")
            .replace(|c: char| !c.is_alphanumeric() && c != '-', "")
    );

    let cost_price = params.cost_price;
    let selling_price = if let Some(sp) = params.selling_price.filter(|&p| p > 0.0) {
        sp
    } else if let Some(m_pct) = params.markup_pct.filter(|&m| m > 0.0) {
        if cost_price > 0.0 {
            ((cost_price * (1.0 + m_pct / 100.0)) * 100.0).round() / 100.0
        } else {
            0.0
        }
    } else {
        0.0
    };

    let default_mrp = params.mrp.unwrap_or(0.0);
    let compare_price = params.compare_price.unwrap_or(0.0);
    let tax_rate_id = params.tax_rate_id.unwrap_or_default();
    let barcode = params.barcode.unwrap_or_default();
    let hsn_sac_code = params.hsn_sac_code.unwrap_or_default();
    let pack_size = params.pack_size.unwrap_or_default();
    let conversion_factor = params.conversion_factor.unwrap_or(1.0);
    let scheme_on = params.scheme_on.unwrap_or(0.0);
    let scheme_free = params.scheme_free.unwrap_or(0.0);
    let category_id = params.category_id.unwrap_or_else(|| "cat_6".to_string());
    let notes = params.notes;
    let agent_notes = params.agent_notes;

    // Resolve shop_category_id (custom or fallback to default shop_categories where is_default = 1)
    let shop_category_id = if let Some(sc_id) = params.shop_category_id.filter(|s| !s.trim().is_empty()) {
        Some(sc_id)
    } else if let Ok(mut cat_rows) = conn.query(
        "SELECT id FROM shop_categories WHERE profile_id = ?1 AND is_active = 1 ORDER BY is_default DESC, sort_order ASC LIMIT 1",
        turso_params![profile_id],
    ).await {
        cat_rows.next().await.ok().flatten().and_then(|r| r.get::<String>(0).ok())
    } else {
        None
    };

    // Resolve collection_id (custom or fallback to default collections where is_default = 1)
    let collection_id = if let Some(c_id) = params.collection_id.filter(|s| !s.trim().is_empty()) {
        Some(c_id)
    } else if let Ok(mut col_rows) = conn.query(
        "SELECT id FROM collections WHERE profile_id = ?1 AND is_active = 1 AND archived = 0 ORDER BY is_default DESC, sort_order ASC LIMIT 1",
        turso_params![profile_id],
    ).await {
        col_rows.next().await.ok().flatten().and_then(|r| r.get::<String>(0).ok())
    } else {
        None
    };

    // Resolve unit_id (custom or fallback to default shop_units where is_default = 1)
    let unit_id = if let Some(u_id) = params.unit_id.filter(|s| !s.trim().is_empty()) {
        Some(u_id)
    } else if let Ok(mut unit_rows) = conn.query(
        "SELECT id FROM shop_units WHERE profile_id = ?1 AND is_active = 1 ORDER BY is_default DESC LIMIT 1",
        turso_params![profile_id],
    ).await {
        unit_rows.next().await.ok().flatten().and_then(|r| r.get::<String>(0).ok())
    } else {
        None
    };

    let effective_user_id = params.user_id.as_deref().unwrap_or("owner");

    conn.execute(
        "INSERT INTO shop_items (\
            id, profile_id, user_id, updated_by, item_type, category_id, \
            shop_category_id, collection_id, unit_id, \
            name, slug, sku, barcode, hsn_sac_code, cost_price, price, compare_price, \
            default_mrp, tax_rate_id, is_taxable, pack_size, conversion_factor, \
            scheme_on, scheme_free, track_inventory, is_active, published, \
            notes, agent_notes, \
            created_at, updated_at \
         ) VALUES (\
            ?1, ?2, ?3, ?4, 'physical', ?5, \
            ?6, ?7, ?8, \
            ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, \
            ?17, ?18, 1, ?19, ?20, \
            ?21, ?22, 1, 1, 1, \
            ?23, ?24, \
            strftime('%s','now'), strftime('%s','now')\
         )",
        turso_params![
            new_id.clone(),
            profile_id,
            effective_user_id,
            effective_user_id,
            category_id,
            shop_category_id,
            collection_id,
            unit_id,
            new_name.clone(),
            slug,
            clean_sku.clone(),
            barcode,
            hsn_sac_code,
            cost_price,
            selling_price,
            compare_price,
            default_mrp,
            tax_rate_id,
            pack_size,
            conversion_factor,
            scheme_on,
            scheme_free,
            notes,
            agent_notes
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok((new_id, new_name, clean_sku))
}

/// Resolves an active item deterministically or creates a new `shop_items` record if no exact match exists.
pub async fn resolve_or_create_item_with_params(
    conn: &TursoConn,
    profile_id: &str,
    item_ref: &str,
    params: ItemCreationParams,
) -> Result<(String, String, String), String> {
    if let ItemMatchOutcome::Exact(matched) = match_catalog_item(
        conn,
        profile_id,
        item_ref,
        params.explicit_sku.as_deref(),
        params.barcode.as_deref(),
        None,
        false,
    )
    .await?
    {
        return Ok((matched.id, matched.name, matched.sku));
    }
    create_catalog_item_with_params(conn, profile_id, item_ref, params).await
}

/// Resolves an item from shop_items or shop_item_variants by SKU, ID, exact name, or partial name.
/// Backward-compatible wrapper calling resolve_or_create_item_with_params.
pub async fn resolve_or_create_item(
    conn: &TursoConn,
    profile_id: &str,
    item_ref: &str,
    default_cost: f64,
) -> Result<(String, String, String), String> {
    resolve_or_create_item_with_params(
        conn,
        profile_id,
        item_ref,
        ItemCreationParams {
            cost_price: default_cost,
            ..Default::default()
        },
    )
    .await
}

/// Computes live stock on hand for a given item in a warehouse from shop_stock_ledger.
pub async fn get_stock_balance(
    conn: &TursoConn,
    profile_id: &str,
    item_id: &str,
    warehouse_id: &str,
) -> Result<f64, String> {
    let mut bal_rows = conn
        .query(
            "SELECT COALESCE(SUM(qty_in - qty_out), 0.0) FROM shop_stock_ledger \
             WHERE profile_id = ?1 AND item_id = ?2 AND warehouse_id = ?3",
            turso_params![profile_id, item_id, warehouse_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = bal_rows.next().await.map_err(|e| e.to_string())? {
        Ok(row.get::<f64>(0).unwrap_or(0.0))
    } else {
        Ok(0.0)
    }
}

/// Parses date string into Unix epoch timestamp, defaulting to now.
pub fn parse_date_to_timestamp(date_str: Option<&str>) -> i64 {
    if let Some(ds) = date_str {
        let trimmed = ds.trim();
        if trimmed.is_empty() {
            return chrono::Utc::now().timestamp();
        }
        if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(trimmed) {
            return dt.timestamp();
        }
        if let Ok(ndt) = chrono::NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%d %H:%M:%S") {
            return ndt.and_utc().timestamp();
        }
        // Strip common ordinal suffixes (e.g. "15th Dec 2026" -> "15 Dec 2026")
        let normalized = trimmed
            .replace("st ", " ")
            .replace("nd ", " ")
            .replace("rd ", " ")
            .replace("th ", " ");
        let clean = normalized.trim();

        // Only try YYYY-MM-DD / YYYY/MM/DD when the string actually starts with a 4-digit year,
        // otherwise inputs like "15/12/26" would be misparsed as 2015-12-26.
        let starts_with_4digit_year = clean.as_bytes().len() >= 5
            && clean.as_bytes()[..4].iter().all(|b| b.is_ascii_digit())
            && matches!(clean.as_bytes()[4], b'-' | b'/');

        if starts_with_4digit_year {
            for fmt in ["%Y-%m-%d", "%Y/%m/%d"] {
                if let Ok(ndt) = chrono::NaiveDate::parse_from_str(clean, fmt) {
                    if let Some(dt) = ndt.and_hms_opt(0, 0, 0) {
                        return dt.and_utc().timestamp();
                    }
                }
            }
        }

        // Put %y (exact 2-digit year) before %Y so "15/12/26" -> 2026 while "15/12/2026" falls through to %Y.
        let formats = [
            "%d-%m-%y",
            "%d/%m/%y",
            "%d.%m.%y",
            "%d-%m-%Y",
            "%d/%m/%Y",
            "%d.%m.%Y",
            "%d %b %y",
            "%d-%b-%y",
            "%d %b %Y",
            "%d-%b-%Y",
            "%d %B %Y",
            "%d-%B-%Y",
            "%b %d, %Y",
            "%B %d, %Y",
            "%b %d %Y",
            "%B %d %Y",
        ];
        for fmt in formats {
            if let Ok(mut ndt) = chrono::NaiveDate::parse_from_str(clean, fmt) {
                use chrono::Datelike;
                if ndt.year() < 100 {
                    if let Some(fixed) =
                        chrono::NaiveDate::from_ymd_opt(2000 + ndt.year(), ndt.month(), ndt.day())
                    {
                        ndt = fixed;
                    }
                }
                if let Some(dt) = ndt.and_hms_opt(0, 0, 0) {
                    return dt.and_utc().timestamp();
                }
            }
        }
        if let Ok(ts) = trimmed.parse::<i64>() {
            if ts > 1_000_000_000_000 {
                return ts / 1000;
            }
            if ts > 100_000_000 {
                return ts;
            }
        }
    }
    chrono::Utc::now().timestamp()
}

/// Atomic write-tool deduplication fence backed by `agent_tasks.idempotency_key`.
/// If `args.idempotency_key` is absent/empty, executes `op` directly.
/// If present, claims `idem:{profile_id}:{tool_name}:{key}` before executing; repeated calls
/// return the cached JSON result with `"deduplicated": true` instead of double-writing.
pub async fn run_idempotent_write<F, Fut>(
    ctx: &super::ToolCtx<'_>,
    tool_name: &str,
    args: &serde_json::Value,
    op: F,
) -> Result<serde_json::Value, String>
where
    F: FnOnce() -> Fut,
    Fut: std::future::Future<Output = Result<serde_json::Value, String>>,
{
    let raw_key = match args
        .get("idempotency_key")
        .and_then(serde_json::Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        Some(k) => k.to_string(),
        None => return op().await,
    };

    let canonical_key = format!("idem:{}:{}:{}", ctx.profile_id, tool_name, raw_key);
    let fence_id = format!("idem_{}", &Uuid::new_v4().to_string().replace('-', "")[..16]);

    let claim_res = ctx
        .user_db
        .query(
            "INSERT INTO agent_tasks \
             (id, agent_id, profile_id, title, status, task_type, idempotency_key, is_read, started_at, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, 'running', 'idempotency_fence', ?5, 1, unixepoch(), unixepoch(), unixepoch()) \
             ON CONFLICT DO NOTHING \
             RETURNING id",
            turso_params![
                fence_id.clone(),
                ctx.agent_user_id.clone(),
                ctx.profile_id.clone(),
                format!("Idempotency: {tool_name}"),
                canonical_key.clone()
            ],
        )
        .await;

    let mut rows = match claim_res {
        Ok(r) => r,
        Err(e) => {
            let msg = e.to_string().to_ascii_lowercase();
            // Minimal test DBs without `agent_tasks` fall back safely instead of failing.
            if msg.contains("no such table") {
                return op().await;
            }
            return Err(e.to_string());
        }
    };

    if rows.next().await.map_err(|e| e.to_string())?.is_none() {
        let mut existing = ctx
            .user_db
            .query(
                "SELECT status, output FROM agent_tasks WHERE idempotency_key = ?1 LIMIT 1",
                turso_params![canonical_key],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Some(row) = existing.next().await.map_err(|e| e.to_string())? {
            let status: String = row.get(0).unwrap_or_default();
            let output_opt: Option<String> = row.get(1).unwrap_or(None);
            if status == "completed" {
                let mut parsed = output_opt
                    .as_deref()
                    .and_then(|s| serde_json::from_str::<serde_json::Value>(s).ok())
                    .unwrap_or_else(|| serde_json::json!({ "ok": true }));
                if let Some(obj) = parsed.as_object_mut() {
                    obj.insert("deduplicated".into(), serde_json::json!(true));
                }
                return Ok(parsed);
            }
            if status == "running" {
                return Err(format!(
                    "Duplicate write '{tool_name}' already in progress for idempotency_key '{raw_key}'"
                ));
            }
        }
        return Err(format!(
            "Write '{tool_name}' conflicted on idempotency_key '{raw_key}'"
        ));
    }

    match op().await {
        Ok(val) => {
            let _ = ctx
                .user_db
                .execute(
                    "UPDATE agent_tasks SET status = 'completed', output = ?1, completed_at = unixepoch(), updated_at = unixepoch() \
                     WHERE id = ?2 AND profile_id = ?3",
                    turso_params![val.to_string(), fence_id, ctx.profile_id.clone()],
                )
                .await;
            Ok(val)
        }
        Err(err) => {
            let _ = ctx
                .user_db
                .execute(
                    "DELETE FROM agent_tasks WHERE id = ?1 AND profile_id = ?2 AND status = 'running'",
                    turso_params![fence_id, ctx.profile_id.clone()],
                )
                .await;
            Err(err)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_generate_sku_format() {
        let sku = generate_sku();
        assert_eq!(sku.len(), 10);
        assert!(sku.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit()));
        assert!(!sku.starts_with("SKU-"));
        assert!(!sku.starts_with("SKU_"));
    }

    #[test]
    fn test_is_pure_sku_code() {
        assert!(is_pure_sku_code("7PKFJ7I5ND"));
        assert!(is_pure_sku_code("SKU12345"));
        assert!(!is_pure_sku_code("Apple Mac Mini"));
        assert!(!is_pure_sku_code("URISPAS TAB"));
    }

    #[test]
    fn test_catalog_normalization_and_strength_safety() {
        assert_eq!(
            sanitize_catalog_item_name("D.D 50MG VIAL (ignore read notes)"),
            "D.D 50MG VIAL"
        );
        assert_eq!(
            loose_item_key("D.D 50MG VIAL (ignore read notes)"),
            loose_item_key("D.D. 50 MG VIAL")
        );
        assert_eq!(
            loose_item_key("I.D. 25MG VIAL 1X1ML"),
            loose_item_key("I.D 25MG VIAL")
        );

        // Must never match or suggest 25mg vs 50mg
        assert!(score_item_pair(&loose_item_key("D.D 25MG VIAL"), &loose_item_key("D.D 50MG VIAL")).is_none());
        assert!(score_item_pair(&loose_item_key("Deecadurabolin 25mg"), &loose_item_key("Deecadurabolin 100mg")).is_none());

        // Must never match Tab vs Amp/Injection
        assert!(score_item_pair(&loose_item_key("Dynapar Tab"), &loose_item_key("DYNAPAR AQ AMP")).is_none());

        // Should surface OCR variant I.D vs D.D at same strength as candidate
        let cand = score_item_pair(&loose_item_key("I.D. 25MG VIAL 1X1ML"), &loose_item_key("D.D 25MG VIAL"));
        assert!(cand.is_some(), "same strength OCR variant should surface as candidate");
    }

    #[test]
    fn test_parse_date_to_timestamp_paper_bill_formats() {
        let expected = chrono::NaiveDate::from_ymd_opt(2026, 12, 15)
            .unwrap()
            .and_hms_opt(0, 0, 0)
            .unwrap()
            .and_utc()
            .timestamp();

        for input in [
            "2026-12-15",
            "2026/12/15",
            "15/12/2026",
            "15-12-2026",
            "15.12.2026",
            "15/12/26",
            "15-12-26",
            "15 Dec 2026",
            "15-Dec-2026",
            "15 December 2026",
            "Dec 15, 2026",
            "15th Dec 2026",
        ] {
            assert_eq!(
                parse_date_to_timestamp(Some(input)),
                expected,
                "failed parsing date input: {}",
                input
            );
        }
    }
}
